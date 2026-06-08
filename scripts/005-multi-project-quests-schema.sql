-- Create airpoints_projects table for multi-project support
CREATE TABLE IF NOT EXISTS public.airpoints_projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  type VARCHAR NOT NULL CHECK (type IN ('internal', 'b2b', 'whitelabel')),
  description TEXT,
  owner_id UUID REFERENCES auth.users(id),
  config JSONB DEFAULT '{}'::jsonb,
  status VARCHAR DEFAULT 'active',
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(name, type)
);

ALTER TABLE public.airpoints_projects ENABLE ROW LEVEL SECURITY;

-- RLS Policies for projects
CREATE POLICY "anyone_view_active_projects" ON public.airpoints_projects
  FOR SELECT USING (status = 'active');

CREATE POLICY "admins_manage_projects" ON public.airpoints_projects
  FOR ALL USING (
    auth.uid() IN (
      SELECT user_id FROM public.airpoints_roles WHERE role = 'admin'
    )
  );

CREATE INDEX idx_projects_type ON public.airpoints_projects(type);
CREATE INDEX idx_projects_status ON public.airpoints_projects(status);
CREATE INDEX idx_projects_owner ON public.airpoints_projects(owner_id);

-- Add project_id to quests table
ALTER TABLE public.quests
  ADD COLUMN IF NOT EXISTS project_id UUID REFERENCES public.airpoints_projects(id) ON DELETE CASCADE;

-- Add project_id to daily_streaks table
ALTER TABLE public.daily_streaks
  ADD COLUMN IF NOT EXISTS project_id UUID REFERENCES public.airpoints_projects(id) ON DELETE CASCADE;

-- Create indexes for new foreign keys
CREATE INDEX IF NOT EXISTS idx_quests_project_id ON public.quests(project_id);
CREATE INDEX IF NOT EXISTS idx_daily_streaks_project_id ON public.daily_streaks(project_id);

-- Insert default projects (Atlas and Flipper)
INSERT INTO public.airpoints_projects (name, type, description, status)
VALUES
  ('Atlas', 'internal', 'Internal project for Atlas cleanup tasks and community moderation', 'active'),
  ('Flipper', 'internal', 'Internal project for Flipper game bets and tournament wins', 'active')
ON CONFLICT (name, type) DO NOTHING;
