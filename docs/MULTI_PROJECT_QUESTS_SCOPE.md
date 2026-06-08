# Multi-Project Quests System - Scope & Architecture

## Overview
Implement a scalable multi-project Quests system in Airpoints Master Dashboard that supports internal projects (Atlas, Flipper), B2B partners, and white-label brands. Each project maintains its own quests, dailies, and custom actions while earning points in the unified Airpoints ecosystem.

## Architecture Design

### Core Concept: Hub & Spoke Model
- **Hub**: Quests tab with project dropdown/tabs selector
- **Spoke**: Each project has isolated quest list, dailies, and custom earning logic
- **Bridge**: All projects funnel earnings into unified airpoints_balances (master)

### Data Model

#### New Table: `airpoints_projects`
```sql
CREATE TABLE airpoints_projects (
  id UUID PRIMARY KEY,
  name TEXT NOT NULL,           -- e.g., "Atlas", "Flipper", "Partner X"
  type TEXT NOT NULL,           -- CHECK('internal', 'b2b', 'whitelabel')
  description TEXT,
  owner_id UUID REFERENCES auth.users(id),
  config JSONB,                 -- Custom config per project (actions, rewards)
  status VARCHAR DEFAULT 'active',
  created_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ
)
```

#### Updated Table: `quests`
Add column: `project_id UUID REFERENCES airpoints_projects(id)`

#### Updated Table: `daily_streaks`
Add column: `project_id UUID REFERENCES airpoints_projects(id)`

### Projects Configuration

#### Atlas (Internal)
- Type: internal
- Quests: Cleanup tasks, community moderation, collection management
- Reward: 25-100 pts per quest
- Daily: 5 pts login bonus
- Custom Actions: cleanup_item, moderate_content, create_collection

#### Flipper (Internal)
- Type: internal
- Quests: Game bets, tournament wins, social sharing
- Reward: 50-200 pts per quest
- Daily: 10 pts login bonus
- Custom Actions: place_bet, win_game, share_result

#### Partners (B2B)
- Type: b2b
- Quests: Brand-specific activities (e.g., "Complete Partner Survey")
- Reward: Custom per partner agreement
- Branding: Partner logo, custom colors in UI
- API: Partners manage quests via REST API + dashboard

#### White-Label
- Type: whitelabel
- Full customization: UI, branding, quests
- Isolation: Complete data separation
- Multi-tenant: Multiple white-label instances possible

## UI Structure

### Quests Tab Navigation
```
┌─ Quests Tab ─────────────────────────────────┐
│ [Project Dropdown v]                         │
│ ├─ Atlas Quests (internal)                   │
│ ├─ Flipper Quests (internal)                 │
│ ├─ Partner X Quests (b2b)                    │
│ └─ My Brand (whitelabel)                     │
│                                              │
│ ┌─ Daily Streak ─────────────────────────┐   │
│ │ Current: 5 days | Longest: 12 days     │   │
│ │ [Claim Daily Reward (5 pts)]            │   │
│ └────────────────────────────────────────┘   │
│                                              │
│ ┌─ Available Quests ──────────────────────┐  │
│ │                                          │  │
│ │ [Quest Card 1]  50 pts | Cleanup tasks │  │
│ │ [Quest Card 2] 100 pts | Moderation    │  │
│ │ [Quest Card 3]  75 pts | Collections  │  │
│ │                                          │  │
│ └────────────────────────────────────────┘   │
└──────────────────────────────────────────────┘
```

### Project-Specific UI
- Dropdown selector with project logos/icons
- Tab-like tabs for quick switching (if <= 5 projects)
- Filtered quest list per project
- Separate daily streak per project (or unified?)
- Project branding in card headers

## Backend API Structure

### New Endpoints
1. `GET /api/projects` - List projects user can access
2. `GET /api/projects/:id/quests` - Quests for project
3. `GET /api/projects/:id/dailies` - Daily streak for project
4. `POST /api/projects/:id/quests/complete` - Complete project quest
5. `GET /api/admin/projects` - List all projects (admin)
6. `POST /api/admin/projects` - Create project (admin)

### Updated Endpoints
- `/api/quests/list` → Filter by project_id
- `/api/quests/complete` → Include project_id
- `/api/daily/claim` → Project-specific dailies

## Points Flow
```
User completes Atlas quest (cleanup_item)
  → POST /api/projects/atlas/quests/complete
  → Mark user_quest.status = 'completed'
  → Award base_points × multiplier
  → Create transaction (source_app = 'atlas_quest')
  → Update airpoints_balances (unified)
  → Slave apps (Atlas) see updated balance
```

## Scalability Features

1. **Project Isolation**: Each project owns its quests/dailies
2. **Role-Based**: Each project has owner/editor/viewer roles
3. **Custom Config**: Per-project action types and rewards
4. **Multi-Tenant**: Unlimited projects, unlimited users per project
5. **Audit Trail**: All transactions track project_id source
6. **API-First**: Partners manage via API + Admin UI

