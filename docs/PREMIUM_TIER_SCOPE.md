# PREMIUM TIER - SCOPE & IMPLEMENTATION PLAN

## OVERVIEW
Premium Tier (Pro & Pro Plus) is a monetization feature for Airpoints that unlocks exclusive features and benefits for paying subscribers. Core mechanic: Users can subscribe monthly ($4.99/Pro, $9.99/Pro Plus) or unlock with 5,000+ Airpoints.

**Business Value:**
- Direct recurring revenue ($4.99-$9.99 per user/month)
- Monetizes existing user base without acquisition cost
- Increases lifetime value (LTV) significantly
- Creates retention incentive (Pro features + exclusive content)
- Multi-tier structure encourages upgrades ($4.99 → $9.99)
- Cross-sells with Treezures apps ecosystem

---

## FEATURE SPECIFICATION

### Core Mechanics

**1. Subscription Tiers**
- **Free Tier** (default)
  - Base Airpoints earning (1x multiplier)
  - Monthly referral limit (50)
  - Basic dashboard access
  - Standard support

- **Pro Tier** ($4.99/month OR 5,000 Airpoints)
  - 1.25x Airpoints multiplier on all earnings
  - Unlimited referrals
  - Advanced analytics dashboard
  - Priority support
  - Early access to new features
  - Exclusive badges/status icon

- **Pro Plus Tier** ($9.99/month OR 15,000 Airpoints)
  - 1.5x Airpoints multiplier on all earnings
  - Unlimited referrals
  - Full analytics dashboard with exports
  - VIP priority support (24hr response)
  - Early access + custom features
  - Premium badges + leaderboard priority
  - Monthly bonus (500 Airpoints)
  - Partner integration priority

**2. Subscription Management**
- Users can subscribe via credit card (Stripe integration)
- Users can redeem Airpoints for subscription (1 Airpoint = 1 cent)
- Auto-renew with 7-day cancellation window
- Upgrade/downgrade mid-month (prorated)
- Cancel anytime without penalty
- Subscription status visible in dashboard

**3. Points Multiplier System**
- All earning events affected: referrals, tasks, rewards, promotions
- Multiplier applied at point-of-award
- Stacks with temporary boosts (2x event multipliers)
- Logged in transactions for audit

**4. Feature Gating**
- Analytics tab only visible to Pro/Pro Plus
- Referral limit enforced in code
- Multiplier applied in earning logic
- Badge displayed in profile/leaderboard
- Special features marked "Pro Only"

**5. Billing & Cancellation**
- Monthly billing on card
- Invoice generation and email delivery
- Stripe webhook integration for payment events
- Churn prevention: "Confirm cancellation?" prompts
- Downgrade option (instead of cancel) offered
- Win-back campaigns after cancellation

---

## DATABASE SCHEMA

### New Table: `user_subscriptions`
```sql
CREATE TABLE user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  
  tier VARCHAR(20) NOT NULL DEFAULT 'free', -- free, pro, pro_plus
  status VARCHAR(20) NOT NULL DEFAULT 'active', -- active, canceled, paused
  
  -- Subscription details
  subscription_type VARCHAR(20), -- monthly_card, airpoints_redeem, trial
  monthly_price_cents INT, -- 499 for Pro, 999 for Pro Plus
  
  -- Dates
  started_at TIMESTAMPTZ DEFAULT now(),
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  canceled_at TIMESTAMPTZ,
  
  -- Stripe integration
  stripe_subscription_id VARCHAR(255) UNIQUE,
  stripe_customer_id VARCHAR(255),
  stripe_payment_method_id VARCHAR(255),
  
  -- Airpoints redemption
  redeemed_airpoints INT DEFAULT 0,
  
  -- Metadata
  auto_renew BOOLEAN DEFAULT true,
  next_billing_date TIMESTAMPTZ,
  cancellation_reason TEXT,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX idx_user_subscriptions_tier ON user_subscriptions(tier);
CREATE INDEX idx_user_subscriptions_status ON user_subscriptions(status);
CREATE INDEX idx_user_subscriptions_stripe ON user_subscriptions(stripe_subscription_id);
```

### New Table: `subscription_transactions`
```sql
CREATE TABLE subscription_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES user_subscriptions(id) ON DELETE CASCADE,
  
  action VARCHAR(50) NOT NULL, -- subscribe, renew, upgrade, downgrade, cancel, failed
  
  from_tier VARCHAR(20),
  to_tier VARCHAR(20),
  
  amount_cents INT, -- charge amount
  amount_airpoints INT, -- if redeemed via Airpoints
  
  reason TEXT,
  stripe_charge_id VARCHAR(255),
  status VARCHAR(20) DEFAULT 'success', -- success, failed, refunded
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX idx_subscription_transactions_user ON subscription_transactions(user_id);
CREATE INDEX idx_subscription_transactions_action ON subscription_transactions(action);
```

