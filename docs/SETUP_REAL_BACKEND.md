# Setting Up Real Supabase Backend - Complete Guide

This guide walks you through connecting the Airpoints Dashboard to a real Supabase backend.

## Prerequisites

- Supabase project created (free tier available at supabase.com)
- Database tables created (run `/docs/sql-01-create-all-tables.sql`)
- 6 Edge Functions deployed
- Environment variables configured

## Step 1: Verify Environment Variables

Ensure these are set in Vercel project settings:

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
NEXT_PUBLIC_ADMIN_PASSWORD=admin123
```

**How to get these:**
1. Go to Supabase dashboard
2. Project Settings → API
3. Copy "Project URL" and "anon public" key
4. Add to Vercel environment variables

## Step 2: Frontend Code Already Connected

The following files use real Supabase:

✅ `/lib/airpoints-client.ts` - Connects to real Edge Functions
✅ `/hooks/use-airpoints-master.ts` - Uses real client calls
✅ `/components/test-panel.tsx` - Real backend operations
✅ `/components/dashboard-stats.tsx` - Displays real data

No additional code changes needed for basic functionality.

## Step 3: Test Dashboard Locally

```bash
npm run dev
```

Visit `http://localhost:3000`:
1. Login with password: `admin123`
2. Enter a test wallet: `0x1234567890abcdef1234567890abcdef12345678`
3. Click "Get Balance" - should show data from Supabase
4. Try earning/redeeming points

## Step 4: Test Each Feature

### Dashboard Tab
- Should show real balance, tier, lifetime points
- Recent activity table should show transactions from Supabase
- Refresh button should update data live

### Test Panel - Earn Tab
1. Enter wallet address
2. Enter amount (e.g., 100)
3. Click "Earn Points"
4. Toast should show success
5. Balance should update

### Test Panel - Redeem Tab
1. Enter amount less than current balance
2. Click "Redeem Points"
3. Check balance decreases

### Test Panel - Query Tab
1. Shows real transaction history from backend
2. Displays up to 20 recent transactions

### Test Panel - Admin Tab
1. "Reset User" - deletes user data
2. "Bulk Action" - affects multiple users

## Step 5: Common Errors & Solutions

| Error | Cause | Solution |
|-------|-------|----------|
| "SUPABASE_URL is not set" | Missing env var | Add NEXT_PUBLIC_SUPABASE_URL to Vercel |
| "HTTP 403: Forbidden" | Invalid anon key | Check NEXT_PUBLIC_SUPABASE_ANON_KEY |
| "HTTP 404: Not Found" | Edge Function not deployed | Deploy Edge Functions in Supabase |
| "Invalid wallet address" | Wallet format wrong | Use proper Ethereum address |
| "Insufficient balance" | Not enough points | Earn more points first |

## Step 6: Deploy to Vercel

```bash
git push origin main  # or your branch
```

Vercel automatically deploys. Check:
1. Deployment status on Vercel dashboard
2. Visit live URL and test end-to-end

## Step 7: Monitor Production

After deployment:
- Check Vercel logs for any errors
- Monitor Supabase Edge Function logs
- Check database for transactions

## Troubleshooting

### Dashboard shows "Loading..." forever
- Check browser console for fetch errors (F12)
- Verify Supabase URL and keys are correct
- Check if Edge Functions are actually deployed

### Earn/Redeem buttons don't work
- Check wallet address format (must be 0x followed by 40 hex chars)
- Verify amount > 0
- Check Edge Function logs in Supabase

### Balance doesn't update
- Wait a moment, data might be caching
- Click refresh button
- Check if transaction succeeded in Supabase

## Next Steps

After confirming backend works:
1. Move to Phase 3: Integrate with 9 slave apps
2. Add webhooks for real-time updates
3. Implement advanced features (tier bonuses, etc.)

## Support

- **Supabase Help:** supabase.com/support
- **Edge Functions Docs:** supabase.com/docs/guides/functions
- **Dashboard Questions:** Check README.md
