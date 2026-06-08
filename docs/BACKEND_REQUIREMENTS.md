# Airpoints Master Dashboard - Backend Requirements

**Frontend Status:** ✅ 100% Complete  
**Backend Status:** 🔜 Ready for Implementation  
**Last Updated:** February 2026  

---

## Executive Summary

The **Airpoints Master Dashboard** frontend is complete and fully functional with mock data. This document specifies exactly what backend infrastructure is needed to replace the mock data with real operations.

**Good News:** The frontend requires **ZERO CHANGES** when backend is ready. Just update environment variables!

---

## Backend Stack Recommendation

```
Frontend: Next.js 16 (App Router)
├─ Connects to ↓
Backend: Supabase + Edge Functions
├─ Database: PostgreSQL (Supabase)
├─ Real-time: Supabase Realtime
├─ Auth: Supabase Auth (JWT)
└─ Functions: TypeScript Edge Functions
```

### Why This Stack?

- ✅ **Zero-Config Frontend**: Works with Next.js
- ✅ **Serverless**: No servers to manage
- ✅ **Real-time**: Built-in WebSocket support
- ✅ **Type-Safe**: Full TypeScript support
- ✅ **Developer Friendly**: Great documentation

---

## Database Schema

### Core Tables

#### 1. `airpoints_users`

Master user table for tracking wallet ownership.

```sql
CREATE TABLE airpoints_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address TEXT UNIQUE NOT NULL,
  current_balance BIGINT DEFAULT 0,
  lifetime_earned BIGINT DEFAULT 0,
  current_tier TEXT DEFAULT 'Bronze',
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  last_earn_date TIMESTAMP,
  last_redeem_date TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_airpoints_users_wallet ON airpoints_users(wallet_address);
CREATE INDEX idx_airpoints_users_balance ON airpoints_users(current_balance);
```

**Columns:**
- `wallet_address`: Ethereum address (0x...)
- `current_balance`: Current Airpoints balance
- `lifetime_earned`: Total points ever earned
- `current_tier`: Bronze/Silver/Gold/Platinum
- `created_at`: Account creation timestamp
- `updated_at`: Last modified timestamp
- `last_earn_date`: When points were last earned
- `last_redeem_date`: When points were last redeemed

---

#### 2. `airpoints_transactions`

Transaction history for all earn/redeem/transfer operations.

```sql
CREATE TABLE airpoints_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address TEXT NOT NULL REFERENCES airpoints_users(wallet_address),
  action_type TEXT NOT NULL, -- 'earn', 'redeem', 'transfer', 'admin'
  amount BIGINT NOT NULL,
  reason TEXT,
  source_app TEXT, -- 'atlas', 'flipper', etc.
  earn_type TEXT, -- 'earn_subscription', 'earn_purchase', etc.
  balance_before BIGINT,
  balance_after BIGINT,
  tier_before TEXT,
  tier_after TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  metadata JSONB DEFAULT '{}'
);

-- Indexes
CREATE INDEX idx_transactions_wallet ON airpoints_transactions(wallet_address);
CREATE INDEX idx_transactions_created ON airpoints_transactions(created_at DESC);
CREATE INDEX idx_transactions_action ON airpoints_transactions(action_type);
CREATE INDEX idx_transactions_source ON airpoints_transactions(source_app);
```

**Columns:**
- `wallet_address`: User wallet
- `action_type`: earn/redeem/transfer/admin
- `amount`: Points amount (can be negative for redeem)
- `reason`: Why the action happened
- `source_app`: Which slave app triggered it
- `earn_type`: Type of earn (subscription, purchase, etc.)
- `balance_before/after`: State before and after
- `tier_before/after`: Tier progression
- `metadata`: Extra JSON data

---

#### 3. `slave_balances`

Per-app balance snapshots for the slave apps table.

```sql
CREATE TABLE slave_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address TEXT NOT NULL REFERENCES airpoints_users(wallet_address),
  slave_app TEXT NOT NULL, -- 'atlas', 'flipper', 'treezures', etc.
  balance BIGINT DEFAULT 0,
  tier TEXT DEFAULT 'Bronze',
  last_earned_date TIMESTAMP,
  last_earned_amount BIGINT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Composite index for wallet + app combo
CREATE UNIQUE INDEX idx_slave_balance_unique ON slave_balances(wallet_address, slave_app);
CREATE INDEX idx_slave_balance_app ON slave_balances(slave_app);
```

**Columns:**
- `wallet_address`: User wallet
- `slave_app`: App name (atlas, flipper, treezures, dust, orya, dx_arena, monkey_bowls, nut_cracker, clutch)
- `balance`: Points on this app
- `tier`: Tier on this app
- `last_earned_date`: Last earn timestamp
- `last_earned_amount`: Points earned in last transaction

---

#### 4. `tier_thresholds` (Reference)

Configuration for tier requirements.

