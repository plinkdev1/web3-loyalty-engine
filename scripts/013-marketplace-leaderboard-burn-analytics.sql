-- Migration 013: Marketplace, Leaderboards, Burn, Analytics Schema
-- Comprehensive database schema for Features 5-8

-- Feature 5: Marketplace Redemption
CREATE TABLE IF NOT EXISTS marketplace_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('nft', 'physical', 'digital', 'voucher', 'rwa')),
  item_type TEXT NOT NULL,
  cost_points BIGINT NOT NULL CHECK (cost_points > 0),
  image_url TEXT,
  stock_total INTEGER,
  stock_remaining INTEGER,
  min_tier TEXT DEFAULT 'free' CHECK (min_tier IN ('free', 'pro', 'pro_plus')),
  active BOOLEAN DEFAULT true,
  external_fulfillment_url TEXT,
  metadata JSONB DEFAULT '{}',
  created_by UUID NOT NULL REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  item_id UUID NOT NULL REFERENCES marketplace_items(id),
  points_spent BIGINT NOT NULL,
  delivery_address TEXT,
  fulfillment_status TEXT DEFAULT 'pending' CHECK (fulfillment_status IN ('pending', 'processing', 'fulfilled', 'cancelled')),
  fulfillment_webhook_url TEXT,
  mock_ptb_digest TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS marketplace_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id UUID NOT NULL REFERENCES marketplace_items(id),
  total_redeemed INTEGER DEFAULT 0,
  total_points_spent BIGINT DEFAULT 0,
  last_redeemed_at TIMESTAMPTZ,
  popularity_score FLOAT DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Feature 7: Leaderboards
CREATE TABLE IF NOT EXISTS leaderboard_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  rank INTEGER,
  total_points BIGINT NOT NULL,
  tier TEXT NOT NULL,
  earnings_this_month BIGINT DEFAULT 0,
  days_streak INTEGER DEFAULT 0,
  updated_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id)
);

CREATE TABLE IF NOT EXISTS leaderboard_sponsors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id UUID NOT NULL REFERENCES airpoints_partners(id),
  banner_title TEXT NOT NULL,
  banner_description TEXT,
  banner_image_url TEXT,
  banner_cta_url TEXT,
  display_position INTEGER DEFAULT 0,
  active BOOLEAN DEFAULT true,
  start_date TIMESTAMPTZ DEFAULT now(),
  end_date TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Feature 8: Burn Mechanisms
CREATE TABLE IF NOT EXISTS burn_perks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  description TEXT,
  cost_points BIGINT NOT NULL CHECK (cost_points > 0),
  perk_type TEXT NOT NULL CHECK (perk_type IN ('badge', 'multiplier_boost', 'exclusive_access', 'nft_unlock', 'custom')),
  metadata JSONB DEFAULT '{}',
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS user_burned_points (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  perk_id UUID NOT NULL REFERENCES burn_perks(id),
  points_burned BIGINT NOT NULL,
  unlocked_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ
);

-- Feature 6: User Analytics Events
CREATE TABLE IF NOT EXISTS user_analytics_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  event_type TEXT NOT NULL CHECK (event_type IN ('earn_daily', 'earn_quest', 'earn_referral', 'earn_partner', 'spend_redeem', 'spend_marketplace', 'stake_lock', 'stake_unlock', 'burn', 'tier_upgrade')),
  source TEXT,
  points_amount BIGINT,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE(user_id, event_type, created_at, id)
);

