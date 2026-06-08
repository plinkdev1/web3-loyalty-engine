# Airpoints Master Dashboard - Quick Start (5 Minutes)

Get the dashboard running with real Supabase backend and authentication in 5 minutes.

## Prerequisites

- Node.js 18+ installed
- Supabase project created
- Supabase Auth enabled
- Environment variables configured

## Step 1: Clone/Download Project

```bash
git clone <repo-url>
cd airpoints-master-dashboard
npm install
```

## Step 2: Set Environment Variables

In Vercel project settings (or `.env.local`):

```
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
```

Get these from:
- Supabase → Project Settings → API

## Step 3: Start Development Server

```bash
npm run dev
```

Opens http://localhost:3000

## Step 4: Create User Account & Set Role

### Option A: Signup via UI
1. Click "Sign Up" on login page
2. Enter email: `admin@test.com`
3. Enter password (8+ chars): `TestPassword123`
4. Confirm email from your inbox

### Option B: Manual via Supabase Console
1. Supabase → Authentication → Users
2. Create new user manually
3. Confirm email

### Set Admin Role
```sql
-- Get user_id from Supabase Auth Users table
-- Then run in Supabase SQL Editor:
INSERT INTO airpoints_roles (user_id, role)
VALUES ('your-user-uuid-here', 'admin');
```

## Step 5: Login & Test

1. **Login:** Enter your email and password
2. **Verify role:** Should see Dashboard, Admin Panel, and Test Panel tabs
3. **Test earning:** Enter wallet address and earn points via Test Panel

## That's It!

Your dashboard is running with Supabase Auth and real backend.

## User Types to Test

### Admin User
```sql
INSERT INTO airpoints_roles (user_id, role) VALUES ('uuid', 'admin');
```
- See: Dashboard, Admin Panel, Test Panel
- Can: View all users, reset accounts, bulk actions

### Partner User
```sql
INSERT INTO airpoints_roles (user_id, role, partner_id) 
VALUES ('uuid', 'partner', 'brand_name');
```
- See: Dashboard, Test Panel
- Can: View partner brand stats only

### Regular User
```sql
INSERT INTO airpoints_roles (user_id, role) VALUES ('uuid', 'user');
```
- See: Dashboard only
- Can: View own balance, earn/redeem points

## Next Steps

- Read `/docs/ROLES_GUIDE.md` for role permissions
- Read `/docs/SETUP_REAL_BACKEND.md` for detailed setup
- Check `/docs/SECURITY.md` before production
- Deploy to Vercel: `git push origin main`

## Troubleshooting

**"SUPABASE_URL is not set"**
→ Check environment variables in Vercel or .env.local

**"Invalid login credentials"**
→ Verify email is confirmed in Supabase Auth
→ Check password matches

**"Access Denied when entering dashboard"**
→ Verify user has role entry in airpoints_roles table
→ Check role is exactly 'admin', 'partner', or 'user'

**"Role is not fetching"**
→ Check auth.users table - verify user_id exists
→ Check airpoints_roles table has entry for user_id

## File Structure

```
/app              → Pages & layouts
/context          → Auth context provider
/components       → React components
/lib              → Supabase client & utilities
/hooks            → Custom hooks (auth, RLS verification)
/docs             → Documentation
/scripts          → Database setup
```

## Key Files

- `context/auth-context.tsx` - Authentication management
- `components/login-page.tsx` - Login/signup UI
- `lib/supabase-client.ts` - Supabase initialization
- `lib/airpoints-client.ts` - Backend API calls
- `hooks/use-airpoints-master.ts` - State management
- `components/admin-gate.tsx` - Auth gate
- `components/test-panel.tsx` - Testing interface

## Commands

```bash
npm run dev       # Start dev server (hot reload)
npm run build     # Build for production
npm run start     # Start production server
npm run lint      # Check code quality
```

## Environment Variables Reference

| Variable | Required | Description |
|----------|----------|-------------|
| NEXT_PUBLIC_SUPABASE_URL | Yes | Supabase project URL |
| NEXT_PUBLIC_SUPABASE_ANON_KEY | Yes | Public API key |
| SUPABASE_SERVICE_ROLE_KEY | Yes | Service role key (backend only) |

## Support

- Authentication: /docs/RBAC_AUTH_IMPLEMENTATION_COMPLETE.md
- Roles: /docs/ROLES_GUIDE.md
- Backend: /docs/SETUP_REAL_BACKEND.md
- Security: /docs/SECURITY.md
- Testing: /docs/BACKEND_TESTING_GUIDE.md
- Dashboard: README.md

