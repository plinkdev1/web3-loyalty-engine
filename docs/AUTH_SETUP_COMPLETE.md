# Airpoints Master Dashboard - Complete Authentication Setup

## Overview

The Airpoints Master Dashboard implements a comprehensive dual + multi-chain authentication system supporting:

- **Email/Password** (Supabase Auth) → Admin & Partner roles
- **Sui Wallet** (Mysten DappKit) → Partner & User roles  
- **ZK Login** (Sui ZKLogin) → User role
- **Reown/WalletConnect** (Multi-chain adapter) → Any wallet support (Ethereum, Solana, Aptos, etc.)

## Environment Setup

### Step 1: Set Admin Email Configuration

In your Vercel project settings, add these environment variables:

```env
# Admin emails that get automatic admin role access
NEXT_PUBLIC_ADMIN_EMAIL=your-email@yourcompany.com
NEXT_PUBLIC_ADMIN_EMAIL_2=admin@treezures.io

# Sui Network configuration
NEXT_PUBLIC_SUI_NETWORK=testnet  # or mainnet, devnet

# WalletConnect / Reown configuration  
NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=your-walletconnect-project-id
```

Get your WalletConnect Project ID from: https://cloud.reown.com

### Step 2: Database Schema Verification

Verify these columns exist in Supabase:

```sql
-- Check airpoints_roles table
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name='airpoints_roles';

-- Should include:
-- - user_id (uuid)
-- - wallet_address (varchar)
-- - role (text: admin, partner, user)
-- - auth_type (text: email, wallet, zklogin) ✅ CRITICAL
-- - partner_id (uuid, nullable)

-- Add auth_type if missing:
ALTER TABLE airpoints_roles 
ADD COLUMN auth_type TEXT DEFAULT 'email' 
CHECK (auth_type IN ('email', 'wallet', 'zklogin'));
```

### Step 3: Install Dependencies

After updating package.json with Sui/Reown packages:

```bash
pnpm install
# or npm install
```

Key packages added:
- `@mysten/dapp-kit` - Sui DappKit for wallet connections
- `@mysten/sui.js` - Sui SDK
- `@mysten/zklogin` - ZK Login support
- `@reown/appkit` - WalletConnect v2 AppKit
- `@reown/appkit-adapter-sui` - Reown Sui adapter

## Authentication Flows

### 1. Email Authentication (Admin/Partner)

**Flow:**
1. User enters email + password
2. Supabase authenticates
3. Auth context fetches user role from `airpoints_roles`
4. If role not found AND email is privileged → auto-create admin role
5. Dashboard loads with role-based tabs

**Code:**
```tsx
const { error } = await supabase.auth.signInWithPassword({ email, password })
if (!error) router.push('/')
```

**Policy Enforcement:**
- `Admin`: email only (enforced at DB level)
- `Partner`: email + wallet allowed
- `User`: cannot use email (wallet only)

### 2. Sui Wallet Authentication (Partner/User)

**Flow:**
1. User clicks "Connect Sui Wallet"
2. DappKit opens wallet selector
3. User approves connection
4. Frontend gets wallet address from DappKit
5. Creates sign message: `{timestamp, nonce, message}`
6. Wallet signs message (via `signPersonalMessage`)
7. Frontend sends to `/api/auth/sui/verify`
8. Backend verifies signature, creates/updates user role
9. Auth context sets `authType: 'wallet'` and fetches role

**Code:**
```tsx
import { useSignPersonalMessage, useCurrentAccount } from '@mysten/dapp-kit'

const { mutate: signMessage } = useSignPersonalMessage()
const account = useCurrentAccount()

const handleSign = () => {
  signMessage(
    { message: messageBytes },
    {
      onSuccess: (result) => {
        // Send result.signature to /api/auth/sui/verify
      },
    },
  )
}
```

### 3. ZK Login (User)

**Flow:**
1. User clicks "ZK Login" button
2. Redirects to Sui ZKLogin provider (Google, Facebook, Twitch)
3. User authenticates with provider
4. Receives ephemeral wallet + proof
5. Backend verifies ZK proof
6. Creates user role with `auth_type: 'zklogin'`
7. No seed phrase needed - fully ephemeral

**Note:** ZK Login implementation requires Sui zklogin SDK integration (ready in codebase, needs provider setup)

## Role-Based Access Control (RBAC)

### Policy Matrix

