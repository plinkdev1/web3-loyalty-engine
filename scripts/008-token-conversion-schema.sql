-- Token Conversion System Schema
-- Creates tables for multi-token conversion support and transaction tracking

-- 1. TOKENS CONFIGURATION TABLE
-- Registry of supported tokens (ATLAS, future partners)
CREATE TABLE IF NOT EXISTS public.tokens_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID REFERENCES public.multi_projects(id) ON DELETE SET NULL,
  token_name VARCHAR(50) NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  symbol VARCHAR(10) NOT NULL,
  network VARCHAR(20) NOT NULL, -- 'sui', 'ethereum', 'solana', etc
  contract_address TEXT NOT NULL,
  conversion_rate DECIMAL(18, 8) NOT NULL, -- 1 Airpoint = X tokens
  min_conversion_amount BIGINT DEFAULT 100, -- Minimum AP to convert
  max_conversion_amount BIGINT DEFAULT 50000, -- Maximum AP to convert
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 2. TOKEN CONVERSIONS TABLE (Main transaction ledger)
-- Tracks all conversion transactions
CREATE TABLE IF NOT EXISTS public.token_conversions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_id UUID NOT NULL REFERENCES public.tokens_config(id) ON DELETE RESTRICT,
  airpoints_amount BIGINT NOT NULL, -- Input: Airpoints spent
  token_amount DECIMAL(18, 8) NOT NULL, -- Output: Tokens received
  conversion_fee BIGINT NOT NULL DEFAULT 0, -- Fee in Airpoints
  fee_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0, -- Effective fee %
  user_tier VARCHAR(20), -- Tier at conversion time (Bronze, Silver, Gold, Platinum)
  tx_digest TEXT, -- Blockchain transaction hash/digest
  status VARCHAR(20) DEFAULT 'pending', -- 'pending', 'completed', 'failed', 'cancelled'
  error_message TEXT, -- If failed, reason why
  retry_count INT DEFAULT 0,
  completed_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, tx_digest) -- Prevent duplicate conversions with same digest
);

-- 3. CONVERSION RATES HISTORY
-- Audit trail for rate changes
CREATE TABLE IF NOT EXISTS public.conversion_rates_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_id UUID NOT NULL REFERENCES public.tokens_config(id) ON DELETE CASCADE,
  old_rate DECIMAL(18, 8),
  new_rate DECIMAL(18, 8) NOT NULL,
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  change_reason TEXT,
  changed_at TIMESTAMP DEFAULT NOW()
);

-- 4. CONVERSION FEES CONFIG
-- Tier-based fee structure per token
CREATE TABLE IF NOT EXISTS public.conversion_fees_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tier_name VARCHAR(20) NOT NULL, -- 'Bronze', 'Silver', 'Gold', 'Platinum'
  token_id UUID NOT NULL REFERENCES public.tokens_config(id) ON DELETE CASCADE,
  fee_percentage DECIMAL(5, 2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(tier_name, token_id) -- One fee per tier per token
);

-- 5. INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_token_conversions_user_id ON public.token_conversions(user_id);
CREATE INDEX IF NOT EXISTS idx_token_conversions_token_id ON public.token_conversions(token_id);
CREATE INDEX IF NOT EXISTS idx_token_conversions_status ON public.token_conversions(status);
CREATE INDEX IF NOT EXISTS idx_token_conversions_created_at ON public.token_conversions(created_at);
CREATE INDEX IF NOT EXISTS idx_token_conversions_tx_digest ON public.token_conversions(tx_digest);
CREATE INDEX IF NOT EXISTS idx_conversion_rates_history_token_id ON public.conversion_rates_history(token_id);
CREATE INDEX IF NOT EXISTS idx_conversion_rates_history_changed_at ON public.conversion_rates_history(changed_at);

-- 6. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.tokens_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.token_conversions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversion_rates_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversion_fees_config ENABLE ROW LEVEL SECURITY;

-- 7. RLS POLICIES FOR TOKENS CONFIG (Public read, admin write)
DROP POLICY IF EXISTS "public_view_tokens_config" ON public.tokens_config;
CREATE POLICY "public_view_tokens_config" ON public.tokens_config
  FOR SELECT
  USING (is_active = true);

