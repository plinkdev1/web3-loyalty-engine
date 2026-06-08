# Cross-Protocol Redemption - Architecture & Scope

**Version:** 1.0  
**Status:** Scoping Complete  
**Epic:** Airpoints SDK Expansion (Feature 2 of 7)

---

## Executive Summary

**Cross-Protocol Redemption** enables users to redeem their Airpoints for external partner tokens, rewards, or assets. This creates a **one-way conversion system** where Airpoints (points) can be exchanged for real value across multiple partner ecosystems.

### Core Philosophy

- **Airpoints = Points** (NOT a token) that can be **redeemed for tokens/rewards**
- Users spend Airpoints to receive partner tokens (e.g., ATLAS, USDC, partner NFTs)
- Partners configure redemption rates and available offerings
- Each redemption is immutable and tracked for auditing
- Partners can fulfill redemptions automatically or manually

---

## Architecture Overview

```
┌────────────────────────────────────────────────────────────────┐
│                   USER'S AIRPOINTS BALANCE                      │
│                     (Points System)                             │
└───────────────────────┬────────────────────────────────────────┘
                        │
                        │ User initiates redemption
                        │
                        ▼
┌────────────────────────────────────────────────────────────────┐
│               REDEMPTION MARKETPLACE UI                         │
│  - Browse partner offerings (tokens, NFTs, rewards)            │
│  - View exchange rates (e.g., 1000 Airpoints = 100 ATLAS)     │
│  - Initiate redemption request                                 │
└───────────────────────┬────────────────────────────────────────┘
                        │
                        │ POST /api/redemption/request
                        │
                        ▼
┌────────────────────────────────────────────────────────────────┐
│                REDEMPTION PROCESSING ENGINE                     │
│  1. Validate user balance (sufficient Airpoints)               │
│  2. Lock Airpoints (deduct from balance)                       │
│  3. Create redemption record (status: pending)                 │
│  4. Notify partner (webhook or manual queue)                   │
└───────────────────────┬────────────────────────────────────────┘
                        │
                        │ Partner fulfills redemption
                        │
                        ▼
┌────────────────────────────────────────────────────────────────┐
│               PARTNER FULFILLMENT OPTIONS                       │
│  Option A: Automatic (via smart contract / API)                │
│    - Partner receives webhook                                  │
│    - Partner sends tokens to user's wallet                     │
│    - Partner confirms via /api/redemption/confirm              │
│                                                                 │
│  Option B: Manual (admin queue)                                │
│    - Admin reviews redemption request                          │
│    - Admin manually transfers tokens                           │
│    - Admin marks as fulfilled in dashboard                     │
└───────────────────────┬────────────────────────────────────────┘
                        │
                        │ Redemption confirmed
                        │
                        ▼
┌────────────────────────────────────────────────────────────────┐
│                USER RECEIVES PARTNER TOKENS                     │
│  - Redemption status: completed                                │
│  - User views in transaction history                           │
│  - Airpoints permanently spent (non-reversible)                │
└────────────────────────────────────────────────────────────────┘
```

---

## Database Schema

### New Tables

#### 1. `redemption_offerings` - Partner Offerings Catalog

```sql
CREATE TABLE redemption_offerings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID REFERENCES loyalty_partners(id) ON DELETE CASCADE,
  offering_type TEXT NOT NULL CHECK (offering_type IN ('token', 'nft', 'physical', 'digital', 'service')),
  offering_name TEXT NOT NULL, -- e.g., "ATLAS Token", "Premium NFT", "Exclusive Merch"
  description TEXT,
  exchange_rate BIGINT NOT NULL, -- Airpoints cost (e.g., 1000 points per unit)
  min_redemption BIGINT DEFAULT 1, -- Minimum units redeemable per transaction
  max_redemption BIGINT, -- Maximum units per transaction (NULL = unlimited)
  available_supply BIGINT, -- Remaining supply (NULL = unlimited)
  contract_address TEXT, -- Smart contract address (for tokens/NFTs)
  chain TEXT, -- e.g., "sui", "ethereum", "solana"
  metadata JSONB DEFAULT '{}', -- {image_url, external_url, attributes}
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_redemption_offerings_partner ON redemption_offerings(partner_id);
CREATE INDEX idx_redemption_offerings_active ON redemption_offerings(is_active) WHERE is_active = true;
CREATE INDEX idx_redemption_offerings_type ON redemption_offerings(offering_type);
```

#### 2. `redemption_requests` - User Redemption History

```sql
CREATE TABLE redemption_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  offering_id UUID NOT NULL REFERENCES redemption_offerings(id) ON DELETE RESTRICT,
  partner_id UUID NOT NULL REFERENCES loyalty_partners(id) ON DELETE RESTRICT,
  airpoints_spent BIGINT NOT NULL CHECK (airpoints_spent > 0),
  units_requested BIGINT NOT NULL CHECK (units_requested > 0),
  recipient_address TEXT, -- Wallet address for on-chain redemptions
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  fulfillment_method TEXT CHECK (fulfillment_method IN ('automatic', 'manual')),
  tx_hash TEXT, -- On-chain transaction hash (if applicable)
  error_message TEXT,
  metadata JSONB DEFAULT '{}', -- {shipping_address, contact_info, custom_fields}
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX idx_redemption_requests_user ON redemption_requests(user_id, created_at DESC);
CREATE INDEX idx_redemption_requests_status ON redemption_requests(status);
CREATE INDEX idx_redemption_requests_partner ON redemption_requests(partner_id, created_at DESC);
CREATE INDEX idx_redemption_requests_pending ON redemption_requests(status, created_at) WHERE status = 'pending';
```

