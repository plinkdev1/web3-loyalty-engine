# Airpoints — Web3 Loyalty & Rewards Engine

![Sui](https://img.shields.io/badge/Sui-loyalty-6FBCF0) ![Next.js](https://img.shields.io/badge/Next.js-16-000000) ![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ECF8E) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6) ![LaaS](https://img.shields.io/badge/Loyalty-as--a--Service-673AB7) ![status](https://img.shields.io/badge/status-prototype-orange)

> A Web3 loyalty and rewards infrastructure on Sui — cross-app point earning, tiered multipliers, staking boosts, and $ATLAS token conversion — packaged as a white-label "Loyalty-as-a-Service" platform that turns one-time interactions into persistent, on-chain value.

## The Atlas Ecosystem

Airpoints is the **loyalty and rewards layer** of the Atlas ecosystem on Sui:

| Repository | Role |
|---|---|
| [atlas-website](https://github.com/plinkdev1/atlas-website) | Landing site & provider portal |
| [atlas-app](https://github.com/plinkdev1/atlas-app) | dApp + Sui Move contracts |
| **airpoints** (this repo) | Loyalty & rewards engine — the $ATLAS flywheel |

<p align="center"><img src="screenshots/01.png" width="760"/></p>

## Screens

<p align="center">
  <img src="screenshots/02.png" width="240"/>
  <img src="screenshots/03.png" width="240"/>
  <img src="screenshots/04.png" width="240"/>
</p>
<p align="center">
  <img src="screenshots/05.png" width="240"/>
  <img src="screenshots/06.png" width="240"/>
  <img src="screenshots/07.png" width="240"/>
</p>
<p align="center">
  <img src="screenshots/08.png" width="240"/>
  <img src="screenshots/09.png" width="240"/>
</p>

## What It Is

A white-label loyalty protocol that any brand or app can plug into to reward users with points that carry real, on-chain value. Unlike event-based campaign tools, Airpoints is built as persistent infrastructure: points earn across apps, climb through tiers, multiply with staking, and convert into $ATLAS — creating a retention flywheel rather than one-off quests.

## Features

- **Points & tiers** — cross-app point earning with tiered multipliers and tier-progression logic.
- **Staking boosts** — stake to amplify earning rates.
- **Token conversion** — convert points into $ATLAS (the ecosystem flywheel).
- **Quests** — daily quest rewards and multi-project quest campaigns, with Galxe integration.
- **Redemption & marketplace** — redeem points; leaderboard and burn analytics.
- **White-label** — partner-scoped points programs (Loyalty-as-a-Service).
- **Referrals** — full referral system with rewards.
- **Admin console** — RBAC roles (admin / partner / user), audit logging, and admin 2FA.

## Backend & Data Model

The full backend schema ships with the repo — roughly 100 tables across `docs/sql-01-create-all-tables.sql` and the numbered migrations in `scripts/` (referrals, premium tiers, quests, Galxe, tier progression, token conversion, loyalty API, redemption, white-label points, staking, marketplace/leaderboard/burn analytics, audit logging, 2FA). Backend is Supabase (PostgreSQL) with row-level roles and a server-side privileged-admin check.

## Auth & Access

Multi-modal authentication: email, Sui wallet, and zkLogin, layered with role-based access control (admin / partner / user) and 2FA for admin actions.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| Language | TypeScript · React |
| Backend | Supabase (PostgreSQL) |
| Chain | Sui (wallet auth, zkLogin, $ATLAS) |
| UI | shadcn/ui · Radix · Tailwind |
| Charts | Recharts |
| Auth | Supabase Auth · wallet · zkLogin · RBAC · 2FA |

## Run It

```bash
cp .env.example .env.local   # add your Supabase URL + anon key
npm install --legacy-peer-deps
npm run dev
```

Then run the SQL in `docs/` and `scripts/` against your Supabase project to create the schema.

## Status

Prototype. Front-end is functional; the backend runs on Supabase (the reference project schema is included in-repo). Not audited.

## Disclaimer

Prototype / portfolio artifact. Not financial software; not affiliated with Galxe or any referenced protocol.
