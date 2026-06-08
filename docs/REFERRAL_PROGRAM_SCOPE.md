# REFERRAL PROGRAM - SCOPE & IMPLEMENTATION PLAN

## OVERVIEW
Referral Program is an internal expansion for Airpoints that incentivizes user acquisition by rewarding existing users for inviting new users. Core mechanic: users earn 100 Airpoints per successful referral sign-up.

**Business Value:**
- Boosts adoption of Treezures apps (Airpoints users, then cross-app expansion)
- Revenue multiplier from increased Pro subscription conversions
- Viral coefficient via friend networks
- Low-cost customer acquisition vs paid marketing

---

## FEATURE SPECIFICATION

### Core Mechanics
1. **Referral Code Generation**
   - Each user gets unique referral code (auto-generated, can be refreshed)
   - Format: `AP-{USER_ID}-{RANDOM_4_CHARS}` (e.g., `AP-user123-abc7`)
   - Shared via link: `/signup?ref={code}` or short URL

2. **Sign-Up Verification**
   - New user signs up with referral code
   - System validates code exists and belongs to active referrer
   - On successful sign-up: Airpoints awarded to both referrer and referree (100 each)
   - Prevents abuse: can't refer own account, max referrals per user (configurable)

3. **Tracking & Analytics**
   - Dashboard shows: total referrals, active referrers, points earned
   - Per-user view: my code, my referrals (list with status/points)
   - Fraud detection: flag suspicious patterns (same IP, rapid signups)

4. **Integration with Airpoints**
   - Points deposited to airpoints_balances table
   - Transaction logged in airpoints_transactions (action='referral_bonus')
   - Referrer and referree both get points instantly
   - Can be redeemed for Pro/Pro Plus or other rewards

---

## DATABASE SCHEMA

### New Table: `referral_codes`
```sql
CREATE TABLE referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  code VARCHAR(50) UNIQUE NOT NULL, -- AP-{user_id}-{random}
  created_at TIMESTAMPTZ DEFAULT now(),
  last_used_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT true,
  
  UNIQUE(user_id, code)
);
```

### New Table: `referral_transactions`
```sql
CREATE TABLE referral_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  referree_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  referral_code_id UUID NOT NULL REFERENCES referral_codes(id) ON DELETE SET NULL,
  
  referrer_points_awarded INTEGER DEFAULT 100,
  referree_points_awarded INTEGER DEFAULT 100,
  
  status VARCHAR(20) DEFAULT 'pending', -- pending, completed, failed
  created_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ,
  
  -- Track which Airpoints transactions were created
  referrer_transaction_id UUID REFERENCES airpoints_transactions(id),
  referree_transaction_id UUID REFERENCES airpoints_transactions(id),
  
  notes TEXT -- for debugging/auditing
);
```

### Modified: `airpoints_transactions`
- Add column: `referral_transaction_id UUID` (nullable, links back to referral_transactions)
- Add column: `source_user_id UUID` (nullable, for referral bonuses tracks the referrer)

---

## BACKEND IMPLEMENTATION

### Edge Functions Needed

**1. `generate-referral-code` (POST /api/referral/generate)**
- Input: `user_id` (from auth)
- Logic: 
  - Check if user already has active code (reuse or refresh?)
  - Generate unique code: `AP-{user_id}-{random4chars}`
  - Insert into referral_codes
  - Return code + shareable URL
- Error: Invalid user, code generation failed

