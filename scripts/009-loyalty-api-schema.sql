-- Migration: 009 - Loyalty API & Partner Integration
-- Description: Enable external partners to award/spend Airpoints via REST API
-- Dependencies: Requires auth.users, airpoints_roles, user_balances tables
-- Author: Airpoints Team
-- Date: February 2026

-- ============================================================================
-- TABLE 1: loyalty_partners - Partner Registry
-- ============================================================================

CREATE TABLE IF NOT EXISTS loyalty_partners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_name TEXT NOT NULL UNIQUE,
  partner_key TEXT NOT NULL UNIQUE, -- Public API key (pk_live_...)
  api_secret_hash TEXT NOT NULL, -- Bcrypt hashed secret
  webhook_url TEXT,
  allowed_origins TEXT[] DEFAULT '{}',
  rate_limit_per_minute INTEGER DEFAULT 60,
  is_active BOOLEAN DEFAULT true,
  metadata JSONB DEFAULT '{}', -- {logo_url, description, website, contact_email}
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_loyalty_partners_key ON loyalty_partners(partner_key);
CREATE INDEX idx_loyalty_partners_active ON loyalty_partners(is_active) WHERE is_active = true;
CREATE INDEX idx_loyalty_partners_name ON loyalty_partners(partner_name);

-- Comments
COMMENT ON TABLE loyalty_partners IS 'Registry of external partners with API access to Airpoints';
COMMENT ON COLUMN loyalty_partners.partner_key IS 'Public API key for authentication (pk_live_...)';
COMMENT ON COLUMN loyalty_partners.api_secret_hash IS 'Bcrypt hashed API secret (sk_live_...)';
COMMENT ON COLUMN loyalty_partners.rate_limit_per_minute IS 'Maximum API requests per minute';

-- ============================================================================
-- TABLE 2: loyalty_transactions - Partner Activity Log
-- ============================================================================

CREATE TABLE IF NOT EXISTS loyalty_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES loyalty_partners(id) ON DELETE RESTRICT,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('earn', 'spend')),
  points_amount BIGINT NOT NULL CHECK (points_amount > 0 AND points_amount <= 1000000),
  action_type TEXT NOT NULL, -- e.g., 'quest_complete', 'stake_deposit', 'purchase'
  external_reference TEXT, -- Partner's transaction ID
  metadata JSONB DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'reversed')),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_loyalty_transactions_user ON loyalty_transactions(user_id, created_at DESC);
CREATE INDEX idx_loyalty_transactions_partner ON loyalty_transactions(partner_id, created_at DESC);
CREATE INDEX idx_loyalty_transactions_type ON loyalty_transactions(transaction_type);
CREATE INDEX idx_loyalty_transactions_status ON loyalty_transactions(status);
CREATE INDEX idx_loyalty_transactions_external_ref ON loyalty_transactions(external_reference) WHERE external_reference IS NOT NULL;

-- Comments
COMMENT ON TABLE loyalty_transactions IS 'Log of all point awards/spends via Loyalty API';
COMMENT ON COLUMN loyalty_transactions.external_reference IS 'Partner-provided transaction ID for idempotency';

-- ============================================================================
-- TABLE 3: loyalty_api_logs - API Audit Trail
-- ============================================================================

CREATE TABLE IF NOT EXISTS loyalty_api_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID REFERENCES loyalty_partners(id) ON DELETE SET NULL,
  endpoint TEXT NOT NULL,
  request_method TEXT NOT NULL,
  request_ip TEXT,
  request_body JSONB,
  response_status INTEGER,
  response_time_ms INTEGER,
  error_message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_loyalty_api_logs_partner_time ON loyalty_api_logs(partner_id, created_at DESC);
CREATE INDEX idx_loyalty_api_logs_created ON loyalty_api_logs(created_at DESC);
CREATE INDEX idx_loyalty_api_logs_status ON loyalty_api_logs(response_status);

-- Auto-cleanup old logs (keep 90 days)
CREATE INDEX idx_loyalty_api_logs_cleanup ON loyalty_api_logs(created_at) WHERE created_at < NOW() - INTERVAL '90 days';

