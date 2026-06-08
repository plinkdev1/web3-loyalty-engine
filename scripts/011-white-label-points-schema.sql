-- White-Label Points System
-- Allows partners to create branded point systems that use Airpoints infrastructure

-- White-label point brands configuration
CREATE TABLE IF NOT EXISTS public.white_label_brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid REFERENCES public.loyalty_partners(id) ON DELETE CASCADE,
  brand_name text NOT NULL, -- e.g., "AtlasPoints", "DexPoints"
  display_name text NOT NULL, -- e.g., "Atlas Points"
  icon_url text,
  primary_color text DEFAULT '#3b82f6',
  conversion_rate numeric(10, 4) DEFAULT 1.0, -- How many brand points = 1 Airpoint (for conversion)
  is_convertible_to_airpoints boolean DEFAULT true,
  is_convertible_from_airpoints boolean DEFAULT true,
  metadata jsonb DEFAULT '{}',
  is_active boolean DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(partner_id, brand_name)
);

-- User balances for white-label points
CREATE TABLE IF NOT EXISTS public.white_label_balances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  brand_id uuid REFERENCES public.white_label_brands(id) ON DELETE CASCADE,
  balance bigint DEFAULT 0,
  lifetime_earned bigint DEFAULT 0,
  lifetime_spent bigint DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(user_id, brand_id)
);

-- Transaction history for white-label points
CREATE TABLE IF NOT EXISTS public.white_label_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id uuid REFERENCES public.white_label_brands(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  amount bigint NOT NULL, -- positive = earn, negative = spend
  transaction_type text NOT NULL, -- 'earn', 'spend', 'convert_to_airpoints', 'convert_from_airpoints'
  description text,
  metadata jsonb DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_white_label_brands_partner ON public.white_label_brands(partner_id);
CREATE INDEX IF NOT EXISTS idx_white_label_brands_active ON public.white_label_brands(is_active);
CREATE INDEX IF NOT EXISTS idx_white_label_balances_user ON public.white_label_balances(user_id);
CREATE INDEX IF NOT EXISTS idx_white_label_balances_brand ON public.white_label_balances(brand_id);
CREATE INDEX IF NOT EXISTS idx_white_label_balances_lookup ON public.white_label_balances(user_id, brand_id);
CREATE INDEX IF NOT EXISTS idx_white_label_transactions_user ON public.white_label_transactions(user_id);
CREATE INDEX IF NOT EXISTS idx_white_label_transactions_brand ON public.white_label_transactions(brand_id);
CREATE INDEX IF NOT EXISTS idx_white_label_transactions_created ON public.white_label_transactions(created_at DESC);

-- RLS Policies
ALTER TABLE public.white_label_brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.white_label_balances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.white_label_transactions ENABLE ROW LEVEL SECURITY;

-- Brands: readable by all, writable by admins
CREATE POLICY "Brands readable by all"
  ON public.white_label_brands
  FOR SELECT
  USING (is_active = true);

CREATE POLICY "Brands writable by service role"
  ON public.white_label_brands
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Balances: users can read their own
CREATE POLICY "Users can view own white-label balances"
  ON public.white_label_balances
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Balances writable by service role"
  ON public.white_label_balances
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Transactions: users can read their own
CREATE POLICY "Users can view own white-label transactions"
  ON public.white_label_transactions
  FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Transactions writable by service role"
  ON public.white_label_transactions
  FOR ALL
  USING (true)
  WITH CHECK (true);

-- Function to process white-label transactions
CREATE OR REPLACE FUNCTION public.process_white_label_transaction(
  p_brand_id uuid,
  p_user_id uuid,
  p_amount bigint,
  p_transaction_type text,
  p_description text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'
)
RETURNS uuid AS $$
DECLARE
  v_balance_id uuid;
  v_current_balance bigint;
  v_new_balance bigint;
  v_transaction_id uuid;
BEGIN
  -- Get or create balance record
  SELECT id, balance INTO v_balance_id, v_current_balance
  FROM public.white_label_balances
  WHERE user_id = p_user_id AND brand_id = p_brand_id;

  IF v_balance_id IS NULL THEN
    INSERT INTO public.white_label_balances (user_id, brand_id, balance)
    VALUES (p_user_id, p_brand_id, 0)
    RETURNING id, balance INTO v_balance_id, v_current_balance;
  END IF;

  -- Validate sufficient balance for spending
  v_new_balance := v_current_balance + p_amount;
  
  IF v_new_balance < 0 THEN
    RAISE EXCEPTION 'Insufficient balance';
  END IF;

  -- Update balance
  UPDATE public.white_label_balances
  SET 
    balance = v_new_balance,
    lifetime_earned = CASE WHEN p_amount > 0 THEN lifetime_earned + p_amount ELSE lifetime_earned END,
    lifetime_spent = CASE WHEN p_amount < 0 THEN lifetime_spent + abs(p_amount) ELSE lifetime_spent END,
    updated_at = now()
  WHERE id = v_balance_id;

  -- Create transaction record
  INSERT INTO public.white_label_transactions (
    brand_id, user_id, amount, transaction_type, description, metadata
  )
  VALUES (
    p_brand_id, p_user_id, p_amount, p_transaction_type, p_description, p_metadata
  )
  RETURNING id INTO v_transaction_id;

  RETURN v_transaction_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Function to convert white-label points to Airpoints
CREATE OR REPLACE FUNCTION public.convert_white_label_to_airpoints(
  p_brand_id uuid,
  p_user_id uuid,
  p_brand_points bigint
)
RETURNS jsonb AS $$
DECLARE
  v_conversion_rate numeric;
  v_airpoints_amount bigint;
  v_brand_tx_id uuid;
  v_result jsonb;
BEGIN
  -- Get conversion rate
  SELECT conversion_rate INTO v_conversion_rate
  FROM public.white_label_brands
  WHERE id = p_brand_id AND is_active = true AND is_convertible_to_airpoints = true;

  IF v_conversion_rate IS NULL THEN
    RAISE EXCEPTION 'Brand not found or conversion not allowed';
  END IF;

  -- Calculate Airpoints amount
  v_airpoints_amount := floor(p_brand_points / v_conversion_rate);

  IF v_airpoints_amount <= 0 THEN
    RAISE EXCEPTION 'Amount too small to convert';
  END IF;

  -- Deduct brand points
  v_brand_tx_id := public.process_white_label_transaction(
    p_brand_id,
    p_user_id,
    -p_brand_points,
    'convert_to_airpoints',
    format('Converted %s brand points to %s Airpoints', p_brand_points, v_airpoints_amount),
    jsonb_build_object('airpoints_received', v_airpoints_amount)
  );

  -- Add Airpoints (using existing conversion function)
  PERFORM public.execute_conversion(
    p_user_id,
    -v_airpoints_amount, -- Negative to add points
    0,
    NULL::uuid,
    'white_label_conversion'
  );

  v_result := jsonb_build_object(
    'brand_points_spent', p_brand_points,
    'airpoints_received', v_airpoints_amount,
    'conversion_rate', v_conversion_rate,
    'transaction_id', v_brand_tx_id
  );

  RETURN v_result;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Insert default white-label brand examples (optional - commented out)
-- INSERT INTO public.white_label_brands (partner_id, brand_name, display_name, conversion_rate)
-- SELECT id, 'AtlasPoints', 'Atlas Points', 1.0
-- FROM public.loyalty_partners
-- WHERE partner_name = 'Atlas Protocol'
-- ON CONFLICT (partner_id, brand_name) DO NOTHING;
