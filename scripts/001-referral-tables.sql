-- ============================================================================
-- Referral Program Database Tables
-- ============================================================================
-- This migration creates the database schema for the Airpoints Referral Program
-- Tables: referral_codes, referral_transactions
-- Updated: airpoints_transactions (add referral_transaction_id, source_user_id)

-- ============================================================================
-- 1. Create referral_codes table
-- ============================================================================

CREATE TABLE IF NOT EXISTS referral_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  code VARCHAR(50) UNIQUE NOT NULL, -- Format: AP-{user_id}-{random_4_chars}
  created_at TIMESTAMPTZ DEFAULT now(),
  last_used_at TIMESTAMPTZ,
  is_active BOOLEAN DEFAULT true,
  
  -- Ensure unique (user_id, code) pair
  UNIQUE(user_id, code)
);

-- Index for fast code lookup
CREATE INDEX IF NOT EXISTS idx_referral_codes_code 
  ON referral_codes(code);

CREATE INDEX IF NOT EXISTS idx_referral_codes_user_id 
  ON referral_codes(user_id);

-- ============================================================================
-- 2. Create referral_transactions table
-- ============================================================================

CREATE TABLE IF NOT EXISTS referral_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_id UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  referree_id UUID NOT NULL REFERENCES public.users(id) ON DELETE SET NULL,
  referral_code_id UUID NOT NULL REFERENCES referral_codes(id) ON DELETE SET NULL,
  
  -- Points awarded to each party
  referrer_points_awarded INTEGER DEFAULT 100,
  referree_points_awarded INTEGER DEFAULT 100,
  
  -- Transaction status lifecycle: pending -> completed (or failed)
  status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'failed')),
  created_at TIMESTAMPTZ DEFAULT now(),
  completed_at TIMESTAMPTZ,
  
  -- Link to generated Airpoints transactions for audit trail
  referrer_transaction_id UUID REFERENCES public.airpoints_transactions(id) ON DELETE SET NULL,
  referree_transaction_id UUID REFERENCES public.airpoints_transactions(id) ON DELETE SET NULL,
  
  -- Notes for debugging/audit logging (e.g., "Fraud detected", "Manual override")
  notes TEXT
);

-- Indexes for query performance
CREATE INDEX IF NOT EXISTS idx_referral_transactions_referrer_id 
  ON referral_transactions(referrer_id);

CREATE INDEX IF NOT EXISTS idx_referral_transactions_referree_id 
  ON referral_transactions(referree_id);

CREATE INDEX IF NOT EXISTS idx_referral_transactions_status 
  ON referral_transactions(status);

CREATE INDEX IF NOT EXISTS idx_referral_transactions_created_at 
  ON referral_transactions(created_at);

-- ============================================================================
-- 3. Update airpoints_transactions table (add referral tracking)
-- ============================================================================
-- Add columns to link referral transactions and track source user

ALTER TABLE IF EXISTS public.airpoints_transactions 
  ADD COLUMN IF NOT EXISTS referral_transaction_id UUID 
  REFERENCES referral_transactions(id) ON DELETE SET NULL;

ALTER TABLE IF EXISTS public.airpoints_transactions 
  ADD COLUMN IF NOT EXISTS source_user_id UUID 
  REFERENCES public.users(id) ON DELETE SET NULL;

-- Index for fast referral lookups
CREATE INDEX IF NOT EXISTS idx_airpoints_transactions_referral_id 
  ON public.airpoints_transactions(referral_transaction_id);

-- ============================================================================
-- 4. Enable RLS (Row Level Security)
-- ============================================================================

ALTER TABLE referral_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE referral_transactions ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist (to avoid conflicts)
DROP POLICY IF EXISTS "Users can view own referral code" ON referral_codes;
DROP POLICY IF EXISTS "Users can insert own referral code" ON referral_codes;
DROP POLICY IF EXISTS "Users can update own referral code" ON referral_codes;
DROP POLICY IF EXISTS "Users can view own referral transactions" ON referral_transactions;
DROP POLICY IF EXISTS "Admins can view all referral transactions" ON referral_transactions;

-- RLS: referral_codes
-- Users can view and manage only their own referral codes
CREATE POLICY "Users can view own referral code" 
  ON referral_codes FOR SELECT 
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own referral code" 
  ON referral_codes FOR INSERT 
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own referral code" 
  ON referral_codes FOR UPDATE 
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- RLS: referral_transactions
-- Users can view their own transactions (as referrer or referree)
CREATE POLICY "Users can view own referral transactions" 
  ON referral_transactions FOR SELECT 
  USING (
    auth.uid() = referrer_id 
    OR auth.uid() = referree_id
  );

-- Admins can view all referral transactions (checked via Supabase auth role/JWT)
-- TODO: Implement admin check via JWT custom claim or service role
CREATE POLICY "Service role can view all referral transactions" 
  ON referral_transactions FOR SELECT 
  USING (auth.role() = 'service_role');

-- ============================================================================
-- 5. Grant permissions
-- ============================================================================

-- Grant SELECT on referral tables to authenticated users
GRANT SELECT ON referral_codes TO authenticated;
GRANT INSERT ON referral_codes TO authenticated;
GRANT UPDATE ON referral_codes TO authenticated;

GRANT SELECT ON referral_transactions TO authenticated;

-- Service role (Edge Functions) needs full access
GRANT ALL ON referral_codes TO service_role;
GRANT ALL ON referral_transactions TO service_role;
GRANT ALL ON public.airpoints_transactions TO service_role;

-- ============================================================================
-- 6. Verification Queries
-- ============================================================================

-- Verify tables created
-- SELECT table_name FROM information_schema.tables 
--   WHERE table_name IN ('referral_codes', 'referral_transactions');

-- Verify columns added to airpoints_transactions
-- SELECT column_name FROM information_schema.columns 
--   WHERE table_name = 'airpoints_transactions' 
--   AND column_name IN ('referral_transaction_id', 'source_user_id');

-- ============================================================================
-- End of Migration
-- ============================================================================
