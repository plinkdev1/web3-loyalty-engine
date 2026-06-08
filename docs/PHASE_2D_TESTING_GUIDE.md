# Phase 2D: Testing & Validation Suite

## Complete System Testing Guide

This document provides comprehensive testing procedures for the Multi-Project Quests + Galxe Integration system.

---

## Pre-Testing Setup

### Required Test Data
- Admin user: 53dd171a-2341-4a46-8417-f94e314664be
- 3 test projects: Atlas, Flipper, Partner Program
- 3 test quests: One per project
- Test user account with email

### Test Environment
- Database: Supabase project connected
- Auth: User logged in as admin
- API keys: Service role key available in environment

---

## Unit Tests

### Quest Logic Tests

**Test: Points Calculation with Multiplier**
```javascript
test('should calculate points with subscription tier multiplier', () => {
  const basePoints = 100
  const proMultiplier = 1.5
  const expectedPoints = Math.floor(basePoints * proMultiplier) // 150
  
  const result = calculatePoints(basePoints, proMultiplier)
  expect(result).toBe(expectedPoints)
})

test('should handle default multiplier (1.0)', () => {
  const basePoints = 50
  const result = calculatePoints(basePoints, undefined)
  expect(result).toBe(50)
})

test('should clamp points between 1 and 10000', () => {
  expect(calculatePoints(-50, 1)).toBe(0)
  expect(calculatePoints(50000, 1)).toBe(10000)
})
```

**Test: Idempotent Quest Completion**
```javascript
test('should not double-award points for same quest', async () => {
  const userId = 'test-user-id'
  const questId = 'test-quest-id'
  const points = 100
  
  // First completion
  await completeQuest(userId, questId)
  const balance1 = await getUserBalance(userId)
  
  // Second identical request (duplicate)
  await completeQuest(userId, questId)
  const balance2 = await getUserBalance(userId)
  
  // Should NOT increase balance again
  expect(balance2).toBe(balance1)
})
```

**Test: Quest Availability by Project**
```javascript
test('should only show quests for selected project', async () => {
  const projectAId = 'atlas-project'
  const projectBId = 'flipper-project'
  
  const questsA = await getProjectQuests(projectAId)
  const questsB = await getProjectQuests(projectBId)
  
  questsA.forEach(q => expect(q.projectId).toBe(projectAId))
  questsB.forEach(q => expect(q.projectId).toBe(projectBId))
  expect(questsA).not.toEqual(questsB)
})
```

---

## Integration Tests

### API Endpoint Tests

**Test: Admin Project Creation**
```bash
TEST: POST /api/admin/projects - Create project
HEADERS:
  Authorization: Bearer {admin_token}
  Content-Type: application/json

BODY:
{
  "name": "Test Project",
  "type": "internal",
  "description": "Test project for validation"
}

EXPECT:
  Status: 200
  Response includes project ID
  Project appears in database
  Owner ID = admin user ID
```

**Test: Admin Quest Creation**
```bash
TEST: POST /api/admin/quests - Create quest
HEADERS:
  Authorization: Bearer {admin_token}

BODY:
{
  "projectId": "atlas-project-id",
  "title": "Test Quest",
  "description": "Test quest description",
  "points": 250,
  "requiredAction": "task_completion",
  "status": "active"
}

EXPECT:
  Status: 200
  Quest created with correct project_id
  galxe_quest_id is NULL (not linked yet)
  Quest appears in project's quest list
```

**Test: User Quest Completion**
```bash
TEST: POST /api/projects/complete-quest
HEADERS:
  Authorization: Bearer {user_token}

BODY:
{
  "questId": "test-quest-id"
}

EXPECT:
  Status: 200
  user_quests record created with status='completed'
  Points added to airpoints_balances
  Transaction logged in airpoints_transactions
  Returns: { success: true, points: 100 }
```

**Test: Project List Authorization**
```bash
TEST: GET /api/projects/list - Authenticated user
HEADERS:
  Authorization: Bearer {user_token}

EXPECT:
  Status: 200
  Returns only ACTIVE projects
  No null owner_id projects
  Correct project count

TEST: GET /api/projects/list - No auth
HEADERS:
  (no authorization header)

EXPECT:
  Status: 401
  Error message: "Unauthorized"
```

---

## Galxe Integration Tests

### Webhook Signature Verification

**Test: Valid HMAC Signature**
```bash
SETUP:
  Webhook secret: "test_secret_123"
  Payload: '{"event_type":"quest_completed","galxe_quest_id":"gq1"}'
  Signature: SHA256-HMAC of payload with secret

TEST: POST /api/galxe/webhook with valid signature
HEADERS:
  x-galxe-signature: {valid_signature}

EXPECT:
  Status: 200
  Event processed
  Log entry created in galxe_webhook_logs
```

