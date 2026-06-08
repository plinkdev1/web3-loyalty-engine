# Tier Progression Guide - User & Partner Documentation

## User Guide

### Understanding Your Tier

Airpoints has 4 tiers that unlock as you earn more points:

| Tier | Points Needed | Multiplier | Icon | Key Perks |
|------|---------------|-----------|------|-----------|
| **Bronze** | 0+ | 1.0x | 🥉 | Access to standard quests |
| **Silver** | 1,000+ | 1.1x | 🥈 | 10% more points, priority support |
| **Gold** | 5,000+ | 1.2x | 🏆 | 20% more points, VIP events, monthly bonus |
| **Platinum** | 25,000+ | 1.5x | 💎 | 50% more points, account manager, weekly bonus |

### How Multipliers Work

Your multiplier is automatically applied to all Airpoints you earn:

```
Quest Reward: 100 points
Your Tier: Silver (1.1x multiplier)
You Earn: 100 × 1.1 = 110 points
```

The multiplier compounds as you progress. Reach Platinum to earn 50% bonus on everything.

### How to Tier Up

1. **Earn Points** - Complete quests, participate in events, complete daily rewards
2. **Check Progress** - Go to Dashboard → Tiers to see your progress bar
3. **Automatic Upgrade** - When you hit the threshold, you automatically tier up
4. **Unlock Perks** - Your new tier perks appear immediately in the Perks section

### Viewing Your Perks

Navigate to Dashboard → Tiers to see:
- Current tier and progress to next tier
- Unlocked perks with descriptions
- Tier upgrade history timeline
- Celebration message when you level up

### FAQ for Users

**Q: Will I lose my tier if my balance drops?**
A: No. Once you reach a tier, you keep it forever. Your tier only upgrades, never downgrades.

**Q: What's the difference between Airpoints and Galxe points?**
A: Airpoints is our internal reward system. Galxe points are from Galxe quests. When you complete a Galxe quest, you earn Airpoints on our platform (separate from Galxe).

**Q: Can I trade my tier for cash?**
A: Tiers are progression milestones, not tradeable. However, you can redeem Airpoints for rewards through our marketplace.

**Q: How often do multipliers change?**
A: Your multiplier changes automatically when you tier up. There are no surprise changes mid-tier.

**Q: What happens to my perks if I cash out my balance?**
A: Your tier stays the same. Even if you redeem points, you keep your tier and multiplier.

---

## Partner Integration Guide

### Using Tier Data in Your App

Partners can query tier information via the Airpoints API to:
- Show user tier badges
- Apply tier multipliers to custom rewards
- Gate features by tier level
- Create tier-based pricing

### API Integration

#### Get User Tier Progress
```bash
GET /api/tier/progress
Authorization: Bearer YOUR_API_KEY

Response:
{
  "current_tier": "Silver",
  "balance": 1500,
  "progress_to_next_tier": 3500,
  "progress_percentage": 30,
  "multiplier": 1.1,
  "unlocked_perks": [
    {
      "id": "perk-123",
      "name": "Silver Boost",
      "feature_flag": "tier_silver_boost",
      "perk_value": { "multiplier": 1.1 }
    }
  ]
}
```

#### Get Tier History
```bash
GET /api/tier/history?limit=10
Authorization: Bearer YOUR_API_KEY

Response:
{
  "upgrades": [
    {
      "from_tier": "Bronze",
      "to_tier": "Silver",
      "balance_at_upgrade": 1000,
      "upgraded_at": "2024-02-15T10:30:00Z"
    }
  ],
  "perk_unlocks": [
    {
      "perk_name": "Silver Boost",
      "unlocked_at": "2024-02-15T10:30:00Z",
      "tier_level": "Silver"
    }
  ]
}
```

### Feature Gating by Tier

#### Example: Show Platinum-only feature
```typescript
const { data: tierData } = await fetch('/api/tier/progress', {
  headers: { 'Authorization': `Bearer ${apiKey}` }
})

if (tierData.current_tier === 'Platinum') {
  // Show exclusive feature
  renderExclusiveFeature()
} else {
  // Show upgrade CTA
  renderUpgradePrompt(tierData.progress_to_next_tier)
}
```

### Custom Tier Multipliers

Partners can define custom reward multipliers based on user tier:

```typescript
const tierMultipliers = {
  'Bronze': 1.0,
  'Silver': 1.15,    // Custom: 15% instead of 10%
  'Gold': 1.3,       // Custom: 30% instead of 20%
  'Platinum': 1.6    // Custom: 60% instead of 50%
}

const userReward = baseReward * tierMultipliers[userTier]
```

### Tier-Based Pricing Models

Partners can offer different pricing based on tier:

```javascript
const pricing = {
  'Bronze': { 
    monthly: 0,      // Free tier
    features: ['basic'] 
  },
  'Silver': { 
    monthly: 5,
    features: ['basic', 'priority_support'] 
  },
  'Gold': { 
    monthly: 15,
    features: ['basic', 'priority_support', 'advanced_analytics'] 
  },
  'Platinum': { 
    monthly: 49,
    features: ['all', 'dedicated_account_manager'] 
  }
}
```

### Webhook Events (Future)

Subscribe to tier upgrade events:

```bash
POST /api/webhooks/tier-events
{
  "event": "tier.upgraded",
  "user_id": "user-123",
  "previous_tier": "Silver",
  "new_tier": "Gold",
  "timestamp": "2024-02-15T10:30:00Z"
}
```

### Rate Limits for Partners

| Endpoint | Requests/min | Requests/day |
|----------|-------------|------------|
| `/api/tier/progress` | 60 | 10,000 |
| `/api/tier/history` | 30 | 5,000 |
| `/api/admin/tier-config` | Admin only | Unlimited |

### Support & Questions

For partner integration questions:
- Email: partners@airpoints.io
- Slack: #integration-support
- Docs: https://docs.airpoints.io/tier-api

---

## Partner Onboarding Checklist

- [ ] Received Airpoints API key
- [ ] Tested `/api/tier/progress` endpoint with test user
- [ ] Implemented tier status display in your app
- [ ] Added tier-based feature gating (if applicable)
- [ ] Configured custom tier multipliers
- [ ] Set up monitoring/alerts for API failures
- [ ] Notified your users of tier benefits
- [ ] Set up A/B testing (optional)
- [ ] Scheduled monthly tier performance review

### Contact Info

**Integration Support**: integrate@airpoints.io
**Technical Issues**: devs@airpoints.io
**Partnership Questions**: partners@airpoints.io
