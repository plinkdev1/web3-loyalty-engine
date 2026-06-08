# Airpoints SDK - Usage Examples

## Basic Setup

```typescript
import { AirpointsSDK } from '@airpoints/sdk'

const sdk = new AirpointsSDK({
  masterUrl: process.env.AIRPOINTS_MASTER_URL || 'https://master.airpoints.io',
  masterApiKey: process.env.AIRPOINTS_API_KEY || '',
  projectName: 'atlas', // or 'flipper', etc.
})

// Set auth token (from your auth system)
const token = await getAuthToken() // Your auth method
sdk.setToken(token)
```

## Example 1: Get User Balance (Single Auth)

```typescript
// Simple case: no wallet_address parameter
// Uses authenticated user's wallet from session
const balance = await sdk.getBalance()

console.log(`Balance: ${balance.balance}`)
console.log(`Tier: ${balance.tier}`)
console.log(`Multiplier: ${balance.multiplier}x`)
console.log(`Lifetime Earned: ${balance.lifetimeEarned}`)
```

## Example 2: Get Balance for Specific Wallet (Dual Auth / Admin)

```typescript
// Admin or partner checking another wallet's balance
// Pass wallet_address parameter - authorization checked server-side
const walletAddress = '0x1234567890abcdef1234567890abcdef12345678'
const balance = await sdk.getBalance(walletAddress)

// Endpoint verifies:
// - Caller is admin, OR
// - Caller owns this wallet
// If neither: throws 403 Forbidden
```

## Example 3: Earn Points (User)

```typescript
// User earns points through their account
// Multiplier automatically applied based on subscription tier
const result = await sdk.earnPoints(
  100,              // basePoints
  'quest',          // type
  'Completed daily quest',  // description
  'atlas'           // sourceApp
)

console.log(`Earned: ${result.newBalance - result.balance}`)
console.log(`New Balance: ${result.newBalance}`)
// If tier is Pro (1.25x): earned 125 points
```

## Example 4: Earn Points for Another Wallet (Admin/Partner)

```typescript
// Partner/admin earning points on behalf of another user
// Example: Refer-a-friend bonus or admin adjustment
const targetWallet = '0xabcdef1234567890abcdef1234567890abcdef12'

const result = await sdk.earnPoints(
  50,                           // basePoints
  'referral_bonus',             // type
  'Referred user bonus',        // description
  'atlas',                      // sourceApp
  targetWallet                  // walletAddress (optional)
)

// Server verifies caller is admin before allowing
// Transaction records: base_points=50, multiplier_applied=1.25, amount=62.5
```

## Example 5: Redeem Points

```typescript
// User redeems points
const result = await sdk.redeemPoints(
  100,                    // points to redeem
  'item_purchase'         // reason
)

console.log(`Redeemed: ${result.newBalance}`)

// Throws error if insufficient balance
// Server validates: balance >= amount before deducting
```

## Example 6: Get Transaction History

```typescript
// Fetch user's own transaction history
const history = await sdk.getHistory(
  50,      // limit (default)
  0,       // offset (default)
  'earn'   // filter by action_type (optional)
)

history.transactions.forEach(tx => {
  console.log(`${tx.action_type}: ${tx.amount} on ${tx.created_at}`)
})

console.log(`Total transactions: ${history.total}`)
```

## Example 7: Get History for Specific Wallet (Admin)

```typescript
// Admin viewing another user's transaction history
const targetWallet = '0x...'
const history = await sdk.getHistory(
  100,           // limit
  0,             // offset
  'redeem',      // filter by action_type
  targetWallet   // walletAddress (optional)
)

// Server validates admin access before returning
```

## Example 8: Check User Role/Permissions

```typescript
// Check authenticated user's role
const role = await sdk.checkRole()

if (role.isAdmin) {
  console.log('User is admin')
}

console.log(`Can earn: ${role.canEarn}`)
console.log(`Can redeem: ${role.canRedeem}`)
```

## Example 9: Check Role for Another Wallet