```sql
CREATE TABLE tier_thresholds (
  tier TEXT PRIMARY KEY,
  min_points BIGINT NOT NULL,
  multiplier DECIMAL(3,2) DEFAULT 1.0,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Insert tier data
INSERT INTO tier_thresholds (tier, min_points, multiplier) VALUES
  ('Bronze', 0, 1.0),
  ('Silver', 1000, 1.1),
  ('Gold', 5000, 1.2),
  ('Platinum', 10000, 1.5);
```

---

### Row Level Security (RLS)

Enable RLS on sensitive tables:

```sql
-- Enable RLS
ALTER TABLE airpoints_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE airpoints_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE slave_balances ENABLE ROW LEVEL SECURITY;

-- Allow anonymous read access for dashboard
CREATE POLICY "Allow anonymous read" ON airpoints_users
  FOR SELECT
  USING (auth.role() = 'anon');

-- Only admins can update
CREATE POLICY "Admin only updates" ON airpoints_users
  FOR UPDATE
  USING (auth.jwt() ->> 'email' = 'admin@example.com');
```

---

## Edge Functions (Serverless Backend)

### Edge Function 1: `get-airpoints-balance`

**Endpoint:** `POST /functions/v1/get-airpoints-balance`

**Purpose:** Get current balance for a wallet

**Request:**
```json
{
  "wallet_address": "0x1234567890abcdef1234567890abcdef12345678"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "wallet_address": "0x1234567890abcdef1234567890abcdef12345678",
    "balance": 2850,
    "tier": "Silver",
    "last_earned": "2024-02-08 14:32",
    "lifetime_earned": 5340
  }
}
```

**Implementation Notes:**
- Query `airpoints_users` table
- Calculate tier based on balance
- Return current state

---

### Edge Function 2: `get-airpoints-history`

**Endpoint:** `POST /functions/v1/get-airpoints-history`

**Purpose:** Get transaction history for a wallet

**Request:**
```json
{
  "wallet_address": "0x1234567890abcdef1234567890abcdef12345678",
  "limit": 20
}
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "wallet_address": "0x...",
      "action_type": "earn",
      "amount": 250,
      "reason": "Purchase",
      "timestamp": "2024-02-08T14:32:00Z",
      "source": "atlas"
    }
  ]
}
```

**Implementation:**
- Query `airpoints_transactions` table
- Filter by wallet
- Order by created_at DESC
- Limit to N records

---

### Edge Function 3: `earn-airpoints`

**Endpoint:** `POST /functions/v1/earn-airpoints`

**Purpose:** Add points to a wallet (from any slave app)

**Request:**
```json
{
  "wallet_address": "0x1234567890abcdef1234567890abcdef12345678",
  "amount": 100,
  "earn_type": "earn_subscription",
  "description": "Purchase on Atlas"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "new_balance": 2950,
    "tier": "Silver",
    "tier_changed": false,
    "points_multiplier": 1.1
  }
}
```

**Implementation:**
1. Validate wallet_address format
2. Validate amount > 0
3. Get/create user in airpoints_users
4. Calculate tier multiplier from tier_thresholds
5. Add points: `balance += amount * multiplier`
6. Record transaction in airpoints_transactions
7. Update tier if applicable
8. Update slave_balances for source app
9. Return new balance and tier

**Validation:**
- Wallet must be valid Ethereum address
- Amount must be positive integer
- earn_type must be valid

---

### Edge Function 4: `redeem-airpoints`

**Endpoint:** `POST /functions/v1/redeem-airpoints`

**Purpose:** Subtract points from a wallet

**Request:**
```json
{
  "wallet_address": "0x1234567890abcdef1234567890abcdef12345678",
  "amount": 50,
  "reason": "Cashback withdrawal"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "new_balance": 2800,
    "tier": "Silver",
    "tier_changed": false
  }
}
```

**Implementation:**
1. Validate wallet_address
2. Validate amount > 0
3. Check user has sufficient balance
4. Subtract points: `balance -= amount`
5. Record transaction (action_type: 'redeem')
6. Update tier if applicable
7. Return new balance

**Validation:**
- Wallet must exist and have balance >= amount
- Amount must be positive integer

---

### Edge Function 5: `get-slave-stats`

**Endpoint:** `POST /functions/v1/get-slave-stats`

**Purpose:** Get aggregate stats for per-app dashboard

**Request:**
```json
{
  "wallet_address": "0x1234567890abcdef1234567890abcdef12345678"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "atlas": {
      "balance": 2850,
      "tier": "Silver",
      "last_earned": "2024-02-08"
    },
    "flipper": {
      "balance": 1500,
      "tier": "Bronze",
      "last_earned": "2024-02-07"
    }
    // ... etc for all 9 apps
  }
}
```

**Implementation:**
- Query slave_balances table
- Group by app
- Return balance and tier for each

---