#### 3. `redemption_webhooks` - Partner Webhook Logs

```sql
CREATE TABLE redemption_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  redemption_id UUID NOT NULL REFERENCES redemption_requests(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES loyalty_partners(id) ON DELETE CASCADE,
  webhook_url TEXT NOT NULL,
  request_payload JSONB,
  response_status INTEGER,
  response_body TEXT,
  retry_count INTEGER DEFAULT 0,
  last_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_redemption_webhooks_redemption ON redemption_webhooks(redemption_id);
CREATE INDEX idx_redemption_webhooks_created ON redemption_webhooks(created_at DESC);
```

### RLS Policies

```sql
-- Offerings: Public read, admin write
ALTER TABLE redemption_offerings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active offerings"
  ON redemption_offerings FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admin full access to offerings"
  ON redemption_offerings FOR ALL
  USING (
    EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Redemption requests: Users see own, admins see all
ALTER TABLE redemption_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own redemptions"
  ON redemption_requests FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users create own redemptions"
  ON redemption_requests FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admin full access to redemptions"
  ON redemption_requests FOR ALL
  USING (
    EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Webhooks: Admin only
ALTER TABLE redemption_webhooks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access to webhooks"
  ON redemption_webhooks FOR ALL
  USING (
    EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
  );
```

---

## API Endpoints

### User Endpoints

#### 1. GET `/api/redemption/offerings` - Browse Catalog

**Auth:** Bearer token (optional for public view)

**Query Params:**
- `partner_id` (optional) - Filter by partner
- `type` (optional) - Filter by offering_type
- `limit` (default: 50)
- `offset` (default: 0)

**Response:**
```json
{
  "offerings": [
    {
      "id": "uuid",
      "partner_name": "Atlas",
      "offering_type": "token",
      "offering_name": "ATLAS Token",
      "description": "Native token of Atlas Protocol",
      "exchange_rate": 1000,
      "min_redemption": 100,
      "available_supply": 50000,
      "contract_address": "0x123...",
      "chain": "sui",
      "metadata": {
        "image_url": "https://...",
        "decimals": 9
      }
    }
  ],
  "total_count": 10
}
```

---

#### 2. POST `/api/redemption/request` - Initiate Redemption

**Auth:** Bearer token (required)

**Request:**
```json
{
  "offering_id": "uuid",
  "units_requested": 100,
  "recipient_address": "0xabc...",
  "metadata": {
    "shipping_address": "123 Main St",
    "phone": "+1234567890"
  }
}
```

**Response (200):**
```json
{
  "success": true,
  "redemption_id": "uuid",
  "airpoints_spent": 10000,
  "status": "pending",
  "estimated_completion": "2026-02-18T12:00:00Z"
}
```

**Error Responses:**
- `400` - Insufficient Airpoints balance
- `400` - Offering not active or out of stock
- `400` - Units exceed max_redemption limit
- `401` - Invalid authentication

---

#### 3. GET `/api/redemption/history` - User's Redemption History

**Auth:** Bearer token (required)

**Query Params:**
- `status` (optional) - Filter by status
- `limit` (default: 50)
- `offset` (default: 0)

**Response:**
```json
{
  "redemptions": [
    {
      "id": "uuid",
      "offering_name": "ATLAS Token",
      "partner_name": "Atlas",
      "airpoints_spent": 10000,
      "units_requested": 100,
      "status": "completed",
      "tx_hash": "0xdef...",
      "created_at": "2026-02-17T10:00:00Z",
      "completed_at": "2026-02-17T10:05:00Z"
    }
  ],
  "total_count": 25
}
```

---

### Admin Endpoints

#### 4. POST `/api/admin/redemption/offerings` - Create Offering

**Auth:** Bearer token (admin only)

**Request:**
```json
{
  "partner_id": "uuid",
  "offering_type": "token",
  "offering_name": "ATLAS Token",
  "description": "Redeem Airpoints for ATLAS",
  "exchange_rate": 1000,
  "min_redemption": 100,
  "max_redemption": 10000,
  "available_supply": 50000,
  "contract_address": "0x123...",
  "chain": "sui",
  "metadata": {
    "image_url": "https://...",
    "decimals": 9
  }
}
```

---

#### 5. PUT `/api/admin/redemption/offerings/:id` - Update Offering

**Auth:** Bearer token (admin only)

---

#### 6. GET `/api/admin/redemption/pending` - Pending Fulfillments

**Auth:** Bearer token (admin only)

