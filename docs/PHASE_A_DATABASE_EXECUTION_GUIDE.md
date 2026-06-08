# PHASE A: DATABASE EXECUTION GUIDE

**BLOCKING CRITICAL PHASE - MUST COMPLETE FIRST**

This document provides step-by-step instructions for executing the 7 database migration scripts that create all tables for the Airpoints SDK features.

## SUMMARY

After executing these scripts, the following 24 new tables will be created:
- Tier Progression (3 tables)
- Token Conversion (4 tables)
- Loyalty API (2 tables)
- Cross-Protocol Redemption (3 tables)
- White-Label Points (2 tables)
- Staking System (3 tables)
- Marketplace/Leaderboards/Burn/Analytics (9 tables)

**Total Time: 20-30 minutes**

## STEP-BY-STEP EXECUTION

### Prerequisites
- Access to Supabase Dashboard
- Admin permissions on your Airpoints project
- All 7 script files downloaded locally

### Step 1: Open Supabase SQL Editor

1. Go to https://app.supabase.com
2. Select your "Airpoints" project
3. Click on "SQL Editor" in the left sidebar
4. Click "New Query" button

### Step 2: Execute Scripts in Order

**IMPORTANT: Execute scripts 007-013 in strict order - earlier scripts may be dependencies for later ones**

#### Script 007: Tier Progression Backend
1. Click "New Query"
2. Copy entire contents of `/scripts/007-tier-progression-backend.sql`
3. Paste into editor
4. Click "Run"
5. Wait for green confirmation "Query successful"
6. Verify: Go to Database → Tables, find: `tier_perks`, `user_tier_history`, `user_tier_unlocks`

#### Script 008: Token Conversion Schema
1. Click "New Query"
2. Copy entire contents of `/scripts/008-token-conversion-schema.sql`
3. Paste and Run
4. Verify tables: `tokens_config`, `token_conversions`, `conversion_rates_history`, `conversion_fees_config`

#### Script 009: Loyalty API Schema
1. New Query → Copy `/scripts/009-loyalty-api-schema.sql` → Run
2. Verify tables: `partners`, `partner_api_logs`, `partner_rate_limits`

#### Script 010: Redemption Schema
1. New Query → Copy `/scripts/010-redemption-schema.sql` → Run
2. Verify tables: `redemption_offerings`, `redemption_requests`, `redemption_webhook_logs`

#### Script 011: White-Label Points Schema
1. New Query → Copy `/scripts/011-white-label-points-schema.sql` → Run
2. Verify tables: `white_label_brands`, `white_label_balances`, `white_label_conversions`

#### Script 012: Staking Schema
1. New Query → Copy `/scripts/012-staking-schema.sql` → Run
2. Verify tables: `airpoints_stakes`, `staking_pools`, `staking_rewards`

#### Script 013: Marketplace/Leaderboard/Burn/Analytics Schema
1. New Query → Copy `/scripts/013-marketplace-leaderboard-burn-analytics.sql` → Run
2. Verify tables: `marketplace_items`, `marketplace_redemptions`, `marketplace_stats`, `leaderboard_entries`, `leaderboard_sponsors`, `burns`, `burn_perks`, `analytics_events`, `analytics_monthly_stats`

### Step 3: Verification Query

After all scripts execute successfully, run this verification query in SQL Editor:

```sql
-- Count total tables created by the scripts
SELECT COUNT(*) as total_tables
FROM information_schema.tables
WHERE table_schema = 'public'
AND table_name IN (
  'tier_perks', 'user_tier_history', 'user_tier_unlocks',
  'tokens_config', 'token_conversions', 'conversion_rates_history', 'conversion_fees_config',
  'partners', 'partner_api_logs', 'partner_rate_limits',
  'redemption_offerings', 'redemption_requests', 'redemption_webhook_logs',
  'white_label_brands', 'white_label_balances', 'white_label_conversions',
  'airpoints_stakes', 'staking_pools', 'staking_rewards',
  'marketplace_items', 'marketplace_redemptions', 'marketplace_stats',
  'leaderboard_entries', 'leaderboard_sponsors',
  'burns', 'burn_perks',
  'analytics_events', 'analytics_monthly_stats'
);
-- Should return: 29 tables
```

### Step 4: Check for Errors

If any script fails:
1. Read the error message carefully
2. Note the table name and error type
3. Check if the table already exists (may be from a previous run)
4. If duplicate error: run `DROP TABLE IF EXISTS table_name CASCADE;` first
5. Re-run the failed script

### Step 5: Verify Data Seeding

Some scripts include default data. Verify:

```sql
-- Check default burn perks were created
SELECT COUNT(*) FROM burn_perks;
-- Should return: 4

-- Check default staking pools were created
SELECT COUNT(*) FROM staking_pools;
-- Should return: 4

-- Check default token (ATLAS) was created
SELECT COUNT(*) FROM tokens_config;
-- Should return: >= 1
```

## TROUBLESHOOTING

| Error | Solution |
|-------|----------|
| "relation already exists" | Table already created (OK), skip to next script |
| "column does not exist" | RLS policy syntax error, check script for typos |
| "permission denied" | Need admin/service role key, check Supabase auth |
| "timeout" | Script too large, split into smaller queries |

## SUCCESS CHECKLIST

- [ ] All 7 scripts executed without errors
- [ ] All 29 tables visible in Database → Tables
- [ ] Default data seeded correctly (4 burn perks, 4 staking pools, 1+ tokens)
- [ ] Verification query returns 29 tables
- [ ] No errors in recent activity log

## NEXT PHASE

After PHASE A completes successfully, proceed to:
**PHASE B: Staking Multiplier Integration** (see PHASE_B_STAKING_MULTIPLIER.md)