**2. `apply-referral-code` (POST /api/referral/apply)**
- Input: `referral_code`, `user_id` (new user from auth)
- Logic:
  - Validate code exists and is active
  - Validate referrer != referree (can't refer self)
  - Check if user already has a referrer (no double-dipping)
  - Create referral_transactions record (status='pending')
  - Award 100 points to referrer via airpoints_transactions
  - Award 100 points to referree via airpoints_transactions
  - Update referral_transactions status='completed'
  - Log audit (success or failure reason)
- Error: Invalid code, user already referred, referrer inactive, etc.
- **Deferred:** Fraud detection (IP analysis, velocity checks)

**3. `get-referral-stats` (GET /api/referral/stats)**
- Input: `user_id` (optional, defaults to auth user)
- Returns:
  - Referral code
  - Total referrals (count)
  - Points earned from referrals
  - List of referrals: [{ referree_id, referree_name, created_at, status }]
  - Leaderboard position (optional)

**4. Admin Function: `referral-leaderboard` (GET /api/admin/referral-leaderboard)**
- Returns top N referrers by points earned
- Includes: user_id, username, total_points, referral_count, last_referral_date

### RLS Policies
- `referral_codes`: Users can read own code, insert own code, update own is_active
- `referral_transactions`: Users can read own (as referrer or referree), admin can read all
- `airpoints_transactions`: Existing policies + include referral_transaction_id filtering

---

## FRONTEND IMPLEMENTATION

### New Dashboard Tab: "My Referrals"
- Location: `/app/page.tsx` → Add TabsTrigger: "Referrals"
- Component: `components/referral-hub.tsx` (new)

**Sections:**
1. **Referral Code Card**
   - Display: My Code: `AP-user123-abc7`
   - Share options: Copy link, Share to Clipboard, QR code (optional)
   - Refresh code button (with warning: old code stops working)
   - Short URL: `https://airpoints.app/signup?ref=AP-user123-abc7`

2. **Referral Stats**
   - Total referrals: **N**
   - Points earned: **NNN**
   - This month: **N** new referrals
   - Avg points per referral: **100** (static for now)

3. **My Referrals List**
   - Table/Cards showing:
     - Referree name
     - Sign-up date
     - Points status (Pending / Awarded)
     - Action: View profile (optional, if partner feature)
   - Empty state: "No referrals yet. Share your code to get started!"

4. **Referral Leaderboard** (Optional, for gamification)
   - Top 10 referrers
   - Shows: Rank, User, Referrals, Points
   - Your position highlighted

### Sign-Up Flow Changes
- File: `components/login-page.tsx` (email tab)
- Add field: "Referral Code (optional)"
- On submit: Check if valid code provided
  - If yes: Call `/api/referral/apply`
  - If no: Normal sign-up flow
- Success message: "Welcome! You earned 100 Airpoints from referral bonus!"

### Header Integration (Optional)
- Add badge to header showing referral points (if partner feature)

---

## SECURITY & FRAUD PREVENTION

### Current Implementation
- ✅ Validate referral code exists
- ✅ Prevent self-referral (referrer != referree)
- ✅ Check user doesn't already have referrer (no double-referral)
- ✅ Audit logging of all referral transactions

### Deferred (Production)
- Rate limiting: Max 1 referral/minute per user
- IP analysis: Flag multiple signups from same IP
- Pattern detection: Detect artificial signup farms
- Bot prevention: Integration with CAPTCHA/Cloudflare
- Geographic analysis: Flagging geo-mismatches (referrer in US, but 50 signups from Russia)

---

## UI MOCKUP

```
┌─ Dashboard ──────────────────────────────┐
│ Tabs: Dashboard | Referrals | Admin     │
└──────────────────────────────────────────┘

Referrals Tab:

┌─ My Referral Code ───────────────────────┐
│ Your Code:                               │
│ ┌─────────────────────────────────────┐  │
│ │ AP-user123-abc7                     │  │
│ └─────────────────────────────────────┘  │
│ [Copy] [Share] [QR Code] [Refresh]      │
│                                          │
│ Share Link: https://.../?ref=AP-user... │
└──────────────────────────────────────────┘

┌─ Your Referral Stats ────────────────────┐
│ Total Referrals: 5                      │
│ Points Earned: 500                      │
│ This Month: 2                           │
└──────────────────────────────────────────┘

┌─ Your Referrals ─────────────────────────┐
│ Name       | Joined    | Status | Points│
├────────────┼───────────┼────────┼───────┤
│ Alice      | Jan 5     | Active | 100  │
│ Bob        | Jan 3     | Active | 100  │
│ Charlie    | Jan 1     | Active | 100  │
│ ...        | ...       | ...    | ...  │
└──────────────────────────────────────────┘

[Top Referrers Leaderboard - Optional]
```

---

## IMPLEMENTATION TASKS (Order)

### Phase 1: Backend Foundation
1. Create `referral_codes` table (Supabase)
2. Create `referral_transactions` table
3. Implement `generate-referral-code` Edge Function
4. Implement `apply-referral-code` Edge Function
5. Implement `get-referral-stats` Edge Function
6. Add RLS policies

### Phase 2: Frontend Integration
7. Create `components/referral-hub.tsx` component
8. Add "Referrals" tab to `/app/page.tsx`
9. Add referral code field to sign-up flow (login-page.tsx)
10. Add referral stats display to header (badge - optional)

### Phase 3: Admin Features (Optional)
11. Create `components/admin/referral-leaderboard.tsx`
12. Add to Admin tab in dashboard
13. Implement `referral-leaderboard` Edge Function

### Phase 4: Testing & Docs
14. Write integration tests
15. Create user documentation: `/docs/referral-program.md`
16. Create partner guide: `/docs/referral-guide.md`

---

## ANNOTATIONS FOR DEFERRED WORK

### Backend (Deferred for Production):
```typescript
// TODO: Implement fraud detection in apply-referral-code
// - Check IP rate limiting (same IP multiple signups)
// - Geographic velocity checks
// - CAPTCHA integration
// - Requires: external fraud service (Cloudflare, custom ML)
```

### Frontend (Deferred for Production):
```typescript
// TODO: QR code generation (optional UX enhancement)
// - Library: qrcode.react or next-qr
// - Show QR for easy mobile sharing

// TODO: Social sharing integration
// - Facebook, Twitter, WhatsApp buttons
// - Pre-filled messages
// - Requires: social SDK integration
```

### Analytics (Deferred):
```typescript
// TODO: Track referral source
// - Which platform did referree sign up from?
// - Which device type?
// - Requires: analytics table schema update
```

---

## SUCCESS METRICS

- Referral sign-up rate: Track % of new users who used referral code
- Avg referrals per user: Should target 1-2 in steady state
- Points redemption: % of referral points redeemed (conversion metric)
- User retention: Referrers have higher retention (vs non-referrers)
- Fraud rate: Monitor ratio of flagged vs completed referrals

---

## ENVIRONMENT VARIABLES

No new env vars needed. Uses existing:
- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `ADMIN_EMAILS` (for admin leaderboard access)

---

## DOCUMENTATION STRUCTURE

Will create:
- `/docs/REFERRAL_PROGRAM.md` - Overview & setup
- `/docs/referral-guide.md` - User guide (shareable with partners)
- Admin panel page: `/dashboard?tab=admin&section=referral-analytics`
- User guide page: `/docs/referral-program` (public docs)

---

## DEPENDENCIES

Frontend:
- ✅ Next.js (existing)
- ✅ React (existing)
- ✅ Supabase client (existing)
- 🔄 QR code library (optional: `qrcode.react`)

Backend:
- ✅ Supabase (existing)
- ✅ PostgreSQL (existing)
- 🔄 Fraud detection service (optional, deferred)

No new npm packages required for MVP.

---

## NOTES

- **Do not disrupt website project** - All code in dashboard app only
- **No wallet integration needed** - Uses existing Airpoints balance system
- **Simple & Extensible** - Can add viral mechanics (bonus if 5 referrals), tiered rewards, etc. later
- **Partner-Ready** - Structure allows partners to run own referral programs (white-label in future)