### Modified: `airpoints_balances`
- Add: `tier_multiplier DECIMAL(3,2) DEFAULT 1.0` - Current active multiplier (1.0, 1.25, 1.5)
- Add: `pro_expiry_date TIMESTAMPTZ` - When Pro features expire

### Modified: `airpoints_transactions`
- Add: `multiplier_applied DECIMAL(3,2) DEFAULT 1.0` - Multiplier used for this transaction
- Add: `base_points INT` - Points before multiplier
- Add: `subscription_bonus BOOLEAN DEFAULT false` - Was this from Pro bonus?

---

## BACKEND IMPLEMENTATION

### API Endpoints Needed

**1. POST /api/subscription/create**
- Input: `tier` (pro/pro_plus), `payment_method` (card/airpoints)
- Logic:
  - Validate user not already subscribed
  - For card payment: create Stripe subscription
  - For Airpoints: deduct from balance, create subscription
  - Create user_subscription record
  - Log transaction
  - Send confirmation email
- Return: subscription ID, current features unlocked

**2. GET /api/subscription/status**
- Return: current subscription, tier, expiry, multiplier, features

**3. POST /api/subscription/upgrade**
- Input: `new_tier` (pro → pro_plus)
- Logic: Calculate prorated difference, charge/refund difference
- Return: success + new end date

**4. POST /api/subscription/downgrade**
- Input: `new_tier` (pro_plus → pro or free)
- Logic: Prorate credit, apply to next cycle
- Return: credit amount, new tier effective date

**5. POST /api/subscription/cancel**
- Input: `reason` (optional)
- Logic: 
  - Set status to canceled
  - Store cancellation reason
  - Schedule end date (end of current period)
  - Send cancellation email
  - Offer downgrade option
- Return: confirmation, refund info

**6. POST /api/subscription/webhook (Stripe)**
- Receive: payment success/failed, subscription updated, charge failed
- Logic: Update subscription_transactions, airpoints_balances
- Return: 200 OK

**7. GET /api/subscription/features**
- Return: array of features and which tiers have access
- Cache with 1 hour TTL

**8. POST /api/airpoints/apply-multiplier**
- Internal: Apply subscription multiplier when awarding points
- Input: `user_id`, `base_points`
- Return: `final_points` = base_points * user.tier_multiplier

---

## FRONTEND IMPLEMENTATION

### New Dashboard Tab: "Subscription"
- Current tier display (Free/Pro/Pro Plus)
- Tier benefits comparison table
- Upgrade button (free→pro, pro→pro_plus)
- Downgrade button (pro_plus→pro, pro→free)
- Cancel button with confirmation
- Billing history and invoices
- Payment method management
- Billing address

### New Dashboard Tab: "Billing"
- Invoice list with download
- Payment history
- Recurring charge date
- Auto-renew toggle
- Payment method (last 4 digits of card)
- Update payment method form

### Subscribe Modal/Page
- Tier comparison cards (Free, Pro, Pro Plus)
- Payment method selector (Card / Airpoints)
- If Card: Stripe checkout or hosted form
- If Airpoints: Show "5,000 Airpoints = Pro" with confirm
- Feature list for selected tier
- Terms & conditions checkbox
- Subscribe button

### Pro Badge/Icon
- Show in profile/leaderboard next to name
- Tooltip on hover showing tier and expiry
- Gold star for Pro, Platinum star for Pro Plus
- Multiplier badge (1.25x, 1.5x)

### Feature Gating UI
- "Pro Only" badges on gated features
- Lock icon with "Upgrade to unlock" prompts
- Analytics tab hidden from Free users
- Upgrade suggestions in relevant sections

---

## INTEGRATION POINTS

### With Existing Systems:

1. **Airpoints Earnings**
   - When awarding points: multiply by user.tier_multiplier
   - Log multiplier_applied in airpoints_transactions

2. **Referral Program**
   - Apply multiplier to referral bonus points
   - Pro users get unlimited referrals (No limit on free)
   - Show referral stats multiplier benefit

3. **Dashboard**
   - Add Subscription tab (all users)
   - Show current tier in header
   - Show multiplier badge in stats

