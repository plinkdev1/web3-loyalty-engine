# Loyalty API & Partner Integration - Architecture & Scope

**Version:** 1.0  
**Status:** Scoping Complete  
**Epic:** Airpoints SDK Expansion (Feature 1 of 7)

---

## Executive Summary

The **Loyalty API** enables external partner applications (slave projects) to integrate with the Airpoints ecosystem. Partners can award Airpoints to users for external actions (completing tasks in their dApp) and optionally allow users to spend Airpoints within their apps. This creates a **unified loyalty economy** across multiple B2B partners.

### Core Philosophy

- **Airpoints = Points System Only** (NOT a crypto token)
- Points are earned through activities across partner dApps
- Points can later be redeemed/converted to: partner tokens, items (physical/digital), RWA, etc.
- Partners operate independently but share the Airpoints loyalty infrastructure

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                  AIRPOINTS MASTER DASHBOARD                  │
│  (Main Hub - User View, Admin Management, Analytics)        │
└────────────────────┬────────────────────────────────────────┘
                     │
                     │ Loyalty API
                     │ (REST endpoints with Bearer token auth)
                     │
     ┌───────────────┼───────────────┬─────────────────┐
     │               │               │                 │
┌────▼─────┐  ┌─────▼──────┐  ┌────▼──────┐   ┌─────▼──────┐
│ Partner A │  │ Partner B  │  │ Partner C │   │ Partner N  │
│ (Atlas)   │  │ (Project2) │  │ (Galxe)   │   │ (Future)   │
│           │  │            │  │           │   │            │
│ Awards    │  │ Awards     │  │ Awards    │   │ Awards     │
│ Points    │  │ Points     │  │ Points    │   │ Points     │
└───────────┘  └────────────┘  └───────────┘   └────────────┘
```

### Data Flow

1. **Partner Action**: User completes task in Partner A's dApp
2. **API Call**: Partner A calls `/api/loyalty/earn` with user_id, points, partner_key
3. **Validation**: Airpoints Master validates partner_key, checks rate limits
4. **Award Points**: Credits user's Airpoints balance
5. **Webhook** (optional): Notifies Partner A of success
6. **User Views**: User sees new points in Airpoints Master Dashboard

---

## Database Schema

### New Tables

#### 1. `loyalty_partners` - Partner Registry

```sql
CREATE TABLE loyalty_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_name TEXT NOT NULL UNIQUE, -- e.g., "Atlas", "Project2"
  partner_key TEXT NOT NULL UNIQUE, -- API authentication key
  api_secret TEXT NOT NULL, -- Hashed secret for Bearer token
  webhook_url TEXT, -- Optional callback URL
  allowed_origins TEXT[], -- CORS whitelist
  rate_limit_per_minute INTEGER DEFAULT 60,
  is_active BOOLEAN DEFAULT true,
  metadata JSONB DEFAULT '{}', -- {logo_url, description, website}
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_loyalty_partners_key ON loyalty_partners(partner_key);
CREATE INDEX idx_loyalty_partners_active ON loyalty_partners(is_active);
```

#### 2. `loyalty_transactions` - Partner Activity Log

```sql
CREATE TABLE loyalty_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  partner_id UUID NOT NULL REFERENCES loyalty_partners(id),
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('earn', 'spend')),
  points_amount BIGINT NOT NULL,
  action_type TEXT NOT NULL, -- e.g., "quest_complete", "stake_deposit", "purchase"
  external_reference TEXT, -- Partner's transaction ID
  metadata JSONB DEFAULT '{}', -- {quest_id, product_name, etc.}
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'reversed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_loyalty_transactions_user ON loyalty_transactions(user_id);
CREATE INDEX idx_loyalty_transactions_partner ON loyalty_transactions(partner_id);
CREATE INDEX idx_loyalty_transactions_created ON loyalty_transactions(created_at DESC);
CREATE INDEX idx_loyalty_transactions_type ON loyalty_transactions(transaction_type);
```

#### 3. `loyalty_api_logs` - Rate Limiting & Audit

```sql
CREATE TABLE loyalty_api_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID REFERENCES loyalty_partners(id),
  endpoint TEXT NOT NULL, -- '/api/loyalty/earn'
  request_method TEXT NOT NULL, -- 'POST'
  request_ip TEXT,
  response_status INTEGER, -- 200, 429, 401
  response_time_ms INTEGER,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_loyalty_api_logs_partner ON loyalty_api_logs(partner_id, created_at DESC);