```typescript
// Admin checking permissions for another wallet
const targetWallet = '0x...'
const role = await sdk.checkRole(targetWallet)

// Server validates caller has permission to check
```

## React Component Example

```typescript
import { useAirpointsBalance, useEarnAirpoints } from '@airpoints/sdk/react'

export function UserPoints() {
  const sdk = useAirpointsSDK() // Your hook to get SDK instance
  const { balance, loading, error, refetch } = useAirpointsBalance(sdk)
  const { earn, loading: earning } = useEarnAirpoints(sdk)

  if (loading) return <div>Loading...</div>
  if (error) return <div>Error: {error.message}</div>

  const handleEarnPoints = async () => {
    try {
      const result = await earn(100, 'quest', 'Completed quest', 'atlas')
      await refetch()
      console.log(`New balance: ${result.newBalance}`)
    } catch (err) {
      console.error('Failed to earn points:', err)
    }
  }

  return (
    <div>
      <p>Balance: {balance?.balance}</p>
      <p>Tier: {balance?.tier} ({balance?.multiplier}x)</p>
      <button onClick={handleEarnPoints} disabled={earning}>
        {earning ? 'Earning...' : 'Earn 100 Points'}
      </button>
    </div>
  )
}
```

## Dual-Auth Flow Example

```typescript
// User initially authenticates with email
const emailUser = await loginWithEmail(email, password)
sdk.setToken(emailUser.token)

// User links wallet later
const wallet = await connectWallet()

// Now can earn points:
// - Via email (no wallet_address param): uses linked wallet
// - Via explicit wallet_address param: works with that wallet

const balance1 = await sdk.getBalance()              // Uses linked wallet
const balance2 = await sdk.getBalance(wallet)        // Explicit wallet
```

## Error Handling

```typescript
import { AirpointsError } from '@airpoints/sdk'

try {
  await sdk.earnPoints(100, 'quest', 'test', 'atlas')
} catch (err) {
  if (err instanceof AirpointsError) {
    console.log(`Error Code: ${err.code}`)
    console.log(`Message: ${err.message}`)
    console.log(`Status: ${err.status}`)

    switch (err.code) {
      case 'NOT_AUTHENTICATED':
        // User needs to log in
        break
      case 'INSUFFICIENT_BALANCE':
        // Not enough points to redeem
        break
      case 'FORBIDDEN':
        // User not authorized to access that wallet
        break
      case 'WALLET_NOT_FOUND':
        // Wallet not found or not linked
        break
    }
  }
}
```

## Partner Integration (Multi-User Operations)

```typescript
// Partner admin account
const partnerSdk = new AirpointsSDK({
  masterUrl: process.env.AIRPOINTS_MASTER_URL,
  masterApiKey: process.env.PARTNER_API_KEY,
  projectName: 'partner-app',
})

// Get admin token
const adminToken = await getPartnerAdminToken()
partnerSdk.setToken(adminToken)

// Bulk earn points for referred users
const referredUsers = [
  '0x1111111111111111111111111111111111111111',
  '0x2222222222222222222222222222222222222222',
  '0x3333333333333333333333333333333333333333',
]

for (const wallet of referredUsers) {
  try {
    await partnerSdk.earnPoints(
      50,
      'referral_bonus',
      'Referred user completed signup',
      'partner-app',
      wallet  // Admin can earn for any wallet
    )
    console.log(`✓ Earned 50 points for ${wallet}`)
  } catch (err) {
    console.error(`✗ Failed for ${wallet}:`, err.message)
  }
}
```

## Type Safety

```typescript
import { Balance, TransactionResponse, HistoryResponse, UserRole } from '@airpoints/sdk'

// All SDK methods are fully typed
const balance: Balance = await sdk.getBalance()
const earnResult: TransactionResponse = await sdk.earnPoints(...)
const history: HistoryResponse = await sdk.getHistory()
const role: UserRole = await sdk.checkRole()

// TypeScript ensures type safety
console.log(balance.multiplier * 2)  // ✓ OK
console.log(balance.error)           // ✗ Property 'error' does not exist
```
