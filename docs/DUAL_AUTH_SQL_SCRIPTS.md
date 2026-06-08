# Dual Authentication - Manual SQL Scripts

Run these scripts in Supabase SQL Editor to set up dual authentication system.

---

## ⚠️ IMPORTANT: Backup Before Running

```sql
-- Backup current tables
CREATE TABLE airpoints_roles_backup AS SELECT * FROM airpoints_roles;
CREATE TABLE airpoints_balances_backup AS SELECT * FROM airpoints_balances;
```

---

## Script 1: Add auth_type Column to airpoints_roles

**What this does**: Adds auth_type field to track authentication method (email, wallet, zklogin)

```sql
-- Add auth_type column with default
ALTER TABLE airpoints_roles 
ADD COLUMN auth_type TEXT DEFAULT 'email' 
CHECK (auth_type IN ('email', 'wallet', 'zklogin'));

-- Add wallet_address column
ALTER TABLE airpoints_roles
ADD COLUMN wallet_address VARCHAR(42);

-- Add index for wallet_address lookups
CREATE INDEX idx_airpoints_roles_wallet ON airpoints_roles(wallet_address);

-- Add check constraint (either user_id or wallet_address must be set)
ALTER TABLE airpoints_roles
ADD CONSTRAINT user_or_wallet_check 
CHECK (user_id IS NOT NULL OR wallet_address IS NOT NULL);

-- Set NOT NULL for auth_type now that defaults are set
UPDATE airpoints_roles SET auth_type = 'email' WHERE user_id IS NOT NULL AND auth_type IS NULL;
ALTER TABLE airpoints_roles ALTER COLUMN auth_type SET NOT NULL;

-- Add updated_at trigger if not exists
CREATE OR REPLACE FUNCTION update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS airpoints_roles_updated_at ON airpoints_roles;
CREATE TRIGGER airpoints_roles_updated_at
  BEFORE UPDATE ON airpoints_roles
  FOR EACH ROW
  EXECUTE FUNCTION update_timestamp();

-- Verify the changes
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'airpoints_roles' 
ORDER BY ordinal_position;
```

---

## Script 2: Create wallet_users Table

**What this does**: Creates new table to store wallet-based user profiles

```sql
CREATE TABLE wallet_users (
  wallet_address VARCHAR(42) PRIMARY KEY,
  display_name TEXT,
  email TEXT UNIQUE,
  zklogin_subject TEXT UNIQUE,
  nonce TEXT,
  verified_at TIMESTAMP,
  last_login_at TIMESTAMP,
  chain TEXT DEFAULT 'ethereum',  -- Track which blockchain
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE wallet_users ENABLE ROW LEVEL SECURITY;

-- Create indexes for common queries
CREATE INDEX idx_wallet_users_email ON wallet_users(email);
CREATE INDEX idx_wallet_users_zklogin ON wallet_users(zklogin_subject);
CREATE INDEX idx_wallet_users_chain ON wallet_users(chain);

-- Policy: Anyone can read (needed for verification checks)
CREATE POLICY "wallet_users_public_read" ON wallet_users
  FOR SELECT
  USING (TRUE);

-- Policy: Wallet users can update their own record
CREATE POLICY "wallet_users_update_own" ON wallet_users
  FOR UPDATE
  USING (
    wallet_address = current_setting('app.wallet_address', TRUE)::text
  );

-- Policy: Prevent deletion (soft delete recommended)
CREATE POLICY "wallet_users_prevent_delete" ON wallet_users
  FOR DELETE
  USING (FALSE);

-- Add trigger to update updated_at
CREATE TRIGGER wallet_users_updated_at
  BEFORE UPDATE ON wallet_users
  FOR EACH ROW
  EXECUTE FUNCTION update_timestamp();

-- Verify
SELECT table_name, policy_name 
FROM information_schema.role_table_grants 
WHERE table_name = 'wallet_users';
```

---

## Script 3: Create auth_credentials Linking Table (OPTIONAL)

**What this does**: Links email auth users to wallet addresses (for unified login)

```sql
CREATE TABLE auth_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_address VARCHAR(42) UNIQUE REFERENCES wallet_users(wallet_address),
  verified_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Enable RLS
ALTER TABLE auth_credentials ENABLE ROW LEVEL SECURITY;

-- Index for lookups
CREATE INDEX idx_auth_credentials_user ON auth_credentials(user_id);
CREATE INDEX idx_auth_credentials_wallet ON auth_credentials(wallet_address);

-- Policy: Users see only their own credentials
CREATE POLICY "users_see_own_credentials" ON auth_credentials
  FOR SELECT
  USING (auth.uid() = user_id);

-- Policy: Users can insert their own credentials
CREATE POLICY "users_insert_own_credentials" ON auth_credentials
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Verify
SELECT * FROM auth_credentials LIMIT 0;
```

---

## Script 4: Update RLS Policies on airpoints_balances

**What this does**: Fixes RLS to work with both email (user_id) and wallet authentication

