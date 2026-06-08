# Convert to $ATLAS - Airpoints Token Conversion System
## Scope Document (Prompt 1)

## Overview
Convert to $ATLAS is a token conversion feature allowing users to redeem accumulated Airpoints for $ATLAS tokens within the Airpoints Master Dashboard. This system establishes a redeemable token flywheel within the Airpoints ecosystem and serves as a template for integrating partner tokens (e.g., Atlas protocol, future partner projects).

## Architecture & Design

### Core Components

#### 1. Token Conversion System
- **User Action**: User selects amount of Airpoints → preview $ATLAS equivalent → confirm conversion
- **Backend Process**: Convert Airpoints → Mint $ATLAS via Sui PTB (Programmable Transaction Block)
- **Record**: Store conversion transaction with digest, timestamp, and status
- **Result**: User balance updated (Airpoints deducted), $ATLAS token minted

#### 2. Revenue Model (Token Flywheel)
```
Airpoints Accumulation → User Incentivized → Conversion to $ATLAS 
→ Token Holders (LTV increase) → Attract Developers/Partners → 
Ecosystem Growth → More Value = Higher Conversion Rate
```

**Revenue Streams**:
- Conversion fees: 1-3% of converted amount
- Tier-based discounts: Platinum = 0% fee, Gold = 1%, Silver = 2%, Bronze = 3%
- Partner integration fees: External apps using conversion API

#### 3. Multi-Token Extensibility
The system is designed to support multiple tokens from different projects:
- **tokens_config** table: Registry of supported tokens (Atlas, future partners)
- **token_conversions** table: Track conversions per token with rates
- **Feature flags**: Enable/disable tokens per project

---

## Database Schema

### Core Tables

#### 1. tokens_config
```sql
id UUID PRIMARY KEY
project_id UUID -- Links to projects table (for partner projects)
token_name VARCHAR(50) -- "ATLAS", "PARTNER_TOKEN", etc
display_name TEXT -- "Atlas Protocol Token"
symbol VARCHAR(10) -- "ATLAS", "PTK", etc
network VARCHAR(20) -- "sui", "ethereum", etc
contract_address TEXT -- Token contract on blockchain
conversion_rate DECIMAL(12,6) -- 1 Airpoint = X token units
min_conversion_amount BIGINT -- Minimum Airpoints to convert
max_conversion_amount BIGINT -- Maximum Airpoints to convert
is_active BOOLEAN
created_at TIMESTAMP
updated_at TIMESTAMP
```

#### 2. token_conversions (Main transaction table)
```sql
id UUID PRIMARY KEY
user_id UUID REFERENCES auth.users
token_id UUID REFERENCES tokens_config
airpoints_amount BIGINT -- Input: Airpoints spent
token_amount DECIMAL(18,6) -- Output: Tokens received
conversion_fee BIGINT -- Fee charged in Airpoints
fee_percentage DECIMAL(5,2) -- Effective fee %
user_tier VARCHAR(20) -- Tier at time of conversion
tx_digest TEXT -- Blockchain transaction hash/digest
status VARCHAR(20) -- 'pending', 'completed', 'failed', 'cancelled'
error_message TEXT -- If failed
completed_at TIMESTAMP
created_at TIMESTAMP
```

#### 3. conversion_rates_history
```sql
id UUID PRIMARY KEY
token_id UUID
old_rate DECIMAL(12,6)
new_rate DECIMAL(12,6)
changed_by UUID
changed_at TIMESTAMP
```

#### 4. conversion_fees_config
```sql
id UUID PRIMARY KEY
tier_name VARCHAR(20)
token_id UUID
fee_percentage DECIMAL(5,2)
updated_at TIMESTAMP
```

### Integration with Existing Tables
- **airpoints_balances**: Deduct converted amount on successful conversion
- **user_subscriptions**: Use user tier for fee calculation
- **multi_projects** (from SDK): Link conversions to project partners

---

## Technology Stack

### Frontend
- **Framework**: React 19 with TypeScript
- **UI**: Shadcn/ui components, Tailwind CSS
- **State**: SWR for data fetching and caching
- **Form**: React Hook Form with validation

### Backend
- **Runtime**: Next.js 16 with Turbopack
- **Database**: Supabase PostgreSQL
- **API Pattern**: REST with Bearer token auth
- **Blockchain Integration**: 
  - **Sui SDK**: `@mysten/sui.js` for PTB (Programmable Transaction Blocks)
  - **Edge Function** (optional): For async mint operations

### Blockchain (Sui Network)
- **Chain**: Sui testnet (for development)
- **Token**: Mock $ATLAS on Sui testnet
- **Contract Pattern**: Simple token mint from module
- **PTB Flow**: Build transaction → Sign → Submit → Track digest

---

## API Endpoints (Planned)

### User Endpoints
1. **GET /api/convert/rates**
   - Response: Current rates, fees by tier, min/max amounts
   
2. **POST /api/convert/preview**
   - Input: airpoints_amount, token_id
   - Response: { token_amount, fee, final_airpoints_cost, completion_time }
   
3. **POST /api/convert/execute**
   - Input: airpoints_amount, token_id, wallet_address
   - Response: { tx_digest, conversion_id, status }
   
4. **GET /api/convert/history**
   - Response: User's conversion history with status and dates

### Admin Endpoints
1. **GET /api/admin/conversions/stats**
   - Response: Total converted, revenue, daily trends
   
2. **POST /api/admin/tokens/add**
   - Add new supported token
   