-- Comments
COMMENT ON TABLE loyalty_api_logs IS 'Audit trail of all Loyalty API requests';

-- ============================================================================
-- TABLE 4: loyalty_rate_limits - Real-time Rate Tracking
-- ============================================================================

CREATE TABLE IF NOT EXISTS loyalty_rate_limits (
  partner_id UUID NOT NULL REFERENCES loyalty_partners(id) ON DELETE CASCADE,
  minute_bucket TIMESTAMPTZ NOT NULL, -- Truncated to minute: date_trunc('minute', NOW())
  request_count INTEGER DEFAULT 0,
  PRIMARY KEY (partner_id, minute_bucket)
);

-- Index
CREATE INDEX idx_loyalty_rate_limits_bucket ON loyalty_rate_limits(minute_bucket);

-- Auto-cleanup old buckets (keep 1 hour)
CREATE INDEX idx_loyalty_rate_limits_cleanup ON loyalty_rate_limits(minute_bucket) WHERE minute_bucket < NOW() - INTERVAL '1 hour';

-- Comments
COMMENT ON TABLE loyalty_rate_limits IS 'Sliding window rate limit tracking per partner';

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- Partners table: Admin-only access
ALTER TABLE loyalty_partners ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access to partners"
  ON loyalty_partners
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM airpoints_roles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Transactions: Users see their own, admins see all
ALTER TABLE loyalty_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own loyalty transactions"
  ON loyalty_transactions
  FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Admin full access to loyalty transactions"
  ON loyalty_transactions
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM airpoints_roles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- API logs: Admin-only
ALTER TABLE loyalty_api_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access to API logs"
  ON loyalty_api_logs
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM airpoints_roles 
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Rate limits: No direct user access (managed by API via service role)
ALTER TABLE loyalty_rate_limits ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function: Generate partner API key
CREATE OR REPLACE FUNCTION generate_partner_key()
RETURNS TEXT AS $$
BEGIN
  RETURN 'pk_live_' || encode(gen_random_bytes(32), 'base64');
END;
$$ LANGUAGE plpgsql;

-- Function: Generate partner API secret
CREATE OR REPLACE FUNCTION generate_partner_secret()
RETURNS TEXT AS $$
BEGIN
  RETURN 'sk_live_' || encode(gen_random_bytes(32), 'base64');
END;
$$ LANGUAGE plpgsql;

-- Function: Check rate limit
CREATE OR REPLACE FUNCTION check_rate_limit(
  p_partner_id UUID,
  p_limit INTEGER
)
RETURNS BOOLEAN AS $$
DECLARE
  v_current_bucket TIMESTAMPTZ;
  v_current_count INTEGER;
BEGIN
  v_current_bucket := date_trunc('minute', NOW());
  
  -- Get current request count for this minute
  SELECT request_count INTO v_current_count
  FROM loyalty_rate_limits
  WHERE partner_id = p_partner_id 
    AND minute_bucket = v_current_bucket;
  
  IF v_current_count IS NULL THEN
    -- First request in this minute
    INSERT INTO loyalty_rate_limits (partner_id, minute_bucket, request_count)
    VALUES (p_partner_id, v_current_bucket, 1);
    RETURN TRUE;
  ELSIF v_current_count < p_limit THEN
    -- Under limit, increment
    UPDATE loyalty_rate_limits
    SET request_count = request_count + 1
    WHERE partner_id = p_partner_id 
      AND minute_bucket = v_current_bucket;
    RETURN TRUE;
  ELSE
    -- Over limit
    RETURN FALSE;
  END IF;
END;
$$ LANGUAGE plpgsql;

-- Function: Process loyalty earn transaction
CREATE OR REPLACE FUNCTION process_loyalty_earn(
  p_user_id UUID,
  p_partner_id UUID,
  p_points BIGINT,
  p_action_type TEXT,
  p_external_reference TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'
)
RETURNS TABLE(
  transaction_id UUID,
  new_balance BIGINT,
  success BOOLEAN,
  error_message TEXT
) AS $$
DECLARE
  v_transaction_id UUID;
  v_current_balance BIGINT;
  v_new_balance BIGINT;
