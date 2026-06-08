# Airpoints Backend Testing Guide

Complete guide to test the Supabase database and Edge Functions.

---

## Phase 1: Database Setup & Sample Data

### Step 1: Execute SQL Table Creation

1. Open Supabase → **SQL Editor**
2. Create new query
3. Copy **entire content** of `/docs/sql-01-create-all-tables.sql`
4. Paste into SQL Editor
5. Click **Run** (▶️)
6. Wait for completion (should show "success" message)

### Step 2: Insert Sample Test Data

Copy and run this SQL in **SQL Editor**:

```sql
-- Insert test users
INSERT INTO airpoints_users (wallet_address, current_balance, lifetime_earned, current_tier)
VALUES
  ('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 5000, 5000, 'Silver'),
  ('0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 100, 100, 'Bronze'),
  ('0xcccccccccccccccccccccccccccccccccccccccc', 12000, 15000, 'Platinum');

-- Insert sample transactions
INSERT INTO airpoints_transactions (wallet_address, action_type, amount, reason, source_app, balance_before, balance_after)
VALUES
  ('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'earn', 500, 'Subscription purchase', 'atlas', 4500, 5000),
  ('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'earn', 1000, 'Referral bonus', 'flipper', 3500, 4500),
  ('0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'earn', 100, 'Sign up bonus', 'master', 0, 100),
  ('0xcccccccccccccccccccccccccccccccccccccccc', 'earn', 1500, 'Large transaction', 'treezures', 10500, 12000),
  ('0xcccccccccccccccccccccccccccccccccccccccc', 'redeem', 300, 'Cashback', 'master', 12300, 12000);

-- Insert slave balances
INSERT INTO slave_balances (wallet_address, slave_app, balance, tier, last_earned_date)
VALUES
  ('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'atlas', 2000, 'Silver', NOW()),
  ('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'flipper', 1500, 'Bronze', NOW() - INTERVAL '1 day'),
  ('0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', 'treezures', 1500, 'Bronze', NOW() - INTERVAL '2 days'),
  ('0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', 'atlas', 100, 'Bronze', NOW()),
  ('0xcccccccccccccccccccccccccccccccccccccccc', 'dust', 5000, 'Silver', NOW() - INTERVAL '3 days'),
  ('0xcccccccccccccccccccccccccccccccccccccccc', 'orya', 4000, 'Silver', NOW() - INTERVAL '1 day'),
  ('0xcccccccccccccccccccccccccccccccccccccccc', 'dx_arena', 3000, 'Bronze', NOW() - INTERVAL '5 days');
```

**Result:** 3 test users and 5 test transactions inserted.

---

## Phase 2: Test Edge Functions

### Prerequisites

- All 6 Edge Functions deployed to Supabase (see `/docs/EDGE_FUNCTIONS_CODE.md`)
- Get your function URLs from Supabase → **Edge Functions**

### Test Wallet Address

Use test wallet: `0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa`

---

### Test 1: Get Balance (Function: `get-airpoints-balance`)

**Endpoint:** `POST /functions/v1/get-airpoints-balance`

**Request (cURL):**

```bash
curl -X POST \
  https://<your-project>.supabase.co/functions/v1/get-airpoints-balance \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  }'
```

**Request (Postman):**
- Method: POST
- URL: `https://<your-project>.supabase.co/functions/v1/get-airpoints-balance`
- Headers: `Content-Type: application/json`
- Body (JSON):
```json
{
  "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
}
```

**Expected Response:**
```json
{
  "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "current_balance": 5000,
  "current_tier": "Silver",
  "lifetime_earned": 5000
}
```

---

### Test 2: Get History (Function: `get-airpoints-history`)

**Endpoint:** `POST /functions/v1/get-airpoints-history`

**Request (cURL):**

```bash
curl -X POST \
  https://<your-project>.supabase.co/functions/v1/get-airpoints-history \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "limit": 10
  }'
```

**Expected Response:**
```json
{
  "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "total_count": 2,
  "transactions": [
    {
      "id": "uuid...",
      "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "action_type": "earn",
      "amount": 1000,
      "reason": "Referral bonus",
      "source_app": "flipper",
      "balance_before": 3500,
      "balance_after": 4500,
      "created_at": "2024-02-08T10:30:00+00:00"
    },
    {
      "id": "uuid...",
      "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
      "action_type": "earn",
      "amount": 500,
      "reason": "Subscription purchase",
      "source_app": "atlas",
      "balance_before": 4500,
      "balance_after": 5000,
      "created_at": "2024-02-08T10:20:00+00:00"
    }
  ]
}
```

---

### Test 3: Earn Points (Function: `earn-airpoints`)

**Endpoint:** `POST /functions/v1/earn-airpoints`

**Request (cURL):**

```bash
curl -X POST \
  https://<your-project>.supabase.co/functions/v1/earn-airpoints \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "amount": 250,
    "action_type": "earn_purchase",
    "reason": "Test purchase",
    "source_app": "atlas"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "transaction_id": "uuid...",
  "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "amount": 250,
  "new_balance": 5250,
  "tier": "Silver",
  "lifetime_earned": 5250
}
```