**Response:**
```json
{
  "pending_redemptions": [
    {
      "id": "uuid",
      "user_email": "user@example.com",
      "offering_name": "ATLAS Token",
      "units_requested": 100,
      "airpoints_spent": 10000,
      "recipient_address": "0xabc...",
      "created_at": "2026-02-17T10:00:00Z",
      "time_pending": "2 hours"
    }
  ],
  "count": 15
}
```

---

#### 7. POST `/api/admin/redemption/fulfill` - Manually Fulfill

**Auth:** Bearer token (admin only)

**Request:**
```json
{
  "redemption_id": "uuid",
  "tx_hash": "0xdef...",
  "notes": "Manually transferred via wallet"
}
```

---

#### 8. POST `/api/admin/redemption/cancel` - Cancel Redemption

**Auth:** Bearer token (admin only)

**Request:**
```json
{
  "redemption_id": "uuid",
  "reason": "Out of stock",
  "refund": true
}
```

---

### Partner Webhook Endpoint

#### 9. POST `/api/redemption/webhook/confirm` - Partner Confirms Fulfillment

**Auth:** Bearer token (partner API key from Feature 1)

**Request:**
```json
{
  "redemption_id": "uuid",
  "tx_hash": "0xdef...",
  "status": "completed"
}
```

---

## User Flow

### Redemption Process

1. **User browses offerings** in Redemption Marketplace UI
2. **User selects offering** (e.g., 100 ATLAS for 10,000 Airpoints)
3. **User enters recipient address** (wallet address for on-chain assets)
4. **System validates**:
   - User has sufficient Airpoints
   - Offering is active and in stock
   - Units within min/max limits
5. **System deducts Airpoints** and creates redemption request
6. **Partner is notified** via webhook (if configured)
7. **Partner fulfills** (automatic or manual)
8. **User receives tokens/rewards**
9. **Redemption marked completed**

---

## Fulfillment Methods

### Automatic Fulfillment

**Flow:**
1. Partner receives webhook: `POST {partner_webhook_url}/redemption-notify`
   ```json
   {
     "redemption_id": "uuid",
     "offering_name": "ATLAS Token",
     "units_requested": 100,
     "recipient_address": "0xabc...",
     "user_id": "uuid"
   }
   ```
2. Partner's system transfers tokens via smart contract
3. Partner confirms: `POST /api/redemption/webhook/confirm`
4. Redemption status → completed

### Manual Fulfillment

**Flow:**
1. Admin views pending redemptions in dashboard
2. Admin manually transfers tokens/ships product
3. Admin enters tx_hash or tracking number
4. Admin clicks "Mark as Fulfilled"
5. Redemption status → completed

---

## Exchange Rate Examples

| Offering | Airpoints Cost | Units Redeemed | Exchange Rate |
|----------|---------------|----------------|---------------|
| ATLAS Token | 10,000 | 100 ATLAS | 100:1 |
| USDC Stablecoin | 1,000 | 1 USDC | 1:1000 |
| Premium NFT | 50,000 | 1 NFT | Fixed |
| Physical Merch | 5,000 | 1 T-Shirt | Fixed |

---

## Security & Validation

### Redemption Limits

- **Min/Max per transaction** - Prevent dust attacks and excessive redemptions
- **Daily user limits** (optional) - Prevent abuse
- **Supply tracking** - Decrement available_supply on each redemption

### Recipient Address Validation

- **Chain-specific validation** - Verify address format for target chain
- **Wallet connection** (optional) - Require user to connect wallet

### Idempotency

- Redemption requests are **non-reversible** once completed
- Failed redemptions can be **retried** by admin
- Cancelled redemptions **refund Airpoints** to user

---

## Frontend Components

### 1. Redemption Marketplace (User View)

- Grid/list of available offerings
- Filter by partner, type, price range
- "Redeem Now" button per offering
- Modal for entering recipient address and confirming

### 2. User Redemption History

- Table of past redemptions with status
- Filter by status (pending, completed, failed)
- "View Details" button showing tx_hash, recipient address

### 3. Admin Offering Management

- Create/edit offerings (exchange rates, supply, metadata)
- Toggle offerings active/inactive
- View redemption stats per offering

### 4. Admin Pending Fulfillments Queue

- List of pending redemptions needing manual fulfillment
- "Fulfill" button to enter tx_hash and mark complete
- "Cancel" button to refund and cancel

---

## Revenue Model

### Platform Fee

- Airpoints charges **2-5% platform fee** on redemptions
- Fee deducted from partner's side (partner receives 95-98% of value)
- Tracked in `redemption_requests.metadata.platform_fee`

---

## Success Metrics

- **Redemption Volume**: Total Airpoints redeemed per month
- **Conversion Rate**: % of users who redeem vs. just earn
- **Average Redemption Value**: Mean Airpoints per redemption
- **Partner Fulfillment SLA**: % of redemptions completed within 24 hours
- **Failed Redemption Rate**: % requiring admin intervention

---

## Next Steps

- **Prompt 2.2**: Backend (database + API endpoints)
- **Prompt 2.3**: Frontend (marketplace UI + admin panels)
- **Prompt 2.4**: Documentation (partner integration guide)
- **Prompt 2.5**: Testing & verification

---

**End of Cross-Protocol Redemption Scope Document**