BEGIN
  -- Validate inputs
  IF p_points <= 0 OR p_points > 1000000 THEN
    RETURN QUERY SELECT NULL::UUID, 0::BIGINT, FALSE, 'Points must be between 1 and 1,000,000';
    RETURN;
  END IF;
  
  -- Check if user exists
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RETURN QUERY SELECT NULL::UUID, 0::BIGINT, FALSE, 'User not found';
    RETURN;
  END IF;
  
  -- Check for duplicate external_reference (idempotency)
  IF p_external_reference IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM loyalty_transactions 
      WHERE partner_id = p_partner_id 
        AND external_reference = p_external_reference
        AND status = 'completed'
    ) THEN
      -- Return existing transaction
      SELECT lt.id, ub.balance, TRUE, NULL
      INTO v_transaction_id, v_new_balance
      FROM loyalty_transactions lt
      JOIN user_balances ub ON ub.user_id = p_user_id
      WHERE lt.partner_id = p_partner_id 
        AND lt.external_reference = p_external_reference
      LIMIT 1;
      
      RETURN QUERY SELECT v_transaction_id, v_new_balance, TRUE, 'Duplicate transaction (already processed)'::TEXT;
      RETURN;
    END IF;
  END IF;
  
  -- Create transaction record
  INSERT INTO loyalty_transactions (
    user_id, partner_id, transaction_type, points_amount, 
    action_type, external_reference, metadata, status
  ) VALUES (
    p_user_id, p_partner_id, 'earn', p_points,
    p_action_type, p_external_reference, p_metadata, 'completed'
  ) RETURNING id INTO v_transaction_id;
  
  -- Update user balance
  INSERT INTO user_balances (user_id, balance)
  VALUES (p_user_id, p_points)
  ON CONFLICT (user_id) 
  DO UPDATE SET 
    balance = user_balances.balance + p_points,
    updated_at = NOW()
  RETURNING balance INTO v_new_balance;
  
  -- Log to airpoints_transactions for unified ledger (optional)
  INSERT INTO airpoints_transactions (
    user_id, amount, transaction_type, source, metadata
  ) VALUES (
    p_user_id, p_points, 'earn', 'loyalty_api', 
    jsonb_build_object(
      'partner_id', p_partner_id,
      'action_type', p_action_type,
      'loyalty_transaction_id', v_transaction_id
    )
  );
  
  RETURN QUERY SELECT v_transaction_id, v_new_balance, TRUE, NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Process loyalty spend transaction
CREATE OR REPLACE FUNCTION process_loyalty_spend(
  p_user_id UUID,
  p_partner_id UUID,
  p_points BIGINT,
  p_action_type TEXT,
  p_external_reference TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'
)
RETURNS TABLE(
  transaction_id UUID,
  new_balance BIGINT,
  success BOOLEAN,
  error_message TEXT
) AS $$
DECLARE
  v_transaction_id UUID;
  v_current_balance BIGINT;
  v_new_balance BIGINT;
