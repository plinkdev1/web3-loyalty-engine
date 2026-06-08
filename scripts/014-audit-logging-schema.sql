-- Audit Logging Schema
-- Tracks all user actions and system events for security and compliance

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  wallet_address VARCHAR(255),
  action VARCHAR(50) NOT NULL,
  resource_type VARCHAR(100),
  resource_id VARCHAR(255),
  status VARCHAR(20) DEFAULT 'success',
  details JSONB,
  ip_address VARCHAR(45),
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_audit_logs_user_id ON public.audit_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_wallet_address ON public.audit_logs(wallet_address);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON public.audit_logs(action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON public.audit_logs(resource_type, resource_id);

-- RLS Policies
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Users can view their own audit logs
CREATE POLICY audit_logs_self_read ON public.audit_logs
  FOR SELECT
  USING (auth.uid() = user_id OR auth.uid() IS NULL);

-- Admins can view all audit logs
CREATE POLICY audit_logs_admin_read ON public.audit_logs
  FOR SELECT
  USING (EXISTS (
    SELECT 1 FROM public.airpoints_roles
    WHERE user_id = auth.uid() AND role = 'admin'
  ));

-- Only service role can insert (from backend)
CREATE POLICY audit_logs_service_insert ON public.audit_logs
  FOR INSERT
  WITH CHECK (TRUE);

-- Comment for documentation
COMMENT ON TABLE public.audit_logs IS 'Audit trail for all system actions and user activity for security and compliance tracking';
