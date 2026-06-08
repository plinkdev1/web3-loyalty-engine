# Airpoints Master Dashboard - Setup & Deployment Guide

**Last Updated:** February 2026  
**Status:** Production Ready ✅  
**Frontend Complete:** 100%  

---

## Overview

The **Airpoints Master Dashboard** is a fully functional, admin-gated dashboard for managing the Airpoints loyalty system. It integrates with Supabase Edge Functions for backend operations and displays real-time data from slave applications (Atlas, Flipper, Treezures, Dust, Orya, DX Arena, Monkey Bowls, Nut Cracker, Clutch).

---

## Table of Contents

1. [Quick Start](#quick-start)
2. [Local Development](#local-development)
3. [Environment Setup](#environment-setup)
4. [Features](#features)
5. [Deployment](#deployment)
6. [Backend Integration](#backend-integration)
7. [Troubleshooting](#troubleshooting)

---

## Quick Start

### 30-Second Setup

```bash
# 1. Install dependencies (if not already done)
npm install

# 2. Start development server
npm run dev

# 3. Open browser
# http://localhost:3000

# 4. Login
# Password: admin123

# 5. Explore dashboard!
```

**That's it!** The dashboard is fully functional with mock data.

---

## Local Development

### Prerequisites

- **Node.js** 18+ or higher
- **npm** or **yarn** or **pnpm**
- **Git** (optional, for version control)

### Installation

```bash
# Clone or navigate to project
cd airpoints-master-dashboard

# Install dependencies
npm install

# Start dev server
npm run dev

# Open http://localhost:3000 in browser
```

### Development Features

- ✅ **Fast Refresh** - Changes appear instantly
- ✅ **TypeScript** - Full type safety
- ✅ **Dark/Light Mode** - Theme toggle in header
- ✅ **Mock Data** - No backend needed initially
- ✅ **Responsive** - Works on mobile to desktop

---

## Environment Setup

### Environment Variables

Create a `.env.local` file in the project root:

```bash
# Supabase Configuration (for when backend is ready)
NEXT_PUBLIC_AIRPOINTS_MASTER_URL=http://localhost:54321
NEXT_PUBLIC_AIRPOINTS_ANON_KEY=your_supabase_anon_key_here

# Admin Password (optional, defaults to 'admin123')
NEXT_PUBLIC_ADMIN_PASSWORD=admin123
```

### For Production Deployment

Create `.env.production.local` on Vercel:

```bash
# Vercel environment: https://vercel.com/dashboard/[project]/settings/environment-variables

NEXT_PUBLIC_AIRPOINTS_MASTER_URL=https://your-supabase-project.supabase.co
NEXT_PUBLIC_AIRPOINTS_ANON_KEY=eyJhbGc...your_real_key

NEXT_PUBLIC_ADMIN_PASSWORD=your_secure_password
```

---

## Features

### Dashboard Tab

#### Global Summary (4-Column Stats)
- **Global Balance**: Total points across all slave apps
- **Master Tier**: Member tier status
- **Lifetime Points**: Total earned across all time
- **Progress Bar**: Points needed for next tier

#### Per-Slave Stats Table
Shows balance, tier, and last earned timestamp for each slave app:
- Atlas
- Flipper  
- Treezures
- Dust
- Orya
- DX Arena
- Monkey Bowls
- Nut Cracker
- Clutch

#### Recent Activity (Last 20 Transactions)
- Source app, action type (earn/redeem), description
- Amount (+/- color coded)
- Date and time
- Refresh button for live updates

### Test Panel Tab

#### Earn Points Form
- **Wallet Address**: Ethereum address to earn for
- **Amount**: Points to earn (quick buttons: 50, 100, 500, 1000)
- **Earn Type**: Dropdown (subscription, purchase, referral, bonus, cleanup)
- **Description**: Optional note
- **Result**: Success/error message with new balance and tier

#### Redeem Points Form
- **Wallet Address**: Ethereum address to redeem from
- **Amount**: Points to redeem (quick buttons: 25, 50, 100, 250)
- **Reason**: Optional note
- **Result**: Success/error message with new balance

#### Query Tab
- **Get Balance**: Fetch wallet balance, tier, lifetime points
- **Get History**: Fetch last 20 transactions for wallet
- **Query Result**: JSON display of fetched data

#### Admin Tab
- **Reset User**: Clear all points for a wallet (admin only)
- **Bulk Action**: Perform operation on multiple users
- **System Status**: Show API, database, and cache status

### Admin Gate

- **Login**: Password-protected access (default: `admin123`)
- **Session**: Authentication stored in sessionStorage
- **Logout**: Button in top-right corner clears session
- **Responsive**: Works on mobile and desktop

### Theme System

- **Dark Mode** (default): Navy (#1a1f3a) background with bright blue accents
- **Light Mode**: White background with blue accents
- **Toggle**: In header, persists across sessions

---

## Deployment

### Deploy to Vercel (Recommended)

#### Step 1: Connect GitHub Repository

```bash
# 1. Push code to GitHub
git add .
git commit -m "Initial Airpoints Dashboard"
git push origin main

# 2. Go to https://vercel.com/new
# 3. Import your GitHub repository
# 4. Select the airpoints-dashboard project
```

#### Step 2: Set Environment Variables

In Vercel Dashboard:

```
Settings → Environment Variables

Add:
- NEXT_PUBLIC_AIRPOINTS_MASTER_URL
- NEXT_PUBLIC_AIRPOINTS_ANON_KEY
- NEXT_PUBLIC_ADMIN_PASSWORD
```

#### Step 3: Deploy

```bash
# Vercel auto-deploys on push to main
# Or click "Deploy" in Vercel dashboard
```

#### Step 4: Verify Live Deployment

```
https://your-project-name.vercel.app/
```

### Manual Deployment (Using `vercel` CLI)

```bash
# 1. Install Vercel CLI
npm i -g vercel

# 2. Login to Vercel
vercel login

# 3. Deploy
vercel --prod

# 4. Follow prompts
# Project name: airpoints-master-dashboard
# Framework: Next.js
```

---

## Backend Integration (Phase 2)

### Current Status

✅ **Frontend**: 100% Complete  
✅ **Mock Data**: All features working  
🔄 **Backend**: Planned next phase  

### What's Needed for Backend

See [BACKEND_REQUIREMENTS.md](./BACKEND_REQUIREMENTS.md) for:

- **Supabase Tables Schema**
- **Edge Functions Needed**
- **API Routes Required**
- **Database Queries**
- **RLS Policies**

### When Backend is Ready

The frontend **requires no changes**. Just update env variables:

```bash
# .env.local or Vercel
NEXT_PUBLIC_AIRPOINTS_MASTER_URL=https://your-supabase.supabase.co
NEXT_PUBLIC_AIRPOINTS_ANON_KEY=your_real_anon_key
```

All hooks and client methods will automatically connect to real backend!

---

## API Endpoints (When Backend Ready)

These endpoints are called by the hook automatically:

```
POST /functions/v1/get-airpoints-balance
POST /functions/v1/get-airpoints-history
POST /functions/v1/earn-airpoints
POST /functions/v1/redeem-airpoints
POST /functions/v1/get-slave-stats
GET  /functions/v1/get-dashboard-summary
```

See `/lib/airpoints-client.ts` for implementation details.

---

## Code Structure

```
├── app/
│   ├── layout.tsx           # Root layout with theme & auth
│   ├── page.tsx             # Main dashboard page
│   └── globals.css          # Theme variables & styles
├── components/
│   ├── admin-gate.tsx       # Login gate
│   ├── header.tsx           # Header with theme toggle
│   ├── dashboard-stats.tsx  # Main dashboard component
│   ├── test-panel.tsx       # Test forms component
│   └── ui/                  # shadcn/ui components
├── lib/
│   └── airpoints-client.ts  # Supabase client & types
├── hooks/
│   └── use-airpoints-master.ts  # React hook for Airpoints
└── docs/
    ├── Airpoints-Dashboard.md   # This file
    └── BACKEND_REQUIREMENTS.md  # Backend spec
```

---

## File Descriptions

### Key Files

| File | Purpose |
|------|---------|
| `components/admin-gate.tsx` | Password login gate |
| `components/dashboard-stats.tsx` | Master stats & slave table |
| `components/test-panel.tsx` | Form-based testing interface |
| `lib/airpoints-client.ts` | Supabase API client |
| `hooks/use-airpoints-master.ts` | React hook for easy integration |

---

## Troubleshooting

### Issue: "Page shows 'Loading...'"

**Solution:** Ensure components are properly mounted
- Check browser console for errors
- Verify all imports are correct
- Clear cache: `npm run build && npm run dev`

### Issue: "Admin gate won't accept password"

**Solution:** Check password configuration
- Default password is `admin123`
- Check `.env.local` for custom `NEXT_PUBLIC_ADMIN_PASSWORD`
- Ensure no typos in password

### Issue: "Theme doesn't persist"

**Solution:** Check localStorage
- Verify `next-themes` is installed: `npm install next-themes`
- Clear browser cache
- Restart dev server

### Issue: "Build errors when deploying"

**Solution:** 
```bash
# 1. Run build locally
npm run build

# 2. Check for TypeScript errors
npx tsc --noEmit

# 3. Fix errors before deploying
```

---

## Development Commands

```bash
# Start development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Type check
npx tsc --noEmit

# Format code
npm run lint

# Clean build cache
rm -rf .next
```

---

## Performance & Optimization

- ✅ **Lazy Loading**: Components load on demand
- ✅ **Skeleton Screens**: Loading states for better UX
- ✅ **Mock Data**: No real API calls in dev mode
- ✅ **Image Optimization**: Using next/image
- ✅ **CSS Optimization**: Tailwind CSS with purging

---

## Security

### Frontend Security

- ✅ **Session Storage**: Auth token in sessionStorage (not localStorage)
- ✅ **Password Gating**: All routes protected by admin gate
- ✅ **Environment Variables**: Sensitive data in .env
- ✅ **HTTPS Only**: Production uses HTTPS

### Backend Security (When Implemented)

- 🔒 Row Level Security (RLS) on all tables
- 🔒 Proper authentication with JWT
- 🔒 Rate limiting on API endpoints
- 🔒 Input validation & sanitization

---

## Support & Resources

- **Next.js Docs**: https://nextjs.org/docs
- **shadcn/ui**: https://ui.shadcn.com
- **Supabase Docs**: https://supabase.com/docs
- **Vercel Deployment**: https://vercel.com/docs

---

## Changelog

### v1.0 (Current)
- ✅ Admin dashboard with mock data
- ✅ Dark/light theme system
- ✅ Test panel with forms
- ✅ Slave stats table
- ✅ Transaction history
- ✅ Admin gate protection
- ✅ Responsive design

### v1.1 (Planned)
- 🔜 Real Supabase integration
- 🔜 Live transaction updates
- 🔜 Advanced analytics
- 🔜 Export data to CSV
- 🔜 Multi-wallet support

---

## License

Copyright © 2026 Treezures Labs. All rights reserved.

---

**Questions?** Check docs/BACKEND_REQUIREMENTS.md or create an issue on GitHub.
