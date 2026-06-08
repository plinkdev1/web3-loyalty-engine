# Daily/Quest Rewards - Implementation Guide

## Overview

The Daily/Quest Rewards feature provides users with multiple ways to earn Airpoints through engagement:
- **Daily Login Streak**: Earn 10 points per day, with streak tracking
- **Quests**: Complete tasks (via Galxe or internal) to earn 50+ points
- **Galxe Integration**: Webhook-based quest completion verification

## Architecture

### Database Schema

**daily_streaks**
- Tracks user login streaks and daily reward claims
- Prevents double-claiming within same day
- Records longest streak for leaderboards

**quests**
- Admin-managed quest definitions
- Supports Galxe quest IDs for external integration
- Status: active/inactive for release control

**user_quests**
- Tracks user progress on quests
- Prevents duplicate completions
- Records points earned and completion timestamp

**galxe_webhooks**
- Receives quest completion events from Galxe
- Tracks webhook processing status
- Enables audit trail for integrations

## API Endpoints

### Daily Rewards

**POST /api/daily/claim**
- Claims daily login reward (10 pts)
- Updates or creates daily_streaks entry
- Automatically awards points via Airpoints SDK
- Returns: current_streak, longest_streak, points_awarded

```json
Response:
{
  "success": true,
  "points_awarded": 10,
  "current_streak": 5,
  "longest_streak": 8,
  "message": "Congratulations! You earned 10 Airpoints for your 5-day streak!"
}
```

### Quests

**GET /api/quests/list**
- Returns active quests with user's progress
- Includes: title, description, points, user_progress status
- Filters by active status automatically

**POST /api/quests/complete**
- Marks quest as completed for user
- Awards points via Airpoints SDK
- Prevents duplicate completions
- Returns: points_awarded, quest_id

### Admin Endpoints

**GET /api/admin/quests**
- View all quests with completion statistics
- Includes: completion_rate, total_participants, completions
- Admin-only access (checked via airpoints_roles)

**POST /api/admin/quests**
- Create new quest
- Parameters: title, description, points, required_action, galxe_quest_id
- Admin-only access

### Galxe Integration

**POST /api/galxe/webhook**
- Receives Galxe quest completion webhook
- Verifies webhook signature (implement HMAC verification)
- Creates webhook record in galxe_webhooks table
- Auto-processes if user mapping exists

## Integration with Airpoints

All rewards go through `/api/airpoints/earn` with:
- `action_type`: 'earn_daily' or 'earn_quest'
- `source_app`: 'daily_streak' or 'quests'
- `points`: Calculated based on reward type
- Respects subscription multipliers automatically

## Setup & Configuration

### 1. Database Migration
```sql
-- Run the migration script
psql -f scripts/004-daily-quest-rewards-schema.sql
```

### 2. Environment Variables
```env
GALXE_WEBHOOK_SECRET=your_galxe_secret_here
GALXE_API_KEY=your_galxe_api_key_here
```

### 3. Galxe Configuration
- Add webhook endpoint: `https://yourapp.com/api/galxe/webhook`
- Configure secret in Galxe dashboard
- Map Galxe quest IDs in admin panel

## Revenue Impact

Expected metrics:
- Daily Login Retention: +15-20% increase
- User Lifetime Value: +20-25% uplift
- Daily Active Users: +10-15% improvement

Each daily login = 10 pts = ~$0.01 in expected revenue
Each quest completion = 50 pts = ~$0.05 in expected revenue

## Testing Checklist

- [ ] Daily claim works, streak increments correctly
- [ ] Cannot claim twice in same day
- [ ] Quests list shows available quests
- [ ] Quest completion marks as completed, awards points
- [ ] Galxe webhook receives and processes events
- [ ] Admin can create/edit/view quests
- [ ] Points sync to airpoints_balances correctly
- [ ] RLS policies enforce user isolation
- [ ] Admin access properly gated

## Future Enhancements

- Quest categories/tiers
- Seasonal quests with time limits
- Leaderboards for daily streaks
- Batch processing for Galxe webhooks
- User mapping via OAuth to Galxe
- Quest analytics dashboard
