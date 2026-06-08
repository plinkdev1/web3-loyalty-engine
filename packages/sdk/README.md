# @airpoints/sdk

Core TypeScript/JavaScript SDK for integrating Airpoints with partner applications. Supports earning, redeeming, and tracking Airpoints across the ecosystem.

## Features

- **TypeScript First**: Full type safety with comprehensive TypeScript definitions
- **Dual-Auth Flexible**: Optional wallet_address parameter for dual-auth flows (email + wallet)
- **React Hooks**: Ready-to-use React hooks for seamless component integration
- **Error Handling**: Robust error handling with custom AirpointsError types
- **Lightweight**: Minimal dependencies, ~15KB gzipped
- **ESM & CJS**: Both ES modules and CommonJS support

## Installation

```bash
npm install @airpoints/sdk
# or
yarn add @airpoints/sdk
# or
pnpm add @airpoints/sdk
```

## Quick Start

### Basic Setup

```typescript
import { AirpointsSDK } from '@airpoints/sdk'

// Initialize the SDK
const airpoints = new AirpointsSDK({
  masterUrl: 'https://airpoints-master.example.com',
  masterApiKey: 'your-api-key',
  projectName: 'atlas', // Your project identifier
})

// Set authentication token (from your auth system)
airpoints.setToken(userToken)
```

### Core Methods

#### Get Balance

```typescript
// Get authenticated user's balance
const balance = await airpoints.getBalance()
console.log(balance.balance, balance.tier, balance.multiplier)

// Get specific wallet's balance (admin or owner only)
const walletBalance = await airpoints.getBalance('0x1234...')
```

#### Earn Points

```typescript
// Earn points for authenticated user
const result = await airpoints.earnPoints(
  100,                    // amount
  'quest',               // type
  'Completed daily quest', // description
  'atlas'                // source app
)
console.log(result.newBalance) // Balance after multiplier applied

// Earn for specific wallet (admin only)
const result = await airpoints.earnPoints(
  100,
  'quest',
  'Quest complete',
  'atlas',
  '0x1234...' // optional wallet
)
```

#### Redeem Points

```typescript
// Redeem authenticated user's points
const result = await airpoints.redeemPoints(
  50,                 // amount
  'item_purchase'    // reason
)
console.log(result.newBalance)

// Redeem from specific wallet (admin or owner)
const result = await airpoints.redeemPoints(50, 'item_purchase', '0x1234...')
```

#### Get History

```typescript
// Get authenticated user's transaction history
const history = await airpoints.getHistory(50, 0, 'earn')
console.log(history.transactions)
console.log(history.total)

// Get specific wallet's history (admin or owner only)
const history = await airpoints.getHistory(50, 0, 'earn', '0x1234...')
```

#### Check Role

```typescript
// Check authenticated user's role
const role = await airpoints.checkRole()
console.log(role.isAdmin, role.canEarn, role.canRedeem)

// Check specific wallet's role (admin or owner)
const role = await airpoints.checkRole('0x1234...')
```

## React Hooks

The SDK provides React hooks for easier integration:

```typescript
import {
  useAirpointsBalance,
  useEarnAirpoints,
  useRedeemAirpoints,
  useAirpointsHistory,
  useAirpointsRole,
} from '@airpoints/sdk/react'

// In your React component
function MyComponent() {
  const { balance, loading, error, refetch } = useAirpointsBalance(airpoints)

  const { earn, loading: earnLoading } = useEarnAirpoints(airpoints)

  const { redeem, loading: redeemLoading } = useRedeemAirpoints(airpoints)

  const { transactions, total } = useAirpointsHistory(airpoints, {
    limit: 50,
    walletAddress: '0x1234...', // optional
  })

  const { role } = useAirpointsRole(airpoints)

  return (
    <div>
      <p>Balance: {balance?.balance}</p>
      <p>Tier: {balance?.tier}</p>
      <p>Multiplier: {balance?.multiplier}x</p>

      <button onClick={() => earn(100, 'quest', 'Daily', 'atlas')} disabled={earnLoading}>
        Earn 100
      </button>

      <button onClick={() => redeem(50, 'item_purchase')} disabled={redeemLoading}>
        Redeem 50
      </button>
    </div>
  )
}
```

## Authentication & Authorization

### Tokens

All methods require a Bearer token from your authentication system. The token identifies the user and enables role-based access control.

