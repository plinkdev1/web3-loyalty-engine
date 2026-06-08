# Phase 2: Galxe Integration + Quest Management UI - Complete Implementation Plan

## Overview
Build the complete Galxe + Multi-Project Quests system. This includes:
1. **Phase 2C**: Quest Management UI (Create/Edit/Delete quests in admin)
2. **Phase 2A**: Galxe API Integration (OAuth + API key management)
3. **Phase 2B**: Webhook System (Quest completion verification)
4. **Phase 2D**: Testing Suite (End-to-end testing)
5. **Phase 2E**: Documentation & Deployment

---

## Phase 2C: Quest Management UI - CREATE/EDIT/DELETE QUESTS

### Purpose
Admin dashboard to manage quests within projects without direct database access.

### Requirements

#### UI Components
- **Project selector** → Choose which project's quests to manage
- **Quest list** → Display all quests for selected project
- **Create button** → Opens form to create new quest
- **Edit button** → Opens form to edit existing quest
- **Delete button** → Removes quest with confirmation
- **Form fields**:
  - Title (required, string, max 255)
  - Description (optional, text, max 1000)
  - Points (required, integer, min 1, max 10000)
  - Required Action (dropdown: task_completion, referral, survey, galxe_quest, custom)
  - Action Parameters (JSON editor or field-based depending on action type)
  - Status (dropdown: active, inactive, archived)
  - Galxe Quest ID (optional, string - for linking to Galxe)

#### API Endpoints Needed
1. **POST /api/admin/quests** - Create new quest
   - Body: `{ projectId, title, description, points, requiredAction, actionParam, status }`
   - Returns: `{ success, quest }`

2. **PUT /api/admin/quests/:questId** - Update existing quest
   - Body: `{ title, description, points, requiredAction, actionParam, status }`
   - Returns: `{ success, quest }`

3. **DELETE /api/admin/quests/:questId** - Delete quest
   - Returns: `{ success }`

4. **GET /api/admin/quests?projectId=:id** - List quests for project
   - Returns: `{ quests }`

#### Database Changes
- Add `galxe_quest_id` column to `quests` table (optional for linking)
- Ensure proper RLS policies for quest management

#### Frontend Implementation
- Create `QuestManagementPanel` component in `/app/page.tsx`
- Add to Admin tab as new section
- Integrate with existing project selector
- Add form validation and error handling

---

## Phase 2A: Galxe API Integration - OAUTH & API KEY MANAGEMENT

### Purpose
Enable admins to connect their Galxe accounts and sync quest data with Galxe.

### Requirements

#### Galxe Docs Analysis (Correct Endpoint)
```
API Endpoint: https://graphigo-business.prd.galaxy.eco/query
Authentication: access-token header
Type: GraphQL
Access: Requires paid Galxe tier for creating spaces
```

