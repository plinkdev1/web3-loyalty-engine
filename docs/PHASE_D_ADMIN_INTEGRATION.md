# PHASE D: ADMIN PANEL INTEGRATION

**Status: READY FOR IMPLEMENTATION**

This phase creates and integrates missing admin components for managing marketplace items, leaderboard sponsors, and burn perks.

## OVERVIEW

Three admin panels need to be created and integrated into the main dashboard Admin tab:

1. **MarketplaceAdminPanel** - Manage marketplace items (CRUD)
2. **LeaderboardSponsorPanel** - Manage sponsor banners
3. **BurnPerksAdminPanel** - Configure and manage burn perks

Each component should follow existing patterns from:
- AdminTierConfigPanel
- AdminConversionStats
- AdminLoyaltyPartners

## REQUIREMENTS

### Component 1: MarketplaceAdminPanel

**File**: `/components/marketplace-admin-panel.tsx`

**Features**:
- List all marketplace items with pagination
- Search/filter by category, price, stock status
- Create new item form (name, description, category, price, stock, tier_required)
- Edit existing items
- Delete items with confirmation
- Inline stock level adjustment
- Publish/unpublish toggle

**Data Model**:
```typescript
interface MarketplaceItem {
  id: string
  name: string
  description: string
  category: string
  price_points: number
  stock_available: number
  min_tier_required: string
  image_url?: string
  published: boolean
  created_at: string
}
```

**API Endpoints Used**:
- `GET /api/admin/marketplace/items`
- `POST /api/admin/marketplace/items`
- `PUT /api/admin/marketplace/items/:id`
- `DELETE /api/admin/marketplace/items/:id`
- `GET /api/admin/marketplace/stats`

**UI Pattern**:
- Use existing Card, Button, Table components
- Add form modal for create/edit
- Show stats: Total items, Total value, Items sold this month
- Real-time sync with useSWR

### Component 2: LeaderboardSponsorPanel

**File**: `/components/leaderboard-sponsor-panel.tsx`

**Features**:
- List active sponsors with banner info
- Create sponsor banner (sponsor_name, logo_url, message, duration)
- Edit sponsor details
- Delete sponsor
- Schedule sponsor activation dates
- Show current sponsor banner on leaderboard

**Data Model**:
```typescript
interface LeaderboardSponsor {
  id: string
  sponsor_name: string
  logo_url: string
  message: string
  active_from: string
  active_until: string
  is_active: boolean
  created_at: string
}
```

**API Endpoints Used**:
- `GET /api/admin/leaderboards/sponsors`
- `POST /api/admin/leaderboards/sponsors`
- `PUT /api/admin/leaderboards/sponsors/:id`
- `DELETE /api/admin/leaderboards/sponsors/:id`

**UI Pattern**:
- Calendar picker for activation dates
- Logo upload field
- Preview banner
- Status indicator (active/inactive/scheduled)

### Component 3: BurnPerksAdminPanel

**File**: `/components/burn-perks-admin-panel.tsx`

**Features**:
- List all available burn perks
- Create new burn perk (name, description, cost, duration, reward)
- Edit perk details
- Delete perks
- Toggle perk availability
- View perk usage statistics

**Data Model**:
```typescript
interface BurnPerk {
  id: string
  name: string
  description: string
  points_required: number
  unlock_duration_days: number
  reward_description: string
  category: string
  is_available: boolean
  sort_order: number
  created_at: string
}
```

**API Endpoints Used**:
- `GET /api/admin/burn/perks`
- `POST /api/admin/burn/perks`
- `PUT /api/admin/burn/perks/:id`
- `DELETE /api/admin/burn/perks/:id`

**UI Pattern**:
- Card-based layout for each perk
- Quick toggle for availability
- Inline editing for sort order (drag-and-drop nice-to-have)
- Show: Total perks, Unlocks this month, Most popular

## INTEGRATION INTO DASHBOARD

### Update: `/app/page.tsx`

Add imports:
```typescript
import { MarketplaceAdminPanel } from '@/components/marketplace-admin-panel'
import { LeaderboardSponsorPanel } from '@/components/leaderboard-sponsor-panel'
import { BurnPerksAdminPanel } from '@/components/burn-perks-admin-panel'
```

Add to admin tab (around line 790):
```typescript
{isAdmin && (
  <TabsContent value="admin" className="space-y-6">
    {/* Existing components */}
    <AdminTierConfigPanel />
    <AdminConversionStats />
    <AdminLoyaltyPartners />
    
    {/* NEW COMPONENTS */}
    <MarketplaceAdminPanel />
    <LeaderboardSponsorPanel />
    <BurnPerksAdminPanel />
    
    {/* Existing components */}
    <AdminProjectsPanel />
    <QuestManagementPanel />
    <GalxeSettingsPanel />
    ...
  </TabsContent>
)}
```

## IMPLEMENTATION ORDER

1. **MarketplaceAdminPanel** (1-1.5 hours)
   - Most complex: CRUD table, filtering, stats
   - Use existing AdminTierConfigPanel as reference
   
2. **LeaderboardSponsorPanel** (45 minutes)
   - Medium complexity: Date scheduling, preview
   
3. **BurnPerksAdminPanel** (45 minutes)
   - Simpler: Card layout, toggle, drag-and-drop optional

## ESTIMATED TIME: 2.5-3 hours

## SHARED PATTERNS TO FOLLOW

From existing components:

```typescript
// Import pattern
import useSWR from 'swr'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

// Data fetching
const { data, mutate } = useSWR('/api/admin/...')

// Error handling
if (error) return <ErrorState message={error.message} />

// Loading state
if (isLoading) return <LoadingSkeletons count={3} />

// Form handling
const [formData, setFormData] = React.useState({...})
const handleCreate = async () => { ... }

// Toast notifications
if (success) toast('Item created successfully')
if (error) toast('Error: ' + error)
```

## DESIGN CONSISTENCY

All three components should:
- Use same color scheme (blue for marketplace, purple for sponsors, orange for burn)
- Use responsive grid layouts
- Have loading skeletons while fetching
- Show empty states gracefully
- Use consistent button styles
- Have confirmation dialogs for delete
- Include error boundaries

## TESTING CHECKLIST

For each component:
- [ ] Create item: form submits and list updates
- [ ] Edit item: changes persist and display updates
- [ ] Delete item: confirmation shows, item removed from list
- [ ] Search/filter: results filtered correctly
- [ ] Loading states: skeletons show while fetching
- [ ] Error handling: errors display gracefully
- [ ] Empty state: shows when no items exist
- [ ] Pagination: works if more than 10 items

## DELIVERABLES

- [ ] `/components/marketplace-admin-panel.tsx` (250-300 lines)
- [ ] `/components/leaderboard-sponsor-panel.tsx` (200-250 lines)
- [ ] `/components/burn-perks-admin-panel.tsx` (200-250 lines)
- [ ] Updated `/app/page.tsx` with imports and integration
- [ ] `/docs/PHASE_D_ADMIN_INTEGRATION_COMPLETE.md` - completion documentation

## NEXT PHASE

After PHASE D completion, proceed to:
**PHASE E: Dashboard Reorganization** (see PHASE_E_DASHBOARD_REORGANIZATION.md)