| Role | Email | Wallet | ZKLogin | Admin Panel | Features |
|------|-------|--------|---------|-------------|----------|
| Admin | ✅ Required | ❌ | ❌ | ✅ Full Access | All |
| Partner | ✅ Allowed | ✅ Allowed | ❌ | ✅ Limited | Their brand data |
| User | ❌ | ✅ Allowed | ✅ Allowed | ❌ | Stats, redeem, transfer |

### Enforcing Policies

Use the auth context hooks:

```tsx
import { 
  useIsAdmin, 
  useIsPartner, 
  useCanAccess,
  useRequireRoleAndAuthType 
} from '@/context/auth-context'

// Simple role check
const isAdmin = useIsAdmin()

// Combined role + auth type check
const canAccessAdminPanel = useRequireRoleAndAuthType('admin', ['email'])

// Policy-based action
const canTransferPoints = useCanAccess('user')
```

### Policy Enforcement Utility

```tsx
import { 
  enforceAuthPolicy, 
  AUTH_POLICIES,
  validateAuthContext 
} from '@/lib/auth-policies'

// Check if current auth is allowed
const { allowed, reason } = enforceAuthPolicy(userRole, authType)
if (!allowed) {
  throw new Error(`Auth not allowed: ${reason}`)
}

// Validate complete auth context
const validation = validateAuthContext({ 
  role: userRole, 
  authType, 
  email, 
  walletAddress 
})
if (!validation.valid) {
  console.error(validation.errors)
}
```

## File Structure

```
/app
  /api
    /auth
      /sui/verify         → Sui signature verification
      /email              → Email auth endpoints
      /zklogin/callback   → ZKLogin JWT handler
    /audit/log           → Audit logging endpoint

/components
  /login-page.tsx        → Main login with tabs
  /sui-wallet-connect.tsx → Sui DappKit UI

/config
  /sui-config.ts         → Sui network configuration
  /wallet-connect.ts     → Reown AppKit setup

/context
  /auth-context.tsx      → Unified auth state management

/lib
  /sui-wallet-auth.ts    → Sui signature verification
  /auth-policies.ts      → RBAC policy enforcement
  /audit-logging.ts      → Audit log utilities
  /rate-limiting.ts      → Rate limit enforcement

/providers
  /sui-provider.tsx      → Sui DappKit provider
  /reown-appkit-provider.tsx → WalletConnect provider
```

## Testing

### Test Email Flow
1. Set `NEXT_PUBLIC_ADMIN_EMAIL` to your email
2. Sign up with that email
3. Verify admin role created in database
4. Dashboard should show admin tabs

### Test Sui Wallet Flow
1. Install Sui Wallet browser extension
2. Create testnet wallet
3. Click "Connect Sui Wallet" tab
4. Approve connection
5. Verify wallet_users table created
6. Verify airpoints_roles created with `auth_type: 'wallet'`

### Test ZKLogin Flow
1. Click "ZK Login" button
2. Choose provider (Google, Facebook, Twitch)
3. Complete authentication
4. Verify ephemeral wallet created
5. Verify role created with `auth_type: 'zklogin'`

## Security Considerations

1. **Email Auth**: Supabase handles password hashing, JWTs, sessions
2. **Wallet Auth**: Signature verification prevents account takeover
3. **ZKLogin**: Ephemeral wallets, no seed phrase exposed
4. **Rate Limiting**: 10 failed login attempts per 15 minutes
5. **Audit Logging**: All auth events logged with IP/user agent
6. **Admin 2FA**: Enforced for admin email accounts (see 2FA docs)

## Troubleshooting

### Admin tabs not showing
- Check `NEXT_PUBLIC_ADMIN_EMAIL` is set correctly
- Verify email matches exactly (case-insensitive)
- Check airpoints_roles table for role record
- Check browser console for `[v0]` debug logs

### Wallet connection fails
- Ensure wallet browser extension installed
- Check `NEXT_PUBLIC_SUI_NETWORK` matches wallet network
- Verify WalletConnect Project ID is set

### Signature verification fails
- Ensure message format matches exactly
- Check timestamp hasn't expired (message must be recent)
- Verify wallet address format (0x prefix)

## Next Steps

1. ✅ Set environment variables
2. ✅ Install dependencies  
3. ✅ Test email authentication
4. ✅ Test Sui wallet connection
5. Add Dynamic.xyz or Privy.io adapters (optional, for more providers)
6. Implement ZKLogin with actual provider
7. Deploy to production