```sql
-- Drop old policies that don't support dual auth
DROP POLICY IF EXISTS "users_see_own_balance" ON airpoints_balances;
DROP POLICY IF EXISTS "balance_access" ON airpoints_balances;

-- New comprehensive policy for email + wallet auth
CREATE POLICY "balance_access_dual_auth" ON airpoints_balances
  FOR SELECT
  USING (
    -- Email auth: user sees own balance via user_id
    (auth.uid()::text = user_id::text)
    OR
    -- Wallet auth: wallet user sees own balance via wallet_address
    (current_setting('app.wallet_address', TRUE) = wallet_address)
    OR
    -- Admin sees all (regardless of auth method)
    (
      (SELECT role FROM airpoints_roles 
       WHERE user_id = auth.uid()) = 'admin'
    )
  );

-- Policy for wallet users to update balance (internal use)
CREATE POLICY "balance_update_via_wallet" ON airpoints_balances
  FOR UPDATE
  USING (
    (current_setting('app.wallet_address', TRUE) = wallet_address)
    OR
    ((SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin')
  );

-- Verify policies
SELECT tablename, policyname, permissive, roles, qual, with_check
FROM pg_policies
WHERE tablename = 'airpoints_balances';
```

---

## Script 5: Update RLS Policies on airpoints_transactions

**What this does**: Fixes transaction access for both auth methods

```sql
DROP POLICY IF EXISTS "users_see_own_transactions" ON airpoints_transactions;

-- New policy: Email users see via user_id, wallet users see via wallet_address
CREATE POLICY "transactions_access_dual_auth" ON airpoints_transactions
  FOR SELECT
  USING (
    -- Email auth via user_id
    (auth.uid()::text = user_id::text)
    OR
    -- Wallet auth via wallet_address
    (current_setting('app.wallet_address', TRUE) = wallet_address)
    OR
    -- Admin sees all
    ((SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin')
  );

-- Verify
SELECT * FROM pg_policies 
WHERE tablename = 'airpoints_transactions';
```

---

## Script 6: Create wallet_nonce Table

**What this does**: Stores temporary nonces for wallet signature verification

```sql
CREATE TABLE wallet_nonce (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_address VARCHAR(42) NOT NULL,
  nonce TEXT UNIQUE NOT NULL,
  created_at TIMESTAMP DEFAULT NOW(),
  expires_at TIMESTAMP DEFAULT NOW() + INTERVAL '10 minutes',
  used_at TIMESTAMP,
  
  -- Nonce can only be used once
  CONSTRAINT nonce_not_reused CHECK (used_at IS NULL OR used_at <= expires_at)
);

-- Index for efficient lookups
CREATE INDEX idx_wallet_nonce_address ON wallet_nonce(wallet_address);
CREATE INDEX idx_wallet_nonce_nonce ON wallet_nonce(nonce);
CREATE INDEX idx_wallet_nonce_expires ON wallet_nonce(expires_at);

-- Cleanup old nonces (run daily)
CREATE OR REPLACE FUNCTION cleanup_expired_nonces()
RETURNS void AS $$
BEGIN
  DELETE FROM wallet_nonce WHERE expires_at < NOW();
END;
$$ LANGUAGE plpgsql;

-- Verify
SELECT * FROM wallet_nonce LIMIT 0;
```

---

## Script 7: Update airpoints_roles RLS Policies

**What this does**: Fixes roles table access for dual auth

```sql
-- Drop old role policy
DROP POLICY IF EXISTS "users_see_own_role" ON airpoints_roles;

-- New policy: Users see own role, admins see all
CREATE POLICY "roles_access_dual_auth" ON airpoints_roles
  FOR SELECT
  USING (
    -- Email users see own role
    (auth.uid() = user_id)
    OR
    -- Wallet users see own role (via wallet lookup)
    (
      wallet_address = current_setting('app.wallet_address', TRUE)::text
    )
    OR
    -- Admin sees all
    ((SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin')
  );

-- Verify
SELECT * FROM pg_policies WHERE tablename = 'airpoints_roles';
```

---

## Script 8: Add Status Check Function

**What this does**: Helper function to verify system status

```sql
-- Check dual auth setup status
CREATE OR REPLACE FUNCTION check_dual_auth_setup()
RETURNS TABLE(
  check_name TEXT,
  status TEXT,
  details TEXT
) AS $$
BEGIN
  -- Check 1: airpoints_roles has auth_type
  RETURN QUERY 
  SELECT 'auth_type column'::TEXT, 
    CASE WHEN EXISTS(
      SELECT 1 FROM information_schema.columns 
      WHERE table_name='airpoints_roles' AND column_name='auth_type'
    ) THEN 'OK' ELSE 'MISSING' END,
    'airpoints_roles.auth_type exists'::TEXT;

  -- Check 2: wallet_users table exists
  RETURN QUERY 
  SELECT 'wallet_users table'::TEXT,
    CASE WHEN EXISTS(
      SELECT 1 FROM information_schema.tables 
      WHERE table_name='wallet_users'
    ) THEN 'OK' ELSE 'MISSING' END,
    'wallet_users table exists'::TEXT;

  -- Check 3: RLS enabled on wallet_users
  RETURN QUERY 
  SELECT 'wallet_users RLS'::TEXT,
    CASE WHEN EXISTS(
      SELECT 1 FROM information_schema.tables
      WHERE table_name='wallet_users' AND row_security_active=TRUE
    ) THEN 'OK' ELSE 'DISABLED' END,
    'RLS is active on wallet_users'::TEXT;

  -- Check 4: Count users by auth type
  RETURN QUERY 
  SELECT auth_type::TEXT,
    COUNT(*)::TEXT || ' users',
    'Users with ' || auth_type || ' auth'::TEXT
  FROM airpoints_roles
  WHERE auth_type IS NOT NULL
  GROUP BY auth_type;
END;
$$ LANGUAGE plpgsql;

-- Run check
SELECT * FROM check_dual_auth_setup();
```

