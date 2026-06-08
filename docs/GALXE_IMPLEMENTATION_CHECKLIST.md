# Multi-Project Quests & Galxe Integration - Detailed Checklist

## PHASE 1: MULTI-PROJECT QUESTS ✅ 100% COMPLETE

### Database Schema
- [x] Created `airpoints_projects` table (id, name, type, owner_id, status, config, created_at)
- [x] Added `project_id` FK to `quests` table
- [x] Added `project_id` FK to `daily_streaks` table
- [x] Set up RLS policies for project access
- [x] Created indexes on project_id for performance
- [x] Seeded 3 sample projects (Atlas, Flipper, Partner Program)

### Backend API
- [x] `GET /api/projects/list` - Lists all active projects (fixed with service role key)
- [x] `GET /api/projects/quests` - Fetches project-specific quests (fixed with service role key)
- [x] `POST /api/projects/complete-quest` - Complete quest with multiplier support
- [x] `POST /api/admin/projects` - Create new projects (fixed with service role key)
- [x] `GET /api/admin/projects` - Get project statistics (fixed with service role key)
- [x] All endpoints use Bearer token authentication
- [x] All endpoints verify user role/permissions
- [x] All endpoints properly apply subscription multipliers

### Frontend Components
- [x] Updated `QuestsPanel` component
  - [x] Project dropdown selector with auto-selection
  - [x] Real-time project switching
  - [x] Display project info card
  - [x] Quest list filtered by project
  - [x] Complete button with loading state
  - [x] Fixed useEffect to wait for auth before fetching
  - [x] Fixed token authentication (uses session.access_token)
- [x] Created `AdminProjectsPanel` component
  - [x] List all projects with badges
  - [x] Create project form (name, type, description)
  - [x] Form validation and error handling
  - [x] Success/error messaging
  - [x] Fixed useEffect to wait for auth before fetching

### Documentation
- [x] Created `/docs/MULTI_PROJECT_QUESTS_SCOPE.md` (300+ lines)
  - [x] Architecture overview (Hub & Spoke)
  - [x] User guide (how to use Quests tab)
  - [x] B2B partner integration guide
  - [x] White-label customization
  - [x] API reference with curl examples
  - [x] Troubleshooting FAQ
- [x] Created `/docs/MULTI_PROJECT_QUESTS_COMPLETE_ASSESSMENT.md` (this file)

### Testing & Verification
- [x] Verified projects load in Quests tab
- [x] Verified Admin tab shows project management
- [x] Fixed critical auth issues (session token handling)
- [x] Fixed RLS policy access issues (using service role key)
- [x] Verified API endpoints return correct data
- [x] Verified 3 sample projects are seeded with quests

---

## PHASE 2: GALXE INTEGRATION - REQUIREMENTS DEFINED (NOT STARTED)

### R1: Galxe OAuth Integration
**Status:** ❌ NOT STARTED

**Required Changes:**
- [ ] Add `galxe_id` column to `airpoints_roles` table
- [ ] Create `GET /api/auth/galxe/authorize` endpoint
- [ ] Create `GET /api/auth/galxe/callback` endpoint
- [ ] Store OAuth tokens securely (if needed)
- [ ] Add UI button "Link Galxe Account" in settings
- [ ] Create Galxe user mapping logic

