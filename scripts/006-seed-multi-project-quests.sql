-- Script to seed Atlas project with sample quests
-- Run this after the multi-project schema is created

INSERT INTO public.airpoints_projects (name, type, description, config, status)
VALUES 
  ('Atlas', 'internal', 'Atlas cleanup and maintenance quests', '{"icon": "briefcase", "color": "blue"}'::jsonb, 'active'),
  ('Flipper', 'internal', 'Flipper game and betting quests', '{"icon": "gamepad2", "color": "purple"}'::jsonb, 'active'),
  ('Partner Program', 'b2b', 'B2B partner quests and collaborations', '{"icon": "users", "color": "green"}'::jsonb, 'active')
ON CONFLICT (name, type) DO NOTHING;

-- Get project IDs
WITH projects AS (
  SELECT id, name FROM public.airpoints_projects WHERE type IN ('internal', 'b2b')
)
INSERT INTO public.quests (title, description, points, required_action, action_param, project_id, status)
SELECT 
  'Clean Up Atlas Database' as title,
  'Remove old records and optimize database performance' as description,
  50 as points,
  'database_cleanup' as required_action,
  'atlas' as action_param,
  (SELECT id FROM projects WHERE name = 'Atlas') as project_id,
  'active' as status
WHERE NOT EXISTS (
  SELECT 1 FROM public.quests 
  WHERE title = 'Clean Up Atlas Database' AND project_id = (SELECT id FROM projects WHERE name = 'Atlas')
)
UNION ALL
SELECT 
  'Fix Atlas Bugs' as title,
  'Report and fix identified bugs in Atlas' as description,
  75 as points,
  'bug_fix' as required_action,
  'atlas' as action_param,
  (SELECT id FROM projects WHERE name = 'Atlas') as project_id,
  'active' as status
WHERE NOT EXISTS (
  SELECT 1 FROM public.quests 
  WHERE title = 'Fix Atlas Bugs' AND project_id = (SELECT id FROM projects WHERE name = 'Atlas')
)
UNION ALL
SELECT 
  'Play 10 Flipper Games' as title,
  'Complete 10 games on Flipper platform' as description,
  100 as points,
  'play_games' as required_action,
  'flipper' as action_param,
  (SELECT id FROM projects WHERE name = 'Flipper') as project_id,
  'active' as status
WHERE NOT EXISTS (
  SELECT 1 FROM public.quests 
  WHERE title = 'Play 10 Flipper Games' AND project_id = (SELECT id FROM projects WHERE name = 'Flipper')
)
UNION ALL
SELECT 
  'Win a Flipper Bet' as title,
  'Win any bet on Flipper' as description,
  125 as points,
  'win_bet' as required_action,
  'flipper' as action_param,
  (SELECT id FROM projects WHERE name = 'Flipper') as project_id,
  'active' as status
WHERE NOT EXISTS (
  SELECT 1 FROM public.quests 
  WHERE title = 'Win a Flipper Bet' AND project_id = (SELECT id FROM projects WHERE name = 'Flipper')
);
