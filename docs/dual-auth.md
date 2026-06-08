# Airpoints Master Dashboard - Dual Authentication Scope & Plan

## Executive Summary

Implement mandatory dual authentication system:
- **Email/Password (Supabase Auth)** → Admin & Partner roles
- **Wallet/ZKLogin** → User role (earn/redeem points)
- **Unified roles table** with `auth_type` field
- **Separate login flows** based on user type
- **Role gating** enforcing authentication method

---

## 1. Architecture Overview

### Current Problem
- Email/password auth uses `auth.uid()` (UUID)
- Wallet-based operations expect wallet addresses
- RLS policies fail comparing UUID to wallet address
- No way to distinguish auth methods

### Proposed Solution

```
┌─────────────────────────────────────────────────────────────┐
│                    AIRPOINTS DUAL AUTH                       │
├─────────────────────────────────────────────────────────────┤
│                                                               │
│  ADMIN/PARTNER LOGIN                                         │
│  ├─ Email/Password                                           │
│  ├─ Supabase Auth → auth.uid() (UUID)                       │
│  ├─ airpoints_roles entry (auth_type='email')               │
│  ├─ role: 'admin' or 'partner'                              │
│  └─ Access: Dashboard tabs, admin functions                 │
│                                                               │
│  USER LOGIN (WALLET/ZKLOGIN)                                │
│  ├─ Wallet Address OR ZKLogin                               │
│  ├─ Custom JWT with wallet claim                            │
│  ├─ wallet_users entry (wallet_address as PK)              │
│  ├─ airpoints_roles entry (auth_type='wallet')              │
│  ├─ role: 'user' only                                       │
│  └─ Access: Earn/redeem, view balance/history              │
│                                                               │
│  SHARED ROLES TABLE                                          │
│  └─ airpoints_roles (user_id, role, auth_type, wallet_address)
│                                                               │
└─────────────────────────────────────────────────────────────┘
```

---

## 2. Technology Stack

### Frontend
- **React 19** with Next.js 16
- **Supabase Auth SDK** (email/password)
- **Sui SDK or ethers.js** (wallet detection)
- **ZKLogin Support** (placeholder for future)

### Backend
- **Supabase** (PostgreSQL, Auth, RLS)
- **Custom JWT validation** (wallet auth)
- **Row-Level Security policies** (data gating)

### Tables
1. `airpoints_roles` - Updated with `auth_type`
2. `wallet_users` - New, for wallet registration
3. `auth_credentials` - Maps email to wallet (optional linking)

---

## 3. Updated Database Schema

### Table: airpoints_roles (UPDATED)
```sql
CREATE TABLE airpoints_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE,              -- Supabase auth.uid() (nullable for wallet users)
  wallet_address VARCHAR(42),        -- Wallet address (nullable for email users)
  role TEXT NOT NULL CHECK (role IN ('admin', 'partner', 'user')),
  auth_type TEXT NOT NULL CHECK (auth_type IN ('email', 'wallet', 'zklogin')),
  partner_id TEXT,                   -- For partner role
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT user_or_wallet CHECK (user_id IS NOT NULL OR wallet_address IS NOT NULL)
);
```

### Table: wallet_users (NEW)
```sql
CREATE TABLE wallet_users (
  wallet_address VARCHAR(42) PRIMARY KEY,
  display_name TEXT,
  email TEXT UNIQUE,                 -- Optional email for notifications
  zklogin_subject TEXT UNIQUE,       -- For ZKLogin providers
  nonce TEXT,                        -- For wallet signing challenge
  verified_at TIMESTAMP,
  last_login_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

### Table: auth_credentials (NEW - OPTIONAL)
```sql
CREATE TABLE auth_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_address VARCHAR(42) UNIQUE,
  verified_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);
