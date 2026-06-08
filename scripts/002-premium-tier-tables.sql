-- ============================================================================
-- Premium Tier / Subscription Database Tables
-- ============================================================================
-- This migration creates the database schema for Airpoints Premium Tier
-- Tables: user_subscriptions, subscription_transactions
-- Updated: airpoints_balances, airpoints_transactions

-- ============================================================================
-- 1. Create user_subscriptions table
-- ============================================================================

CREATE TABLE IF NOT EXISTS user_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
  
  tier VARCHAR(20) NOT NULL DEFAULT 'free', -- free, pro, pro_plus
  status VARCHAR(20) NOT NULL DEFAULT 'active', -- active, canceled, paused
  
  -- Subscription details
  subscription_type VARCHAR(20), -- monthly_card, airpoints_redeem, trial
  monthly_price_cents INT, -- 499 for Pro, 999 for Pro Plus
  
  -- Dates
  started_at TIMESTAMPTZ DEFAULT now(),
  current_period_start TIMESTAMPTZ,
  current_period_end TIMESTAMPTZ,
  canceled_at TIMESTAMPTZ,
  
  -- Stripe integration
  stripe_subscription_id VARCHAR(255) UNIQUE,
  stripe_customer_id VARCHAR(255),
  stripe_payment_method_id VARCHAR(255),
  
  -- Airpoints redemption
  redeemed_airpoints INT DEFAULT 0,
  
  -- Metadata
  auto_renew BOOLEAN DEFAULT true,
  next_billing_date TIMESTAMPTZ,
  cancellation_reason TEXT,
  
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for user_subscriptions
CREATE INDEX IF NOT EXISTS idx_user_subscriptions_tier 
  ON user_subscriptions(tier);

CREATE INDEX IF NOT EXISTS idx_user_subscriptions_status 
  ON user_subscriptions(status);

CREATE INDEX IF NOT EXISTS idx_user_subscriptions_stripe 
  ON user_subscriptions(stripe_subscription_id);

-- ============================================================================
-- 2. Create subscription_transactions table
-- ============================================================================

CREATE TABLE IF NOT EXISTS subscription_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  subscription_id UUID NOT NULL REFERENCES user_subscriptions(id) ON DELETE CASCADE,
  
  action VARCHAR(50) NOT NULL, -- subscribe, renew, upgrade, downgrade, cancel, failed
  
  from_tier VARCHAR(20),
  to_tier VARCHAR(20),
  
  amount_cents INT, -- charge amount
  amount_airpoints INT, -- if redeemed via Airpoints
  
  reason TEXT,
  stripe_charge_id VARCHAR(255),
  status VARCHAR(20) DEFAULT 'success', -- success, failed, refunded
  
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes for subscription_transactions
CREATE INDEX IF NOT EXISTS idx_subscription_transactions_user 
  ON subscription_transactions(user_id);

CREATE INDEX IF NOT EXISTS idx_subscription_transactions_action 
  ON subscription_transactions(action);

-- ============================================================================
-- 3. Modify airpoints_balances table (add tier_multiplier, pro_expiry)
-- ============================================================================

ALTER TABLE IF EXISTS public.airpoints_balances 
  ADD COLUMN IF NOT EXISTS tier_multiplier DECIMAL(3,2) DEFAULT 1.0;

ALTER TABLE IF EXISTS public.airpoints_balances 
  ADD COLUMN IF NOT EXISTS pro_expiry_date TIMESTAMPTZ;

-- ============================================================================
-- 4. Modify airpoints_transactions table (add multiplier_applied, base_points, subscription_bonus)
-- ============================================================================

ALTER TABLE IF EXISTS public.airpoints_transactions 
  ADD COLUMN IF NOT EXISTS multiplier_applied DECIMAL(3,2) DEFAULT 1.0;

ALTER TABLE IF EXISTS public.airpoints_transactions 
  ADD COLUMN IF NOT EXISTS base_points INT;

ALTER TABLE IF EXISTS public.airpoints_transactions 
  ADD COLUMN IF NOT EXISTS subscription_bonus BOOLEAN DEFAULT false;

-- ============================================================================
-- 5. Create view for subscription analytics
-- ============================================================================

CREATE OR REPLACE VIEW subscription_analytics AS
SELECT 
  tier,
  COUNT(*) as subscriber_count,
  COUNT(CASE WHEN status = 'active' THEN 1 END) as active_count,
  COUNT(CASE WHEN status = 'canceled' THEN 1 END) as canceled_count,
  ROUND(AVG(EXTRACT(EPOCH FROM (COALESCE(canceled_at, now()) - started_at)) / 2592000)::numeric, 1) as avg_subscription_months,
  MAX(updated_at) as last_updated
FROM user_subscriptions
GROUP BY tier;

-- ============================================================================
-- 6. Create function to calculate multiplier by tier
-- ============================================================================

CREATE OR REPLACE FUNCTION get_tier_multiplier(tier_name VARCHAR)
RETURNS DECIMAL AS $$
BEGIN
  RETURN CASE 
    WHEN tier_name = 'pro_plus' THEN 1.5::DECIMAL
    WHEN tier_name = 'pro' THEN 1.25::DECIMAL
    ELSE 1.0::DECIMAL
  END;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- ============================================================================
-- 7. Create trigger to update tier_multiplier when subscription changes
-- ============================================================================

CREATE OR REPLACE FUNCTION update_tier_multiplier()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.status = 'active' THEN
    UPDATE public.airpoints_balances 
    SET tier_multiplier = get_tier_multiplier(NEW.tier),
        pro_expiry_date = NEW.current_period_end,
        updated_at = now()
    WHERE user_id = NEW.user_id;
  ELSIF NEW.status = 'canceled' THEN
    UPDATE public.airpoints_balances 
    SET tier_multiplier = 1.0::DECIMAL,
        pro_expiry_date = now(),
        updated_at = now()
    WHERE user_id = NEW.user_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER user_subscription_update_trigger
AFTER INSERT OR UPDATE ON user_subscriptions
FOR EACH ROW
EXECUTE FUNCTION update_tier_multiplier();

-- ============================================================================
-- 8. Create RLS policies for subscription tables
-- ============================================================================

-- Enable RLS on user_subscriptions
ALTER TABLE user_subscriptions ENABLE ROW LEVEL SECURITY;

-- Users can read their own subscription
CREATE POLICY subscription_read_own 
  ON user_subscriptions 
  FOR SELECT 
  USING (auth.uid() = user_id);

-- Only service role can write (via API)
CREATE POLICY subscription_write_service_only 
  ON user_subscriptions 
  FOR ALL 
  USING (false) 
  WITH CHECK (false);

-- Enable RLS on subscription_transactions
ALTER TABLE subscription_transactions ENABLE ROW LEVEL SECURITY;

-- Users can read their own transaction history
CREATE POLICY subscription_transaction_read_own 
  ON subscription_transactions 
  FOR SELECT 
  USING (auth.uid() = user_id);

-- ============================================================================
-- 9. Verify all tables created successfully
-- ============================================================================

-- Check for table creation errors
DO $$ 
DECLARE 
  v_table_count INT;
BEGIN
  SELECT COUNT(*) INTO v_table_count
  FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name IN ('user_subscriptions', 'subscription_transactions');
  
  RAISE NOTICE 'Subscription tables created: % of 2', v_table_count;
END $$;
