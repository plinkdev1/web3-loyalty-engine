-- Tier Progression Backend Schema
-- Creates tables for perks system, tier history tracking, and tier events

-- 1. PERKS DEFINITION TABLE
-- Stores available perks that users unlock when reaching new tiers
CREATE TABLE IF NOT EXISTS public.tier_perks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  tier_required VARCHAR(20) NOT NULL REFERENCES public.tier_thresholds(tier) ON DELETE CASCADE,
  feature_flag TEXT NOT NULL UNIQUE,
  perk_value JSONB DEFAULT '{}',
  icon_url TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 2. USER TIER HISTORY
-- Tracks tier changes for analytics and user journey
CREATE TABLE IF NOT EXISTS public.user_tier_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  previous_tier VARCHAR(20),
  new_tier VARCHAR(20) NOT NULL REFERENCES public.tier_thresholds(tier) ON DELETE CASCADE,
  triggered_by VARCHAR(50) DEFAULT 'balance_change',
  balance_at_change BIGINT,
  multiplier_change DECIMAL(3,2),
  celebration_shown BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 3. TIER UNLOCK EVENTS
-- Tracks which perks users have unlocked
CREATE TABLE IF NOT EXISTS public.user_tier_unlocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  perk_id UUID NOT NULL REFERENCES public.tier_perks(id) ON DELETE CASCADE,
  tier_level VARCHAR(20) NOT NULL,
  unlocked_at TIMESTAMP DEFAULT NOW(),
  first_claimed BOOLEAN DEFAULT false,
  UNIQUE(user_id, perk_id)
);

-- 4. TIER PROGRESSION SETTINGS (Admin configurable)
CREATE TABLE IF NOT EXISTS public.tier_progression_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES auth.users(id),
  tier_name VARCHAR(20) PRIMARY KEY,
  min_balance BIGINT NOT NULL,
  multiplier DECIMAL(3,2) NOT NULL,
  perks_unlocked JSONB DEFAULT '[]',
  celebration_message TEXT,
  icon_emoji VARCHAR(10),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 5. CREATE INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_user_tier_history_user_id ON public.user_tier_history(user_id);
CREATE INDEX IF NOT EXISTS idx_user_tier_history_created_at ON public.user_tier_history(created_at);
CREATE INDEX IF NOT EXISTS idx_user_tier_unlocks_user_id ON public.user_tier_unlocks(user_id);
CREATE INDEX IF NOT EXISTS idx_user_tier_unlocks_tier_level ON public.user_tier_unlocks(tier_level);
CREATE INDEX IF NOT EXISTS idx_tier_perks_tier_required ON public.tier_perks(tier_required);

-- 6. ENABLE ROW LEVEL SECURITY
ALTER TABLE public.tier_perks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_tier_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_tier_unlocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tier_progression_config ENABLE ROW LEVEL SECURITY;

-- 7. RLS POLICIES FOR TIER PERKS (PUBLIC READ, ADMIN UPDATE)
DROP POLICY IF EXISTS "public_read_tier_perks" ON public.tier_perks;
CREATE POLICY "public_read_tier_perks" ON public.tier_perks
  FOR SELECT
  USING (is_active = true);

