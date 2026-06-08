-- ============================================================================
-- ADMIN VERIFICATION SCRIPT
-- ============================================================================
-- Run this in Supabase SQL Editor to verify admin setup is working
-- Replace USER_ID with your actual user ID from auth.users table
-- ============================================================================

-- Step 1: Find your user ID (run first to get your ID)
SELECT id, email, created_at FROM auth.users 
WHERE email = 'your-email@yourdomain.com' 
LIMIT 1;

-- Copy the ID from above, then use it in steps below

-- ============================================================================
-- Step 2: Check if you're in admin roles
-- Replace 'YOUR_USER_ID' with ID from Step 1
-- ============================================================================
SELECT * FROM airpoints_roles 
WHERE user_id = 'YOUR_USER_ID';

-- Expected: 1 row with role='admin'
-- If no rows: Admin role not created yet (create after first admin login)

-- ============================================================================
-- Step 3: Verify admin can read balances (RLS test)
-- ============================================================================
SELECT * FROM airpoints_balances 
WHERE user_id = 'YOUR_USER_ID';

-- Expected: Should see balance records (means RLS admin_all_balances policy works)

-- ============================================================================
-- Step 4: Verify admin can read transactions (RLS test)
-- ============================================================================
SELECT * FROM airpoints_transactions 
WHERE user_id = 'YOUR_USER_ID' 
LIMIT 10;

-- Expected: Should see transaction records

-- ============================================================================
-- Step 5: Check user subscriptions table structure
-- ============================================================================
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'user_subscriptions' 
ORDER BY ordinal_position;

-- Expected columns: id, user_id, tier, status, payment_method, 
-- current_period_start, current_period_end, created_at, updated_at

-- ============================================================================
-- Step 6: Check current subscription
-- ============================================================================
SELECT * FROM user_subscriptions 
WHERE user_id = 'YOUR_USER_ID';

-- Expected: Shows current tier (should show after tier switch is used)

-- ============================================================================
-- Step 7: Verify RLS policies are enabled
-- ============================================================================
SELECT schemaname, tablename, policyname, permissive, qual 
FROM pg_policies 
WHERE tablename IN ('airpoints_roles', 'airpoints_balances', 'airpoints_transactions')
  AND policyname LIKE 'admin%'
ORDER BY tablename;

-- Expected: Should see admin_all_* policies for each table

-- ============================================================================
-- Step 8: Check audit log schema (if using audit logs)
-- ============================================================================
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'audit_logs' 
ORDER BY ordinal_position;

-- ============================================================================
-- MANUAL SETUP: If admin role wasn't auto-created
-- Replace 'YOUR_USER_ID' with your actual ID
-- ============================================================================

-- Uncomment and run if admin role doesn't exist:
/*
INSERT INTO airpoints_roles (user_id, role, auth_type)
VALUES ('YOUR_USER_ID', 'admin', 'email');
*/

-- ============================================================================
-- MANUAL SUBSCRIPTION: If you want to manually set subscription tier
-- Replace 'YOUR_USER_ID' with your actual ID
-- ============================================================================

-- Set to Pro Plus (1.5x multiplier):
/*
INSERT INTO user_subscriptions (user_id, tier, status, payment_method, current_period_start, current_period_end, created_at, updated_at)
VALUES (
  'YOUR_USER_ID',
  'pro_plus',
  'active',
  'card',
  now(),
  now() + interval '30 days',
  now(),
  now()
)
ON CONFLICT (user_id) DO UPDATE SET
  tier = 'pro_plus',
  status = 'active',
  current_period_end = now() + interval '30 days',
  updated_at = now();
*/

-- Set to Pro (1.25x multiplier):
/*
INSERT INTO user_subscriptions (user_id, tier, status, payment_method, current_period_start, current_period_end, created_at, updated_at)
VALUES (
  'YOUR_USER_ID',
  'pro',
  'active',
  'card',
  now(),
  now() + interval '30 days',
  now(),
  now()
)
ON CONFLICT (user_id) DO UPDATE SET
  tier = 'pro',
  status = 'active',
  current_period_end = now() + interval '30 days',
  updated_at = now();
*/

-- Set to Free (1.0x, no multiplier):
/*
INSERT INTO user_subscriptions (user_id, tier, status, payment_method, current_period_start, current_period_end, created_at, updated_at)
VALUES (
  'YOUR_USER_ID',
  'free',
  'active',
  'card',
  now(),
  now() + interval '30 days',
  now(),
  now()
)
ON CONFLICT (user_id) DO UPDATE SET
  tier = 'free',
  status = 'active',
  current_period_end = now() + interval '30 days',
  updated_at = now();
*/

-- ============================================================================
-- VERIFICATION SUMMARY
-- ============================================================================
-- If all queries above return expected results:
-- ✅ Admin role is set up correctly
-- ✅ RLS policies are working
-- ✅ Database schema is correct
-- ✅ Ready to use tier switcher
-- ============================================================================