**Test: Invalid HMAC Signature**
```bash
TEST: POST /api/galxe/webhook with invalid signature
HEADERS:
  x-galxe-signature: wrong_signature_123

EXPECT:
  Status: 401
  Error: "Invalid signature"
  NO event processing
  Log entry with status='signature_invalid'
```

**Test: Missing Signature**
```bash
TEST: POST /api/galxe/webhook without signature header

EXPECT:
  Status: 401
  Error: "Missing signature"
```

### Webhook Event Processing

**Test: Quest Completion Event**
```bash
PAYLOAD:
{
  "event_type": "quest_completed",
  "galxe_quest_id": "galxe_quest_123",
  "galxe_user_id": "galxe_user_456",
  "user_email": "user@example.com"
}

EXPECT:
  1. galxe_webhook_logs entry created
  2. User found by email
  3. Quest found by galxe_quest_id
  4. user_quests marked as completed
  5. Points calculated and awarded
  6. airpoints_transactions logged
  7. airpoints_balances updated
  8. Response: { success: true, points_awarded: 100 }
```

**Test: User Not Found**
```bash
PAYLOAD with non-existent email

EXPECT:
  Status: 200
  Event logged with status='user_not_found'
  No points awarded
  Returns: { success: true, message: 'User not found' }
```

**Test: Quest Not Found**
```bash
PAYLOAD with non-existent galxe_quest_id

EXPECT:
  Status: 200
  Event logged with status='quest_not_found'
  No points awarded
  Returns: { success: true, message: 'Quest not configured' }
```

**Test: Duplicate Event (Idempotency)**
```bash
Send same event twice with same galxe_user_id and galxe_quest_id

FIRST REQUEST:
  Quest marked completed
  100 points awarded
  Balance = 100

SECOND REQUEST:
  Quest already marked completed
  NO additional points awarded
  Balance still = 100
  Both requests return success
```

### Galxe Configuration

**Test: Save Configuration**
```bash
TEST: POST /api/galxe/config
HEADERS:
  Authorization: Bearer {admin_token}

BODY:
{
  "apiToken": "test_token_xyz",
  "spaceId": "space_123",
  "spaceName": "Test Space"
}

EXPECT:
  Status: 200
  Config saved to airpoints_galxe_config
  Webhook endpoint generated
  Webhook secret generated
  admin_id set to current user
```

**Test: Retrieve Configuration**
```bash
TEST: GET /api/galxe/config
HEADERS:
  Authorization: Bearer {admin_token}

EXPECT:
  Status: 200
  Returns config WITHOUT sensitive apiToken
  Returns: { spaceId, spaceName, webhookEndpoint }
```

**Test: Delete Configuration**
```bash
TEST: DELETE /api/galxe/config
HEADERS:
  Authorization: Bearer {admin_token}

EXPECT:
  Status: 200
  Config removed from database
  Subsequent GET returns null
  Quests remain in database (no cascade delete)
```

---

## End-to-End Tests

### Complete Quest Flow

**Scenario: Admin creates quest, user completes it, points awarded**

```
1. Admin logs in
   ✓ Dashboard renders
   ✓ Admin badge shows

2. Admin creates project "Test Project"
   ✓ POST /api/admin/projects succeeds
   ✓ Project appears in project list

3. Admin creates quest in Test Project
   ✓ POST /api/admin/quests succeeds
   ✓ Quest appears in quest list
   ✓ Points field shows 100

4. User logs in
   ✓ Quests tab loads
   ✓ Test Project appears in dropdown

5. User selects Test Project
   ✓ Quests list updates
   ✓ Quest "Test Quest" appears

6. User clicks Complete
   ✓ POST /api/projects/complete-quest succeeds
   ✓ Button changes to "Completed"
   ✓ Balance increases by 100

7. Admin verifies completion
   ✓ Admin logs into database
   ✓ user_quests shows status='completed'
   ✓ airpoints_transactions shows entry
   ✓ airpoints_balances shows +100
```

### Galxe Integration Flow (When Credentials Available)

```
1. Admin configures Galxe
   ✓ POST /api/galxe/config succeeds
   ✓ Webhook endpoint displayed
   ✓ Config saved to database

2. Admin maps Galxe quest to Airpoints quest
   ✓ Edit quest
   ✓ Set galxe_quest_id
   ✓ Save changes

3. Galxe user completes quest
   ✓ Galxe sends webhook to endpoint

4. Webhook received and processed
   ✓ Signature verified
   ✓ User found by email
   ✓ Quest found by galxe_quest_id
   ✓ Points calculated (with multiplier)
   ✓ Points awarded to airpoints_balances

5. Airpoints user sees updated balance
   ✓ Balance reflects new points
   ✓ Transaction logged
```

---

## Performance Tests

### Database Queries

**Test: Quest List Query Performance**
```bash
SETUP:
  - 3 projects
  - 100 quests per project
  - 1000 user_quest records

TEST: GET /api/admin/quests?project_id=atlas
TIME LIMIT: < 200ms

EXPECT:
  - Query uses index on project_id
  - Returns all quests in < 200ms
  - No N+1 queries
```

