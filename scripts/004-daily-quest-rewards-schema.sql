-- ============================================================================
-- DAILY/QUEST REWARDS SCHEMA MIGRATION
-- ============================================================================
-- Creates tables for Daily Login Streaks and Quest Rewards system
-- Integrates with Galxe for quest management and Airpoints for rewards

-- ============================================================================
-- 1. DAILY_STREAKS TABLE
-- ============================================================================
-- Tracks user daily login streaks and eligible daily rewards

CREATE TABLE IF NOT EXISTS public.daily_streaks (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  current_streak INT DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak INT DEFAULT 0 CHECK (longest_streak >= 0),
  last_login_date DATE DEFAULT CURRENT_DATE,
  last_reward_claimed_at TIMESTAMPTZ DEFAULT NULL,
  total_daily_rewards_claimed BIGINT DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT current_streak_not_negative CHECK (current_streak >= 0),
  CONSTRAINT longest_streak_not_negative CHECK (longest_streak >= 0)
);

-- Enable RLS
ALTER TABLE public.daily_streaks ENABLE ROW LEVEL SECURITY;

-- RLS: Users can only see/update their own streak
CREATE POLICY "users_view_own_streak" ON public.daily_streaks
  FOR SELECT
  USING (auth.uid() = user_id OR auth.uid() IS NULL);

CREATE POLICY "users_update_own_streak" ON public.daily_streaks
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_daily_streaks_user_id ON public.daily_streaks(user_id);
CREATE INDEX idx_daily_streaks_last_login ON public.daily_streaks(last_login_date);

-- ============================================================================
-- 2. QUESTS TABLE
-- ============================================================================
-- Master list of available quests with Galxe integration

CREATE TABLE IF NOT EXISTS public.quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  description TEXT,
  points_reward BIGINT NOT NULL CHECK (points_reward > 0),
  required_action TEXT NOT NULL,
  quest_type VARCHAR(50) DEFAULT 'galxe' CHECK (quest_type IN ('galxe', 'manual', 'cron')),
  galxe_quest_id TEXT UNIQUE,
  galxe_credential_id TEXT,
  status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'archived')),
  daily_limit INT DEFAULT NULL,
  weekly_limit INT DEFAULT NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  
  CONSTRAINT points_reward_positive CHECK (points_reward > 0)
);

-- Enable RLS
ALTER TABLE public.quests ENABLE ROW LEVEL SECURITY;

-- RLS: Everyone can view active quests, only admins can create/edit
CREATE POLICY "users_view_active_quests" ON public.quests
  FOR SELECT
  USING (status = 'active' OR auth.uid() IN (
    SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
  ));

CREATE POLICY "admins_manage_quests" ON public.quests
  FOR ALL
  USING (auth.uid() IN (
    SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
  ));

-- Indexes
CREATE INDEX idx_quests_status ON public.quests(status);
CREATE INDEX idx_quests_type ON public.quests(quest_type);
CREATE INDEX idx_quests_galxe_id ON public.quests(galxe_quest_id);

-- ============================================================================
-- 3. USER_QUESTS TABLE
-- ============================================================================
-- Tracks user progress and completion of individual quests

CREATE TABLE IF NOT EXISTS public.user_quests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  status VARCHAR(20) DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'completed', 'expired', 'failed')),
  times_completed INT DEFAULT 0 CHECK (times_completed >= 0),
  last_completed_at TIMESTAMPTZ DEFAULT NULL,
  airpoints_transaction_id UUID REFERENCES public.airpoints_transactions(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  
  UNIQUE(user_id, quest_id),
  CONSTRAINT times_completed_not_negative CHECK (times_completed >= 0)
);

-- Enable RLS
ALTER TABLE public.user_quests ENABLE ROW LEVEL SECURITY;

-- RLS: Users can view their own quests, admins see all
CREATE POLICY "users_view_own_quests" ON public.user_quests
  FOR SELECT
  USING (
    auth.uid() = user_id OR 
    auth.uid() IN (SELECT user_id FROM public.airpoints_roles WHERE role = 'admin')
  );

CREATE POLICY "users_update_own_quests" ON public.user_quests
  FOR UPDATE
  USING (auth.uid() = user_id);

