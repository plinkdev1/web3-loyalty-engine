# Daily/Quest Rewards - User & Integration Guide

## User Guide

### Daily Login Rewards

**How It Works**
1. Visit the Dashboard and click "Daily Rewards" tab
2. Click "Claim Daily Reward (10 pts)"
3. Earn 10 Airpoints for logging in today
4. Build a streak by claiming every day

**Streak Bonus**
- Day 1: 10 pts
- Day 2: 10 pts (2-day streak)
- Day 5: 10 pts (5-day streak)
- Day 10: 10 pts (10-day streak)

Your longest streak is tracked and displayed. Note: Missing a day resets your streak to 0, but your longest streak is never lost.

### Quests

**How to Complete Quests**
1. Click "Quests" tab in Dashboard
2. Browse available quests with descriptions
3. Click "Complete" button to mark quest as done
4. Quests can only be completed once
5. Points awarded immediately upon completion

**Quest Types**
- **Internal Quests**: Simple tasks managed by Airpoints (e.g., "Join Discord")
- **Galxe Quests**: Community quests powered by Galxe (e.g., "Complete research")

**Rewards**
- Most quests: 50-100 Airpoints
- Limited-time quests: Variable points
- Quest rewards apply your subscription multiplier (if Pro)

### Subscription Multiplier

If you have a Pro subscription, quest points are multiplied:
- Free: 1x multiplier
- Pro: 1.5x multiplier  
- Example: 50-point quest = 75 points with Pro

---

## Partner Integration Guide

### Embedding Daily/Quest Rewards

Partners can integrate Airpoints daily/quest rewards into their apps:

**API Integration**
```
POST /api/quests/complete
Headers:
  Authorization: Bearer {partner_token}
  Content-Type: application/json

Body:
{
  "quest_id": "uuid",
  "user_id": "user_wallet_or_id"
}

Response:
{
  "success": true,
  "points_awarded": 50,
  "message": "Quest completed!"
}
```

**Webhook Verification**
Partners can register webhooks to receive quest completion events:
- Endpoint: POST /api/partner/quests/webhook
- Receives: quest_id, user_id, points_awarded, timestamp

### Custom Quests for Partners

Create branded quests for your app:
```
POST /api/admin/quests
{
  "title": "Complete Partner Task",
  "description": "Sign up for X service",
  "points": 100,
  "required_action": "partner_signup",
  "action_param": "partner_app_id"
}
```

---

## FAQ

**Q: Can I claim the daily reward multiple times?**
A: No, you can only claim once per day. The system prevents double-claiming.

**Q: What happens if I miss a day?**
A: Your current streak resets to 0, but your longest streak remains. You can start a new streak tomorrow.

**Q: Do quest rewards include my subscription multiplier?**
A: Yes! Pro subscribers get 1.5x points on quests.

**Q: Can I complete the same quest twice?**
A: No, quests are one-time only. Once completed, you cannot earn points from it again.

**Q: How do Galxe quests work?**
A: Galxe quests are powered by the Galxe platform. Complete them on Galxe, and points are automatically awarded to your Airpoints account.

**Q: How long do quests last?**
A: Quests stay active until admins disable them. Some quests may be limited-time only.

**Q: Do I lose points if I don't claim my daily reward?**
A: Points are only awarded when you claim the daily reward. If you don't claim within a day, you miss out on that day's reward (but your streak doesn't break if you claim the next day).

**Q: Can I see my quest history?**
A: Yes, the Quests tab shows all quests you've completed with timestamps.

**Q: How are points converted to USD?**
A: Points value varies based on token price. Typical: 1 point = $0.001-$0.01

---

## Integration FAQ

**Q: How do I set up Galxe integration?**
A: Configure your Galxe quest IDs in the admin panel and register the webhook endpoint at `/api/galxe/webhook`. See daily-quests.md for setup steps.

**Q: Can partners create their own quests?**
A: Yes, via `POST /api/admin/quests` with proper authentication. Branded quests help drive engagement.

**Q: What happens if a Galxe webhook fails?**
A: Failed webhooks are logged in galxe_webhooks table. Implement retry logic for failed events.

**Q: Do partner quests use the same multipliers?**
A: Yes, subscription multipliers apply to all quest types.

**Q: Can I check quest analytics?**
A: Admin dashboard shows quest stats: completion rate, total participants, points distributed.