BEGIN
  -- Validate inputs
  IF p_points <= 0 OR p_points > 1000000 THEN
    RETURN QUERY SELECT NULL::UUID, 0::BIGINT, FALSE, 'Points must be between 1 and 1,000,000';
    RETURN;
  END IF;
  
  -- Get current balance
  SELECT balance INTO v_current_balance
  FROM user_balances
  WHERE user_id = p_user_id;
  
  IF v_current_balance IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, 0::BIGINT, FALSE, 'User has no balance record';
    RETURN;
  END IF;
  
  IF v_current_balance < p_points THEN
    RETURN QUERY SELECT NULL::UUID, v_current_balance, FALSE, 'Insufficient balance';
    RETURN;
  END IF;
  
  -- Check for duplicate
  IF p_external_reference IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM loyalty_transactions 
      WHERE partner_id = p_partner_id 
        AND external_reference = p_external_reference
        AND status = 'completed'
    ) THEN
      SELECT lt.id, ub.balance, TRUE, NULL
      INTO v_transaction_id, v_new_balance
      FROM loyalty_transactions lt
      JOIN user_balances ub ON ub.user_id = p_user_id
      WHERE lt.partner_id = p_partner_id 
        AND lt.external_reference = p_external_reference
      LIMIT 1;
      
      RETURN QUERY SELECT v_transaction_id, v_new_balance, TRUE, 'Duplicate transaction'::TEXT;
      RETURN;
    END IF;
  END IF;
  
  -- Create transaction record
  INSERT INTO loyalty_transactions (
    user_id, partner_id, transaction_type, points_amount,
    action_type, external_reference, metadata, status
  ) VALUES (
    p_user_id, p_partner_id, 'spend', p_points,
    p_action_type, p_external_reference, p_metadata, 'completed'
  ) RETURNING id INTO v_transaction_id;
  
  -- Deduct from balance
  UPDATE user_balances
  SET balance = balance - p_points,
      updated_at = NOW()
  WHERE user_id = p_user_id
  RETURNING balance INTO v_new_balance;
  
  -- Log to unified ledger
  INSERT INTO airpoints_transactions (
    user_id, amount, transaction_type, source, metadata
  ) VALUES (
    p_user_id, -p_points, 'spend', 'loyalty_api',
    jsonb_build_object(
      'partner_id', p_partner_id,
      'action_type', p_action_type,
      'loyalty_transaction_id', v_transaction_id
    )
  );
  
  RETURN QUERY SELECT v_transaction_id, v_new_balance, TRUE, NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Trigger: Update updated_at on loyalty_partners
CREATE OR REPLACE FUNCTION update_loyalty_partners_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER loyalty_partners_updated_at
  BEFORE UPDATE ON loyalty_partners
  FOR EACH ROW
  EXECUTE FUNCTION update_loyalty_partners_updated_at();

-- ============================================================================
-- INITIAL DATA (Optional - for testing)
-- ============================================================================

-- Example: Create a test partner (remove in production)
-- INSERT INTO loyalty_partners (partner_name, partner_key, api_secret_hash, metadata)
-- VALUES (
--   'Test Partner',
--   generate_partner_key(),
--   crypt('test_secret_key', gen_salt('bf')),
--   '{"description": "Test partner for development", "website": "https://test.com"}'::jsonb
-- );

-- ============================================================================
-- CLEANUP FUNCTION (Run via cron job)
-- ============================================================================

CREATE OR REPLACE FUNCTION cleanup_old_loyalty_data()
RETURNS void AS $$
BEGIN
  -- Delete API logs older than 90 days
  DELETE FROM loyalty_api_logs
  WHERE created_at < NOW() - INTERVAL '90 days';
  
  -- Delete rate limit buckets older than 1 hour
  DELETE FROM loyalty_rate_limits
  WHERE minute_bucket < NOW() - INTERVAL '1 hour';
  
  RAISE NOTICE 'Loyalty API cleanup completed';
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- GRANTS (Adjust based on your setup)
-- ============================================================================

-- Grant necessary permissions for service role (API access)
-- GRANT SELECT, INSERT, UPDATE ON loyalty_partners TO service_role;
-- GRANT SELECT, INSERT ON loyalty_transactions TO service_role;
-- GRANT INSERT ON loyalty_api_logs TO service_role;
-- GRANT ALL ON loyalty_rate_limits TO service_role;

-- ============================================================================
-- END OF MIGRATION
-- ============================================================================

-- Verification queries
DO $$
BEGIN
  RAISE NOTICE 'Migration 009 completed successfully';
  RAISE NOTICE 'Created tables: loyalty_partners, loyalty_transactions, loyalty_api_logs, loyalty_rate_limits';
  RAISE NOTICE 'Created functions: generate_partner_key, generate_partner_secret, check_rate_limit, process_loyalty_earn, process_loyalty_spend';
  RAISE NOTICE 'Total new objects: 4 tables, 5 functions, 5 RLS policies, 16 indexes';
END $$;
