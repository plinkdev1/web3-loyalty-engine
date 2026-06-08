-- Staking System
-- Allows users to lock Airpoints for a period to earn boosted rewards

-- Staking pools configuration
CREATE TABLE IF NOT EXISTS public.airpoints_stake_pools (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pool_name text NOT NULL UNIQUE,
  description text,
  lock_duration_days int NOT NULL, -- How long points must be locked
  apr_boost numeric(10, 4) NOT NULL, -- Annual percentage rate bonus (e.g., 10.5 = 10.5%)
  min_stake_amount bigint DEFAULT 100,
  max_stake_amount bigint DEFAULT NULL, -- NULL = unlimited
  total_staked bigint DEFAULT 0,
  total_stakers int DEFAULT 0,
  is_active boolean DEFAULT true,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- User staking positions
CREATE TABLE IF NOT EXISTS public.airpoints_stakes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  pool_id uuid REFERENCES public.airpoints_stake_pools(id) ON DELETE CASCADE,
  amount_staked bigint NOT NULL,
  stake_start_date timestamptz DEFAULT now(),
  unlock_date timestamptz NOT NULL,
  status text DEFAULT 'active', -- 'active', 'unlocked', 'withdrawn'
  total_rewards_earned bigint DEFAULT 0,
  last_reward_claim timestamptz,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Staking rewards history
CREATE TABLE IF NOT EXISTS public.airpoints_stake_rewards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  stake_id uuid REFERENCES public.airpoints_stakes(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  reward_amount bigint NOT NULL,
  reward_date timestamptz DEFAULT now(),
  calculation_method text, -- 'daily_apr', 'bonus', 'early_unlock_penalty'
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_stake_pools_active ON public.airpoints_stake_pools(is_active);
CREATE INDEX IF NOT EXISTS idx_stakes_user ON public.airpoints_stakes(user_id);
CREATE INDEX IF NOT EXISTS idx_stakes_pool ON public.airpoints_stakes(pool_id);
CREATE INDEX IF NOT EXISTS idx_stakes_status ON public.airpoints_stakes(status);
CREATE INDEX IF NOT EXISTS idx_stakes_unlock ON public.airpoints_stakes(unlock_date);
CREATE INDEX IF NOT EXISTS idx_stake_rewards_user ON public.airpoints_stake_rewards(user_id);
CREATE INDEX IF NOT EXISTS idx_stake_rewards_stake ON public.airpoints_stake_rewards(stake_id);

-- RLS Policies
ALTER TABLE public.airpoints_stake_pools ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.airpoints_stakes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.airpoints_stake_rewards ENABLE ROW LEVEL SECURITY;

-- Pools: readable by all
CREATE POLICY "Stake pools readable by all"
  ON public.airpoints_stake_pools
  FOR SELECT
  USING (is_active = true);

CREATE POLICY "Stake pools writable by service role"
  ON public.airpoints_stake_pools
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Stakes: users can view their own
CREATE POLICY "Users can view own stakes"
  ON public.airpoints_stakes
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Stakes writable by service role"
  ON public.airpoints_stakes
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Rewards: users can view their own
CREATE POLICY "Users can view own stake rewards"
  ON public.airpoints_stake_rewards
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Stake rewards writable by service role"
  ON public.airpoints_stake_rewards
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Function to create a new stake position
CREATE OR REPLACE FUNCTION public.create_stake_position(
  p_user_id uuid,
  p_pool_id uuid,
  p_amount bigint
)
RETURNS uuid AS $$
DECLARE
  v_pool RECORD;
  v_unlock_date timestamptz;
  v_stake_id uuid;
  v_user_balance bigint;
BEGIN
  -- Get pool details
  SELECT * INTO v_pool
  FROM public.airpoints_stake_pools
  WHERE id = p_pool_id AND is_active = true;

  IF v_pool IS NULL THEN
    RAISE EXCEPTION 'Pool not found or inactive';
  END IF;

  -- Validate amount
  IF p_amount < v_pool.min_stake_amount THEN
    RAISE EXCEPTION 'Amount below minimum stake';
  END IF;

  IF v_pool.max_stake_amount IS NOT NULL AND p_amount > v_pool.max_stake_amount THEN
    RAISE EXCEPTION 'Amount exceeds maximum stake';
  END IF;

  -- Check user balance
  SELECT balance INTO v_user_balance
  FROM public.airpoints_balances
  WHERE user_id = p_user_id;

  IF v_user_balance IS NULL OR v_user_balance < p_amount THEN
    RAISE EXCEPTION 'Insufficient balance';
  END IF;

  -- Calculate unlock date
  v_unlock_date := now() + (v_pool.lock_duration_days || ' days')::interval;

  -- Deduct from balance
  UPDATE public.airpoints_balances
  SET balance = balance - p_amount,
      updated_at = now()
  WHERE user_id = p_user_id;

  -- Create stake position
  INSERT INTO public.airpoints_stakes (
    user_id, pool_id, amount_staked, unlock_date, status
  )
  VALUES (
    p_user_id, p_pool_id, p_amount, v_unlock_date, 'active'
  )
  RETURNING id INTO v_stake_id;

  -- Update pool stats
  UPDATE public.airpoints_stake_pools
  SET 
    total_staked = total_staked + p_amount,
    total_stakers = total_stakers + 1,
    updated_at = now()
  WHERE id = p_pool_id;

  RETURN v_stake_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to claim staking rewards
CREATE OR REPLACE FUNCTION public.claim_stake_rewards(
  p_stake_id uuid,
  p_user_id uuid
)
RETURNS bigint AS $$
DECLARE
  v_stake RECORD;
  v_pool RECORD;
  v_days_staked numeric;
  v_reward_amount bigint;
  v_last_claim timestamptz;
BEGIN
  -- Get stake details
  SELECT * INTO v_stake
  FROM public.airpoints_stakes
  WHERE id = p_stake_id AND user_id = p_user_id AND status = 'active';

  IF v_stake IS NULL THEN
    RAISE EXCEPTION 'Stake not found or not active';
  END IF;

  -- Get pool details
  SELECT * INTO v_pool
  FROM public.airpoints_stake_pools
  WHERE id = v_stake.pool_id;

  -- Calculate days since last claim (or since stake start)
  v_last_claim := COALESCE(v_stake.last_reward_claim, v_stake.stake_start_date);
  v_days_staked := EXTRACT(EPOCH FROM (now() - v_last_claim)) / 86400;

  IF v_days_staked < 1 THEN
    RAISE EXCEPTION 'Must wait at least 1 day between claims';
  END IF;

  -- Calculate reward: (amount * APR * days) / 365
  v_reward_amount := floor((v_stake.amount_staked::numeric * v_pool.apr_boost / 100 * v_days_staked) / 365);

  IF v_reward_amount <= 0 THEN
    RAISE EXCEPTION 'No rewards available';
  END IF;

  -- Add reward to balance
  UPDATE public.airpoints_balances
  SET balance = balance + v_reward_amount,
      updated_at = now()
  WHERE user_id = p_user_id;

  -- Record reward claim
  INSERT INTO public.airpoints_stake_rewards (
    stake_id, user_id, reward_amount, calculation_method
  )
  VALUES (
    p_stake_id, p_user_id, v_reward_amount, 'daily_apr'
  );

  -- Update stake record
  UPDATE public.airpoints_stakes
  SET 
    total_rewards_earned = total_rewards_earned + v_reward_amount,
    last_reward_claim = now(),
    updated_at = now()
  WHERE id = p_stake_id;

  RETURN v_reward_amount;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to unstake (withdraw staked points)
CREATE OR REPLACE FUNCTION public.unstake_position(
  p_stake_id uuid,
  p_user_id uuid
)
RETURNS jsonb AS $$
DECLARE
  v_stake RECORD;
  v_pool RECORD;
  v_return_amount bigint;
  v_penalty bigint := 0;
  v_is_early boolean := false;
BEGIN
  -- Get stake details
  SELECT * INTO v_stake
  FROM public.airpoints_stakes
  WHERE id = p_stake_id AND user_id = p_user_id AND status = 'active';

  IF v_stake IS NULL THEN
    RAISE EXCEPTION 'Stake not found or already withdrawn';
  END IF;

  -- Get pool details
  SELECT * INTO v_pool
  FROM public.airpoints_stake_pools
  WHERE id = v_stake.pool_id;

  -- Check if early unlock
  IF now() < v_stake.unlock_date THEN
    v_is_early := true;
    -- Apply 20% early withdrawal penalty
    v_penalty := floor(v_stake.amount_staked * 0.2);
    v_return_amount := v_stake.amount_staked - v_penalty;

    -- Record penalty
    INSERT INTO public.airpoints_stake_rewards (
      stake_id, user_id, reward_amount, calculation_method, metadata
    )
    VALUES (
      p_stake_id, p_user_id, -v_penalty, 'early_unlock_penalty',
      jsonb_build_object('unlock_date', v_stake.unlock_date, 'early_unlock', true)
    );
  ELSE
    v_return_amount := v_stake.amount_staked;
  END IF;

  -- Return staked amount to balance
  UPDATE public.airpoints_balances
  SET balance = balance + v_return_amount,
      updated_at = now()
  WHERE user_id = p_user_id;

  -- Update stake status
  UPDATE public.airpoints_stakes
  SET 
    status = 'withdrawn',
    updated_at = now()
  WHERE id = p_stake_id;

  -- Update pool stats
  UPDATE public.airpoints_stake_pools
  SET 
    total_staked = total_staked - v_stake.amount_staked,
    total_stakers = total_stakers - 1,
    updated_at = now()
  WHERE id = v_stake.pool_id;

  RETURN jsonb_build_object(
    'returned_amount', v_return_amount,
    'penalty', v_penalty,
    'is_early', v_is_early
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Insert default staking pools
INSERT INTO public.airpoints_stake_pools (pool_name, description, lock_duration_days, apr_boost, min_stake_amount)
VALUES
  ('7-Day Stake', 'Lock for 7 days, earn 5% APR', 7, 5.0, 100),
  ('30-Day Stake', 'Lock for 30 days, earn 12% APR', 30, 12.0, 100),
  ('90-Day Stake', 'Lock for 90 days, earn 20% APR', 90, 20.0, 100),
  ('180-Day Stake', 'Lock for 180 days, earn 30% APR', 180, 30.0, 500)
ON CONFLICT (pool_name) DO NOTHING;
