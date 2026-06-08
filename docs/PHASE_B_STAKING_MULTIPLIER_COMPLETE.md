# PHASE B: STAKING MULTIPLIER INTEGRATION

**Status: COMPLETED**

This phase integrates staking multipliers into the Airpoints earning system so users can stack tier multipliers with staking multipliers for combined effects.

## CHANGES MADE

### File: `/app/api/airpoints/earn/route.ts`

#### What Changed
The earn endpoint now checks for active staking positions and applies both tier and staking multipliers combinatively.

#### Implementation Details

1. **Added Staking Query** (lines 53-61)
   - Queries `airpoints_stakes` table for active user stakes
   - Filters for status='active' and unlock_date in future
   - Orders by multiplier DESC to use highest multiplier if multiple stakes
   - Single stake returned (takes highest multiplier)

2. **Updated Multiplier Calculation** (lines 63-68)
   - Tier multiplier from balance table: `tierMultiplier` (e.g., 2.0 for Pro)
   - Staking multiplier from stakes: `stakingMultiplier` (e.g., 1.5 for 90-day lock)
   - Combined: `totalMultiplier = tierMultiplier * stakingMultiplier`
   - Example: 100 points × 2.0 tier × 1.5 staking = 300 points earned

3. **Enhanced Transaction Logging** (lines 78-88)
   - Added metadata object tracking both multipliers
   - tier_multiplier: The tier-based multiplier
   - staking_multiplier: The active staking multiplier
   - combined_multiplier: The final multiplier applied
   - Enables audit trail and analytics

4. **Improved Response** (lines 114-120)
   - Response now includes multiplier breakdown
   - Shows calculation clearly: `${amount} base × ${tierMultiplier} tier × ${stakingMultiplier} staking = ${totalMultiplier}x`
   - Separate multipliers object for programmatic access

## TESTING

### Test Case 1: No Staking, With Tier
```
Setup:
- User: Pro tier (2.0x multiplier)
- No active stakes
- Earn 100 points

Expected:
- Staking multiplier: 1.0 (default)
- Total multiplier: 2.0 × 1.0 = 2.0
- Points earned: 200
- Response includes: {"tier": 2.0, "staking": 1.0, "combined": 2.0}
```

### Test Case 2: With Both Multipliers
```
Setup:
- User: Pro tier (2.0x multiplier)
- Active 90-day stake (1.5x multiplier)
- Earn 100 points

Expected:
- Tier multiplier: 2.0
- Staking multiplier: 1.5
- Total multiplier: 2.0 × 1.5 = 3.0
- Points earned: 300
- Response message: "Earned 300 points (100 base × 2 tier × 1.5 staking = 3x)"
```

### Test Case 3: Multiple Stakes (Uses Highest)
```
Setup:
- User: Free tier (1.0x multiplier)
- Two active stakes: 1.2x and 1.5x
- Earn 100 points

Expected:
- Query returns highest: 1.5x
- Total multiplier: 1.0 × 1.5 = 1.5
- Points earned: 150
```

### Test Case 4: Expired Stake
```
Setup:
- User: Gold tier (1.25x multiplier)
- Stake with unlock_date in past (expired)
- Earn 100 points

Expected:
- Stake query returns empty (unlock_date >= now filters out expired)
- Staking multiplier: 1.0 (default)
- Total multiplier: 1.25 × 1.0 = 1.25
- Points earned: 125
```

## API REQUEST/RESPONSE EXAMPLES

### Request
```javascript
const response = await fetch('https://your-domain.com/api/airpoints/earn', {
  method: 'POST',
  headers: {
    'Authorization': 'Bearer YOUR_SESSION_TOKEN',
    'Content-Type': 'application/json',
  },
  body: JSON.stringify({
    amount: 100,
    type: 'quest_complete',
    description: 'Completed daily quest',
    source_app: 'airpoints-master-dashboard',
    wallet_address: 'user_wallet_address'
  })
})
```

### Response (With Staking Multiplier)
```json
{
  "success": true,
  "message": "Earned 300 points (100 base × 2 tier × 1.5 staking = 3x)",
  "newBalance": 1500,
  "multipliers": {
    "tier": 2.0,
    "staking": 1.5,
    "combined": 3.0
  },
  "transaction": {
    "id": "tx_abc123",
    "wallet_address": "0x...",
    "amount": 300,
    "base_points": 100,
    "multiplier_applied": 3.0,
    "metadata": {
      "tier_multiplier": 2.0,
      "staking_multiplier": 1.5,
      "combined_multiplier": 3.0
    }
  }
}
```

## DATABASE DEPENDENCIES

This implementation requires that the following tables exist and are populated:

1. **airpoints_balances** - User tier and balance (exists)
   - Required: `wallet_address`, `tier`, `tier_multiplier`

2. **airpoints_stakes** - User staking positions (created by script 012)
   - Required: `user_id`, `multiplier`, `unlock_date`, `status`
   - Status values: 'active', 'claimed', 'unstaked'

3. **airpoints_transactions** - Transaction log (exists)
   - Now logs enhanced metadata with multiplier breakdown

## VERIFICATION

Run this query to verify staking stakes exist:
```sql
SELECT user_id, multiplier, unlock_date, status
FROM airpoints_stakes
WHERE status = 'active'
AND unlock_date > NOW()
LIMIT 5;
```

Test the endpoint directly to see both multipliers applied:
```bash
curl -X POST http://localhost:3000/api/airpoints/earn \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 100,
    "type": "test",
    "description": "Test multiplier stack",
    "source_app": "test"
  }'
```

## BLOCKERS & DEPENDENCIES

- **Blocker:** Database script 012 must be executed first to create `airpoints_stakes` table
- **Dependency:** User must have created a stake through `/api/staking/stake/route.ts` endpoint
- **Assumption:** Wallet exists in `airpoints_balances` with tier data

## NEXT PHASE

After PHASE B completion and testing, proceed to:
**PHASE C: Analytics Panel Connection** (see PHASE_C_ANALYTICS_CONNECTION.md)