#### UI Components
- **Galxe Connection Settings** in Admin panel
  - "Connect Galxe Account" button
  - Display connected status (API key exists/doesn't exist)
  - Input field for API token (masked display)
  - "Save Token" button
  - "Disconnect" button

- **Quest Galxe Linking**
  - When creating/editing quest: option to link to Galxe quest
  - Search Galxe quests dropdown (queries Galxe API)
  - Display linked Galxe quest info
  - Unlink button

#### API Endpoints Needed
1. **POST /api/admin/galxe/connect** - Save Galxe API token
   - Body: `{ apiToken, spaceId (optional) }`
   - Returns: `{ success, verified }`
   - Action: Encrypt and store in airpoints_galxe_config table

2. **GET /api/admin/galxe/status** - Check connection status
   - Returns: `{ connected, spaceName (if connected), expiresAt }`

3. **GET /api/admin/galxe/quests** - List available Galxe quests
   - Query: `?spaceId=:id`
   - Returns: `{ quests: [ { id, name, status, participants } ] }`

4. **POST /api/admin/quests/link-galxe** - Link quest to Galxe
   - Body: `{ questId, galxeQuestId }`
   - Returns: `{ success, quest }`

#### Database Changes
- Create `airpoints_galxe_config` table:
  ```sql
  CREATE TABLE airpoints_galxe_config (
    id UUID PRIMARY KEY,
    admin_id UUID REFERENCES auth.users,
    api_token TEXT (encrypted),
    space_id TEXT,
    space_name TEXT,
    created_at TIMESTAMP,
    updated_at TIMESTAMP
  );
  ```

#### Frontend Implementation
- Add Galxe settings section to Admin tab
- Create connection form with token input
- Add "Link to Galxe" option in quest creation form
- Show linked status on quest cards

---

## Phase 2B: Webhook System - QUEST COMPLETION VERIFICATION & POINTS AWARD

### Purpose
When Galxe users complete a linked quest, automatically award Airpoints.

### Requirements

#### Webhook Flow
1. User completes quest in Galxe
2. Galxe sends webhook to `/api/galxe/webhook`
3. Verify webhook signature (using secret)
4. Update user_quests.status = 'completed'
5. Award points via `/api/projects/complete-quest`
6. Update airpoints_balances
7. Log transaction

#### API Endpoints Needed
1. **POST /api/galxe/webhook** - Receive quest completion from Galxe
   - Headers: Signature verification
   - Body: `{ eventType, userId, questId, timestamp }`
   - Returns: `{ success }`
   - Action: Award points, update user_quests

2. **GET /api/admin/galxe/webhook-secret** - Get webhook secret
   - Returns: `{ secret, endpointUrl }`

3. **POST /api/admin/galxe/webhook-secret/rotate** - Rotate webhook secret
   - Returns: `{ newSecret, oldSecretRevoked }`

#### Database Changes
- Add to `quests` table: `galxe_quest_id` (for linking, already exists)
- Create `galxe_webhook_logs` table for debugging:
  ```sql
  CREATE TABLE galxe_webhook_logs (
    id UUID PRIMARY KEY,
    event_type TEXT,
    user_id UUID,
    quest_id UUID,
    galxe_quest_id TEXT,
    status TEXT (success/failed),
    response JSONB,
    created_at TIMESTAMP
  );
  ```

#### Frontend Implementation
- Display webhook configuration in Galxe settings
- Show webhook secret and endpoint URL
- Provide copy-to-clipboard for webhook URL and secret
- Add "Test Webhook" button for manual testing

---

## Phase 2D: Testing & Validation Suite

### Purpose
Comprehensive testing to ensure the entire system works end-to-end.

### Test Categories

#### 1. Unit Tests
- Quest creation validation
- Points calculation with multipliers
- Galxe API token encryption/decryption
- Webhook signature verification

#### 2. Integration Tests
- Create project → Create quest → Complete quest → Check balance
- Galxe OAuth flow (mock token)
- Webhook receipt and processing
- Transaction logging

#### 3. API Tests
- All CRUD endpoints for projects and quests
- Authentication and authorization
- Error handling (400, 401, 403, 500)
- Rate limiting

#### 4. UI Tests
- Quest creation form submission
- Form validation (required fields, types)
- Edit quest and update
- Delete quest with confirmation
- Galxe connection form
- Webhook secret display and rotation

#### 5. End-to-End Tests
- Complete flow: Admin creates project → Admin creates quest → Admin links to Galxe → User completes quest → Points awarded → Check balance

### Testing Tools
- Jest (unit tests)
- Supertest (API tests)
- React Testing Library (UI tests)
- Playwright or Cypress (E2E tests)

### Test Data
- 3 mock projects (Atlas, Flipper, Partner Program)
- 10 mock quests across projects
- 5 mock users with different subscription tiers
- Mock Galxe API responses

---

## Phase 2E: Documentation & Deployment

### Documentation Files
1. **QUEST_MANAGEMENT_GUIDE.md**
   - How to create, edit, delete quests
   - Field explanations
   - Best practices for quest design

2. **GALXE_INTEGRATION_GUIDE.md**
   - How to connect Galxe account
   - How to link quests to Galxe
   - Testing with Galxe sandbox

3. **WEBHOOK_SETUP_GUIDE.md**
   - Webhook URL and secret setup
   - How to configure in Galxe dashboard
   - Testing webhooks with curl

4. **TROUBLESHOOTING.md**
   - Common issues and solutions
   - Debugging tips
   - Where to get help

### Deployment Checklist
- [ ] Ensure all env vars set (Galxe API endpoint URL, service role key, anon key)
- [ ] Database migrations run (create galxe_config table, add galxe_quest_id column)
- [ ] RLS policies for new tables
- [ ] Rate limiting configured for webhook endpoint
- [ ] Error monitoring set up (Sentry or similar)
- [ ] Backup strategy for Galxe API tokens
- [ ] Production Galxe space created and credentials set

---

## Implementation Order & Time Estimates

### Priority 1: Quest Management UI (Phase 2C) - 2.5 hours
- **Estimated v0 work**: 2.5 hours
- **Your work**: None
- **Blocking**: Nothing - can be done immediately
- **Result**: Admins can create/edit/delete quests in UI

### Priority 2: Galxe Connection UI (Phase 2A) - 1.5 hours
- **Estimated v0 work**: 1.5 hours
- **Your work**: Get Galxe API credentials (if you have paid tier)
- **Blocking**: Phase 2A.1 (connection form) but NOT Phase 2A.2 (token validation)
- **Result**: UI ready to accept Galxe tokens (validation will fail until you have credentials)

### Priority 3: Webhook System (Phase 2B) - 1.5 hours
- **Estimated v0 work**: 1.5 hours
- **Your work**: Configure webhook secret in admin panel
- **Blocking**: Nothing - endpoints ready to receive webhooks
- **Result**: System ready to process Galxe quest completions

### Priority 4: Testing Suite (Phase 2D) - 1.5 hours
- **Estimated v0 work**: 1.5 hours
- **Your work**: Run tests, report issues
- **Blocking**: Can be done anytime
- **Result**: Comprehensive test coverage with mock data

### Priority 5: Documentation (Phase 2E) - 1 hour
- **Estimated v0 work**: 1 hour
- **Your work**: Review and test docs
- **Blocking**: Done last
- **Result**: Complete implementation guide for production

**Total v0 work: 8.5 hours**
**Total your work: Minimal (only if you get Galxe credentials)**

---

## Success Criteria

### Phase 2C Complete
- [x] Admins can create quests via UI
- [x] Admins can edit quests via UI
- [x] Admins can delete quests via UI
- [x] Quest form validation working
- [x] Quest list displays all quests for project

### Phase 2A Complete
- [x] Galxe settings visible in Admin panel
- [x] Can paste and save Galxe API token
- [x] Token displayed as masked (not visible in plaintext)
- [x] Connection status shown correctly
- [x] (If you have credentials) Token validation works

### Phase 2B Complete
- [x] Webhook endpoint created
- [x] Webhook secret generated and displayed
- [x] Webhook logs table created
- [x] Manual webhook testing possible

### Phase 2D Complete
- [x] Unit tests run and pass
- [x] Integration tests run and pass
- [x] API tests run and pass
- [x] UI tests run and pass

### Phase 2E Complete
- [x] Documentation files created
- [x] Deployment checklist completed
- [x] Ready for production deployment

---

## Current System Architecture

```
Admin Dashboard
  ├── Projects Tab
  │   ├── List projects (existing)
  │   ├── Create project (existing)
  │   └── Edit project (NEW)
  │       ├── Quest Management (NEW - Phase 2C)
  │       │   ├── Create quest
  │       │   ├── Edit quest
  │       │   ├── Delete quest
  │       │   └── Link to Galxe (Phase 2A)
  │       └── Galxe Settings (Phase 2A)
  │           ├── Connect Galxe token
  │           ├── View connection status
  │           ├── View webhook secret
  │           └── Rotate webhook secret
  │
  ├── Galxe Integration (Phase 2A)
  │   ├── API Settings
  │   ├── Webhook Configuration
  │   └── Test Connection
  │
  └── Quests Tab (Existing)
      ├── Select project
      └── View available quests

Backend API
  ├── /api/projects/* (existing)
  ├── /api/admin/projects/* (existing)
  ├── /api/admin/quests/* (NEW - Phase 2C)
  ├── /api/admin/galxe/* (NEW - Phase 2A)
  ├── /api/galxe/webhook (NEW - Phase 2B)
  └── /api/projects/complete-quest (existing - integrate with Phase 2B)

Database
  ├── airpoints_projects (existing)
  ├── quests (existing + galxe_quest_id)
  ├── airpoints_galxe_config (NEW - Phase 2A)
  └── galxe_webhook_logs (NEW - Phase 2B)
```

---

## What's Ready vs. What Needs Building

### Already Complete (Phase 1)
- [x] Multi-project architecture
- [x] Project creation and listing
- [x] Quest listing by project
- [x] Points awarding with multipliers
- [x] Admin dashboard UI
- [x] Authentication & authorization

### Ready to Build (Phase 2)
- [ ] Quest creation form (Phase 2C)
- [ ] Quest edit form (Phase 2C)
- [ ] Quest delete function (Phase 2C)
- [ ] Galxe token storage (Phase 2A)
- [ ] Galxe API integration (Phase 2A)
- [ ] Webhook endpoint (Phase 2B)
- [ ] Webhook verification (Phase 2B)
- [ ] Testing suite (Phase 2D)
- [ ] Documentation (Phase 2E)

---

## Next Actions

1. **START NOW**: Phase 2C Quest Management UI
   - No prerequisites
   - Can be done immediately
   - Provides immediate admin value

2. **THEN**: Phase 2A Galxe Integration UI
   - Connection form ready even without credentials
   - Token validation will be built but won't work until you have Galxe API access

3. **THEN**: Phase 2B Webhook System
   - Backend endpoints ready
   - Can be tested with mock data

4. **THEN**: Phase 2D Testing Suite
   - Comprehensive coverage
   - Mock Galxe responses for testing

5. **FINALLY**: Phase 2E Documentation
   - Complete guides for admins
   - Deployment to production

---

## Notes

- System is designed to be **future-proof** for Galxe integration
- **No current Galxe credentials needed** to build the UI and endpoints
- Token validation will fail gracefully until credentials are available
- Webhook system will accept requests but won't validate signatures until secret is configured
- All components follow existing patterns in the codebase
- Database migrations will be SQL files in `/scripts/` folder
- No disruption to existing website functionality