**Your Manual Tasks:**
- [ ] Create Galxe developer account (https://galxe.com/developer)
- [ ] Create OAuth application in Galxe dashboard
- [ ] Get Client ID and Client Secret
- [ ] Configure redirect URI: `https://your-domain.com/api/auth/galxe/callback`
- [ ] Add env vars: `GALXE_OAUTH_CLIENT_ID`, `GALXE_OAUTH_CLIENT_SECRET`

**Estimated v0 Time:** 1.5 hours

---

### R2: Webhook Signature Verification
**Status:** ❌ NOT STARTED

**Required Changes:**
- [ ] Implement HMAC-SHA256 signature verification in `/api/galxe/webhook`
- [ ] Extract webhook signature from Galxe headers
- [ ] Compare signatures (timing-safe comparison)
- [ ] Log failed verifications to `audit_logs`
- [ ] Handle webhook payload processing
- [ ] Implement webhook response handling

**Your Manual Tasks:**
- [ ] Generate `GALXE_WEBHOOK_SECRET` (random string)
- [ ] Store in Vercel env vars
- [ ] Add webhook endpoint to Galxe dashboard: `https://your-domain.com/api/galxe/webhook`

**Estimated v0 Time:** 1 hour

---

### R3: Admin UI for Quest Creation/Management
**Status:** ⚠️ PARTIALLY DONE (Basic project creation exists)

**What Exists:**
- [x] Project creation form in AdminProjectsPanel
- [x] Project list display with badges

**What's Missing:**
- [ ] Quest creation form (title, description, points, action_type, galxe_quest_id)
- [ ] Quest list for selected project
- [ ] Edit quest form with prepopulated data
- [ ] Delete quest button with confirmation
- [ ] Quest statistics (completion count, points awarded, success rate)
- [ ] Link Galxe task ID UI field
- [ ] Quest type selector (manual/galxe_linked/webhook_triggered)
- [ ] Points/rewards configuration UI

**Required API Endpoints:**
- [ ] `POST /api/admin/quests` - Create quest
- [ ] `PUT /api/admin/quests/:questId` - Update quest
- [ ] `DELETE /api/admin/quests/:questId` - Delete quest
- [ ] `GET /api/admin/quests?project_id=<uuid>` - List project quests with stats

**Estimated v0 Time:** 2-2.5 hours

---

### R4: Testing for Galxe Integration
**Status:** ❌ NOT STARTED

**Required Test Files:**
- [ ] `/tests/galxe-oauth.test.ts`
  - [ ] OAuth authorize flow
  - [ ] OAuth callback flow
  - [ ] Token storage
  - [ ] User mapping (Galxe ID → Airpoints user_id)
- [ ] `/tests/galxe-webhook.test.ts`
  - [ ] Valid webhook signature verification
  - [ ] Invalid signature rejection
  - [ ] Webhook payload parsing
  - [ ] User quest creation
- [ ] `/tests/galxe-quest-complete.test.ts` (e2e)
  - [ ] User completes Galxe quest
  - [ ] Webhook received
  - [ ] Points awarded with multiplier
  - [ ] Transaction logged
  - [ ] Balance updated
- [ ] `/tests/galxe-idempotency.test.ts`
  - [ ] Duplicate webhook (same quest_id) → no duplicate points
  - [ ] Out-of-order webhooks → handled correctly
- [ ] Test coverage: >80%

**Mock Data Generators:**
- [ ] Generate valid Galxe OAuth responses
- [ ] Generate valid webhook payloads
- [ ] Generate signed webhook payloads (with correct HMAC)
- [ ] Generate invalid signatures (for rejection testing)

**Test Report Output:**
- [ ] `/tests/GALXE_TEST_REPORT.md`
  - [ ] Test results summary
  - [ ] Coverage metrics
  - [ ] Known issues/limitations
  - [ ] Test execution time

**Estimated v0 Time:** 1.5 hours

---

### R5: Deployment for Galxe Integration
**Status:** ❌ NOT STARTED

**Required Configurations:**
- [ ] Add env vars to Vercel:
  - [ ] `GALXE_OAUTH_CLIENT_ID`
  - [ ] `GALXE_OAUTH_CLIENT_SECRET`
  - [ ] `GALXE_WEBHOOK_SECRET`
  - [ ] `GALXE_API_KEY` (if needed for API calls)
- [ ] Create `/api/health/galxe` endpoint for deployment checks
- [ ] Pre-deployment verification script
- [ ] Production webhook testing

**Documentation:**
- [ ] Create `/docs/GALXE_DEPLOYMENT.md`
  - [ ] Environment variable setup guide
  - [ ] Webhook configuration steps
  - [ ] SSL certificate requirements
  - [ ] Testing checklist
  - [ ] Troubleshooting guide
- [ ] Update `/docs/MULTI_PROJECT_QUESTS_SCOPE.md` with deployment info
- [ ] Create quick-start guide for integrating Galxe

**Your Manual Tasks:**
- [ ] Set `GALXE_OAUTH_CLIENT_ID` env var in Vercel
- [ ] Set `GALXE_OAUTH_CLIENT_SECRET` env var in Vercel
- [ ] Set `GALXE_WEBHOOK_SECRET` env var in Vercel
- [ ] Configure webhook in Galxe dashboard
- [ ] Test webhook delivery (use Galxe test event)
- [ ] Monitor webhook events in production
- [ ] Test user OAuth flow in production
- [ ] Verify points are awarded correctly

**Estimated v0 Time:** 1 hour

---

## QUEST MANAGEMENT UI - DETAILED SPEC

### When User Clicks "Manage Quests" in Admin Tab

**Step 1: Select Project**
```
[Project Dropdown ▼]
- Atlas
- Flipper
- Partner Program
- [+ Create New Project]
```

**Step 2: Show Project Quests Table**
```
┌─ Project: Atlas ──────────────────────────────────────┐
│                                                        │
│ [+ Create Quest] [Bulk Upload] [Export]              │
│                                                        │
│ Quest List:                                           │
│ ┌──────────────────────────────────────────────────┐  │
│ │ Title │ Points │ Type │ Galxe ID │ Completed │Act│  │
│ ├──────────────────────────────────────────────────┤  │
│ │ Clean DB │ 50 │ manual │ - │ 12 │ ✎ 🗑 │  │
│ │ Cleanup  │    │        │   │    │     │  │
│ ├──────────────────────────────────────────────────┤  │
│ │ [add more rows...]                               │  │
│ └──────────────────────────────────────────────────┘  │
└────────────────────────────────────────────────────────┘
```

**Step 3: Create Quest Form (Modal)**
```
┌─ Create Quest ────────────────────┐
│                                   │
│ Title: [_________________]        │
│ Description: [____________]       │
│ Points: [___]                    │
│ Type: [Manual ▼]                 │
│ - Manual (admin awards manually)  │
│ - Galxe Linked (complete task)   │
│ - Webhook Triggered (event-based) │
│                                   │
│ Action Param:                    │
│ [_____________________________]   │
│                                   │
│ Galxe Task ID (if Galxe Linked):  │
│ [_____________________________]   │
│                                   │
│ [Cancel] [Create]               │
└────────────────────────────────────┘
```

**Step 4: Quest Stats Panel**
```
┌─ Quest Statistics ──────────────────┐
│                                     │
│ Total Quests in Project: 12         │
│ Total Completions This Month: 342   │
│ Total Points Awarded: 18,945        │
│ Avg Points per User: 87.3           │
│ Completion Rate: 68%                │
│                                     │
│ Top Quests (by completions):        │
│ 1. "Clean Database" - 156 times     │
│ 2. "Daily Login" - 142 times        │
│ 3. "Refer Friend" - 44 times        │
│                                     │
└─────────────────────────────────────┘
```

---

## IMPLEMENTATION ORDER (RECOMMENDED)

1. **Quest Management UI** (Start with this for immediate user value)
   - Quest list display
   - Create quest form
   - Edit quest modal
   - Delete with confirmation
   - Stats dashboard

2. **Galxe OAuth Integration** (Link user accounts)
   - OAuth endpoints
   - User mapping
   - Link account button

3. **Galxe Webhook** (Process quest completions)
   - Signature verification
   - Webhook handler
   - Points awarding logic

4. **Testing Suite** (Comprehensive test coverage)
   - Unit tests for each component
   - e2e tests for full flow
   - Integration tests

5. **Deployment & Documentation** (Go live)
   - Environment setup
   - Health checks
   - Monitoring
   - User documentation

---

## CRITICAL SUCCESS FACTORS

### For User/Manual Setup:
1. ✅ Have Galxe API credentials ready before starting R1
2. ✅ Use production domain (not localhost) for OAuth redirects
3. ✅ Keep webhook secret secure (rotate if compromised)
4. ✅ Monitor webhook delivery logs for failures

### For v0 Implementation:
1. ✅ Use service role key for admin queries (bypass RLS)
2. ✅ Implement timing-safe signature verification
3. ✅ Add comprehensive error logging
4. ✅ Use async/await properly (no race conditions)
5. ✅ Implement idempotency for webhooks (handle duplicates)

---

## NOTES

- **Current Status:** Phase 1 is production-ready. Phase 2 ready to start.
- **No Disruption:** All changes are isolated to new tables/endpoints/components.
- **Backward Compatible:** Existing Quests tab functionality fully preserved.
- **User-Ready:** Admin can already create and manage projects via UI.
- **Next Step:** Ready to begin R1 (Galxe OAuth) when you have API credentials.