DROP POLICY IF EXISTS "admin_manage_tier_perks" ON public.tier_perks;
CREATE POLICY "admin_manage_tier_perks" ON public.tier_perks
  FOR ALL
  USING (
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

-- 8. RLS POLICIES FOR USER TIER HISTORY (USERS VIEW OWN, ADMINS VIEW ALL)
DROP POLICY IF EXISTS "users_view_own_tier_history" ON public.user_tier_history;
CREATE POLICY "users_view_own_tier_history" ON public.user_tier_history
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

DROP POLICY IF EXISTS "system_insert_tier_history" ON public.user_tier_history;
CREATE POLICY "system_insert_tier_history" ON public.user_tier_history
  FOR INSERT
  WITH CHECK (true);

-- 9. RLS POLICIES FOR USER TIER UNLOCKS (USERS VIEW OWN, SYSTEM INSERT)
DROP POLICY IF EXISTS "users_view_own_unlocks" ON public.user_tier_unlocks;
CREATE POLICY "users_view_own_unlocks" ON public.user_tier_unlocks
  FOR SELECT
  USING (
    user_id = auth.uid()
    OR
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

DROP POLICY IF EXISTS "system_insert_unlocks" ON public.user_tier_unlocks;
CREATE POLICY "system_insert_unlocks" ON public.user_tier_unlocks
  FOR INSERT
  WITH CHECK (true);

-- 10. RLS POLICIES FOR TIER CONFIG (ADMIN ONLY)
DROP POLICY IF EXISTS "admin_manage_tier_config" ON public.tier_progression_config;
CREATE POLICY "admin_manage_tier_config" ON public.tier_progression_config
  FOR ALL
  USING (
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

-- 11. SEED DEFAULT PERKS FOR EACH TIER
INSERT INTO public.tier_perks (name, description, tier_required, feature_flag, perk_value, icon_emoji, is_active)
VALUES
  ('Bonus Weekend Multiplier', 'Earn 2x points on weekends', 'Silver', 'weekend_2x_multiplier', '{"multiplier": 2.0, "days": "weekends"}', '🎉', true),
  ('Double Points Event Access', 'First access to double points events', 'Gold', 'event_early_access', '{"multiplier": 2.0}', '⭐', true),
  ('VIP Support Channel', 'Access to priority support', 'Gold', 'vip_support', '{}', '👑', true),
  ('Unlimited Tier Benefits', 'All perks + custom multiplier', 'Platinum', 'unlimited_multiplier', '{"multiplier": 1.5}', '💎', true),
  ('Early Quest Access', 'Access new quests 24h early', 'Platinum', 'early_quest_access', '{"hours_early": 24}', '🚀', true)
ON CONFLICT (name) DO NOTHING;

-- 12. UPDATED TRIGGER: Check tier and auto-unlock perks
-- Drop existing trigger if it exists
DROP TRIGGER IF EXISTS update_user_tier_and_unlock_perks ON public.airpoints_balances;
DROP FUNCTION IF EXISTS check_tier_and_unlock_perks();

-- Create improved function
CREATE OR REPLACE FUNCTION check_tier_and_unlock_perks()
RETURNS TRIGGER AS $$
DECLARE
  new_tier VARCHAR(20);
  old_tier VARCHAR(20);
  tier_changed BOOLEAN := false;
  perk_record RECORD;
BEGIN
  -- Determine new tier based on balance
  SELECT tier INTO new_tier FROM public.tier_thresholds
  WHERE min_points <= NEW.balance
  ORDER BY min_points DESC
  LIMIT 1;

  new_tier := COALESCE(new_tier, 'Bronze');

  -- Get old tier
  old_tier := OLD.tier;

  -- Check if tier changed
  IF old_tier IS DISTINCT FROM new_tier THEN
    tier_changed := true;

    -- Update user tier
    UPDATE public.airpoints_users 
    SET current_tier = new_tier, updated_at = NOW()
    WHERE id = NEW.user_id;

    -- Update balance tier
    NEW.tier := new_tier;

    -- Record tier change history
    INSERT INTO public.user_tier_history (user_id, previous_tier, new_tier, triggered_by, balance_at_change)
    VALUES (NEW.user_id, old_tier, new_tier, 'balance_change', NEW.balance)
    ON CONFLICT DO NOTHING;

    -- Unlock perks for new tier
    FOR perk_record IN 
      SELECT id, tier_required FROM public.tier_perks 
      WHERE tier_required = new_tier AND is_active = true
    LOOP
      INSERT INTO public.user_tier_unlocks (user_id, perk_id, tier_level)
      VALUES (NEW.user_id, perk_record.id, new_tier)
      ON CONFLICT DO NOTHING;
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for tier updates
CREATE TRIGGER update_user_tier_and_unlock_perks
AFTER UPDATE ON public.airpoints_balances
FOR EACH ROW
EXECUTE FUNCTION check_tier_and_unlock_perks();

-- 13. GRANT PERMISSIONS
GRANT SELECT ON public.tier_perks TO anon, authenticated;
GRANT SELECT ON public.user_tier_history TO authenticated;
GRANT SELECT ON public.user_tier_unlocks TO authenticated;
