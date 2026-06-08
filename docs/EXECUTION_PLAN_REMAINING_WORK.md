# EXECUTION PLAN - REMAINING WORK

**Target Completion:** 5-7 days of focused development

---

## PHASE A: DATABASE EXECUTION (BLOCKING)

### Step A1: Execute Database Scripts (MUST DO FIRST)

**User Manual Action Required:**

1. Go to Supabase Dashboard
2. Navigate to SQL Editor
3. For each script (007-013) in order:
   - Click "New Query"
   - Copy-paste entire script content
   - Click "Run"
   - Wait for confirmation
   - Check Database → Tables to verify

**Scripts to Execute (in order):**

```
1. /scripts/007-tier-progression-backend.sql
   Creates: tier_perks, user_tier_history, user_tier_unlocks
   
2. /scripts/008-token-conversion-schema.sql
   Creates: tokens_config, token_conversions, conversion_rates_history, conversion_fees_config
   
3. /scripts/009-loyalty-api-schema.sql
   Creates: partners, partner_api_logs
   
4. /scripts/010-redemption-schema.sql
   Creates: redemption_offerings, redemption_requests, redemption_webhook_logs
   
5. /scripts/011-white-label-points-schema.sql
   Creates: white_label_brands, white_label_balances
   
6. /scripts/012-staking-schema.sql
   Creates: airpoints_stakes, staking_pools, staking_rewards
   
7. /scripts/013-marketplace-leaderboard-burn-analytics.sql
   Creates: marketplace_items, marketplace_redemptions, leaderboard_sponsors,
            burns, burn_perks, analytics_events, analytics_monthly_stats
```

**Verification:** After executing, query each table in SQL Editor to confirm records are created.

**Estimated Time:** 15-20 minutes

---

## PHASE B: STAKING MULTIPLIER INTEGRATION (CRITICAL)

### Step B1: Modify /api/airpoints/earn

**File:** `/app/api/airpoints/earn/route.ts`

**Current State:** Endpoint applies tier multiplier but NOT staking multiplier

**Changes Required:**

```typescript
// Add this function to the earn route handler:

async function getStakingMultiplier(userId: string) {
  const { data: stakes } = await supabase
    .from('airpoints_stakes')
    .select('multiplier, unlock_date')
    .eq('user_id', userId)
    .eq('status', 'active')
    .gte('unlock_date', new Date().toISOString());
    
  if (!stakes || stakes.length === 0) return 1.0;
  
  // If multiple stakes, use highest multiplier
  return Math.max(...stakes.map(s => s.multiplier), 1.0);
}

// In the earn calculation, apply BOTH multipliers:
const tierMultiplier = getTierMultiplier(userTier); // existing
const stakingMultiplier = await getStakingMultiplier(userId); // NEW
const totalMultiplier = tierMultiplier * stakingMultiplier;

// Calculate points
const earnedPoints = Math.round(basePoints * totalMultiplier);
```

**Testing:** 
- Create stake with 1.5x multiplier
- Earn 100 base points
- With tier 2x (2.0) + staking 1.5x = should earn 300 points (100 * 2.0 * 1.5)

**Estimated Time:** 30-45 minutes

---

## PHASE C: ANALYTICS PANEL CONNECTION (MEDIUM PRIORITY)

### Step C1: Update AnalyticsPanel Component

**Current Issue:** AnalyticsPanel at line 1837 in page.tsx uses mock data

**Check if exists:** `/components/analytics-panel.tsx` or look in page.tsx

**Changes Required:**

```typescript
// Replace mock data with real API call:

import { useEffect, useState } from 'react';
import useSWR from 'swr';

export function AnalyticsPanel() {
  const { data, error, isLoading } = useSWR('/api/analytics/user');
  
  if (isLoading) return <LoadingState />;
  if (error) return <ErrorState />;
  if (!data) return <NoDataState />;
  
  // Use data.earning_breakdown, data.monthly_stats, data.projections
  // instead of mock arrays
  
  return (
    <div className="space-y-6">
      {/* Render real charts with data */}
    </div>
  );
}
```

**Estimated Time:** 1-2 hours

---

## PHASE D: ADMIN PANEL INTEGRATION (MEDIUM PRIORITY)

### Step D1: Create Missing Admin Components

**Components Needed (if not existing):**

1. **MarketplaceAdminPanel** - Manage marketplace items
2. **LeaderboardSponsorPanel** - Manage sponsor banners
3. **BurnPerksAdminPanel** - Configure burn perks

**Each should have:**
- List existing items/perks/sponsors
- Create new form
- Edit/delete functionality
- Stats/analytics section

**Integration Point:** Modify page.tsx Admin tab to include all panels