3. **PUT /api/admin/rates/update**
   - Update conversion rate
   
4. **POST /api/admin/fees/update**
   - Update tier-based fees

---

## UI Components

### User Interface
1. **Convert Tab** (New tab in Dashboard)
   - Token selector dropdown (currently: ATLAS only)
   - Amount input with suggestions (10%, 25%, 50%, 100%)
   - Preview section: Fee breakdown, final token amount, estimated time
   - Convert button → Confirmation modal → Status tracker

2. **Conversion History Card**
   - Recent conversions list
   - Status badges (Pending, Completed, Failed)
   - Timestamps and amounts

3. **My Tokens Section** (In My Hub)
   - User's $ATLAS balance (from blockchain)
   - Conversion history
   - Link to Sui explorer for transaction

### Admin Interface
1. **Conversion Stats Dashboard**
   - Total conversions, revenue, average fee
   - Daily/weekly trends
   - Top converting users/tiers

2. **Token Management**
   - Add/edit/deactivate tokens
   - Update conversion rates
   - Tier-based fee configuration
   - Fee preview calculator

---

## Security & Compliance

### Authentication
- Bearer token validation on all endpoints
- User ID from JWT token (from Supabase auth)
- Admin role check for admin endpoints

### Rate Limiting
- Conversion API: Max 10 conversions/hour per user
- Preview API: No rate limit (safe read)
- Admin API: Max 100 requests/hour

### Data Integrity
- Transaction idempotency: Prevent double-spend via unique (user_id, tx_digest)
- Balance validation: Ensure sufficient Airpoints before conversion
- Fee deduction: Automated via trigger

### Blockchain Security
- Mock PTB for development (no real Sui transfers)
- Digest validation: Verify transaction on-chain
- Wallet signature required (future: real Sui integration)

---

## Conversion Fee Structure

### Default Tier Fees
| Tier | Fee | Example (1000 AP) |
|------|-----|------------------|
| Bronze | 3% | 30 AP fee, 970 AP converted |
| Silver | 2% | 20 AP fee, 980 AP converted |
| Gold | 1% | 10 AP fee, 990 AP converted |
| Platinum | 0% | 0 AP fee, 1000 AP converted |

### Revenue Example
- 1000 Bronze users convert 100 AP each
- Revenue: 1000 × 100 × 0.03 = 3000 AP
- Monthly (if repeat): 3000 × 30 = 90,000 AP (~$900 equivalent)

---

## Multi-Project Token Support

### How It Works
1. **Project Registration**: Partners submit token details (contract, rate, network)
2. **Token Activation**: Admin approves and adds to tokens_config
3. **User Opt-in**: Users can select token in dropdown
4. **Conversion**: Same flow, but mints partner token
5. **Revenue Sharing**: Fee split between Airpoints and partner (configurable)

### Example Flow (Atlas as First Partner)
```
Airpoints Master
├── Token Registry
│   ├── Atlas ($ATLAS) - 1 AP = 0.5 $ATLAS
│   ├── Future Partner - 1 AP = X tokens
│   └── Another Partner
└── Conversion Engine (Unified)
    ├── Validates token
    ├── Calculates fees
    ├── Mints token via PTB
    └── Records transaction
```

---

## Development Phases

### Phase 1 (Prompt 2): Backend Foundation
- Create database tables (tokens_config, token_conversions, etc)
- Build API endpoints (preview, execute, history)
- Mock Sui PTB integration (no real blockchain)
- Admin API for token/rate management

### Phase 2 (Prompt 3): Frontend UI
- Build Convert tab component
- Add admin conversion stats
- Connect to backend APIs
- Form validation and error handling

### Phase 3 (Prompt 4): Documentation
- User guide: How to convert
- Partner integration guide: How to add tokens
- Admin guide: Managing conversions and rates
- FAQ and troubleshooting

### Phase 4 (Prompt 5): Testing & Verification
- Test conversion flow: 500 AP → $ATLAS
- Verify balance deductions
- Validate fee calculations
- Check transaction digest logging
- Update docs with examples and screenshots

---

## File Structure (Post-Implementation)

```
/vercel/share/v0-project
├── app/api/convert/
│   ├── rates/route.ts
│   ├── preview/route.ts
│   ├── execute/route.ts
│   ├── history/route.ts
│   └── admin/
│       ├── stats/route.ts
│       ├── tokens/route.ts
│       ├── rates/route.ts
│       └── fees/route.ts
├── components/
│   ├── convert-panel.tsx
│   ├── convert-form.tsx
│   ├── conversion-history.tsx
│   ├── admin-conversion-stats.tsx
│   └── token-management.tsx
├── docs/
│   ├── atlas-convert.md (this file)
│   ├── convert-guide.md (user/partner/faq tabs)
├── scripts/
│   └── 008-token-conversion-schema.sql
└── lib/
    └── sui-integration.ts (mock PTB)
```

---

## Next Steps
1. **Prompt 2**: Implement database schema and API endpoints
2. **Prompt 3**: Build UI components and integrate to dashboard
3. **Prompt 4**: Create user guides and documentation
4. **Prompt 5**: Test and verify feature

---

## Notes for Implementation
- Use mock $ATLAS token for development (no real Sui testnet funds)
- Follow existing tier progression patterns (similar code structure)
- Ensure conversion fee updates are atomic (no orphaned records)
- Store all conversions for audit/compliance
- Consider transaction queuing for high load (future optimization)
