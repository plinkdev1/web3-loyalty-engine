# Authentication System - Complete Testing & Verification Guide

## Pre-Flight Checklist

Before testing, ensure:

- [ ] Environment variables set in Vercel (NEXT_PUBLIC_ADMIN_EMAIL, NEXT_PUBLIC_SUI_NETWORK, NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID)
- [ ] Dependencies installed (`pnpm install`)
- [ ] Supabase tables created (airpoints_roles, wallet_users, audit_logs, admin_2fa_config)
- [ ] `auth_type` column exists in airpoints_roles
- [ ] Dev server running (`pnpm dev`)

## Test Scenarios

### Test 1: Email Authentication - Admin Access

**Objective:** Verify admin can sign in with email and see admin functions

**Steps:**
1. Navigate to login page
2. Select "Email/Password" tab
3. Sign up with `NEXT_PUBLIC_ADMIN_EMAIL`
4. Confirm email (check Supabase Auth dashboard)
5. Sign in with email + password

**Expected Results:**
- Dashboard loads
- "Admin Panel" tab visible
- "Test Panel" tab visible
- User info shows email address
- Browser console shows `[v0]` debug logs with role fetch
- Supabase `airpoints_roles` has entry with `role: 'admin'` and `auth_type: 'email'`
- Supabase `audit_logs` records LOGIN_EMAIL success

**If Failed:**
- Check `NEXT_PUBLIC_ADMIN_EMAIL` matches exactly (case-sensitive in URL, but email check is case-insensitive)
- Check Supabase airpoints_roles table manually
- Check browser console for `[v0] Error` messages
- Verify auth.users table in Supabase has the user

---

### Test 2: Email Authentication - Partner Access

**Objective:** Verify partner can sign in with email and see limited functions

**Steps:**
1. Manually insert into airpoints_roles:
   ```sql
   INSERT INTO airpoints_roles (user_id, role, auth_type) 
   VALUES ('UUID-of-partner@example.com', 'partner', 'email');
   ```
2. Sign in with partner email
3. Verify dashboard loads

**Expected Results:**
- Dashboard loads
- Admin Panel tab NOT visible
- Test Panel visible (partners can access)
- User role shows "Partner"
- Cannot click admin-only buttons

---

### Test 3: Email Authentication - User Block

**Objective:** Verify regular user cannot access via email (wallet-only policy)

**Steps:**
1. Manually insert into airpoints_roles:
   ```sql
   INSERT INTO airpoints_roles (user_id, role, auth_type) 
   VALUES ('UUID-of-user@example.com', 'user', 'email');
   ```
2. Sign in with user email
3. Dashboard should load but with warning

**Expected Results:**
- Shows warning: "Email authentication not allowed for user role"
- Redirects to wallet/ZK login only
- Or allows limited dashboard view

---

### Test 4: Sui Wallet Authentication - User Setup

**Objective:** Verify user can connect Sui wallet and access dashboard

