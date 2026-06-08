# QUICK START: Admin Tier Switching for Testing

## What This Does
Allows you (as admin) to instantly switch between Free/Pro/Pro Plus tiers without payment, to test and verify all premium features work correctly.

## 1-Minute Setup

### Step 1: Set Admin Email (ONE TIME)
Go to Vercel project → Settings → Environment Variables → Add new:
```
Key: ADMIN_EMAILS
Value: your-email@yourdomain.com
```
(Use the exact email you log in with)

### Step 2: Log Out & Back In
1. Dashboard → Sign out
2. Log back in with that email
3. You should now see the "Test" tab in dashboard

### Step 3: Use Tier Switcher
1. Dashboard → **Test** tab
2. Click **Subscription** tab
3. Select tier: Free / Pro / Pro Plus
4. Click **Set to [TIER]**
5. Wait for green success message
6. Page auto-refreshes

Done! You can now test all premium features.

---

## What Changes After Switching Tier

### Free Tier (1.0x)
- Basic dashboard view
- No Analytics tab
- No Pro badges
- No multiplier on earned points

### Pro Tier (1.25x)
- **NEW**: Analytics tab visible
- Pro badge in Referral tab
- 1.25x multiplier on all earned points
- Advanced features accessible

### Pro Plus Tier (1.5x)
- **NEW**: Full Analytics with exclusive features
- Pro Plus badge (gold/sparkles)
- 1.5x multiplier on all earned points
- Personal account manager section visible
- Advanced reporting available

---

## Testing Points Multiplier

### Quick Test
1. Switch to Pro (1.25x)
2. Test → Earn tab
3. Enter 100 points
4. Check: Should earn 125 points (100 × 1.25)

### Pro Plus Test
1. Switch to Pro Plus (1.5x)
2. Test → Earn tab
3. Enter 100 points
4. Check: Should earn 150 points (100 × 1.5)

---

## Verification Checklist

After each tier switch:
- [ ] Toast notification shows success message
- [ ] Page refreshes automatically
- [ ] Premium tab shows correct tier
- [ ] Multiplier badge displays correctly
- [ ] Analytics tab visibility matches tier
- [ ] Earned points reflect multiplier

---

## Troubleshooting

| Problem | Solution |
|---------|----------|
| Test tab not visible | Admin email not set in ADMIN_EMAILS, or need to re-login |
| Subscription tab missing | Clear browser cache, refresh page |
| "Admin access required" error | Verify email in ADMIN_EMAILS matches login email exactly |
| Tier doesn't change | Check browser console (F12) for errors, try re-login |
| Multiplier not applied | Verify tier switch was successful, refresh page |

---

## Key Endpoints

| Endpoint | What It Does |
|----------|-------------|
| `/api/admin/tier-switch` | Updates your subscription tier |
| `/api/auth/check-admin` | Verifies admin status on login |
| `/api/subscription/status` | Gets current subscription tier |

---

## Files Involved

- `components/test-panel.tsx` - UI for tier switcher
- `app/api/admin/tier-switch/route.ts` - Backend that updates database
- `app/page.tsx` - Dashboard showing tier info
- `app/api/auth/check-admin/route.ts` - Verifies admin role

---

**Ready to test?** Set your email in environment variables, log back in, and click the Test tab!
