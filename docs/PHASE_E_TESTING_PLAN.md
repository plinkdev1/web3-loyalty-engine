## PHASE E: End-to-End Testing

### Objective
Verify all 8 features work correctly with real database data and integrated components.

---

## Testing Matrix

### Feature 1: Loyalty API & Partner Integration
**Test Case**: Partner API calls
- [ ] Call `/api/loyalty/earn` with valid partner credentials → points added
- [ ] Call `/api/loyalty/spend` with valid partner credentials → points deducted
- [ ] Verify rate limiting (60/min per partner)
- [ ] Check transaction appears in user history

**Expected**: All transactions logged, balance updated correctly

---

### Feature 2: Cross-Protocol Redemption  
**Test Case**: User redemption flow
- [ ] Visit Redeem tab
- [ ] Browse available offerings
- [ ] Submit redemption request
- [ ] Verify points deducted from balance
- [ ] Check redemption appears in history
- [ ] Verify webhook triggers for automatic fulfillment

**Expected**: Offering depletes stock, user balance decreases, history logs transaction

---

### Feature 3: White-Label Points
**Test Case**: Partner points conversion
- [ ] View Partner Points tab
- [ ] See all branded point balances
- [ ] Convert partner points to Airpoints
- [ ] Verify conversion rate applied correctly
- [ ] Check Airpoints balance increased

**Expected**: Conversion math correct, balances updated

---

### Feature 4: Staking System
**Test Case**: Multi-multiplier staking
- [ ] Earn points without stake → 1x multiplier  
- [ ] Create 30-day stake
- [ ] Earn points with active stake → 1.5x multiplier
- [ ] With tier Pro (2.0x) + stake (1.5x) → 3.0x total
- [ ] Check transaction metadata shows both multipliers
- [ ] Unstake before maturity → 20% penalty applied

**Expected**: Multipliers stack correctly, penalties enforced

---

### Feature 5: Marketplace Redemption
**Test Case**: Item redemption  
- [ ] View marketplace items
- [ ] Filter by tier eligibility
- [ ] Redeem for item
- [ ] Verify balance deducted
- [ ] Item appears in redemption history

**Expected**: Stock tracks correctly, balance updated

---

### Feature 6: Real Analytics
**Test Case**: Dashboard analytics
- [ ] View Analytics tab
- [ ] Check Total Earnings reflects actual database data
- [ ] Verify Referral/Reward breakdown is accurate
- [ ] Check multiplier boost calculation
- [ ] View monthly trend with real data points

**Expected**: All values match database calculations

---

### Feature 7: Leaderboards
**Test Case**: Rankings
- [ ] View Leaderboards tab
- [ ] Check top earners list
- [ ] Find your rank
- [ ] Verify correct ordering by total_earned
- [ ] Check sponsor banners display

**Expected**: Rankings accurate, sponsor banners render

---

### Feature 8: Burn Mechanisms
**Test Case**: Point burning
- [ ] View available burn perks
- [ ] Burn points for perk
- [ ] Verify points deducted
- [ ] Perk appears in unlocked perks
- [ ] Early burn penalty applied if applicable

**Expected**: Points deducted, perk unlocked, history logged

---

## Admin Testing

### Partner Management
- [ ] Create new partner
- [ ] View partner statistics
- [ ] Update partner rate limits
- [ ] Verify partner can call API

### Marketplace Admin
- [ ] Create marketplace item
- [ ] Set tier requirements  
- [ ] Upload item image
- [ ] Track inventory
- [ ] View redemption stats

### Leaderboard Sponsors
- [ ] Create sponsor banner
- [ ] Set banner position
- [ ] Verify displays on leaderboard

### Burn Perks Admin
- [ ] Create burn perk
- [ ] Set burn cost
- [ ] Configure daily limit
- [ ] Track unlock statistics

---

## Integration Testing

### Cross-Feature Flows
- [ ] Earn points → Convert to partner token → Redeem for item
- [ ] Stake points → Earn with higher multiplier → Burn for perk
- [ ] Referral rewards → Use marketplace → Check analytics

---

## Performance Testing

- [ ] Load analytics with 1000 transactions → < 2 seconds
- [ ] Load leaderboard with 10k+ users → < 1 second
- [ ] Load marketplace with 100+ items → < 1 second

---

## Estimated Time: 3-4 hours
