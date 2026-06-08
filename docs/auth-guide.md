# Airpoints Dual Authentication Guide

Complete guide for implementing dual authentication with three user personas: Users (wallet), Partners (email), and Integration requirements.

---

## Table of Contents
1. [User Tab](#user-tab-wallet-authentication)
2. [Partner Tab](#partner-tab-emailpassword-authentication)
3. [Integration Tab](#integration-tab-technical-setup)
4. [UI Sketches](#ui-sketches)
5. [Troubleshooting](#troubleshooting)

---

## USER TAB: Wallet Authentication

### Overview
Users authenticate with blockchain wallets (MetaMask, Sui Wallet, OKX Wallet, etc.) to earn and redeem points. No email required.

### User Journey

```
START
  ↓
[User clicks "Enter as User"]
  ↓
[Wallet selection screen]
  ├─ MetaMask
  ├─ Sui Wallet
  ├─ OKX Wallet
  └─ More...
  ↓
[User selects wallet]
  ↓
[Connecting to wallet...]
  ↓
[Generate random nonce]
  ↓
[Ask user to sign message with wallet]
  ├─ Message: "Airpoints Sign-In\nNonce: abc123xyz..."
  └─ User signs in wallet UI
  ↓
[Send signature to backend for verification]
  ↓
[Backend verifies signature mathematically]
  ↓
[Create/update wallet_users entry]
  ↓
[Issue custom JWT with wallet address]
  ↓
[Redirect to Dashboard]
  ↓
[User sees: Balance, History, Earn, Redeem buttons]
END
```

### What Users Can Do
- ✅ View their balance and tier
- ✅ See transaction history
- ✅ Earn points (test panel, games integration)
- ✅ Redeem points
- ✅ Disconnect wallet (logout)
- ❌ Cannot access admin functions
- ❌ Cannot see other users' data
- ❌ Cannot configure system

### Sign-Up vs. Login
- **First Time**: Wallet automatically creates account
- **Returning**: Sign same message, logs back in
- **No Email Needed**: Wallet address is the identifier

### Security
- Each login requires fresh signature
- Nonce changes each time (prevents replay)
- Backend verifies signature cryptographically
- Cannot forge without private key
- Session times out (1 hour)

### Wallet Selection Behavior

| Wallet | Chain | Status |
|--------|-------|--------|
| MetaMask | Ethereum, Polygon, etc. | ✅ Ready |
| Sui Wallet | Sui Network | ✅ Ready |
| OKX Wallet | Multi-chain | ✅ Ready |
| Magic Link | Non-custodial | ⏳ Optional |
| ZKLogin | Starknet, zkSync | ⏳ Future |

### Example: MetaMask Flow

```
User clicks [MetaMask]
  ↓
MetaMask extension opens
  ↓
Backend generates: nonce = random_hash()
  ↓
Show message to user:
┌──────────────────────────────────────┐
│ AIRPOINTS LOGIN                       │
│                                      │
│ Message to sign:                     │
│ ┌────────────────────────────────┐  │
│ │ Airpoints Sign-In              │  │
│ │ Nonce:                         │  │
│ │ 0x8f4b7c9d2e1a5f3c...         │  │
│ │                                │  │
│ │ [Sign] [Cancel]               │  │
│ └────────────────────────────────┘  │
└──────────────────────────────────────┘
  ↓
User clicks [Sign] in MetaMask
  ↓
MetaMask signs with private key: signature = sign(nonce)
  ↓
Frontend sends to backend:
  {
    wallet_address: "0x1234...",
    signature: "0xabcd...",
    nonce: "0x8f4b...",
    chain: "ethereum"
  }
  ↓
Backend verifies: recovered_address = verify(message, signature)
  ↓
If recovered_address == wallet_address:
  ✅ Signature valid
  → Create JWT with wallet claim
  → Set HTTP-only cookie
  → Redirect to dashboard
Else:
  ❌ Signature invalid
  → Show error "Invalid signature"
  → Ask to try again
```

### User Dashboard
```
┌────────────────────────────────────────────────┐
│ AIRPOINTS DASHBOARD (User)                      │
├────────────────────────────────────────────────┤
│                                                 │
│ Wallet: 0x1234...5678  [Disconnect]           │
│ Role: User                                     │
│                                                 │
├────────────────────────────────────────────────┤
│                                                 │
│ YOUR BALANCE                          TIER     │
│ ┌──────────────────────┐            ┌─────┐   │
│ │                      │            │Gold │   │
│ │   1,500 POINTS       │            └─────┘   │
│ │                      │            Unlocked: │
│ └──────────────────────┘            • 5% bonus │
│                                     • Priority │
│ [Earn]  [Redeem]                                │
│                                                 │
├────────────────────────────────────────────────┤
│ RECENT TRANSACTIONS                            │
│ ┌──────────────────────────────────────────┐  │
│ │ +100 pts | Game: Atlas      | 2h ago    │  │
│ │ +50 pts  | Game: Flipper    | 5h ago    │  │
│ │ -200 pts | Redeem: $25 Gift | 1d ago    │  │
│ └──────────────────────────────────────────┘  │
│                                                 │
└────────────────────────────────────────────────┘
```

---

## PARTNER TAB: Email/Password Authentication

### Overview
Partners (brand affiliates, game developers) log in with email and password to manage their brand's data and configurations.

### Partner Journey

```
START
  ↓
[Partner clicks "Enter as Partner"]
  ↓
[Email/Password form]
  ├─ Email: partner@brand.com
  ├─ Password: ••••••••
  └─ [Sign In]
  ↓
[Supabase validates credentials]
  ↓
[Check airpoints_roles table]
  ├─ Find user_id
  ├─ Check role = 'partner'
  ├─ Get partner_id = 'brand_1'
  └─ Check auth_type = 'email'
  ↓
[Load partner-scoped data]
  ├─ Brand stats (only this brand)
  ├─ User list (only this brand's users)
  ├─ Configuration (only this brand)
  └─ Brand token/API key
  ↓
[Redirect to Partner Dashboard]
  ↓
[Partner sees: Brand Stats, Users, Config]
  ↓
END
```

### What Partners Can Do
- ✅ View their brand statistics
- ✅ Manage brand users (this brand only)
- ✅ See brand configuration
- ✅ Get brand API key
- ✅ View transactions for their brand
- ✅ Download brand reports
- ❌ Cannot see other brands' data (RLS enforced)
- ❌ Cannot access admin functions
- ❌ Cannot see system-wide users

### First-Time Setup
1. **Admin creates partner account** in Supabase:
   ```sql
   -- Create email auth user
   INSERT INTO auth.users (email, password_hash) ...
   
   -- Create role entry
   INSERT INTO airpoints_roles 
   VALUES (user_id, role='partner', auth_type='email', partner_id='brand_1')
   ```

2. **Partner receives email** with temporary password link

3. **Partner logs in** and sets permanent password

4. **Partner accesses** brand dashboard

### Partner Dashboard
```
┌────────────────────────────────────────────────┐
│ AIRPOINTS PARTNER DASHBOARD                     │
├────────────────────────────────────────────────┤
│ Email: partner@brand.com  [Settings] [Logout]  │
│ Brand: My Brand  Role: Partner                 │
├────────────────────────────────────────────────┤
│                                                 │
│ BRAND STATISTICS                                │
│ ┌─────────────┬─────────────┬─────────────┐   │
│ │ Total Users │ Pts Issued  │ Pts Redeemed│   │
│ │   1,250     │   250,000   │  50,000     │   │
│ └─────────────┴─────────────┴─────────────┘   │
│                                                 │
│ BRAND USERS (15 total)                         │
│ ┌────────────────────────────────────────┐    │
│ │ Wallet        │ Balance │ Joined       │    │
│ │ 0x1234...5678 │ 500 pts │ Feb 1, 2026 │    │
│ │ 0xabcd...efgh │ 250 pts │ Jan 28, 2026│    │
│ └────────────────────────────────────────┘    │
│                                                 │
│ BRAND API KEY                                  │
│ ┌────────────────────────────────────────┐    │
│ │ sk_live_xxxxxxxxxxxxxxxxxxxx           │    │
│ │ [Copy]  [Regenerate]                   │    │
│ └────────────────────────────────────────┘    │
│                                                 │
└────────────────────────────────────────────────┘
```

### RLS Enforcement
Partner sees ONLY their brand data due to RLS policy:
```sql
-- Partner can only see users from their brand
SELECT * FROM airpoints_balances 
WHERE partner_id = (
  SELECT partner_id FROM airpoints_roles 
  WHERE user_id = auth.uid()
)
```

---

## INTEGRATION TAB: Technical Setup

### For Game Developers
Games integrate with Airpoints to reward players with points.

#### Integration Flow
```
GAME CLIENT                    AIRPOINTS BACKEND
     ↓                               ↓
User plays game → Earns points
     ↓                               ↓
Game sends: {                   Verify signature
  wallet_address: "0x...",    ←  (security)
  points: 100,                    ↓
  game_id: "atlas",           Check RLS
  signature: "0x..."          ←  (user exists)
}                                 ↓
                             Update balance
                                 ↓
                             Log transaction
                                 ↓
Return: {                         ↓
  success: true,
  new_balance: 1500
}
```

#### Integration Steps

**1. Get API Credentials**
- Partner logs in
- View "Integration" tab
- Copy API key (sk_live_xxx)

**2. Add Airpoints SDK to Game**
```bash
npm install @airpoints/sdk
```

**3. Initialize SDK**
```javascript
import { AirpointsSDK } from '@airpoints/sdk'

const airpoints = new AirpointsSDK({
  apiKey: 'sk_live_...',
  environment: 'production'
})
```

**4. Award Points to Player**
```javascript
async function awardPointsToPlayer(walletAddress, points) {
  try {
    const result = await airpoints.earnPoints({
      wallet_address: walletAddress,
      points: points,
      game_id: 'atlas',
      description: 'Completed Level 5'
    })
    
    console.log('Points awarded:', result.new_balance)
  } catch (error) {
    console.error('Failed to award points:', error)
  }
}
```

#### Available Endpoints

**POST /api/points/earn**
```json
{
  "wallet_address": "0x...",
  "points": 100,
  "game_id": "atlas",
  "description": "Completed dungeon"
}
```

**POST /api/points/redeem**
```json
{
  "wallet_address": "0x...",
  "points": 500,
  "reward_id": "reward_coffee"
}
```

**GET /api/user/:wallet_address/balance**
```json
{
  "wallet_address": "0x...",
  "balance": 1500,
  "tier": "gold"
}
```

#### Security Headers
All integration requests must include:
```
Authorization: Bearer sk_live_xxxxx
Content-Type: application/json
X-Signature: <hmac-sha256-signature>
```

---

## UI Sketches

### Login Page - Split Design

```
┌─────────────────────────────────────────────────┐
│                                                  │
│                   AIRPOINTS                      │
│            MASTER DASHBOARD                      │
│                                                  │
│              [Airpoints Logo]                   │
│                                                  │
├─────────────────────────────────────────────────┤
│                                                  │
│  [USER]  |  [PARTNER]  |  [DEVELOPER]          │
│                                                  │
│ ┌──────────────────────────────────────────┐   │
│ │                                          │   │
│ │  I'M HERE TO EARN POINTS                 │   │
│ │                                          │   │
│ │  [MetaMask]  [Sui Wallet]  [OKX]        │   │
│ │                                          │   │
│ │  [Magic Link]  [WalletConnect]          │   │
│ │                                          │   │
│ │  Don't have a wallet? [Learn More]      │   │
│ │                                          │   │
│ └──────────────────────────────────────────┘   │
│                                                  │
└─────────────────────────────────────────────────┘
```

### Login Page - Partner Tab

```
┌─────────────────────────────────────────────────┐
│  [USER]  |  [PARTNER]  |  [DEVELOPER]          │
│                                                  │
│ ┌──────────────────────────────────────────┐   │
│ │                                          │   │
│ │  PARTNER LOGIN                           │   │
│ │                                          │   │
│ │  Email:                                  │   │
│ │  [____________________________]          │   │
│ │                                          │   │
│ │  Password:                               │   │
│ │  [____________________________]  [👁]     │   │
│ │                                          │   │
│ │  [ ] Remember me                        │   │
│ │                                          │   │
│ │  [Sign In]                               │   │
│ │                                          │   │
│ │  Don't have account? [Sign Up]          │   │
│ │  [Forgot Password?]                      │   │
│ │                                          │   │
│ └──────────────────────────────────────────┘   │
│                                                  │
└─────────────────────────────────────────────────┘
```

### Wallet Connection Modal

```
┌─────────────────────────────────────────────────┐
│           CONNECT YOUR WALLET                    │
├─────────────────────────────────────────────────┤
│                                                  │
│  Choose wallet provider:                         │
│                                                  │
│  ┌────────────────┐  ┌────────────────┐        │
│  │   MetaMask     │  │  Sui Wallet    │        │
│  │   [Connect]    │  │   [Connect]    │        │
│  └────────────────┘  └────────────────┘        │
│                                                  │
│  ┌────────────────┐  ┌────────────────┐        │
│  │  OKX Wallet    │  │  WalletConnect │        │
│  │   [Connect]    │  │   [Connect]    │        │
│  └────────────────┘  └────────────────┘        │
│                                                  │
│  ┌────────────────────────────────────────┐    │
│  │ Connection Status:                     │    │
│  │ • Looking for wallet providers...      │    │
│  └────────────────────────────────────────┘    │
│                                                  │
│           [Cancel]                              │
│                                                  │
└─────────────────────────────────────────────────┘
```

### Signing Request

```
┌─────────────────────────────────────────────────┐
│     WAITING FOR YOUR WALLET SIGNATURE            │
├─────────────────────────────────────────────────┤
│                                                  │
│  A popup should appear in your wallet app.      │
│  If not, make sure MetaMask is unlocked.        │
│                                                  │
│  Message to sign:                               │
│  ┌──────────────────────────────────────────┐  │
│  │ Airpoints Sign-In                        │  │
│  │                                          │  │
│  │ Wallet: 0x1234567890abcdef...           │  │
│  │ Nonce: 0x8f4b7c9d2e1a5f3c...            │  │
│  │ Timestamp: 2026-02-10T15:30:00Z         │  │
│  │                                          │  │
│  │ You will not send any funds.             │  │
│  │ This request will not cost any gas.      │  │
│  └──────────────────────────────────────────┘  │
│                                                  │
│  ⏳ Waiting for signature...                    │
│                                                  │
│           [Cancel]                              │
│                                                  │
└─────────────────────────────────────────────────┘
```

### Success Redirect

```
┌─────────────────────────────────────────────────┐
│        ✅ WELCOME TO AIRPOINTS                   │
├─────────────────────────────────────────────────┤
│                                                  │
│  Wallet Connected Successfully                  │
│  0x1234567890abcdef...                         │
│                                                  │
│  Redirecting to dashboard...                    │
│  [████████████░░░░░░░░░░░░░░░░░░░░░░] 45%      │
│                                                  │
│                                                  │
│  If not redirected in 5 seconds:                │
│  [Go to Dashboard]                              │
│                                                  │
└─────────────────────────────────────────────────┘
```

---

## Troubleshooting

### User Issues

**Q: "Wallet not detected"**
- Make sure wallet extension is installed
- Make sure wallet is unlocked
- Try refreshing page
- Try different wallet provider

**Q: "Signature verification failed"**
- Message must be signed exactly as shown
- Nonce cannot be reused
- Try connecting wallet again
- Check wallet is correct account

**Q: "Cannot see my balance"**
- Wait 30 seconds for blockchain confirmation
- Check wallet address is correct
- Try logging out and back in
- Clear browser cache

### Partner Issues

**Q: "Email not recognized"**
- Check spelling (case-insensitive)
- Verify admin created account
- Check spam folder for setup email
- Request password reset

**Q: "Cannot see other brands' data"**
- This is by design (RLS enforced)
- Contact admin to add multi-brand access
- Each account has one primary brand

**Q: "API key not working"**
- Make sure key starts with `sk_live_` (production)
- Check key hasn't been regenerated
- Verify Authorization header format
- Check X-Signature header is correct

### Integration Issues

**Q: "Invalid API key"**
- Verify key is correct (copy-paste from dashboard)
- Check Authorization header: `Bearer sk_live_xxx`
- Make sure not using test/old key

**Q: "Wallet not found in system"**
- Wallet user must sign in at least once
- Wallet address must match exactly (case-sensitive)
- Check wallet address is on correct chain

**Q: "Rate limited"**
- Max 100 requests/minute per API key
- Max 10,000 points per transaction
- Contact support to increase limits

---

## Support

- **User Help**: support@airpoints.com
- **Partner Support**: partners@airpoints.com
- **Developer Support**: dev@airpoints.com
- **Security Issues**: security@airpoints.com

**Last Updated**: February 2026
**Version**: 1.0 - Ready for Implementation
