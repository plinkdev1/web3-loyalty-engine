-- Create Galxe configuration table
CREATE TABLE IF NOT EXISTS public.airpoints_galxe_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  api_token TEXT, -- Will be encrypted in application
  space_id TEXT,
  space_name TEXT,
  webhook_secret TEXT,
  webhook_endpoint TEXT,
  verified_at TIMESTAMP,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(admin_id)
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_galxe_config_admin_id ON public.airpoints_galxe_config(admin_id);

-- Create Galxe webhook logs table for debugging
CREATE TABLE IF NOT EXISTS public.galxe_webhook_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT,
  user_id UUID,
  quest_id UUID,
  galxe_quest_id TEXT,
  status TEXT, -- 'success', 'failed', 'pending'
  error_message TEXT,
  response JSONB,
  created_at TIMESTAMP DEFAULT NOW()
);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_galxe_webhook_logs_created_at ON public.galxe_webhook_logs(created_at);
CREATE INDEX IF NOT EXISTS idx_galxe_webhook_logs_quest_id ON public.galxe_webhook_logs(quest_id);

-- Add galxe_quest_id column to quests table if it doesn't exist
ALTER TABLE public.quests ADD COLUMN IF NOT EXISTS galxe_quest_id TEXT;

-- Create index for galxe_quest_id
CREATE INDEX IF NOT EXISTS idx_quests_galxe_quest_id ON public.quests(galxe_quest_id);

-- Enable RLS on galxe tables
ALTER TABLE public.airpoints_galxe_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.galxe_webhook_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Admins can view their own Galxe config
CREATE POLICY IF NOT EXISTS "admins_view_own_galxe_config" ON public.airpoints_galxe_config
  FOR SELECT
  USING (
    admin_id = auth.uid() 
    OR 
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

-- RLS Policy: Admins can update their own Galxe config
CREATE POLICY IF NOT EXISTS "admins_update_own_galxe_config" ON public.airpoints_galxe_config
  FOR UPDATE
  USING (admin_id = auth.uid())
  WITH CHECK (admin_id = auth.uid());

-- RLS Policy: Admins can insert Galxe config
CREATE POLICY IF NOT EXISTS "admins_insert_galxe_config" ON public.airpoints_galxe_config
  FOR INSERT
  WITH CHECK (
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

-- RLS Policy: Admins can delete their own Galxe config
CREATE POLICY IF NOT EXISTS "admins_delete_galxe_config" ON public.airpoints_galxe_config
  FOR DELETE
  USING (admin_id = auth.uid());

-- RLS Policy: Webhook logs are admin-only readable
CREATE POLICY IF NOT EXISTS "admins_view_galxe_webhook_logs" ON public.galxe_webhook_logs
  FOR SELECT
  USING (
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

-- RLS Policy: Service can insert webhook logs
CREATE POLICY IF NOT EXISTS "service_insert_galxe_webhook_logs" ON public.galxe_webhook_logs
  FOR INSERT
  WITH CHECK (true);

-- Create index for better performance on galxe_quest_id joins
CREATE INDEX IF NOT EXISTS idx_quests_project_galxe_quest_id ON public.quests(project_id, galxe_quest_id);
