# Tier Progression System - Internal Documentation

## Overview
The Tier Progression system automatically upgrades users through Bronze → Silver → Gold → Platinum tiers based on their Airpoints balance, applying multipliers and unlocking premium perks.

## Architecture

### Database Layer
```
tier_thresholds
├── tier (Bronze, Silver, Gold, Platinum)
├── min_points (0, 1000, 5000, 25000)
└── multiplier (1.0x, 1.1x, 1.2x, 1.5x)

tier_perks (10 perks across 4 tiers)
├── name (e.g., "Silver Boost")
├── feature_flag (e.g., "tier_silver_boost")
├── perk_value (JSON: multiplier, bonus_points, etc)
└── tier_required (references tier_thresholds)

user_tier_history (audit log)
├── user_id
├── previous_tier / new_tier
├── balance_at_change
└── triggered_by (balance_change)

user_tier_unlocks (perk tracking)
├── user_id
├── perk_id
└── unlocked_at (timestamp)
```

### Automatic Trigger System
**Function**: `unlock_perks_on_tier_change()`
- Fires on `user_subscriptions.tier` UPDATE
- Automatically inserts all perks for new tier into `user_tier_unlocks`
- Records change in `user_tier_history` with balance snapshot
- No manual intervention required

**Flow**:
```
Balance updated: 900 → 1500 (crosses 1000 threshold)
    ↓
Trigger fires: UPDATE user_subscriptions SET tier = 'Silver'
    ↓
Function inserts Silver perks (2 perks) to user_tier_unlocks
    ↓
History recorded: {prev: Bronze, new: Silver, balance: 1500}
```

## Setup & Configuration

### Initial Setup
1. Tables created via migration script `007-tier-progression-backend.sql`
2. Default perks inserted (10 total: 1 Bronze, 2 Silver, 3 Gold, 4 Platinum)
3. Default tier thresholds already in `tier_thresholds`
4. RLS policies active on all tier tables

### Managing Tiers
**Via Admin Panel**:
- Navigate to Dashboard → Admin → Tier Configuration
- Edit min_balance for each tier
- Adjust multiplier values
- Update celebration messages

**Via API**:
```bash
PUT /api/admin/tier-config
{
  "tier_name": "Silver",
  "min_balance": 1000,
  "multiplier": 1.1,
  "celebration_message": "Welcome to Silver!"
}
```

### Managing Perks
**Via Admin Panel**:
- Click "Manage Perks" in Admin → Tier Configuration
- Create new perk (name, tier, feature_flag, perk_value JSON)
- Deactivate/activate existing perks
- Perk_value JSON examples:
  ```json
  {"multiplier": 1.1, "bonus_description": "Earn 10% more"}
  {"bonus_points": 500, "frequency": "monthly"}
  {"account_manager": true, "priority": "highest"}
  ```

**Via API**:
```bash
POST /api/admin/tier-config/perks
{
  "name": "Gold Monthly Bonus",
  "tier_required": "Gold",
  "feature_flag": "tier_gold_monthly_bonus",
  "perk_value": {"bonus_points": 500, "frequency": "monthly"},
  "description": "Earn 500 bonus points each month"
}
```

## Revenue Model

### Pro Tier Revenue Tracking
**Platinum Tier (Pro)** = Premium tier with highest multiplier (1.5x)

**Revenue Sources**:
1. **Multiplier Premium**: 0.5x multiplier boost (1.0x → 1.5x)
   - Each 1000 points earned = 500 bonus points in Platinum
   - Estimated $1-2 per user per month

2. **Exclusive Perks**:
   - Weekly bonus packages (1000 points/week)
   - Personal account manager
   - Early access to new features
   - Estimated $2-5 per user per month

3. **Enterprise Upgrades** (future):
   - Custom tier multipliers
   - Dedicated support
   - API rate limit increases
   - Estimated $500-2000/mo per enterprise

**Current Estimate**: $1-7 per Platinum user per month

**Scaling to $1k/mo Revenue**:
- 150-200 active Platinum users at $5-7 average LTV
- Or 50+ enterprise customers at $20 average

### Tracking Revenue
**Via Admin Analytics Dashboard** (Prompt 5):
```sql
SELECT 
  tier,
  COUNT(DISTINCT user_id) as users,
  AVG(balance) as avg_balance,
  SUM(perk_value->>'bonus_points') as total_bonus_points
FROM user_tier_unlocks uto
JOIN tier_perks tp ON uto.perk_id = tp.id
GROUP BY tier
ORDER BY tier DESC
```

## Testing

### Manual Testing Steps
1. Create test user with 0 balance → Bronze tier
2. Add 1500 points → should auto-upgrade to Silver
3. Check `user_tier_history` for upgrade record
4. Check `user_tier_unlocks` for Silver perks (should be 2)
5. Verify frontend shows progress bar at 50% to Gold (1500/5000)

### Automated Testing
```typescript
describe('Tier Progression', () => {
  it('auto-upgrades from Bronze to Silver at 1000 points', async () => {
    const { data } = await addPoints(userId, 1500)
    const tier = await getTierProgress(userId)
    expect(tier.current_tier).toBe('Silver')
    expect(tier.unlocked_perks.length).toBe(2)
  })
})
```

## Troubleshooting

### Issue: User not upgrading tier
**Cause**: Balance hasn't crossed threshold yet
**Check**: SELECT balance FROM airpoints_balances WHERE user_id = ?

### Issue: Perks not unlocking
**Cause**: Trigger disabled or perk inactive
**Check**: SELECT * FROM tier_perks WHERE is_active = false

### Issue: Multiplier not applied
**Cause**: Frontend caching old tier
**Solution**: Invalidate cache with `revalidateTag('user-tier-${userId}')`

## API Endpoints

### User Endpoints
- `GET /api/tier/progress` - Current tier, progress %, unlocked perks
- `GET /api/tier/history` - Tier upgrade history and perk unlock timeline

### Admin Endpoints
- `GET /api/admin/tier-config` - List all tier configs
- `PUT /api/admin/tier-config` - Update tier settings
- `POST /api/admin/tier-config/perks` - Create perk
- `DELETE /api/admin/tier-config/perks/:id` - Deactivate perk

## Performance Notes
- Tier updates fire trigger automatically (zero latency)
- Progress calls use indexed queries on user_id (< 5ms)
- Admin panel paginates perks list (100 per page)
- Cache tier data for 5 minutes to reduce query load

## Future Enhancements
1. **Seasonal Tiers**: Temporary boost tiers during campaigns
2. **Tier Battle**: Head-to-head multiplier challenges
3. **Tier Rewards**: Special redemptions only for Pro users
4. **Tier Decay**: Lose tier if balance drops (opt-in)
5. **Custom Tiers**: White-label tiers for partners