**Prerequisites:**
- Sui Wallet browser extension installed
- Wallet with SUI tokens (testnet faucet: https://faucet.sui.io/)
- `NEXT_PUBLIC_SUI_NETWORK=testnet`

**Steps:**
1. Click logout if already logged in
2. Navigate to login page
3. Select "Wallet" tab (or click "Connect Sui Wallet")
4. Extension popup opens
5. Click "Connect" in wallet
6. Extension prompts to sign message
7. Approve signature

**Expected Results:**
- Wallet address displayed in green connected state
- Dashboard loads with user role
- `wallet_users` table has entry with wallet_address and chain='sui'
- `airpoints_roles` has entry with `wallet_address` and `role: 'user'`, `auth_type: 'wallet'`
- `audit_logs` records LOGIN_WALLET_SUI success
- User sees limited dashboard (no admin panel)

**Troubleshooting:**
- If extension doesn't respond: check wallet is on testnet
- If "Invalid address": check address format (0x...)
- If signature fails: ensure message format correct in code

---

### Test 5: Multi-Wallet Support (WalletConnect)

**Objective:** Verify Reown/WalletConnect can connect multiple wallet types

**Prerequisites:**
- WalletConnect Project ID set
- No specific wallet installed (AppKit will show QR code)

**Steps:**
1. In login page wallet tab, look for "Connect via WalletConnect" button (if implemented)
2. Click button
3. QR code modal appears
4. Scan with mobile wallet (Sui, MetaMask, etc.)
5. Mobile wallet prompts to approve
6. Return to browser

**Expected Results:**
- Connected wallet address displayed
- Works with any WalletConnect-compatible wallet
- Same role/auth_type logic as native wallet

---

### Test 6: Admin 2FA Enforcement

**Objective:** Verify admin is required to set up 2FA on first login

**Prerequisites:**
- Admin signed in with email
- Run SQL_2FA_SETUP.sql to create tables

**Steps:**
1. Admin completes email login
2. System checks `admin_2fa_config` table
3. If no 2FA entry: redirect to 2FA setup page
4. Generate QR code (TOTP secret)
5. Scan with authenticator app (Google Authenticator, Authy, etc.)
6. Enter 6-digit code to verify
7. Save backup codes
8. Redirect to admin dashboard

**Expected Results:**
- 2FA setup page loads
- QR code displays TOTP secret
- Authenticator app accepts scan
- Code verification works
- Admin dashboard accessible after 2FA
- `admin_2fa_config` records created
- `admin_2fa_events` logs setup event

**If Failed:**
- Check `admin_2fa_config` table exists
- Check `speakeasy` dependency installed
- Verify TOTP secret format (base32)

---

### Test 7: Role-Based Access Control

**Objective:** Verify RBAC policies are enforced

**Test 7a: Admin can only use email**

**Steps:**
1. Admin signs in with email (works)
2. Try to connect wallet (should fail or show warning)
3. Try ZK login (should fail or show warning)

**Expected Result:** Wallet/ZK auth rejected for admin

**Test 7b: Partner can use both**

**Steps:**
1. Set user role to partner in DB
2. Partner can sign in with email OR wallet
3. Both work seamlessly

**Expected Result:** Both auth types work

**Test 7c: User can only use wallet/ZK**

**Steps:**
1. Set user role to user
2. Try email signup (blocked)
3. Connect Sui wallet (works)
4. Try ZK login (works if implemented)

**Expected Result:** Email auth rejected, wallet/ZK work

---

### Test 8: Audit Logging

**Objective:** Verify all auth events logged

**Steps:**
1. Complete one login of each type (email, wallet, 2FA)
2. Check `audit_logs` table in Supabase

**Expected Results:**
- Records for LOGIN_EMAIL, LOGIN_WALLET_SUI, 2FA_VERIFIED
- Each has: user_id/wallet_address, status, IP address, user agent, timestamp
- Failed attempts also logged

**SQL to check:**
```sql
SELECT action, status, COUNT(*) as count
FROM audit_logs
WHERE created_at > NOW() - INTERVAL '1 hour'
GROUP BY action, status
ORDER BY created_at DESC;
```

---

### Test 9: Rate Limiting

**Objective:** Verify failed logins are rate-limited

**Steps:**
1. Attempt email login 11 times with wrong password
2. 11th attempt should be blocked with rate limit message
3. Wait 15 minutes (or clear rate_limits table)
4. Can login again

**Expected Results:**
- After 10 failed attempts: rate limit error
- Message: "Too many attempts, try again later"
- Rate limit cleared after timeout

---

### Test 10: Error Handling

**Objective:** Verify graceful error handling

**Test Cases:**
1. **Invalid email:** "invalid-format" → error message
2. **Invalid password:** shows "Incorrect password"
3. **Invalid wallet address:** shows "Invalid wallet format"
4. **Network error:** shows "Connection failed"
5. **Server error:** shows "Something went wrong"

**Expected Results:**
- User-friendly error messages
- No console errors except `[v0]` logs
- No data leakage in error messages
- Audit logs record failures

---

## Verification Checklist

After all tests pass:

- [ ] Email auth works for admin/partner
- [ ] Wallet auth works for user/partner
- [ ] Admin functions visible only for admins
- [ ] Role-based access enforced
- [ ] Audit logs recording all events
- [ ] Rate limiting active
- [ ] 2FA working for admins
- [ ] Error messages user-friendly
- [ ] Browser console clean (only [v0] logs)
- [ ] No localhost errors
- [ ] Responsive on mobile
- [ ] Dark mode working

---

## Database Verification Queries

Run these to verify correct setup:

```sql
-- Check all auth types are represented
SELECT DISTINCT auth_type, COUNT(*) as users
FROM airpoints_roles
GROUP BY auth_type;

-- Check admin role setup
SELECT COUNT(*) as admin_count
FROM airpoints_roles
WHERE role = 'admin' AND auth_type = 'email';

-- Check wallet users
SELECT COUNT(*) as wallet_users
FROM wallet_users;

-- Check audit logs
SELECT action, status, COUNT(*) as count
FROM audit_logs
GROUP BY action, status
ORDER BY count DESC;

-- Check 2FA setup
SELECT email, enabled, verified_at
FROM admin_2fa_config;

-- Check rate limits
SELECT key, count, reset_at
FROM rate_limits
WHERE reset_at > NOW()
ORDER BY reset_at;
```

---

## Performance Verification

**Metrics to monitor:**

- Email login time: < 2 seconds
- Wallet connection: < 3 seconds
- Dashboard load: < 1 second
- Role fetch: < 500ms
- Auth state check: < 100ms

**Tools:**
- Chrome DevTools → Network tab
- Chrome DevTools → Performance tab
- Lighthouse audit

---

## Security Verification

- [ ] Passwords hashed (Supabase handles)
- [ ] JWT tokens valid (Supabase session)
- [ ] Wallet signatures verified
- [ ] Rate limiting prevents brute force
- [ ] Audit logs immutable
- [ ] 2FA backup codes secure
- [ ] No sensitive data in localStorage except wallet address
- [ ] HTTPS enforced (production)
- [ ] CORS properly configured

---

## Deployment Checklist

Before going to production:

- [ ] Change `NEXT_PUBLIC_SUI_NETWORK` from testnet → mainnet
- [ ] Set real WalletConnect Project ID
- [ ] Update admin emails for production
- [ ] Enable RLS on all tables
- [ ] Run Supabase backups
- [ ] Monitor audit logs for suspicious activity
- [ ] Set up alerts for failed auth attempts
- [ ] Document recovery procedures
- [ ] Brief team on 2FA setup
- [ ] Plan for wallet provider updates

---

## Support & Troubleshooting

See `/docs/AUTH_SETUP_COMPLETE.md` for detailed setup and troubleshooting guide.

Common issues:

1. **Admin tabs not showing** → Check NEXT_PUBLIC_ADMIN_EMAIL
2. **Wallet won't connect** → Install Sui Wallet extension
3. **2FA not working** → Run SQL_2FA_SETUP.sql
4. **Rate limiting too strict** → Adjust values in rate-limiting.ts

For more help, check browser console `[v0]` logs.