-- Indexes
CREATE INDEX idx_user_quests_user_id ON public.user_quests(user_id);
CREATE INDEX idx_user_quests_quest_id ON public.user_quests(quest_id);
CREATE INDEX idx_user_quests_status ON public.user_quests(status);
CREATE INDEX idx_user_quests_completed ON public.user_quests(last_completed_at);

-- ============================================================================
-- 4. GALXE_WEBHOOKS TABLE
-- ============================================================================
-- Stores webhook events from Galxe for quest completion verification

CREATE TABLE IF NOT EXISTS public.galxe_webhooks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type VARCHAR(100) NOT NULL,
  webhook_payload JSONB NOT NULL,
  galxe_user_id TEXT,
  galxe_credential_id TEXT,
  galxe_quest_id TEXT,
  processed BOOLEAN DEFAULT FALSE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  processed_at TIMESTAMPTZ DEFAULT NULL,
  
  CONSTRAINT webhook_not_empty CHECK (webhook_payload IS NOT NULL)
);

-- Enable RLS
ALTER TABLE public.galxe_webhooks ENABLE ROW LEVEL SECURITY;

-- RLS: Only admins can view webhooks
CREATE POLICY "admins_view_webhooks" ON public.galxe_webhooks
  FOR SELECT
  USING (auth.uid() IN (
    SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
  ));

-- Indexes
CREATE INDEX idx_galxe_webhooks_event_type ON public.galxe_webhooks(event_type);
CREATE INDEX idx_galxe_webhooks_processed ON public.galxe_webhooks(processed);
CREATE INDEX idx_galxe_webhooks_created ON public.galxe_webhooks(created_at);
CREATE INDEX idx_galxe_webhooks_galxe_quest ON public.galxe_webhooks(galxe_quest_id);

-- ============================================================================
-- 5. QUEST_REWARDS TABLE (AUDIT TRAIL)
-- ============================================================================
-- Tracks all quest reward distributions for auditing

CREATE TABLE IF NOT EXISTS public.quest_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  quest_id UUID NOT NULL REFERENCES public.quests(id) ON DELETE CASCADE,
  points_awarded BIGINT NOT NULL CHECK (points_awarded > 0),
  airpoints_transaction_id UUID REFERENCES public.airpoints_transactions(id) ON DELETE SET NULL,
  reward_source VARCHAR(50) DEFAULT 'quest' CHECK (reward_source IN ('quest', 'daily', 'bonus')),
  galxe_event_id TEXT,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  
  CONSTRAINT points_awarded_positive CHECK (points_awarded > 0)
);

-- Enable RLS
ALTER TABLE public.quest_rewards ENABLE ROW LEVEL SECURITY;

-- RLS: Users see own rewards, admins see all
CREATE POLICY "users_view_own_rewards" ON public.quest_rewards
  FOR SELECT
  USING (
    auth.uid() = user_id OR 
    auth.uid() IN (SELECT user_id FROM public.airpoints_roles WHERE role = 'admin')
  );

-- Indexes
CREATE INDEX idx_quest_rewards_user_id ON public.quest_rewards(user_id);
CREATE INDEX idx_quest_rewards_quest_id ON public.quest_rewards(quest_id);
CREATE INDEX idx_quest_rewards_created ON public.quest_rewards(created_at);
CREATE INDEX idx_quest_rewards_transaction ON public.quest_rewards(airpoints_transaction_id);

-- ============================================================================
-- COMMENTS & DOCUMENTATION
-- ============================================================================

COMMENT ON TABLE public.daily_streaks IS 'Tracks daily login streaks and rewards for users';
COMMENT ON TABLE public.quests IS 'Master list of quests integrated with Galxe';
COMMENT ON TABLE public.user_quests IS 'User progress tracking for individual quests';
COMMENT ON TABLE public.galxe_webhooks IS 'Webhook events from Galxe API for quest completion';
COMMENT ON TABLE public.quest_rewards IS 'Audit trail of all quest reward distributions';

COMMENT ON COLUMN public.daily_streaks.current_streak IS 'Number of consecutive days user logged in';
COMMENT ON COLUMN public.daily_streaks.last_login_date IS 'Date of last login (resets streak if broken)';
COMMENT ON COLUMN public.quests.galxe_quest_id IS 'External Galxe quest ID for API integration';
COMMENT ON COLUMN public.user_quests.status IS 'Current status of quest for this user';
COMMENT ON COLUMN public.galxe_webhooks.webhook_payload IS 'Full JSON payload from Galxe webhook';