**Verify in Dashboard:**
- Balance should increase from 5000 to 5250
- New transaction should appear in history

---

### Test 4: Redeem Points (Function: `redeem-airpoints`)

**Endpoint:** `POST /functions/v1/redeem-airpoints`

**Request (cURL):**

```bash
curl -X POST \
  https://<your-project>.supabase.co/functions/v1/redeem-airpoints \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "amount": 100,
    "reason": "Test cashback"
  }'
```

**Expected Response:**
```json
{
  "success": true,
  "transaction_id": "uuid...",
  "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "amount_redeemed": 100,
  "new_balance": 5150,
  "tier": "Silver"
}
```

**Error Case - Insufficient Balance:**

Try to redeem 10000 points (balance is only 5150):

```bash
curl -X POST \
  https://<your-project>.supabase.co/functions/v1/redeem-airpoints \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
    "amount": 10000
  }'
```

**Expected Error Response:**
```json
{
  "error": "Insufficient balance",
  "current_balance": 5150
}
```

---

### Test 5: Get Slave Stats (Function: `get-slave-stats`)

**Endpoint:** `POST /functions/v1/get-slave-stats`

**Request (cURL):**

```bash
curl -X POST \
  https://<your-project>.supabase.co/functions/v1/get-slave-stats \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
  }'
```

**Expected Response:**
```json
{
  "wallet_address": "0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "slave_apps": [
    {
      "slave_app": "atlas",
      "balance": 2000,
      "tier": "Silver",
      "last_earned_date": "2024-02-08T15:30:00+00:00"
    },
    {
      "slave_app": "flipper",
      "balance": 1500,
      "tier": "Bronze",
      "last_earned_date": "2024-02-07T15:30:00+00:00"
    },
    {
      "slave_app": "treezures",
      "balance": 1500,
      "tier": "Bronze",
      "last_earned_date": "2024-02-06T15:30:00+00:00"
    }
  ],
  "total_count": 3
}
```

---

### Test 6: Get Dashboard Summary (Function: `get-dashboard-summary`)

**Endpoint:** `GET /functions/v1/get-dashboard-summary`

**Request (cURL):**

```bash
curl -X GET \
  https://<your-project>.supabase.co/functions/v1/get-dashboard-summary \
  -H "Content-Type: application/json"
```

**Expected Response:**
```json
{
  "timestamp": "2024-02-08T16:45:00.000Z",
  "users": {
    "total": 3,
    "by_tier": {
      "Bronze": 1,
      "Silver": 1,
      "Gold": 0,
      "Platinum": 1
    }
  },
  "points": {
    "total_in_circulation": 17100,
    "total_lifetime_earned": 20100
  },
  "transactions": {
    "last_24h": 5,
    "total_volume": 20100
  }
}
```

---

## Phase 3: Error Testing

### Invalid Wallet Address

```bash
curl -X POST \
  https://<your-project>.supabase.co/functions/v1/get-airpoints-balance \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "invalid-address"
  }'
```

**Expected Error:**
```json
{
  "error": "Invalid wallet address"
}
```

---

### Non-Existent User

```bash
curl -X POST \
  https://<your-project>.supabase.co/functions/v1/get-airpoints-balance \
  -H "Content-Type: application/json" \
  -d '{
    "wallet_address": "0xdeaddeaddeaddeaddeaddeaddeaddeaddeaddead"
  }'
```

**Expected Error:**
```json
{
  "error": "User not found"
}
```

---

## Phase 4: Verify in Supabase Dashboard

1. Go to **SQL Editor**
2. Run these queries to verify data consistency:

```sql
-- Check user balances
SELECT wallet_address, current_balance, current_tier, lifetime_earned 
FROM airpoints_users 
ORDER BY current_balance DESC;

-- Check recent transactions
SELECT * FROM airpoints_transactions 
ORDER BY created_at DESC 
LIMIT 10;

-- Check slave balances
SELECT wallet_address, slave_app, balance, tier 
FROM slave_balances 
ORDER BY wallet_address, slave_app;

-- Check tier distribution
SELECT current_tier, COUNT(*) 
FROM airpoints_users 
GROUP BY current_tier;
```

---

## Phase 5: Integration Testing in Dashboard

After backend is verified, update the frontend client:

1. Update `/lib/airpoints-client.ts` to use real Supabase URLs
2. Update environment variables in Vercel
3. Login to dashboard with admin password
4. Test panel → Test each operation
5. Dashboard → Verify balances update live

---

## Troubleshooting

### Function Returns 500 Error

- Check function logs: Supabase → **Edge Functions → View Logs**
- Common issues:
  - Invalid table names
  - Missing RLS policies
  - Incorrect function syntax

### Wallet Address Not Found

- Verify wallet exists: Run `SELECT * FROM airpoints_users WHERE wallet_address = '0x...';`
- Insert test user if needed

### Insufficient Balance Error on Redeem

- Check current balance first: Call `get-airpoints-balance` first
- Verify test data has sufficient balance

---

## Next Steps

After all tests pass:

1. Update frontend environment variables
2. Connect frontend to real API
3. Deploy to production
4. Monitor logs for errors
5. Celebrate! 🎉
