-- Migration: 010 - Cross-Protocol Redemption
-- Description: Enable users to redeem Airpoints for partner tokens/rewards
-- Dependencies: Requires loyalty_partners, user_balances tables
-- Author: Airpoints Team
-- Date: February 2026

-- ============================================================================
-- TABLE 1: redemption_offerings - Partner Offerings Catalog
-- ============================================================================

CREATE TABLE IF NOT EXISTS redemption_offerings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES loyalty_partners(id) ON DELETE CASCADE,
  offering_type TEXT NOT NULL CHECK (offering_type IN ('token', 'nft', 'physical', 'digital', 'service')),
  offering_name TEXT NOT NULL,
  description TEXT,
  exchange_rate BIGINT NOT NULL CHECK (exchange_rate > 0), -- Airpoints cost per unit
  min_redemption BIGINT DEFAULT 1 CHECK (min_redemption > 0),
  max_redemption BIGINT CHECK (max_redemption IS NULL OR max_redemption >= min_redemption),
  available_supply BIGINT CHECK (available_supply IS NULL OR available_supply >= 0),
  contract_address TEXT,
  chain TEXT, -- e.g., "sui", "ethereum", "solana"
  metadata JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_redemption_offerings_partner ON redemption_offerings(partner_id);
CREATE INDEX idx_redemption_offerings_active ON redemption_offerings(is_active) WHERE is_active = true;
CREATE INDEX idx_redemption_offerings_type ON redemption_offerings(offering_type);

-- Comments
COMMENT ON TABLE redemption_offerings IS 'Catalog of redeemable offerings from partners';
COMMENT ON COLUMN redemption_offerings.exchange_rate IS 'Airpoints cost per unit (e.g., 1000 points per token)';
COMMENT ON COLUMN redemption_offerings.available_supply IS 'Remaining supply (NULL = unlimited)';

-- ============================================================================
-- TABLE 2: redemption_requests - User Redemption History
-- ============================================================================

CREATE TABLE IF NOT EXISTS redemption_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  offering_id UUID NOT NULL REFERENCES redemption_offerings(id) ON DELETE RESTRICT,
  partner_id UUID NOT NULL REFERENCES loyalty_partners(id) ON DELETE RESTRICT,
  airpoints_spent BIGINT NOT NULL CHECK (airpoints_spent > 0),
  units_requested BIGINT NOT NULL CHECK (units_requested > 0),
  recipient_address TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'completed', 'failed', 'cancelled')),
  fulfillment_method TEXT CHECK (fulfillment_method IN ('automatic', 'manual')),
  tx_hash TEXT,
  error_message TEXT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

-- Indexes
CREATE INDEX idx_redemption_requests_user ON redemption_requests(user_id, created_at DESC);
CREATE INDEX idx_redemption_requests_status ON redemption_requests(status);
CREATE INDEX idx_redemption_requests_partner ON redemption_requests(partner_id, created_at DESC);
CREATE INDEX idx_redemption_requests_pending ON redemption_requests(status, created_at) WHERE status = 'pending';
CREATE INDEX idx_redemption_requests_offering ON redemption_requests(offering_id);

-- Comments
COMMENT ON TABLE redemption_requests IS 'Log of all redemption requests from users';
COMMENT ON COLUMN redemption_requests.recipient_address IS 'Wallet address for on-chain redemptions';

-- ============================================================================
-- TABLE 3: redemption_webhooks - Partner Webhook Logs
-- ============================================================================

CREATE TABLE IF NOT EXISTS redemption_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  redemption_id UUID NOT NULL REFERENCES redemption_requests(id) ON DELETE CASCADE,
  partner_id UUID NOT NULL REFERENCES loyalty_partners(id) ON DELETE CASCADE,
  webhook_url TEXT NOT NULL,
  request_payload JSONB,
  response_status INTEGER,
  response_body TEXT,
  retry_count INTEGER DEFAULT 0,
  last_retry_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes
CREATE INDEX idx_redemption_webhooks_redemption ON redemption_webhooks(redemption_id);
CREATE INDEX idx_redemption_webhooks_created ON redemption_webhooks(created_at DESC);
CREATE INDEX idx_redemption_webhooks_partner ON redemption_webhooks(partner_id);

-- Comments
COMMENT ON TABLE redemption_webhooks IS 'Audit trail of partner webhook notifications';

-- ============================================================================
-- ROW LEVEL SECURITY POLICIES
-- ============================================================================