**Estimated Time:** 3-4 hours

---

## PHASE E: END-TO-END TESTING

### Step E1: Feature Testing Matrix

For each feature, test:

| Feature | Test Case | Expected Result |
|---------|-----------|-----------------|
| Loyalty API | Call /api/loyalty/earn | Points added to balance |
| Redemption | Redeem for item | Balance decreased, item added |
| White-Label | View white-label points | Shows branded name |
| Staking | Stake 100 pts, earn pts | 1.5x multiplier applied |
| Marketplace | Browse → Redeem item | Item appears in history |
| Analytics | View analytics | Real data from DB |
| Leaderboards | Check leaderboard | User ranked correctly |
| Burn | Burn points for perk | Points deducted, perk unlocked |

### Step E2: Admin Feature Testing

| Admin Feature | Test Case | Expected |
|---------------|-----------|----------|
| Partner CRUD | Create partner | Partner visible in list |
| Item CRUD | Create marketplace item | Item in catalog |
| Burn Perks | Create perk | User can burn for it |
| Sponsor Banner | Add sponsor | Banner displays on leaderboard |

**Estimated Time:** 2-3 hours

---

## PHASE F: DOCUMENTATION COMPLETION

### Step F1: Create API Reference

Create `/docs/API_REFERENCE.md` with:

**Structure:**
```markdown
# API Reference

## Authentication
- Bearer token format
- Rate limits
- Error codes

## Endpoints (grouped by feature)
- Loyalty API: /api/loyalty/*
- Staking: /api/staking/*
- Marketplace: /api/marketplace/*
- Leaderboards: /api/leaderboards/*
- Burn: /api/burn/*
- Admin: /api/admin/*

For each endpoint:
- Method (GET/POST/PUT/DELETE)
- URL
- Request body
- Response example
- Error cases
- curl example
```

**Estimated Time:** 2-3 hours

---

## IMPLEMENTATION PRIORITY

```
Priority 1 (MUST DO - Blocking)
├─ Execute database scripts 007-013
└─ Integrate staking multiplier into earn endpoint

Priority 2 (SHOULD DO - Core functionality)
├─ Connect analytics panel to real API
└─ Create missing admin components

Priority 3 (NICE TO HAVE - Polish)
├─ Complete API reference documentation
├─ Add feature toggles for gradual rollout
└─ Create partner SDK
```

---

## ESTIMATED TIMELINE

| Phase | Work | Time | Prerequisites |
|-------|------|------|---------------|
| A | Database scripts | 20 min | None |
| B | Staking multiplier | 45 min | Phase A done |
| C | Analytics panel | 2 hrs | Phase A done |
| D | Admin components | 4 hrs | Phase A done |
| E | Testing | 3 hrs | All phases |
| F | Docs | 3 hrs | All phases |
| **TOTAL** | | **12.5 hrs** | |

---

## FILE MODIFICATIONS NEEDED

### Must Modify
1. `/app/api/airpoints/earn/route.ts` - Add staking multiplier
2. `/components/analytics-panel.tsx` OR create if missing - Connect to real API
3. `/app/page.tsx` - Possibly update Admin tab structure

### Should Create
4. `/components/marketplace-admin-panel.tsx` - Admin marketplace management
5. `/components/burn-perks-admin-panel.tsx` - Admin burn perk management
6. `/components/leaderboard-sponsor-panel.tsx` - Admin sponsor management
7. `/docs/API_REFERENCE.md` - Complete API documentation

---

## SUCCESS CRITERIA

After completing this plan, verify:

- ✓ All 8 features working end-to-end
- ✓ Database has all 14 schemas executed
- ✓ Staking multiplier correctly applying (1.5x-3x)
- ✓ Analytics showing real data (not mock)
- ✓ Admin panels accessible and functional
- ✓ All 70+ endpoints responding correctly
- ✓ All 15 dashboard tabs rendering
- ✓ Error handling working (invalid inputs, insufficient balance, etc)
- ✓ Dark mode rendering on all components
- ✓ Performance acceptable (page load < 2s)
- ✓ Documentation complete and accurate

---

## ROLLBACK PLAN

If issues occur:

1. **Database Issue:** Don't execute further scripts until resolved
2. **API Issue:** Comment out new endpoint, verify existing endpoints work
3. **Component Issue:** Use fallback to mock data temporarily
4. **Multiplier Issue:** Revert to tier-only multiplier (remove staking logic)

---

## POST-DEPLOYMENT TASKS

After completion:

1. Seed test data in production (test users, items, stakes)
2. Monitor API usage and performance
3. Set up analytics tracking
4. Create partner onboarding flow
5. Launch partner recruitment campaign