```typescript
airpoints.setToken(bearerToken)
```

### Optional Wallet Address Parameter

All core methods support an optional `walletAddress` parameter for flexible dual-auth flows:

- **No wallet_address**: Operations on authenticated user's wallet
- **wallet_address provided**: Operations on specified wallet (requires admin role or wallet ownership)

Example dual-auth flow:

```typescript
// Email user links their wallet
const user = { email: 'user@example.com', wallet: '0x1234...' }

// Earn for this wallet
await airpoints.earnPoints(100, 'quest', 'Daily', 'atlas', user.wallet)

// Later, operate on the wallet directly
const balance = await airpoints.getBalance(user.wallet)
```

## Error Handling

```typescript
import { isAirpointsError } from '@airpoints/sdk'

try {
  await airpoints.earnPoints(100, 'quest', 'Daily', 'atlas')
} catch (error) {
  if (isAirpointsError(error)) {
    console.error(`${error.code} (${error.status}): ${error.message}`)
  }
}
```

## Types

Full TypeScript support with comprehensive types:

```typescript
import {
  Balance,
  Transaction,
  TransactionResponse,
  UserRole,
  HistoryResponse,
  AirpointsError,
  AirpointsConfig,
} from '@airpoints/sdk'
```

## Configuration

```typescript
interface AirpointsConfig {
  masterUrl: string      // Master server URL
  masterApiKey: string   // API key for authentication
  projectName: string    // Your project identifier (atlas, flipper, etc.)
  supabaseUrl?: string   // Optional: Supabase project URL
  supabaseAnonKey?: string // Optional: Supabase anonymous key
}
```

## Master Server Requirements

The SDK expects the master server to implement these endpoints:

- `GET /api/airpoints/balance?wallet_address=...`
- `POST /api/airpoints/earn`
- `POST /api/airpoints/redeem`
- `GET /api/airpoints/history?wallet_address=...`
- `GET /api/airpoints/role?wallet_address=...`

All endpoints require Bearer token authentication and support optional wallet_address parameter.

## Examples

### Example 1: Earn Points on Quest Completion

```typescript
async function completeQuest(questId: string) {
  try {
    const result = await airpoints.earnPoints(
      50,
      'quest',
      `Completed quest ${questId}`,
      'atlas'
    )
    
    console.log(`Earned! New balance: ${result.newBalance}`)
    // Update UI with new balance
  } catch (error) {
    console.error('Failed to earn points:', error)
  }
}
```

### Example 2: Redeem for Item

```typescript
async function purchaseItem(itemId: string, cost: number) {
  try {
    const { balance } = await airpoints.getBalance()
    
    if (balance < cost) {
      throw new Error('Insufficient balance')
    }
    
    const result = await airpoints.redeemPoints(cost, `item_${itemId}`)
    console.log(`Purchase successful! Remaining: ${result.newBalance}`)
  } catch (error) {
    console.error('Purchase failed:', error)
  }
}
```

### Example 3: React Component with Hooks

```typescript
function AirpointsWidget({ sdk }) {
  const { balance, loading: balanceLoading, refetch } = useAirpointsBalance(sdk, {
    refreshInterval: 30000, // Auto-refresh every 30 seconds
  })

  const { earn, loading: earnLoading, error: earnError } = useEarnAirpoints(sdk)

  const handleEarnClick = async () => {
    try {
      await earn(100, 'interaction', 'User clicked button', 'atlas')
      await refetch()
    } catch (error) {
      console.error('Failed to earn:', error)
    }
  }

  return (
    <div>
      {balanceLoading ? (
        <p>Loading...</p>
      ) : (
        <>
          <h2>Balance: {balance?.balance}</h2>
          <p>Tier: {balance?.tier} ({balance?.multiplier}x)</p>
        </>
      )}

      <button onClick={handleEarnClick} disabled={earnLoading}>
        {earnLoading ? 'Earning...' : 'Earn Points'}
      </button>

      {earnError && <p style={{ color: 'red' }}>{earnError.message}</p>}
    </div>
  )
}
```

## Publishing to NPM

```bash
# Build the SDK
npm run build

# Run tests (if added)
npm run test

# Publish (requires npm account)
npm publish
```

## License

MIT

## Support

For issues and questions:
- GitHub: https://github.com/airpoints/sdk/issues
- Email: support@airpoints.io