### Edge Function 6: `get-dashboard-summary`

**Endpoint:** `GET /functions/v1/get-dashboard-summary`

**Purpose:** Get global dashboard summary (all users aggregated)

**Response:**
```json
{
  "success": true,
  "data": {
    "total_users": 1250,
    "total_balance": 3500000,
    "recent_transactions": [...],
    "top_earners": [...],
    "tier_distribution": {
      "Bronze": 850,
      "Silver": 300,
      "Gold": 80,
      "Platinum": 20
    }
  }
}
```

---

## API Routes (Next.js App Router)

Optional: Use Next.js Route Handlers for middleware/caching:

```typescript
// app/api/airpoints/balance/route.ts
import { airpointsMasterClient } from '@/lib/airpoints-client'

export async function POST(req: Request) {
  const { wallet_address } = await req.json()
  
  // Validate
  if (!wallet_address.match(/^0x[a-fA-F0-9]{40}$/)) {
    return Response.json({ error: 'Invalid wallet' }, { status: 400 })
  }
  
  // Call Edge Function
  const response = await airpointsMasterClient.getBalance(wallet_address)
  return Response.json(response)
}
```

---

## Implementation Checklist

### Phase 1: Database Setup

- [ ] Create PostgreSQL database on Supabase
- [ ] Create `airpoints_users` table
- [ ] Create `airpoints_transactions` table
- [ ] Create `slave_balances` table
- [ ] Create `tier_thresholds` reference table
- [ ] Add indexes for performance
- [ ] Configure RLS policies
- [ ] Test queries

### Phase 2: Edge Functions

- [ ] Create `get-airpoints-balance` function
- [ ] Create `get-airpoints-history` function
- [ ] Create `earn-airpoints` function
- [ ] Create `redeem-airpoints` function
- [ ] Create `get-slave-stats` function
- [ ] Create `get-dashboard-summary` function
- [ ] Add error handling to all functions
- [ ] Add request validation
- [ ] Test with Postman/curl

### Phase 3: Integration Testing

- [ ] Connect frontend to Supabase
- [ ] Test login flow
- [ ] Test earn operation end-to-end
- [ ] Test redeem operation end-to-end
- [ ] Test balance query
- [ ] Test history display
- [ ] Test slave stats table
- [ ] Test theme toggle
- [ ] Test admin logout

### Phase 4: Deployment

- [ ] Deploy to Vercel production
- [ ] Set environment variables
- [ ] Test in production
- [ ] Monitor error logs
- [ ] Set up alerts

---

## Environment Variables

### Frontend (.env.local or Vercel)

```bash
# Required for backend integration
NEXT_PUBLIC_AIRPOINTS_MASTER_URL=https://your-project.supabase.co
NEXT_PUBLIC_AIRPOINTS_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Optional
NEXT_PUBLIC_ADMIN_PASSWORD=your_secure_password
```

---

## Performance Considerations

### Database Optimization

- **Indexes**: On wallet_address, created_at, action_type
- **Partitioning**: Consider partitioning transactions by month if > 1M records
- **Read Replicas**: Use for analytics queries
- **Caching**: Cache balance queries with 5-10s TTL

### Edge Function Optimization

- **Rate Limiting**: 100 requests/minute per IP
- **Timeouts**: 30 second max execution
- **Memory**: 128MB limit per function
- **Cold Starts**: <500ms with Supabase

### Frontend Optimization

- **Query Caching**: Use SWR with 10s revalidation
- **Pagination**: Load transactions 20 at a time
- **Lazy Loading**: Load slave apps on scroll
- **Compression**: Use Gzip compression

---

## Security Checklist

- [ ] RLS enabled on all tables
- [ ] JWT validation on all Edge Functions
- [ ] Input validation on all endpoints
- [ ] Rate limiting configured
- [ ] SQL injection prevention (use parameterized queries)
- [ ] CORS configured correctly
- [ ] Sensitive data in .env files only
- [ ] HTTPS enforced in production
- [ ] Admin password changed from default
- [ ] Audit logging enabled

---

## Monitoring & Logging

### Supabase Monitoring

- Monitor Edge Function executions
- Check database query performance
- Monitor for RLS policy violations
- Alert on API errors

### Vercel Monitoring

- Monitor frontend errors
- Check deployment logs
- Monitor response times
- Alert on production issues

---

## Support & Resources

- **Supabase Docs**: https://supabase.com/docs
- **Supabase Edge Functions**: https://supabase.com/docs/guides/functions
- **PostgreSQL**: https://www.postgresql.org/docs
- **Vercel Docs**: https://vercel.com/docs

---

## Questions?

1. Check Supabase documentation
2. Review this backend requirements doc
3. Check `/lib/airpoints-client.ts` for frontend API expectations
4. Create GitHub issue for clarifications

---

**Backend + Frontend = Complete Airpoints Master System!**