CREATE TABLE IF NOT EXISTS user_monthly_stats (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id),
  month DATE NOT NULL,
  earned_points BIGINT DEFAULT 0,
  spent_points BIGINT DEFAULT 0,
  earn_breakdown JSONB DEFAULT '{"daily": 0, "quest": 0, "referral": 0, "partner": 0}',
  days_active INTEGER DEFAULT 0,
  streak_days INTEGER DEFAULT 0,
  PRIMARY KEY (user_id, month)
);

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_marketplace_items_active ON marketplace_items(active);
CREATE INDEX IF NOT EXISTS idx_marketplace_items_category ON marketplace_items(category);
CREATE INDEX IF NOT EXISTS idx_marketplace_items_created_at ON marketplace_items(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_marketplace_redemptions_user ON marketplace_redemptions(user_id);
CREATE INDEX IF NOT EXISTS idx_marketplace_redemptions_created ON marketplace_redemptions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboard_entries_rank ON leaderboard_entries(rank);
CREATE INDEX IF NOT EXISTS idx_leaderboard_entries_total ON leaderboard_entries(total_points DESC);
CREATE INDEX IF NOT EXISTS idx_burn_perks_active ON burn_perks(active);
CREATE INDEX IF NOT EXISTS idx_user_burned_points_user ON user_burned_points(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_user ON user_analytics_events(user_id);
CREATE INDEX IF NOT EXISTS idx_analytics_events_type ON user_analytics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_analytics_events_created ON user_analytics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_monthly_stats_user_month ON user_monthly_stats(user_id, month DESC);

-- RLS Policies
ALTER TABLE marketplace_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_redemptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE leaderboard_sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE burn_perks ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_burned_points ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_monthly_stats ENABLE ROW LEVEL SECURITY;

-- RLS: Marketplace items - viewable by all, manageable by admin
CREATE POLICY "marketplace_items_view" ON marketplace_items FOR SELECT USING (true);
CREATE POLICY "marketplace_items_admin_manage" ON marketplace_items FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);
CREATE POLICY "marketplace_items_admin_update" ON marketplace_items FOR UPDATE WITH CHECK (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- RLS: Marketplace redemptions - users see their own
CREATE POLICY "marketplace_redemptions_own" ON marketplace_redemptions FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "marketplace_redemptions_insert" ON marketplace_redemptions FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY "marketplace_redemptions_admin_view" ON marketplace_redemptions FOR SELECT USING (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- RLS: Leaderboard entries - public read
CREATE POLICY "leaderboard_entries_view" ON leaderboard_entries FOR SELECT USING (true);
CREATE POLICY "leaderboard_entries_admin_manage" ON leaderboard_entries FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- RLS: Leaderboard sponsors - public read, admin manage
CREATE POLICY "leaderboard_sponsors_view" ON leaderboard_sponsors FOR SELECT USING (active = true);
CREATE POLICY "leaderboard_sponsors_admin" ON leaderboard_sponsors FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- RLS: Burn perks - public read, admin manage
CREATE POLICY "burn_perks_view" ON burn_perks FOR SELECT USING (active = true);
CREATE POLICY "burn_perks_admin" ON burn_perks FOR INSERT WITH CHECK (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- RLS: User burned points - users see their own
CREATE POLICY "user_burned_points_own" ON user_burned_points FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "user_burned_points_insert" ON user_burned_points FOR INSERT WITH CHECK (user_id = auth.uid());

-- RLS: Analytics events - users see their own
CREATE POLICY "analytics_events_own" ON user_analytics_events FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "analytics_events_admin" ON user_analytics_events FOR SELECT USING (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- RLS: Monthly stats - users see their own
CREATE POLICY "monthly_stats_own" ON user_monthly_stats FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "monthly_stats_admin" ON user_monthly_stats FOR SELECT USING (
  EXISTS (SELECT 1 FROM airpoints_roles WHERE user_id = auth.uid() AND role = 'admin')
);

-- Seed default burn perks
INSERT INTO burn_perks (name, description, cost_points, perk_type, metadata) VALUES
  ('Elite Badge', 'Permanent elite status badge on profile', 5000, 'badge', '{"icon": "crown"}'),
  ('2x Boost Week', '7 days of 2x point multiplier', 10000, 'multiplier_boost', '{"duration_days": 7, "multiplier": 2}'),
  ('Exclusive Discord Role', 'VIP role in Airpoints Discord', 3000, 'exclusive_access', '{"role": "elite"}'),
  ('Genesis NFT', 'Limited edition Genesis NFT collectible', 20000, 'nft_unlock', '{"collection": "genesis", "limited": true}')
ON CONFLICT DO NOTHING;

COMMIT;