-- Offerings: Public read for active, admin write
ALTER TABLE redemption_offerings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public view active offerings"
  ON redemption_offerings FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admin full access to offerings"
  ON redemption_offerings FOR ALL
  USING (
    EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Redemption requests: Users see own, admins see all
ALTER TABLE redemption_requests ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own redemptions"
  ON redemption_requests FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users create own redemptions"
  ON redemption_requests FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Admin full access to redemptions"
  ON redemption_requests FOR ALL
  USING (
    EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- Webhooks: Admin only
ALTER TABLE redemption_webhooks ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin full access to webhooks"
  ON redemption_webhooks FOR ALL
  USING (
    EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
  );

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Function: Process redemption request
CREATE OR REPLACE FUNCTION process_redemption_request(
  p_user_id UUID,
  p_offering_id UUID,
  p_units_requested BIGINT,
  p_recipient_address TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'
)
RETURNS TABLE(
  redemption_id UUID,
  success BOOLEAN,
  error_message TEXT,
  airpoints_spent BIGINT,
  new_balance BIGINT
) AS $$
DECLARE
  v_redemption_id UUID;
  v_offering RECORD;
  v_total_cost BIGINT;
  v_current_balance BIGINT;
  v_new_balance BIGINT;
  v_partner_id UUID;
BEGIN
  -- 1. Get offering details
  SELECT * INTO v_offering
  FROM redemption_offerings
  WHERE id = p_offering_id AND is_active = true;

  IF v_offering IS NULL THEN
    RETURN QUERY SELECT NULL::UUID, FALSE, 'Offering not found or inactive'::TEXT, 0::BIGINT, 0::BIGINT;
    RETURN;
  END IF;

  -- 2. Validate units requested
  IF p_units_requested < v_offering.min_redemption THEN
    RETURN QUERY SELECT NULL::UUID, FALSE, 
      'Units requested below minimum (' || v_offering.min_redemption || ')'::TEXT, 
      0::BIGINT, 0::BIGINT;
    RETURN;
  END IF;

  IF v_offering.max_redemption IS NOT NULL AND p_units_requested > v_offering.max_redemption THEN
    RETURN QUERY SELECT NULL::UUID, FALSE, 
      'Units requested exceeds maximum (' || v_offering.max_redemption || ')'::TEXT, 
      0::BIGINT, 0::BIGINT;
    RETURN;
  END IF;

  -- 3. Check supply
  IF v_offering.available_supply IS NOT NULL AND v_offering.available_supply < p_units_requested THEN
    RETURN QUERY SELECT NULL::UUID, FALSE, 
      'Insufficient supply (only ' || v_offering.available_supply || ' available)'::TEXT, 
      0::BIGINT, 0::BIGINT;
    RETURN;
  END IF;

  -- 4. Calculate total cost
  v_total_cost := v_offering.exchange_rate * p_units_requested;

  -- 5. Check user balance
  SELECT balance INTO v_current_balance
  FROM user_balances
  WHERE user_id = p_user_id;

  IF v_current_balance IS NULL OR v_current_balance < v_total_cost THEN
    RETURN QUERY SELECT NULL::UUID, FALSE, 
      'Insufficient Airpoints balance (need ' || v_total_cost || ', have ' || COALESCE(v_current_balance, 0) || ')'::TEXT, 
      v_total_cost, COALESCE(v_current_balance, 0);
    RETURN;
  END IF;

  -- 6. Deduct Airpoints
  UPDATE user_balances
  SET balance = balance - v_total_cost,
      updated_at = NOW()
  WHERE user_id = p_user_id
  RETURNING balance INTO v_new_balance;

  -- 7. Update supply if limited
  IF v_offering.available_supply IS NOT NULL THEN
    UPDATE redemption_offerings
    SET available_supply = available_supply - p_units_requested,
        updated_at = NOW()
    WHERE id = p_offering_id;
  END IF;

  -- 8. Create redemption request
  INSERT INTO redemption_requests (
    user_id, offering_id, partner_id, airpoints_spent, units_requested,
    recipient_address, status, fulfillment_method, metadata
  ) VALUES (
    p_user_id, p_offering_id, v_offering.partner_id, v_total_cost, p_units_requested,
    p_recipient_address, 'pending', 'manual', p_metadata
  ) RETURNING id INTO v_redemption_id;

  -- 9. Log transaction to unified ledger
  INSERT INTO airpoints_transactions (
    user_id, amount, transaction_type, source, metadata
  ) VALUES (
    p_user_id, -v_total_cost, 'redeem', 'redemption',
    jsonb_build_object(
      'redemption_id', v_redemption_id,
      'offering_id', p_offering_id,
      'offering_name', v_offering.offering_name,
      'units_requested', p_units_requested
    )
  );

  RETURN QUERY SELECT v_redemption_id, TRUE, NULL::TEXT, v_total_cost, v_new_balance;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Cancel redemption and refund
CREATE OR REPLACE FUNCTION cancel_redemption(
  p_redemption_id UUID,
  p_reason TEXT,
  p_refund BOOLEAN DEFAULT TRUE
)
RETURNS TABLE(
  success BOOLEAN,
  error_message TEXT
) AS $$
DECLARE
  v_redemption RECORD;
BEGIN
  -- Get redemption details
  SELECT * INTO v_redemption
  FROM redemption_requests
  WHERE id = p_redemption_id;

  IF v_redemption IS NULL THEN
    RETURN QUERY SELECT FALSE, 'Redemption not found'::TEXT;
    RETURN;
  END IF;

  IF v_redemption.status IN ('completed', 'cancelled') THEN
    RETURN QUERY SELECT FALSE, 'Redemption already finalized'::TEXT;
    RETURN;
  END IF;

  -- Refund Airpoints if requested
  IF p_refund THEN
    UPDATE user_balances
    SET balance = balance + v_redemption.airpoints_spent,
        updated_at = NOW()
    WHERE user_id = v_redemption.user_id;

    -- Restore supply
    UPDATE redemption_offerings
    SET available_supply = CASE 
      WHEN available_supply IS NOT NULL THEN available_supply + v_redemption.units_requested
      ELSE available_supply
    END
    WHERE id = v_redemption.offering_id;

    -- Log refund transaction
    INSERT INTO airpoints_transactions (
      user_id, amount, transaction_type, source, metadata
    ) VALUES (
      v_redemption.user_id, v_redemption.airpoints_spent, 'refund', 'redemption_cancel',
      jsonb_build_object('redemption_id', p_redemption_id, 'reason', p_reason)
    );
  END IF;

  -- Update redemption status
  UPDATE redemption_requests
  SET status = 'cancelled',
      error_message = p_reason,
      updated_at = NOW()
  WHERE id = p_redemption_id;

  RETURN QUERY SELECT TRUE, NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function: Mark redemption as fulfilled
CREATE OR REPLACE FUNCTION fulfill_redemption(
  p_redemption_id UUID,
  p_tx_hash TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL
)
RETURNS TABLE(
  success BOOLEAN,
  error_message TEXT
) AS $$
DECLARE
  v_redemption RECORD;
BEGIN
  SELECT * INTO v_redemption
  FROM redemption_requests
  WHERE id = p_redemption_id;

  IF v_redemption IS NULL THEN
    RETURN QUERY SELECT FALSE, 'Redemption not found'::TEXT;
    RETURN;
  END IF;

  IF v_redemption.status = 'completed' THEN
    RETURN QUERY SELECT FALSE, 'Already completed'::TEXT;
    RETURN;
  END IF;

  IF v_redemption.status = 'cancelled' THEN
    RETURN QUERY SELECT FALSE, 'Cannot fulfill cancelled redemption'::TEXT;
    RETURN;
  END IF;

  -- Update redemption
  UPDATE redemption_requests
  SET status = 'completed',
      tx_hash = p_tx_hash,
      metadata = CASE 
        WHEN p_notes IS NOT NULL THEN metadata || jsonb_build_object('fulfillment_notes', p_notes)
        ELSE metadata
      END,
      completed_at = NOW(),
      updated_at = NOW()
  WHERE id = p_redemption_id;

  RETURN QUERY SELECT TRUE, NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- TRIGGERS
-- ============================================================================

-- Trigger: Update updated_at on offerings
CREATE OR REPLACE FUNCTION update_redemption_offerings_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER redemption_offerings_updated_at
  BEFORE UPDATE ON redemption_offerings
  FOR EACH ROW
  EXECUTE FUNCTION update_redemption_offerings_updated_at();

-- Trigger: Update updated_at on redemption requests
CREATE OR REPLACE FUNCTION update_redemption_requests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER redemption_requests_updated_at
  BEFORE UPDATE ON redemption_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_redemption_requests_updated_at();

-- ============================================================================
-- INITIAL DATA (Example offerings)
-- ============================================================================

-- Note: In production, offerings are created via admin UI
-- Example: Insert a test offering (uncomment to use)
-- INSERT INTO redemption_offerings (
--   partner_id, offering_type, offering_name, description,
--   exchange_rate, min_redemption, max_redemption, available_supply,
--   contract_address, chain, metadata
-- ) VALUES (
--   (SELECT id FROM loyalty_partners WHERE partner_name = 'Atlas' LIMIT 1),
--   'token',
--   'ATLAS Token',
--   'Redeem Airpoints for ATLAS tokens on Sui blockchain',
--   100, -- 100 Airpoints per ATLAS
--   100, -- Min 100 ATLAS per redemption
--   10000, -- Max 10,000 ATLAS per redemption
--   1000000, -- 1M ATLAS available
--   '0x123...', -- Contract address
--   'sui',
--   '{"image_url": "https://...", "decimals": 9}'::jsonb
-- );

-- ============================================================================
-- VERIFICATION
-- ============================================================================

DO $$
BEGIN
  RAISE NOTICE 'Migration 010 completed successfully';
  RAISE NOTICE 'Created tables: redemption_offerings, redemption_requests, redemption_webhooks';
  RAISE NOTICE 'Created functions: process_redemption_request, cancel_redemption, fulfill_redemption';
  RAISE NOTICE 'Total new objects: 3 tables, 3 functions, 6 RLS policies, 10 indexes';
END $$;
