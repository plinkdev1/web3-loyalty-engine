<div align="center">

# Web3 Loyalty Engine

**A Web3 loyalty and rewards engine**

[![Web3](https://img.shields.io/badge/Web3-F16822)]()
[![Next.js](https://img.shields.io/badge/Next.js-000?logo=next.js&logoColor=white)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Tailwind](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Status](https://img.shields.io/badge/status-MVP-orange)]()

*Earn, hold, and redeem loyalty points backed by on-chain rewards.*

</div>

> **Available for development and custom work.** This is a working prototype / showcase. I can build and deliver the complete product - including the private production backend - or adapt it for your needs, under a development agreement. **Get in touch:** [x.com/franny_dustmast](https://x.com/franny_dustmast)


---

## What Is This?

AirPoints is a Web3 loyalty engine. Brands run campaigns and rewards; members earn and redeem points that can be backed by on-chain assets. A rules-and-tiers engine and a points ledger sit underneath.

---

## Features

| Feature | Description | Status |
|---|---|:---:|
| Member dashboard | Balance, tier, and activity | ✅ |
| Earn & redeem | Collect and spend points | ✅ |
| Tiers & rules | Configurable loyalty logic | 🚧 |
| On-chain rewards | Token-backed redemptions | 🚧 |
| Brand campaigns | Programs run by partners | 🚧 |

---

## How It Works

```
Brands ──▶ campaigns / rewards
     │
     ▼
Members ──▶ earn & redeem points ──▶ on-chain rewards
     │
     ▼
Loyalty engine (rules · tiers · ledger)
```

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS, shadcn/ui |
| Web3 | On-chain rewards layer |
| Data | Points ledger |

---

## Project Structure

```
airpoints-web3-loyalty-engine/
.vscode/
   settings.json
app/
   api/
   auth/
   globals.css
   layout.tsx
   page.tsx
components/
   ui/
   admin-burn-perks.tsx
   admin-conversion-stats.tsx
   admin-gate.tsx
   admin-leaderboard-sponsors.tsx
   admin-loyalty-partners.tsx
config/
   sui-config.ts
   wallet-connect.ts
context/
   auth-context.tsx
docs/
   ADMIN_VERIFICATION_AND_TIER_SWITCHER.md
   Airpoints-Dashboard.md
   ALL_EPICS_AND_TASKS.md
   ASSET_REGISTRY.md
   atlas-convert.md
   ATLAS_CONVERT_BACKEND_COMPLETE.md
hooks/
   use-airpoints-master.ts
   use-mobile.tsx
   use-rls-verification.ts
   use-toast.ts
lib/
   admin-2fa-middleware.ts
   airpoints-client.ts
   audit-logging.ts
   auth-policies.ts
   authed-fetch.ts
   daily-rewards-service.ts
packages/
   sdk/
providers/
   reown-appkit-provider.tsx
   sui-provider.tsx
public/
   images/
   placeholder-logo.png
   placeholder-logo.svg
   placeholder-user.jpg
   placeholder.jpg
   placeholder.svg
scripts/
   001-referral-tables.sql
   002-premium-tier-tables.sql
   003-add-audit-details-column.sql
   004-daily-quest-rewards-schema.sql
   005-multi-project-quests-schema.sql
   006-galxe-integration-schema.sql
styles/
   globals.css
.env.example
.gitignore
BACKEND_REQUIREMENTS_SUMMARY.txt
components.json
jest.config.js
next.config.mjs
next-env.d.ts
package.json
package-lock.json
pnpm-lock.yaml
postcss.config.mjs
README.md
tailwind.config.ts
tsconfig.json
```

---

## Screenshots

<table>
<tr><td width="50%"><img src="screenshots/01.png" width="100%" /></td><td width="50%"><img src="screenshots/02.png" width="100%" /></td></tr>
<tr><td width="50%"><img src="screenshots/03.png" width="100%" /></td><td width="50%"><img src="screenshots/04.png" width="100%" /></td></tr>
<tr><td width="50%"><img src="screenshots/05.png" width="100%" /></td><td width="50%"><img src="screenshots/06.png" width="100%" /></td></tr>
<tr><td width="50%"><img src="screenshots/07.png" width="100%" /></td><td width="50%"><img src="screenshots/08.png" width="100%" /></td></tr>
<tr><td width="50%"><img src="screenshots/09.png" width="100%" /></td></tr>
</table>

---

## Getting Started

```bash
npm install --legacy-peer-deps --ignore-scripts
npx next dev
```

---

## Notes

Shared as a portfolio artifact demonstrating product and system design. Early prototype, not a finished product.

<div align="center">

MIT

</div>