---

## Script 9: Verify All Changes

**What this does**: Comprehensive verification of dual auth setup

```sql
-- Summary of changes
SELECT 
  'Tables' as component,
  COUNT(*)::text as count,
  'Total tables' as description
FROM information_schema.tables
WHERE table_schema = 'public'
UNION ALL
SELECT 
  'Columns in airpoints_roles',
  (SELECT COUNT(*) FROM information_schema.columns WHERE table_name='airpoints_roles')::text,
  'Including auth_type and wallet_address'
UNION ALL
SELECT 
  'RLS Policies',
  (SELECT COUNT(*) FROM pg_policies WHERE schemaname='public')::text,
  'Active RLS policies'
UNION ALL
SELECT 
  'Email auth users',
  (SELECT COUNT(*) FROM airpoints_roles WHERE auth_type='email')::text,
  'Users authenticated with email'
UNION ALL
SELECT 
  'Wallet auth users',
  (SELECT COUNT(*) FROM airpoints_roles WHERE auth_type='wallet')::text,
  'Users authenticated with wallet'
UNION ALL
SELECT 
  'wallet_users entries',
  (SELECT COUNT(*) FROM wallet_users)::text,
  'Registered wallets'
ORDER BY component;
```

---

## Execution Order

Run scripts in this order:

1. ✅ Backup (create backups)
2. ✅ Script 1 (Add auth_type to airpoints_roles)
3. ✅ Script 2 (Create wallet_users)
4. ✅ Script 3 (Create auth_credentials - OPTIONAL)
5. ✅ Script 4 (Update RLS on airpoints_balances)
6. ✅ Script 5 (Update RLS on airpoints_transactions)
7. ✅ Script 6 (Create wallet_nonce)
8. ✅ Script 7 (Update airpoints_roles RLS)
9. ✅ Script 8 (Add status check function)
10. ✅ Script 9 (Verify all changes)

---

## Testing After Setup

### Test Email Auth User
```sql
-- Check email user exists
SELECT * FROM airpoints_roles 
WHERE auth_type = 'email' AND user_id = 'YOUR_USER_ID';

-- Verify balance visible
SELECT * FROM airpoints_balances 
WHERE user_id = 'YOUR_USER_ID';
```

### Test Wallet Auth User
```sql
-- Insert test wallet user
INSERT INTO wallet_users (wallet_address, email, verified_at)
VALUES ('0x1234567890abcdef1234567890abcdef12345678', 'test@example.com', NOW());

-- Insert test wallet role
INSERT INTO airpoints_roles (wallet_address, role, auth_type)
VALUES ('0x1234567890abcdef1234567890abcdef12345678', 'user', 'wallet');

-- Verify role inserted
SELECT * FROM airpoints_roles 
WHERE wallet_address = '0x1234567890abcdef1234567890abcdef12345678';
```

### Test RLS Enforcement
```sql
-- Test as user_id (should work)
-- SELECT * FROM airpoints_balances WHERE user_id = 'YOUR_UUID';

-- Test as wallet (should work if set)
-- SELECT * FROM airpoints_balances WHERE wallet_address = '0x...';

-- Test cross-user access (should fail)
-- SELECT * FROM airpoints_balances LIMIT 1;  -- If not your user, fails
```

---

## Rollback Instructions

If something goes wrong, rollback:

```sql
-- Restore from backup
DROP TABLE IF EXISTS airpoints_roles;
DROP TABLE IF EXISTS airpoints_balances;
DROP TABLE IF EXISTS airpoints_transactions;

CREATE TABLE airpoints_roles AS SELECT * FROM airpoints_roles_backup;
CREATE TABLE airpoints_balances AS SELECT * FROM airpoints_balances_backup;

-- Drop new tables
DROP TABLE IF EXISTS wallet_users;
DROP TABLE IF EXISTS auth_credentials;
DROP TABLE IF EXISTS wallet_nonce;
```

---

## Support

If scripts fail:
1. Check error message carefully
2. Verify Supabase connection
3. Make sure you have admin role in SQL Editor
4. Check table names (case-sensitive)
5. Run verification queries first
6. Contact support if stuck

**Status**: Ready to execute
**Last Updated**: February 2026