CREATE INDEX idx_loyalty_api_logs_created ON loyalty_api_logs(created_at DESC);
```

#### 4. `loyalty_rate_limits` - Real-time Rate Tracking

```sql
CREATE TABLE loyalty_rate_limits (
  partner_id UUID NOT NULL REFERENCES loyalty_partners(id),
  minute_bucket TIMESTAMPTZ NOT NULL, -- Truncated to minute
  request_count INTEGER DEFAULT 0,
  PRIMARY KEY (partner_id, minute_bucket)
);

CREATE INDEX idx_loyalty_rate_limits_bucket ON loyalty_rate_limits(minute_bucket);
```

### RLS Policies

```sql
-- Partners table: Admin-only access
ALTER TABLE loyalty_partners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin full access" ON loyalty_partners FOR ALL USING (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Transactions: Users see their own, admins see all
ALTER TABLE loyalty_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own transactions" ON loyalty_transactions FOR SELECT USING (
  user_id = auth.uid()
);
CREATE POLICY "Admin full access" ON loyalty_transactions FOR ALL USING (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- API logs: Admin-only
ALTER TABLE loyalty_api_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admin full access" ON loyalty_api_logs FOR ALL USING (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Rate limits: No direct user access (managed by API)
ALTER TABLE loyalty_rate_limits ENABLE ROW LEVEL SECURITY;
```

---

## API Endpoints

### 1. POST `/api/loyalty/earn` - Award Points

**Auth:** Bearer token (partner API key)

**Request Body:**
```json
{
  "user_id": "uuid-of-user",
  "points": 100,
  "action_type": "quest_complete",
  "external_reference": "partner-tx-12345",
  "metadata": {
    "quest_id": "daily-login",
    "quest_name": "Daily Login Streak"
  }
}
```

**Response (200):**
```json
{
  "success": true,
  "transaction_id": "uuid",
  "new_balance": 1500,
  "points_awarded": 100,
  "timestamp": "2026-02-17T12:00:00Z"
}
```

**Error Responses:**
- `401`: Invalid API key
- `429`: Rate limit exceeded
- `400`: Invalid user_id or points amount
- `500`: Server error

---

### 2. POST `/api/loyalty/spend` - Deduct Points (Optional)

**Auth:** Bearer token

**Request Body:**
```json
{
  "user_id": "uuid",
  "points": 50,
  "action_type": "in_app_purchase",
  "external_reference": "order-67890",
  "metadata": {
    "product_id": "boost-token",
    "product_name": "2x XP Boost"
  }
}
```

**Response (200):**
```json
{
  "success": true,
  "transaction_id": "uuid",
  "new_balance": 1450,
  "points_deducted": 50,
  "timestamp": "2026-02-17T12:05:00Z"
}
```

---

### 3. GET `/api/loyalty/balance` - Check User Balance

**Auth:** Bearer token

**Query Params:** `?user_id=uuid`

**Response (200):**
```json
{
  "user_id": "uuid",
  "balance": 1450,
  "tier": "Gold",
  "multiplier": 1.5
}
```

---

### 4. GET `/api/loyalty/history` - Transaction History

**Auth:** Bearer token

**Query Params:** `?user_id=uuid&limit=50&offset=0&type=earn`

**Response (200):**
```json
{
  "transactions": [
    {
      "id": "uuid",
      "type": "earn",
      "points": 100,
      "action_type": "quest_complete",
      "partner_name": "Atlas",
      "timestamp": "2026-02-17T12:00:00Z",
      "external_reference": "partner-tx-12345"
    }
  ],
  "total_count": 250,
  "limit": 50,
  "offset": 0
}
```

---

### 5. GET `/api/admin/loyalty/partners` - Admin: List Partners

**Auth:** Bearer token (admin only)

**Response (200):**
```json
{
  "partners": [
    {
      "id": "uuid",
      "partner_name": "Atlas",
      "is_active": true,
      "rate_limit": 60,
      "total_transactions": 1234,
      "total_points_awarded": 500000,
      "created_at": "2026-01-01T00:00:00Z"
    }
  ]
}
```

---

### 6. POST `/api/admin/loyalty/partners` - Admin: Create Partner

**Auth:** Bearer token (admin only)

**Request Body:**
```json
{
  "partner_name": "NewPartner",
  "webhook_url": "https://partner.com/webhook",
  "allowed_origins": ["https://partner.com"],
  "rate_limit_per_minute": 120,
  "metadata": {
    "logo_url": "https://...",
    "description": "Partner description",
    "website": "https://partner.com"
  }
}
```

**Response (200):**
```json
{
  "partner_id": "uuid",
  "partner_key": "pk_live_abc123...",
  "api_secret": "sk_live_xyz789...",
  "message": "Partner created successfully. Save the API secret - it won't be shown again."
}
```

---

### 7. PUT `/api/admin/loyalty/partners/:id` - Admin: Update Partner

**Auth:** Bearer token (admin only)

**Request Body:**
```json
{
  "is_active": true,
  "rate_limit_per_minute": 180,
  "webhook_url": "https://partner.com/new-webhook"
}
```

---

### 8. GET `/api/admin/loyalty/stats` - Admin: Analytics

**Auth:** Bearer token (admin only)

**Query Params:** `?partner_id=uuid&start_date=2026-02-01&end_date=2026-02-17`

**Response (200):**
```json
{
  "total_transactions": 5000,
  "total_points_awarded": 250000,
  "total_points_spent": 50000,
  "unique_users": 1200,
  "top_partners": [
    {"partner_name": "Atlas", "points_awarded": 150000},
    {"partner_name": "Project2", "points_awarded": 100000}
  ],
  "top_actions": [
    {"action_type": "quest_complete", "count": 3000},
    {"action_type": "stake_deposit", "count": 800}
  ],
  "daily_volume": [
    {"date": "2026-02-15", "earn": 12000, "spend": 2000},
    {"date": "2026-02-16", "earn": 15000, "spend": 2500}
  ]
}
```

---

## Authentication & Security

### Partner Authentication

1. **API Key Generation**:
   - Admin creates partner via `/api/admin/loyalty/partners`
   - System generates unique `partner_key` and `api_secret`
   - Secret is hashed with bcrypt before storage

2. **Bearer Token Format**:
   ```
   Authorization: Bearer pk_live_abc123...
   ```

3. **Request Validation**:
   - Extract Bearer token from `Authorization` header
   - Query `loyalty_partners` table for matching `partner_key`
   - Verify `is_active = true`
   - Check rate limits
   - Log request to `loyalty_api_logs`

### Rate Limiting

- **Per-partner limits** (default: 60 requests/minute)
- **Sliding window** implementation using `loyalty_rate_limits` table
- **Response headers**:
  ```
  X-RateLimit-Limit: 60
  X-RateLimit-Remaining: 45
  X-RateLimit-Reset: 1645088400
  ```

### Input Validation

- `user_id`: Must be valid UUID and exist in `auth.users`
- `points`: Must be positive integer, max 1,000,000 per transaction
- `action_type`: Max 100 characters, alphanumeric + underscores
- `external_reference`: Max 255 characters, optional
- `metadata`: Max 5KB JSON object

---

## Integration Examples

### Partner Code Example (JavaScript)

```javascript
// Partner dApp awards points for quest completion
async function awardAirpoints(userId, questId) {
  const response = await fetch('https://airpoints.com/api/loyalty/earn', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.AIRPOINTS_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      user_id: userId,
      points: 100,
      action_type: 'quest_complete',
      external_reference: questId,
      metadata: {
        quest_id: questId,
        quest_name: 'Daily Login'
      }
    })
  });

  const data = await response.json();
  
  if (data.success) {
    console.log(`Awarded 100 Airpoints. New balance: ${data.new_balance}`);
  } else {
    console.error('Failed to award points:', data.error);
  }
}
```

---

## Revenue Model

### Partner Fee Structure

- **Free Tier**: 0-10,000 points/month, no fee
- **Growth Tier**: 10,001-100,000 points/month, 2% fee
- **Enterprise Tier**: 100,000+ points/month, custom pricing

### Fee Calculation

- Fee deducted from partner's allocated point pool
- Admin can set `fee_percentage` per partner
- Tracked in `loyalty_transactions` metadata

---

## Future Enhancements (Not in Scope)

1. **Webhooks**: Real-time notifications to partners on user activity
2. **OAuth Integration**: User-initiated connections between Airpoints and partner accounts
3. **Points Pools**: Partners pre-fund Airpoints allocations
4. **Custom Multipliers**: Partner-specific point multipliers
5. **SDK Libraries**: JavaScript, Python, Go client libraries

---

## Success Metrics

- **Partner Adoption**: Number of active partners using API
- **API Usage**: Requests per day, average response time
- **User Engagement**: % of users earning points from >1 partner
- **Cross-Platform Activity**: Points awarded per partner per month

---

## Next Steps

1. **Prompt 1.2**: Backend Implementation (database migration + API routes)
2. **Prompt 1.3**: Frontend (admin partner management UI)
3. **Prompt 1.4**: Documentation (partner onboarding guide)
4. **Prompt 1.5**: Testing & Verification

---

**End of Loyalty API Scope Document**