## Migration Path
- Phase 1: Create airpoints_projects table
- Phase 2: Set up Atlas project with sample quests
- Phase 3: Add Flipper project
- Phase 4: Enable B2B partner onboarding
- Phase 5: White-label customization layer

## Success Metrics
- Projects created: Atlas + Flipper + 1 Partner
- Quest completion rate: >40% Atlas users
- Points earned from quests: >25% of daily revenue
- Partner engagement: >60% questcompletion

## User Guide - End Users

### How to Complete Project Quests

1. **Open Quests Tab** in your Airpoints Master Dashboard
2. **Select Project** from dropdown (e.g., "Atlas", "Flipper")
3. **View Available Quests** for that project
4. **Click "Complete"** on any quest to start
5. **Earn Points** - instantly added to unified Airpoints balance
6. **Multipliers Apply** - Pro users get 1.5x, Pro+ get 2x

### Daily Rewards Per Project

Each project has its own daily login streak:
- **Atlas Daily**: 5 pts for consecutive logins
- **Flipper Daily**: 10 pts for consecutive logins
- **Partner X Daily**: Custom (negotiated)

Streaks reset independently per project if you miss a day.

### Points Redemption

All project earnings go to unified `airpoints_balances`. Redeem for:
- Airpoints ecosystem rewards
- Partner offers (if cross-project enabled)
- Currency conversion (if available)

## B2B Partner Integration Guide

### Creating a B2B Partner Project

**Step 1: Admin Creates Project**
```bash
curl -X POST https://app.airpoints.com/api/admin/projects \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Acme Corp Partner",
    "type": "b2b",
    "description": "B2B partnership with Acme Corp",
    "config": {
      "base_quest_points": 100,
      "daily_points": 20,
      "revenue_share": 0.2
    }
  }'
```

**Step 2: Partner Defines Quests**
Partner owner uses Admin UI or API to create:
- Custom quest titles and actions
- Point values per quest
- Required actions (survey, referral, etc.)

**Step 3: Users Access Partner Quests**
- Select "Acme Corp Partner" from project dropdown
- Complete partner-specific quests
- Earn points in unified balance
- Redeem via partner's reward system

### Revenue Model for B2B

| Model | Rate | Example |
|-------|------|---------|
| Per Completion | $0.10/quest | 1000 completions = $100 |
| Monthly Minimum | $500 | Guaranteed revenue |
| Revenue Share | 20% of partner LTV | $1000 LTV increase = $200 |
| White-Label Package | $2000/month + 20% share | Full custom setup |

### Partner API for Quest Management

**List Partner Quests**
```
GET /api/admin/projects/<project_id>/quests
```

**Create Quest**
```
POST /api/admin/projects/<project_id>/quests
Body: { title, description, points, required_action, action_param }
```

**Get Partner Analytics**
```
GET /api/admin/projects/<project_id>/stats
Response: { 
  total_users: 500,
  completed_quests: 1250,
  avg_points_per_user: 87.5,
  revenue_this_month: "$125"
}
```

## White-Label Customization

### For White-Label Brands

1. **Dedicated Project** with full customization
2. **Custom Branding**: Logo, colors, fonts
3. **Isolated Data**: Complete separation from other projects
4. **Admin Dashboard**: Brand-only analytics and quest management
5. **Revenue Share**: 20% of total Airpoints earned by brand users

### Example: "MyBrand Labs"

```json
{
  "name": "MyBrand Labs",
  "type": "whitelabel",
  "owner_id": "<brand_admin_user_id>",
  "config": {
    "branding": {
      "logo_url": "https://mybrand.com/logo.png",
      "primary_color": "#FF5733",
      "brand_name": "MyBrand Labs"
    },
    "quests": {
      "base_points": 100,
      "daily_bonus": 15
    }
  }
}
```

## Implementation Checklist

- [x] Create `airpoints_projects` table with RLS
- [x] Add `project_id` FK to `quests` table
- [x] Add `project_id` FK to `daily_streaks` table
- [x] Implement `/api/projects/list` endpoint
- [x] Implement `/api/projects/quests` endpoint with filtering
- [x] Implement `/api/projects/complete-quest` with project context
- [x] Implement `/api/admin/projects` for project creation
- [x] Update `QuestsPanel` React component with project selector
- [x] Seed Atlas, Flipper, Partner Program projects
- [x] Seed sample quests for each project
- [ ] Create admin UI for project management
- [ ] Add analytics dashboard per project
- [ ] Implement Galxe integration for each project
- [ ] Deploy to production
- [ ] Partner onboarding docs

## Troubleshooting

**Q: Quests not loading?**
A: Check project_id FK in quests table. Ensure user has access to project.

**Q: Points not awarded?**
A: Verify user subscription multiplier in user_subscriptions table.

**Q: Project dropdown empty?**
A: Check airpoints_projects.status = 'active' and RBAC policies.
