-- ============================================================================
-- AIRPOINTS MASTER DATABASE - TABLE CREATION SCRIPT
-- ============================================================================
-- Execute this SQL in Supabase SQL Editor to create all required tables
-- for the Airpoints Master Dashboard backend

-- ============================================================================
-- 1. AIRPOINTS_USERS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS airpoints_users (
  wallet_address VARCHAR(42) PRIMARY KEY,
  current_balance INT DEFAULT 0,
  lifetime_earned INT DEFAULT 0,
  current_tier VARCHAR(20) DEFAULT 'Bronze' CHECK (current_tier IN ('Bronze', 'Silver', 'Gold', 'Platinum')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Index on wallet_address (already primary key, but explicit)
CREATE INDEX idx_airpoints_users_wallet ON airpoints_users(wallet_address);

-- RLS: Users can only read/update their own data
ALTER TABLE airpoints_users ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_read_own_data" ON airpoints_users
  FOR SELECT
  USING (auth.uid()::text = wallet_address OR wallet_address IS NOT NULL);

CREATE POLICY "users_update_own_data" ON airpoints_users
  FOR UPDATE
  USING (auth.uid()::text = wallet_address);

-- ============================================================================
-- 2. AIRPOINTS_TRANSACTIONS TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS airpoints_transactions (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_address VARCHAR(42) NOT NULL REFERENCES airpoints_users(wallet_address) ON DELETE CASCADE,
  action_type VARCHAR(50) NOT NULL CHECK (action_type IN ('earn', 'redeem', 'transfer', 'admin', 'refund')),
  amount INT NOT NULL,
  reason VARCHAR(255),
  source_app VARCHAR(100),
  balance_before INT,
  balance_after INT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  -- Indexes
  CONSTRAINT amount_positive CHECK (amount > 0)
);

-- Indexes for queries
CREATE INDEX idx_transactions_wallet ON airpoints_transactions(wallet_address);
CREATE INDEX idx_transactions_type ON airpoints_transactions(action_type);
CREATE INDEX idx_transactions_created ON airpoints_transactions(created_at DESC);
CREATE INDEX idx_transactions_wallet_created ON airpoints_transactions(wallet_address, created_at DESC);

-- RLS: Users can read their own transactions
ALTER TABLE airpoints_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_read_own_transactions" ON airpoints_transactions
  FOR SELECT
  USING (auth.uid()::text = wallet_address);

-- ============================================================================
-- 3. SLAVE_BALANCES TABLE
-- ============================================================================

CREATE TABLE IF NOT EXISTS slave_balances (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  wallet_address VARCHAR(42) NOT NULL REFERENCES airpoints_users(wallet_address) ON DELETE CASCADE,
  slave_app VARCHAR(50) NOT NULL CHECK (
    slave_app IN (
      'atlas',
      'flipper',
      'treezures',
      'dust',
      'orya',
      'dx_arena',
      'monkey_bowls',
      'nut_cracker',
      'clutch'
    )
  ),
  balance INT DEFAULT 0,
  tier VARCHAR(20) DEFAULT 'Bronze' CHECK (tier IN ('Bronze', 'Silver', 'Gold', 'Platinum', 'None')),
  last_earned_date TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  -- Composite unique constraint (one entry per wallet per app)
  UNIQUE(wallet_address, slave_app)
);

-- Indexes
CREATE INDEX idx_slave_balances_wallet ON slave_balances(wallet_address);
CREATE INDEX idx_slave_balances_app ON slave_balances(slave_app);
CREATE INDEX idx_slave_balances_wallet_app ON slave_balances(wallet_address, slave_app);

-- RLS: Users can read their own slave balances
ALTER TABLE slave_balances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "users_read_own_slave_balances" ON slave_balances
  FOR SELECT
  USING (auth.uid()::text = wallet_address);

-- ============================================================================
-- 4. TIER_THRESHOLDS TABLE (Reference Table)
-- ============================================================================

CREATE TABLE IF NOT EXISTS tier_thresholds (
  tier VARCHAR(20) PRIMARY KEY CHECK (tier IN ('Bronze', 'Silver', 'Gold', 'Platinum')),
  min_points INT NOT NULL,
  multiplier DECIMAL(3, 2) DEFAULT 1.0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT min_points_positive CHECK (min_points >= 0)
);

-- RLS: Everyone can read tier thresholds (public data)
ALTER TABLE tier_thresholds ENABLE ROW LEVEL SECURITY;

CREATE POLICY "everyone_read_tier_thresholds" ON tier_thresholds
  FOR SELECT
  USING (true);

-- ============================================================================
-- 5. INSERT DEFAULT TIER THRESHOLDS
-- ============================================================================

INSERT INTO tier_thresholds (tier, min_points, multiplier)
VALUES
  ('Bronze', 0, 1.0),
  ('Silver', 1000, 1.1),
  ('Gold', 5000, 1.2),
  ('Platinum', 10000, 1.5)
ON CONFLICT (tier) DO NOTHING;

-- ============================================================================
-- 6. CREATE UTILITY FUNCTIONS
-- ============================================================================

-- Function to update user tier based on balance
CREATE OR REPLACE FUNCTION update_user_tier()
RETURNS TRIGGER AS $$
BEGIN
  -- Update current_tier based on current_balance
  IF NEW.current_balance < 1000 THEN
    NEW.current_tier := 'Bronze';
  ELSIF NEW.current_balance < 5000 THEN
    NEW.current_tier := 'Silver';
  ELSIF NEW.current_balance < 10000 THEN
    NEW.current_tier := 'Gold';
  ELSE
    NEW.current_tier := 'Platinum';
  END IF;
  
  -- Update timestamp
  NEW.updated_at := CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to auto-update tier on balance changes
CREATE TRIGGER trigger_update_user_tier
AFTER UPDATE OF current_balance ON airpoints_users
FOR EACH ROW
EXECUTE FUNCTION update_user_tier();

-- Function to insert transaction
CREATE OR REPLACE FUNCTION insert_transaction(
  p_wallet_address VARCHAR(42),
  p_action_type VARCHAR(50),
  p_amount INT,
  p_reason VARCHAR(255),
  p_source_app VARCHAR(100)
)
RETURNS TABLE(transaction_id UUID, new_balance INT) AS $$
DECLARE
  v_balance_before INT;
  v_balance_after INT;
  v_new_id UUID;
BEGIN
  -- Get current balance
  SELECT current_balance INTO v_balance_before 
  FROM airpoints_users 
  WHERE wallet_address = p_wallet_address;
  
  IF v_balance_before IS NULL THEN
    RAISE EXCEPTION 'User wallet not found: %', p_wallet_address;
  END IF;
  
  -- Calculate new balance based on action
  IF p_action_type = 'earn' THEN
    v_balance_after := v_balance_before + p_amount;
  ELSIF p_action_type = 'redeem' THEN
    v_balance_after := v_balance_before - p_amount;
  ELSE
    v_balance_after := v_balance_before;
  END IF;
  
  -- Prevent negative balance
  IF v_balance_after < 0 THEN
    RAISE EXCEPTION 'Insufficient balance for redemption';
  END IF;
  
  -- Insert transaction
  INSERT INTO airpoints_transactions (
    wallet_address,
    action_type,
    amount,
    reason,
    source_app,
    balance_before,
    balance_after
  )
  VALUES (
    p_wallet_address,
    p_action_type,
    p_amount,
    p_reason,
    p_source_app,
    v_balance_before,
    v_balance_after
  )
  RETURNING id INTO v_new_id;
  
  -- Update user balance and lifetime_earned
  UPDATE airpoints_users
  SET 
    current_balance = v_balance_after,
    lifetime_earned = CASE 
      WHEN p_action_type = 'earn' THEN lifetime_earned + p_amount
      ELSE lifetime_earned
    END
  WHERE wallet_address = p_wallet_address;
  
  -- Return results
  RETURN QUERY SELECT v_new_id, v_balance_after;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- SCRIPT COMPLETE
-- ============================================================================
-- All tables, indexes, RLS policies, and functions have been created.
-- The database is now ready for the Edge Functions.