```

### RLS Policies (UPDATED)

**Policy 1: airpoints_roles - Admins see all, others see own**
```sql
CREATE POLICY "users_see_own_role" ON airpoints_roles
  FOR SELECT
  USING (
    (auth.uid() = user_id)                                    -- Email auth user sees own
    OR (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin'  -- Admin sees all
  );
```

**Policy 2: wallet_users - Wallet users see own, no email auth access**
```sql
CREATE POLICY "wallet_users_select" ON wallet_users
  FOR SELECT
  USING (TRUE);  -- Public read for verification checks

CREATE POLICY "wallet_users_update_self" ON wallet_users
  FOR UPDATE
  USING (current_setting('app.wallet_address') = wallet_address);  -- Set in middleware
```

**Policy 3: airpoints_balances - Auth-aware access**
```sql
CREATE POLICY "balance_access" ON airpoints_balances
  FOR SELECT
  USING (
    -- Email auth users see via user_id
    (auth.uid()::text = user_id::text)
    OR
    -- Wallet users see via wallet address
    (current_setting('app.wallet_address', TRUE)::text = wallet_address)
    OR
    -- Admins see all
    ((SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin')
  );
```

---

## 4. Authentication Flows

### Flow 1: Email/Password (Admin/Partner)

```
1. User clicks "Admin/Partner Login"
2. Enters email + password
3. Supabase Auth validates
4. Check airpoints_roles table for role
5. Route to dashboard with role-based UI
6. Auth context stores: user_id, role, auth_type='email'
```

### Flow 2: Wallet Login (User)

```
1. User clicks "Wallet Login"
2. Connect wallet (MetaMask, Sui, etc.)
3. Generate nonce from wallet_users table
4. User signs nonce with private key
5. Verify signature on backend
6. Create/update wallet_users entry
7. Issue custom JWT with wallet_address claim
8. Check airpoints_roles for role
9. Route to dashboard with role='user'
10. Auth context stores: wallet_address, role, auth_type='wallet'
```

### Flow 3: ZKLogin (User) - Future

```
1. User clicks "ZK Login"
2. ZKLogin provider verification
3. Return zklogin_subject & proof
4. Create wallet_users entry
5. Same as wallet flow onwards
```

---

## 5. Authentication Context (Updated)

### AuthContext Type

```typescript
export type AuthType = 'email' | 'wallet' | 'zklogin'

export interface UserAuth {
  // Email auth
  user_id?: string           // Supabase auth.uid()
  email?: string
  
  // Wallet auth
  wallet_address?: string
  auth_type?: AuthType
  
  // Common
  role: 'admin' | 'partner' | 'user'
  partner_id?: string
  is_authenticated: boolean
  isLoading: boolean
}
```

### Updated useAuth Hook

```typescript
export function useAuth() {
  const { user, userRole, isLoading } = useContext(AuthContext)
  
  return {
    user_id: user?.id,                      // UUID (email auth)
    wallet_address: userRole?.wallet_address, // Wallet (wallet auth)
    email: user?.email,
    role: userRole?.role,
    auth_type: userRole?.auth_type,
    isLoading,
    isAdmin: userRole?.role === 'admin',
    isPartner: userRole?.role === 'partner',
    isUser: userRole?.role === 'user',
  }
}
```

---

## 6. UI Flow Architecture

### Login Page (Redesigned)

```
┌─────────────────────────────────────────────────┐
│              AIRPOINTS LOGIN                      │
├─────────────────────────────────────────────────┤
│                                                   │
│         [Logo and Branding]                      │
│                                                   │
│  ┌──────────────────────────────────────────┐   │
│  │ I'M AN ADMIN OR PARTNER                  │   │
│  │ Email: ________________                  │   │
│  │ Password: ________________               │   │
│  │ [Sign In]                                │   │
│  │                                          │   │
│  │ Don't have account? [Create Account]     │   │
│  └──────────────────────────────────────────┘   │
│                                                   │
│                    OR                            │
│                                                   │
│  ┌──────────────────────────────────────────┐   │
│  │ I'M A USER (EARN POINTS)                │   │
│  │ [Connect Wallet]                         │   │
│  │ [ZKLogin Providers...] (future)          │   │
│  └──────────────────────────────────────────┘   │
│                                                   │
└─────────────────────────────────────────────────┘
```

### Wallet Login Modal

```
┌─────────────────────────────────────────────────┐
│          CONNECT YOUR WALLET                     │
├─────────────────────────────────────────────────┤
│                                                   │
│  Select wallet to continue:                      │
│                                                   │
│  [MetaMask]  [Sui Wallet]  [OKX Wallet]         │
│                                                   │
│  Status: ____________________________            │
│  • Detecting wallet...                           │
│  • Waiting for connection...                     │
│  • Generating challenge...                       │
│  • Sign message in your wallet                   │
│  • Verifying signature...                        │
│                                                   │
│                                                   │
│  [Cancel]                                        │
│                                                   │
└─────────────────────────────────────────────────┘
```

### Dashboard (Role-Based Visibility)

```
ADMIN/PARTNER (Email Auth)          USER (Wallet Auth)
──────────────────────────────────  ──────────────────────────
┌──────────────────────────────┐   ┌──────────────────────────┐
│ Dashboard │ Admin │ Partner  │   │ Dashboard │ My Activity   │
├──────────────────────────────┤   ├──────────────────────────┤
│ • System stats               │   │ • Balance: 1,500 pts      │
│ • User management            │   │ • Tier: Gold              │
│ • Bulk operations            │   │ • [Earn]  [Redeem]       │
│ • Config settings            │   │ • Recent transactions     │
└──────────────────────────────┘   └──────────────────────────┘
```

---

## 7. Implementation Phases

### Phase 1: Database Setup (Week 1)
- [ ] Add `auth_type` column to `airpoints_roles`
- [ ] Create `wallet_users` table
- [ ] Create `auth_credentials` table (optional)
- [ ] Update RLS policies
- [ ] Test policies with test users

### Phase 2: Backend Logic (Week 2)
- [ ] Wallet signature verification endpoint
- [ ] Custom JWT issuance for wallet auth
- [ ] Nonce generation & validation
- [ ] Auth type detection middleware

### Phase 3: Frontend Components (Week 2-3)
- [ ] Split login page (email vs wallet tabs)
- [ ] Wallet connection component
- [ ] ZKLogin placeholder
- [ ] Updated auth context with dual support
- [ ] Role-based route protection

### Phase 4: Testing & Documentation (Week 3)
- [ ] Test email auth flow (admin/partner)
- [ ] Test wallet auth flow (user)
- [ ] Test role-based access
- [ ] Test RLS policies
- [ ] Create user guides

### Phase 5: ZKLogin Integration (Future)
- [ ] Add ZKLogin SDK
- [ ] ZKLogin verification
- [ ] Provider selection UI

---

## 8. Manual SQL Scripts Required

You'll need to run these scripts in Supabase SQL Editor:

### Script 1: Add auth_type to airpoints_roles
```sql
-- Add auth_type column
ALTER TABLE airpoints_roles 
ADD COLUMN auth_type TEXT DEFAULT 'email' CHECK (auth_type IN ('email', 'wallet', 'zklogin'));

-- Add wallet_address column  
ALTER TABLE airpoints_roles
ADD COLUMN wallet_address VARCHAR(42);

-- Create unique constraint (either user_id or wallet_address must be set)
ALTER TABLE airpoints_roles
ADD CONSTRAINT user_or_wallet CHECK (user_id IS NOT NULL OR wallet_address IS NOT NULL);

-- Make auth_type NOT NULL after setting defaults
UPDATE airpoints_roles SET auth_type = 'email' WHERE user_id IS NOT NULL;
ALTER TABLE airpoints_roles ALTER COLUMN auth_type SET NOT NULL;
```

### Script 2: Create wallet_users table
```sql
CREATE TABLE wallet_users (
  wallet_address VARCHAR(42) PRIMARY KEY,
  display_name TEXT,
  email TEXT UNIQUE,
  zklogin_subject TEXT UNIQUE,
  nonce TEXT,
  verified_at TIMESTAMP,
  last_login_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE wallet_users ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can see (for verification)
CREATE POLICY "wallet_users_public_read" ON wallet_users
  FOR SELECT
  USING (TRUE);

-- Policy: Users update own data
CREATE POLICY "wallet_users_update_own" ON wallet_users
  FOR UPDATE
  USING (wallet_address = current_setting('app.wallet_address', TRUE));
```

### Script 3: Create auth_credentials linking table (OPTIONAL)
```sql
CREATE TABLE auth_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_address VARCHAR(42) UNIQUE,
  verified_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

ALTER TABLE auth_credentials ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_see_own_credentials" ON auth_credentials
  FOR SELECT
  USING (auth.uid() = user_id);
```

### Script 4: Update RLS policies on airpoints_balances
```sql
-- Drop old policy if exists
DROP POLICY IF EXISTS "users_see_own_balance" ON airpoints_balances;

-- New policy: Email auth OR wallet auth OR admin
CREATE POLICY "balance_access_dual_auth" ON airpoints_balances
  FOR SELECT
  USING (
    -- Email auth: user sees own balance
    (auth.uid()::text = user_id::text)
    OR
    -- Wallet auth: wallet user sees own balance
    (current_setting('app.wallet_address', TRUE) = wallet_address)
    OR
    -- Admin sees all
    ((SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin')
  );
```

---

## 9. Implementation Checklist

### Database
- [ ] Backup current database
- [ ] Run Script 1: Add auth_type to airpoints_roles
- [ ] Run Script 2: Create wallet_users table
- [ ] Run Script 3: Create auth_credentials table (optional)
- [ ] Run Script 4: Update RLS policies
- [ ] Test: Insert test email user
- [ ] Test: Insert test wallet user
- [ ] Test: Verify RLS enforcement

### Backend (API Routes/Functions)
- [ ] Create `/api/auth/wallet/nonce` - GET nonce for signing
- [ ] Create `/api/auth/wallet/verify` - Verify signature & issue JWT
- [ ] Create `/api/auth/wallet/logout` - Clear wallet session
- [ ] Add wallet auth middleware to Edge Functions

### Frontend
- [ ] Create split login page component
- [ ] Create wallet connection UI
- [ ] Create wallet signing status UI
- [ ] Update auth context to support both auth types
- [ ] Create auth-aware RLS verification
- [ ] Update route protection
- [ ] Add error handling for auth failures

### Testing
- [ ] Test email auth: Login → Dashboard → See admin tabs
- [ ] Test wallet auth: Connect → Sign → Dashboard → See user only
- [ ] Test role gating: Admin can see all, user sees own only
- [ ] Test RLS: Query as different roles, verify access
- [ ] Test session: Logout → Redirect to login

---

## 10. File Structure

```
/app
  /api
    /auth
      /wallet
        /nonce
          route.ts          -- GET nonce for wallet signing
        /verify
          route.ts          -- POST verify signature & issue JWT
        /logout
          route.ts          -- POST clear wallet session

/context
  auth-context.tsx          -- Updated with dual auth support

/components
  /auth
    login-page.tsx          -- Split into tabs (Email | Wallet)
    wallet-login.tsx        -- Wallet connection UI
    email-login.tsx         -- Email/password form
    
/hooks
  use-auth.ts              -- Updated for dual auth
  use-wallet-auth.ts       -- Wallet-specific logic
  
/lib
  wallet-verification.ts   -- Signature verification
  jwt-handler.ts           -- Custom JWT creation
  
/docs
  dual-auth.md            -- This document
  auth-guide.md           -- User guide (tabs: User, Partner, Integration)
  wallet-setup.md         -- Wallet integration guide
```

---

## 11. Security Considerations

### Email Auth
- ✅ Supabase handles password hashing
- ✅ Email verification required
- ✅ JWT expires in 1 hour
- ✅ HTTP-only cookies

### Wallet Auth
- ✅ Nonce prevents replay attacks
- ✅ Signature verification on backend
- ✅ Custom JWT with wallet claim
- ✅ RLS prevents cross-wallet data access

### Data Protection
- ✅ RLS policies enforce user scoping
- ✅ Admins cannot self-promote
- ✅ Wallet address immutable (after verification)
- ✅ Audit logging recommended

---

## 12. FAQ

**Q: Can a user have both email and wallet auth?**
A: Yes (optional via auth_credentials table). User logs in with either method, same dashboard.

**Q: What if wallet signature verification fails?**
A: Return 401 Unauthorized, ask user to re-sign or switch wallets.

**Q: How do partners log in?**
A: Email/password. Check airpoints_roles.role = 'partner' and partner_id matches.

**Q: Can users earn points while on wallet auth?**
A: Yes, all users (email or wallet) can access earn functions if role='user'.

**Q: Is ZKLogin required?**
A: No, it's optional for future. Wallet auth works immediately.

---

## Next Steps

1. ✅ Review this plan with team
2. ⏳ Run manual SQL scripts in Supabase (provided above)
3. ⏳ Develop backend wallet verification API
4. ⏳ Update frontend with dual auth components
5. ⏳ Test all flows (email, wallet, role-based)
6. ⏳ Deploy to production

---

**Document Status**: READY FOR REVIEW
**Last Updated**: February 2026
**Next Review**: After SQL script execution