4. **User Profile**
   - Display tier badge
   - Show Pro status and expiry
   - Link to upgrade/manage subscription

5. **Admin Panel**
   - View all subscriptions and tier distribution
   - Manual tier adjustments (customer service)
   - Revenue metrics and churn rate

---

## BUSINESS LOGIC

### Multiplier Rules
- Free: 1.0x (baseline)
- Pro: 1.25x (25% bonus)
- Pro Plus: 1.5x (50% bonus)
- Applies to ALL point earnings (referral, rewards, tasks, events)
- Can stack with temporary event multipliers (2x weekend bonus)

### Billing Rules
- Monthly cycle: Charged same day each month
- Partial month prorations calculated daily
- 7-day cancellation window (cancel anytime within cycle)
- No refunds after 7 days, can downgrade instead
- Trial period: 14 days free on first subscription (optional)

### Churn Prevention
1. **Cancellation flow**: Show most popular tier, offer downgrade
2. **Cancellation reason**: Collect to improve product
3. **Win-back email**: 7 days after cancellation with special offer
4. **Retention offer**: Discount (20% off) if resubscribe within 30 days

---

## STRIPE INTEGRATION

### Webhooks to Handle
- `customer.subscription.created`
- `customer.subscription.updated`
- `customer.subscription.deleted`
- `invoice.payment_succeeded`
- `invoice.payment_failed`
- `charge.refunded`

### Stripe Setup
- Create Product: "Airpoints Pro" ($4.99/mo)
- Create Product: "Airpoints Pro Plus" ($9.99/mo)
- Configure webhooks to /api/subscription/webhook
- Store Stripe IDs in environment variables

---

## DOCUMENTATION NEEDED

### User Guides
- `/docs/premium-guide.md` - User FAQ
- `/docs/subscription-faq.md` - Billing questions
- Pro features explained in dashboard tooltip
- Multiplier benefit calculator

### Developer Docs
- Stripe integration guide
- Webhook handling documentation
- Multiplier application logic
- Feature gating patterns

### Admin Docs
- Subscription management guide
- Revenue reporting
- Churn analysis
- Customer service guide

---

## PHASE BREAKDOWN

### Phase 1: Database (30 mins)
- Create tables and indexes
- Add columns to existing tables
- Test schema integrity

### Phase 2: Backend API (2-3 hours)
- Implement 8 API endpoints
- Stripe webhook integration
- Multiplier logic
- Transaction logging

### Phase 3: Frontend - Subscription Tab (2 hours)
- Build subscription management UI
- Tier comparison display
- Upgrade/Downgrade forms
- Billing history view

### Phase 4: Frontend - Subscribe Modal (1.5 hours)
- Create modal/page
- Stripe checkout integration
- Airpoints redemption form
- Terms acceptance

### Phase 5: Feature Gating (1 hour)
- Add tier_multiplier to earn logic
- Gate analytics features
- Display Pro badges
- Add "Upgrade" prompts

### Phase 6: Documentation (1 hour)
- User guides
- API documentation
- Deployment guide

### Phase 7: Testing & Launch (1.5 hours)
- End-to-end testing
- Stripe test mode verification
- Production deployment
- Monitoring setup

**Total Estimated Time**: 9-10 hours across all phases

---

## SUCCESS METRICS

- Subscription adoption rate (% of users subscribing)
- Average revenue per user (ARPU)
- Churn rate (monthly cancellation %)
- Upgrade rate (free → Pro)
- Revenue per month (MRR)
- Feature usage by tier (validate feature value)
- Multiplier impact on retention

---

## ROLLBACK PLAN

If needed to disable Premium feature:
1. Hide Subscription tab (conditional render)
2. Disable multiplier application (set to 1.0x for all)
3. Pause new subscriptions (show "Coming Soon")
4. Honor existing subscriptions until expiry
5. No data loss, fully reversible

---

## LAUNCH CHECKLIST

Before going live:
- [ ] Stripe account configured
- [ ] Database migration tested
- [ ] All endpoints tested locally
- [ ] Webhook testing complete
- [ ] UI/UX tested on all devices
- [ ] Documentation updated
- [ ] Email templates created
- [ ] Payment method tested with real Stripe test card
- [ ] Multiplier math verified with samples
- [ ] Admin dashboard tested
- [ ] Analytics tracking added
- [ ] Support team trained
- [ ] Legal (terms, privacy) reviewed

---

**Status**: Scope complete, ready for Phase 1 (Database)
**Next Action**: Create migration script and backend endpoints
**Estimated Launch**: 2-3 weeks (including testing + minor iterations)