DROP POLICY IF EXISTS "admin_manage_tokens_config" ON public.tokens_config;
CREATE POLICY "admin_manage_tokens_config" ON public.tokens_config
  FOR ALL
  USING (
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

-- 8. RLS POLICIES FOR TOKEN CONVERSIONS (Users see own, admins see all)
DROP POLICY IF EXISTS "users_view_own_conversions" ON public.token_conversions;
CREATE POLICY "users_view_own_conversions" ON public.token_conversions
  FOR SELECT
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS "admin_view_all_conversions" ON public.token_conversions;
CREATE POLICY "admin_view_all_conversions" ON public.token_conversions
  FOR SELECT
  USING (
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

-- 9. INSERT DEFAULT TOKENS
INSERT INTO public.tokens_config (token_name, display_name, symbol, network, contract_address, conversion_rate, is_active)
VALUES
  ('ATLAS', 'Atlas Protocol Token', 'ATLAS', 'sui', '0xatlas_contract_mock', 0.5, true)
ON CONFLICT (token_name) DO NOTHING;

-- 10. INSERT DEFAULT FEES (All tokens, all tiers)
INSERT INTO public.conversion_fees_config (tier_name, token_id, fee_percentage)
SELECT 
  tier.tier_name,
  token.id,
  CASE tier.tier_name
    WHEN 'Bronze' THEN 3.0
    WHEN 'Silver' THEN 2.0
    WHEN 'Gold' THEN 1.0
    WHEN 'Platinum' THEN 0.0
    ELSE 0.0
  END
FROM public.tier_thresholds tier
CROSS JOIN public.tokens_config token
ON CONFLICT (tier_name, token_id) DO NOTHING;

-- 11. FUNCTION: Calculate conversion fee based on tier
CREATE OR REPLACE FUNCTION public.calculate_conversion_fee(
  p_user_id UUID,
  p_token_id UUID,
  p_airpoints_amount BIGINT
)
RETURNS TABLE (
  fee_amount BIGINT,
  fee_percentage DECIMAL,
  final_amount BIGINT
) AS $$
DECLARE
  v_tier VARCHAR(20);
  v_fee_percentage DECIMAL(5,2);
BEGIN
  -- Get user's current tier
  SELECT tier INTO v_tier
  FROM public.user_subscriptions
  WHERE user_id = p_user_id
  LIMIT 1;

  -- Get fee percentage for tier and token
  SELECT fee_percentage INTO v_fee_percentage
  FROM public.conversion_fees_config
  WHERE tier_name = v_tier AND token_id = p_token_id
  LIMIT 1;

  -- Calculate fee
  v_fee_percentage := COALESCE(v_fee_percentage, 0);
  
  RETURN QUERY SELECT
    (p_airpoints_amount * v_fee_percentage / 100)::BIGINT,
    v_fee_percentage,
    p_airpoints_amount + (p_airpoints_amount * v_fee_percentage / 100)::BIGINT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- 12. FUNCTION: Execute conversion (deduct AP, record conversion, return digest)
CREATE OR REPLACE FUNCTION public.execute_conversion(
  p_user_id UUID,
  p_token_id UUID,
  p_airpoints_amount BIGINT,
  p_wallet_address TEXT
)
RETURNS TABLE (
  conversion_id UUID,
  status VARCHAR,
  tx_digest TEXT,
  token_amount DECIMAL,
  fee_charged BIGINT
) AS $$
DECLARE
  v_conversion_id UUID;
  v_fee_amount BIGINT;
  v_total_cost BIGINT;
  v_current_balance BIGINT;
  v_token_amount DECIMAL;
  v_conversion_rate DECIMAL;
  v_user_tier VARCHAR(20);
  v_fee_percentage DECIMAL;
BEGIN
  -- Validate token exists and is active
  IF NOT EXISTS (SELECT 1 FROM public.tokens_config WHERE id = p_token_id AND is_active = true) THEN
    RAISE EXCEPTION 'Token not found or inactive';
  END IF;

  -- Get user's current balance and tier
  SELECT balance INTO v_current_balance FROM public.airpoints_balances WHERE user_id = p_user_id;
  SELECT tier INTO v_user_tier FROM public.user_subscriptions WHERE user_id = p_user_id;

  IF v_current_balance IS NULL THEN
    RAISE EXCEPTION 'User balance not found';
  END IF;

  -- Get token conversion rate and fee
  SELECT conversion_rate INTO v_conversion_rate FROM public.tokens_config WHERE id = p_token_id;
  SELECT fee_percentage INTO v_fee_percentage FROM public.conversion_fees_config 
    WHERE token_id = p_token_id AND tier_name = v_user_tier;

  v_fee_percentage := COALESCE(v_fee_percentage, 0);
  v_fee_amount := (p_airpoints_amount * v_fee_percentage / 100)::BIGINT;
  v_total_cost := p_airpoints_amount + v_fee_amount;
  v_token_amount := p_airpoints_amount * v_conversion_rate;

  -- Validate sufficient balance
  IF v_current_balance < v_total_cost THEN
    RAISE EXCEPTION 'Insufficient Airpoints balance';
  END IF;

  -- Create conversion record
  INSERT INTO public.token_conversions (
    user_id, token_id, airpoints_amount, token_amount, conversion_fee,
    fee_percentage, user_tier, tx_digest, status
  )
  VALUES (
    p_user_id, p_token_id, p_airpoints_amount, v_token_amount, v_fee_amount,
    v_fee_percentage, v_user_tier, 'mock_digest_' || gen_random_uuid()::text, 'completed'
  )
  RETURNING token_conversions.id INTO v_conversion_id;

  -- Deduct from user's Airpoints balance
  UPDATE public.airpoints_balances
  SET balance = balance - v_total_cost, updated_at = NOW()
  WHERE user_id = p_user_id;

  -- Record this as a redeem transaction in airpoints_transactions
  INSERT INTO public.airpoints_transactions (
    user_id, transaction_type, amount, related_id, description
  )
  VALUES (
    p_user_id, 'redeem_convert', v_total_cost, v_conversion_id,
    'Converted ' || p_airpoints_amount || ' AP to ATLAS'
  );

  RETURN QUERY SELECT
    v_conversion_id,
    'completed'::VARCHAR,
    'mock_digest_' || v_conversion_id::text,
    v_token_amount,
    v_fee_amount;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