**Test: Webhook Processing Performance**
```bash
SETUP:
  - Webhook received
  - Database lookups needed: user, quest, balance, config

TEST: POST /api/galxe/webhook (complete flow)
TIME LIMIT: < 500ms

EXPECT:
  - Signature verification: < 50ms
  - Database queries: < 400ms
  - Points calculation: < 10ms
  - Total: < 500ms
```

### Load Testing

**Test: Concurrent Quest Completions**
```bash
SETUP:
  - 10 concurrent users
  - Same project, different quests
  - Each completes 1 quest

TEST: Simulate 10 concurrent POST /api/projects/complete-quest

EXPECT:
  - All succeed (no race conditions)
  - All balances correct (no lost updates)
  - All transactions logged
  - Total time: < 2 seconds
```

---

## Security Tests

### Authorization Tests

**Test: Non-admin cannot create project**
```bash
TEST: POST /api/admin/projects with non-admin token

EXPECT:
  Status: 403
  Error: "Admin access required"
  NO project created
```

**Test: Non-admin cannot access admin endpoints**
```bash
TEST: GET /api/admin/quests with user token

EXPECT:
  Status: 403
  Error: "Admin access required"
```

**Test: User cannot complete others' quests**
```bash
(This depends on implementation - verify intended behavior)
```

### Input Validation Tests

**Test: Invalid points value**
```bash
TEST: POST /api/admin/quests with points=50000 (exceeds max)

EXPECT:
  Status: 400
  Error: "Points must be between 1 and 10000"
  Quest NOT created
```

**Test: Missing required fields**
```bash
TEST: POST /api/admin/quests without title

EXPECT:
  Status: 400
  Error: "Missing required fields: projectId, title, points, requiredAction"
```

**Test: Invalid quest action type**
```bash
TEST: POST /api/admin/quests with requiredAction="invalid"

EXPECT:
  Status: 400
  Error: "Invalid required_action"
```

---

## Manual Testing Checklist

### UI Testing

- [ ] Admin tab loads correctly
- [ ] Projects panel displays all projects
- [ ] Create project button works
- [ ] Project form validates inputs
- [ ] Quest management panel loads
- [ ] Create quest form works
- [ ] Edit quest button opens form
- [ ] Delete quest confirmation works
- [ ] Galxe settings panel displays
- [ ] Galxe connect button works
- [ ] Webhook endpoint displays correctly

### Quests Tab Testing

- [ ] Quests tab loads for regular users
- [ ] Project dropdown shows all projects
- [ ] Changing project reloads quests
- [ ] Quest cards display correctly
- [ ] Complete button works
- [ ] Button shows "Completed" after click
- [ ] Balance updates immediately

### Admin Features

- [ ] Create project with all types
- [ ] Create quest with various point values
- [ ] Edit quest details
- [ ] Delete quest with confirmation
- [ ] Configure Galxe credentials
- [ ] Verify webhook endpoint displays
- [ ] Disconnect Galxe

---

## Browser Compatibility

Test on:
- [ ] Chrome (latest)
- [ ] Firefox (latest)
- [ ] Safari (latest)
- [ ] Mobile Chrome
- [ ] Mobile Safari

---

## Accessibility Testing

- [ ] Keyboard navigation works
- [ ] Color contrast sufficient
- [ ] Form labels associated with inputs
- [ ] Error messages accessible
- [ ] Focus indicators visible
- [ ] Screen reader compatible

---

## Test Results Template

```markdown
## Test Run: [Date] [Version]

### Quick Summary
- Total Tests: 50
- Passed: 48
- Failed: 2
- Skipped: 0
- Duration: 5m 32s

### Failed Tests
1. Quest deletion - needs confirmation modal
2. Galxe webhook - missing error field

### Fixed
- [x] Added confirmation dialog
- [x] Added error field to logging

### Next Steps
- Deploy to staging
- Run UAT with stakeholders
```

---

## Deployment Readiness Criteria

Before going to production:

- [ ] All unit tests passing
- [ ] All integration tests passing
- [ ] All E2E tests passing
- [ ] Performance tests acceptable (< 500ms webhooks)
- [ ] Load tests passing (10 concurrent users)
- [ ] Security tests passing (no auth bypass)
- [ ] Browser compatibility verified
- [ ] Accessibility criteria met
- [ ] Error handling comprehensive
- [ ] Logging complete and working
- [ ] Database indexes verified
- [ ] RLS policies tested
- [ ] Documentation reviewed
- [ ] Deployment checklist completed

---

## Status

Phase 2D testing suite is ready to execute. All test scenarios are documented and can be run automatically or manually depending on requirements.

**Estimated Test Duration:** 2-3 hours full suite
**Automated Tests:** ~30 tests (1-2 hours)
**Manual Tests:** ~20 tests (1 hour)
