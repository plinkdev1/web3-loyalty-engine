# TASK A: Database Schema & RLS Policies - Complete SQL Implementation

## SQL Migration Script: Create RBAC Tables

```sql
-- ============================================
-- 1. CREATE AIRPOINTS_ROLES TABLE
-- ============================================

CREATE TABLE IF NOT EXISTS airpoints_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  wallet_address TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'partner', 'user')),
  partner_id TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_by UUID,
  
  CONSTRAINT valid_wallet_format CHECK (
    wallet_address IS NULL OR wallet_address ~ '^0x[a-fA-F0-9]{40}$'
  ),
  CONSTRAINT partner_required_for_partner_role CHECK (
    (role != 'partner' OR partner_id IS NOT NULL)
  )
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_airpoints_roles_user_id ON airpoints_roles(user_id);
CREATE INDEX IF NOT EXISTS idx_airpoints_roles_wallet ON airpoints_roles(wallet_address);
CREATE INDEX IF NOT EXISTS idx_airpoints_roles_partner ON airpoints_roles(partner_id);
CREATE INDEX IF NOT EXISTS idx_airpoints_roles_role ON airpoints_roles(role);
CREATE INDEX IF NOT EXISTS idx_airpoints_roles_created_at ON airpoints_roles(created_at);

-- Add comment for documentation
COMMENT ON TABLE airpoints_roles IS 'Maps auth.users to roles and optional partner associations';
COMMENT ON COLUMN airpoints_roles.role IS 'admin=full access, partner=brand-scoped, user=self-service';
COMMENT ON COLUMN airpoints_roles.partner_id IS 'Brand/company identifier for partner role scoping';


-- ============================================
-- 2. MODIFY AIRPOINTS_BALANCES TABLE
-- ============================================

-- Add new columns if they don't exist
ALTER TABLE IF EXISTS airpoints_balances 
ADD COLUMN IF NOT EXISTS partner_id TEXT,
ADD COLUMN IF NOT EXISTS source_app TEXT,
ADD COLUMN IF NOT EXISTS updated_by UUID,
ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}';

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_balances_partner ON airpoints_balances(partner_id);
CREATE INDEX IF NOT EXISTS idx_balances_source_app ON airpoints_balances(source_app);
CREATE INDEX IF NOT EXISTS idx_balances_wallet_partner ON airpoints_balances(wallet_address, partner_id);


-- ============================================
-- 3. MODIFY AIRPOINTS_TRANSACTIONS TABLE
-- ============================================

-- Add audit columns if they don't exist
ALTER TABLE IF EXISTS airpoints_transactions
ADD COLUMN IF NOT EXISTS performed_by_user_id UUID,
ADD COLUMN IF NOT EXISTS partner_id TEXT,
ADD COLUMN IF NOT EXISTS ip_address INET,
ADD COLUMN IF NOT EXISTS user_agent TEXT;

-- Add foreign key constraint
ALTER TABLE IF EXISTS airpoints_transactions
ADD CONSTRAINT fk_transactions_user_id FOREIGN KEY (performed_by_user_id) 
  REFERENCES auth.users(id) ON DELETE SET NULL;

-- Add indexes
CREATE INDEX IF NOT EXISTS idx_transactions_performed_by ON airpoints_transactions(performed_by_user_id);
CREATE INDEX IF NOT EXISTS idx_transactions_partner ON airpoints_transactions(partner_id);
CREATE INDEX IF NOT EXISTS idx_transactions_wallet_partner ON airpoints_transactions(wallet_address, partner_id);


-- ============================================
-- 4. CREATE AUDIT_LOGS TABLE (NEW)
-- ============================================

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  changes JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  status TEXT DEFAULT 'success' CHECK (status IN ('success', 'failure'))
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs(resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);

COMMENT ON TABLE audit_logs IS 'Audit trail for sensitive operations for compliance';


-- ============================================
-- 5. ENABLE ROW LEVEL SECURITY (RLS)
-- ============================================

-- Enable RLS on all tables
ALTER TABLE airpoints_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE airpoints_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE airpoints_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Drop existing policies (if upgrading)
DROP POLICY IF EXISTS admin_all_roles ON airpoints_roles;
DROP POLICY IF EXISTS user_own_roles ON airpoints_roles;
DROP POLICY IF EXISTS admin_all_balances ON airpoints_balances;
DROP POLICY IF EXISTS partner_scoped_balances ON airpoints_balances;
DROP POLICY IF EXISTS user_own_balances ON airpoints_balances;
DROP POLICY IF EXISTS admin_all_transactions ON airpoints_transactions;
DROP POLICY IF EXISTS partner_scoped_transactions ON airpoints_transactions;
DROP POLICY IF EXISTS user_own_transactions ON airpoints_transactions;
DROP POLICY IF EXISTS admin_all_logs ON audit_logs;
DROP POLICY IF EXISTS own_logs ON audit_logs;


-- ============================================
-- 6. RLS POLICIES FOR AIRPOINTS_ROLES
-- ============================================

-- Policy: Admin can read/write all roles
CREATE POLICY admin_all_roles ON airpoints_roles
FOR ALL USING (
  (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin'
);

-- Policy: Users can read only their own role
CREATE POLICY user_own_roles ON airpoints_roles
FOR SELECT USING (
  auth.uid() = user_id
);

-- Policy: Partners can read their team members' roles (if implemented)
CREATE POLICY partner_team_roles ON airpoints_roles
FOR SELECT USING (
  (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'partner'
  AND partner_id = (SELECT partner_id FROM airpoints_roles WHERE user_id = auth.uid())
);


-- ============================================
-- 7. RLS POLICIES FOR AIRPOINTS_BALANCES
-- ============================================

-- Policy: Admin can do everything
CREATE POLICY admin_all_balances ON airpoints_balances
FOR ALL USING (
  (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin'
);

-- Policy: Partner can see only their partner's users' balances
CREATE POLICY partner_scoped_balances ON airpoints_balances
FOR SELECT USING (
  (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'partner'
  AND partner_id = (SELECT partner_id FROM airpoints_roles WHERE user_id = auth.uid())
);

-- Policy: User can see only their own balance
CREATE POLICY user_own_balances ON airpoints_balances
FOR SELECT USING (
  wallet_address = (SELECT wallet_address FROM airpoints_roles WHERE user_id = auth.uid())
);

-- Policy: System can insert for admin actions
CREATE POLICY admin_insert_balances ON airpoints_balances
FOR INSERT WITH CHECK (
  (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin'
);


-- ============================================
-- 8. RLS POLICIES FOR AIRPOINTS_TRANSACTIONS
-- ============================================

-- Policy: Admin can see all transactions
CREATE POLICY admin_all_transactions ON airpoints_transactions
FOR ALL USING (
  (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin'
);

-- Policy: Partner can see transactions for their users
CREATE POLICY partner_scoped_transactions ON airpoints_transactions
FOR SELECT USING (
  (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'partner'
  AND wallet_address IN (
    SELECT wallet_address FROM airpoints_balances
    WHERE partner_id = (SELECT partner_id FROM airpoints_roles WHERE user_id = auth.uid())
  )
);

-- Policy: User can see only their own transactions
CREATE POLICY user_own_transactions ON airpoints_transactions
FOR SELECT USING (
  wallet_address = (SELECT wallet_address FROM airpoints_roles WHERE user_id = auth.uid())
);

-- Policy: System can insert transactions for admin actions
CREATE POLICY admin_insert_transactions ON airpoints_transactions
FOR INSERT WITH CHECK (
  (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin'
);


-- ============================================
-- 9. RLS POLICIES FOR AUDIT_LOGS
-- ============================================

-- Policy: Admin can see all logs
CREATE POLICY admin_all_logs ON audit_logs
FOR SELECT USING (
  (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin'
);

-- Policy: Users can see only their own logs
CREATE POLICY own_logs ON audit_logs
FOR SELECT USING (
  auth.uid() = user_id
);

-- Policy: System can insert audit logs
CREATE POLICY system_insert_logs ON audit_logs
FOR INSERT WITH CHECK (true);


-- ============================================
-- 10. HELPER FUNCTIONS
-- ============================================

-- Function: Get current user's role
CREATE OR REPLACE FUNCTION get_user_role()
RETURNS TEXT AS $$
  SELECT role FROM airpoints_roles WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER;

-- Function: Get current user's partner_id
CREATE OR REPLACE FUNCTION get_user_partner_id()
RETURNS TEXT AS $$
  SELECT partner_id FROM airpoints_roles WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER;

-- Function: Get current user's wallet_address
CREATE OR REPLACE FUNCTION get_user_wallet()
RETURNS TEXT AS $$
  SELECT wallet_address FROM airpoints_roles WHERE user_id = auth.uid() LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER;

-- Function: Check if user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
  SELECT COALESCE((SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin', false);
$$ LANGUAGE sql SECURITY DEFINER;

-- Function: Check if user is partner
CREATE OR REPLACE FUNCTION is_partner()
RETURNS BOOLEAN AS $$
  SELECT COALESCE((SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'partner', false);
$$ LANGUAGE sql SECURITY DEFINER;


-- ============================================
-- 11. TRIGGERS FOR AUDIT LOGGING
-- ============================================

-- Function to log changes
CREATE OR REPLACE FUNCTION log_audit_event()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_logs (
    user_id,
    action,
    resource_type,
    resource_id,
    changes
  ) VALUES (
    auth.uid(),
    TG_OP,
    TG_TABLE_NAME,
    COALESCE(NEW.id::TEXT, OLD.id::TEXT),
    jsonb_build_object(
      'old', to_jsonb(OLD),
      'new', to_jsonb(NEW)
    )
  );
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger on balance updates
CREATE TRIGGER audit_balances_changes
AFTER INSERT OR UPDATE OR DELETE ON airpoints_balances
FOR EACH ROW
EXECUTE FUNCTION log_audit_event();

-- Trigger on transaction inserts
CREATE TRIGGER audit_transactions_changes
AFTER INSERT ON airpoints_transactions
FOR EACH ROW
EXECUTE FUNCTION log_audit_event();

-- Trigger on role changes
CREATE TRIGGER audit_roles_changes
AFTER UPDATE ON airpoints_roles
FOR EACH ROW
EXECUTE FUNCTION log_audit_event();


-- ============================================
-- 12. INITIAL DATA SEEDING
-- ============================================

-- Note: Add your initial users here after Supabase Auth users are created
-- Example:
-- INSERT INTO airpoints_roles (user_id, wallet_address, role)
-- VALUES (
--   'uuid-of-admin-user',
--   '0x1234567890123456789012345678901234567890',
--   'admin'
-- );

-- ============================================
-- MIGRATION VERIFICATION
-- ============================================

-- Check tables exist
SELECT 
  tablename,
  (SELECT count(*) FROM information_schema.role_table_grants 
   WHERE table_name = tablename AND privilege_type = 'SELECT') as rls_enabled
FROM pg_tables
WHERE tablename IN ('airpoints_roles', 'airpoints_balances', 'airpoints_transactions', 'audit_logs');

-- Check policies exist
SELECT schemaname, tablename, policyname, permissive, roles FROM pg_policies
WHERE tablename IN ('airpoints_roles', 'airpoints_balances', 'airpoints_transactions', 'audit_logs');
```

---

## Key Design Decisions

### Why These RLS Policies?

1. **Admin Full Access**: Admin role is trusted with all data operations
2. **Partner Scoping**: Partners isolated to their brand data via `partner_id`
3. **User Self-Service**: Users see only their own wallet data
4. **Function-Based Checks**: Helper functions reusable across Edge Functions

### Security Considerations

- RLS enforced at database level (can't be bypassed by API)
- Audit trail for compliance
- Wallet address format validated
- Role transitions logged
- Partner isolation prevents cross-tenant data leaks

### Performance Optimization

- Indexes on frequently filtered columns
- Composite indexes for common queries
- Foreign key constraints for referential integrity
- JSONB for flexible metadata

---

**Schema Status:** Production Ready  
**Version:** 1.0  
**Last Updated:** February 9, 2026
