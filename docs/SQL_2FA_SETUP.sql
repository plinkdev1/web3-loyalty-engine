-- SQL to create 2FA tables for admin enforcement
-- Run this in your Supabase SQL editor

-- Table for storing admin 2FA configuration
CREATE TABLE IF NOT EXISTS admin_2fa_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  totp_secret TEXT NOT NULL,
  backup_codes TEXT[] NOT NULL,
  enabled BOOLEAN DEFAULT true,
  verified_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  CONSTRAINT email_format CHECK (email ~ '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}$')
);

-- Index for faster lookups
CREATE INDEX idx_admin_2fa_email ON admin_2fa_config(email);
CREATE INDEX idx_admin_2fa_enabled ON admin_2fa_config(enabled);

-- Enable RLS
ALTER TABLE admin_2fa_config ENABLE ROW LEVEL SECURITY;

-- Only admins can view their own 2FA config
CREATE POLICY admin_2fa_select_policy ON admin_2fa_config
  FOR SELECT
  USING (
    email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin'
  );

-- Admins can update their own config
CREATE POLICY admin_2fa_update_policy ON admin_2fa_config
  FOR UPDATE
  USING (email = (SELECT email FROM auth.users WHERE id = auth.uid()))
  WITH CHECK (email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- Admins can insert their own config
CREATE POLICY admin_2fa_insert_policy ON admin_2fa_config
  FOR INSERT
  WITH CHECK (email = (SELECT email FROM auth.users WHERE id = auth.uid()));

-- Table for tracking 2FA events
CREATE TABLE IF NOT EXISTS admin_2fa_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('setup', 'verify_success', 'verify_failed', 'disable', 'backup_used')),
  details JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  FOREIGN KEY (email) REFERENCES admin_2fa_config(email) ON DELETE CASCADE
);

-- Index for audit trail
CREATE INDEX idx_admin_2fa_events_email ON admin_2fa_events(email);
CREATE INDEX idx_admin_2fa_events_created ON admin_2fa_events(created_at);

-- Enable RLS for events
ALTER TABLE admin_2fa_events ENABLE ROW LEVEL SECURITY;

-- Only admins can view 2FA events
CREATE POLICY admin_2fa_events_select_policy ON admin_2fa_events
  FOR SELECT
  USING (
    email = (SELECT email FROM auth.users WHERE id = auth.uid())
    OR (SELECT role FROM airpoints_roles WHERE user_id = auth.uid()) = 'admin'
  );

-- Add 2FA-related columns to airpoints_roles if not already present
ALTER TABLE airpoints_roles
ADD COLUMN IF NOT EXISTS two_fa_required BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS two_fa_verified_at TIMESTAMP;

-- View for admin dashboard 2FA status
CREATE OR REPLACE VIEW admin_2fa_status AS
SELECT 
  ar.user_id,
  ar.role,
  u.email,
  COALESCE(a2fa.enabled, false) as has_2fa,
  COALESCE(a2fa.verified_at IS NOT NULL, false) as is_verified,
  a2fa.created_at as setup_date,
  (SELECT COUNT(*) FROM admin_2fa_events WHERE email = u.email AND event_type = 'verify_success') as successful_verifications,
  (SELECT COUNT(*) FROM admin_2fa_events WHERE email = u.email AND event_type = 'verify_failed') as failed_verifications
FROM airpoints_roles ar
LEFT JOIN auth.users u ON ar.user_id = u.id
LEFT JOIN admin_2fa_config a2fa ON u.email = a2fa.email
WHERE ar.role = 'admin' AND ar.auth_type = 'email';

-- Verification script to check setup
-- Run this to verify all tables are created:
/*
SELECT 'admin_2fa_config' as table_name, COUNT(*) as row_count FROM admin_2fa_config
UNION ALL
SELECT 'admin_2fa_events', COUNT(*) FROM admin_2fa_events
UNION ALL
SELECT 'airpoints_roles', COUNT(*) FROM airpoints_roles;
*/
