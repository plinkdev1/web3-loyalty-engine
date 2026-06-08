# TASK A: UI/UX Design Sketches & Component Specifications

## Login Page Layout

### Mobile (375px width)
```
┌─────────────────────────────────────┐
│                                     │
│                                     │
│         ┌─────────────────┐         │
│         │                 │         │
│         │   AIRPOINTS     │         │
│         │  [Logo Box]     │         │
│         │                 │         │
│         └─────────────────┘         │
│                                     │
│    Master Dashboard v1.0            │
│                                     │
│  ┌───────────────────────────────┐  │
│  │ Email  │  Web3 Login         │  │
│  ├───────────────────────────────┤  │
│  │                               │  │
│  │ Email Address                 │  │
│  │ ┌──────────────────────────┐  │  │
│  │ │ admin@airpoints.com    │  │  │
│  │ └──────────────────────────┘  │  │
│  │                               │  │
│  │ Password                      │  │
│  │ ┌──────────────────────────┐  │  │
│  │ │ ••••••••••••••••       │👁 │  │
│  │ └──────────────────────────┘  │  │
│  │                               │  │
│  │ □ Remember me                 │  │
│  │                               │  │
│  │ ┌──────────────────────────┐  │  │
│  │ │  🔒 Sign In             │  │  │
│  │ └──────────────────────────┘  │  │
│  │                               │  │
│  │ Don't have account?           │  │
│  │ [Create one]                  │  │
│  │                               │  │
│  │ [Forgot Password?]            │  │
│  │                               │  │
│  └───────────────────────────────┘  │
│                                     │
│  v1.0 • Production Ready            │
│                                     │
└─────────────────────────────────────┘
```

### Desktop (1200px width)
```
┌─────────────────────────────────────────────────────────────────┐
│                                                                 │
│                                                                 │
│         ┌──────────────────────────────────────────────┐        │
│         │                                              │        │
│         │          ┌──────────────────┐              │        │
│         │          │  AIRPOINTS LOGO  │              │        │
│         │          │   [Logo Box]     │              │        │
│         │          └──────────────────┘              │        │
│         │                                              │        │
│         │           Airpoints Master Dashboard         │        │
│         │          Loyalty & Rewards System            │        │
│         │                                              │        │
│         │         ─────────────────────────────       │        │
│         │                                              │        │
│         │         Admin Access Required                │        │
│         │                                              │        │
│         │   ┌─ Email ─┬─ Web3 Login ─┐               │        │
│         │   ├──────────────────────────┤               │        │
│         │   │                          │               │        │
│         │   │ Email Address            │               │        │
│         │   │ ┌────────────────────┐   │               │        │
│         │   │ │admin@airpoints.com │   │               │        │
│         │   │ └────────────────────┘   │               │        │
│         │   │                          │               │        │
│         │   │ Password                 │               │        │
│         │   │ ┌────────────────────┐   │               │        │
│         │   │ │ •••••••••••••••  │👁 │               │        │
│         │   │ └────────────────────┘   │               │        │
│         │   │                          │               │        │
│         │   │ □ Remember me            │               │        │
│         │   │                          │               │        │
│         │   │ ┌────────────────────┐   │               │        │
│         │   │ │ 🔒 Unlock Dashboard│   │               │        │
│         │   │ └────────────────────┘   │               │        │
│         │   │                          │               │        │
│         │   │ Don't have account?      │               │        │
│         │   │ [Create one] [Forgot Pw]│               │        │
│         │   │                          │               │        │
│         │   └──────────────────────────┘               │        │
│         │                                              │        │
│         │ ─────────────────────────────────────────   │        │
│         │  Demo: admin123  |  v1.0 • Production Ready │        │
│         │                                              │        │
│         └──────────────────────────────────────────────┘        │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Dashboard Header - Post Auth

### With User Menu
```
┌────────────────────────────────────────────────────────────────┐
│ [🔵 Logo] Airpoints | Master Dashboard     [Profile ▼] [☀️] │
│                                                                │
│ ┌─ Profile ─────────────────┐                                │
│ │ 👤 Your Profile           │                                │
│ │ ─────────────────────────  │                                │
│ │ Role: Admin               │                                │
│ │ Email: admin@airpoints... │                                │
│ │                           │                                │
│ │ ⚙️  Settings              │                                │
│ │ 🔐 Change Password        │                                │
│ │ 📋 Account Details        │                                │
│ │ ─────────────────────────  │                                │
│ │ 🚪 Sign Out               │                                │
│ └─────────────────────────┘                                  │
│                                                                │
└────────────────────────────────────────────────────────────────┘
```

---

## Dashboard Tabs - Role-Based Visibility

### Admin View
```
┌────────────────────────────────────────────────────────────────┐
│ [Logo] Airpoints         Dashboard  │  Test Panel  │  [Menu] │
├────────────────────────────────────────────────────────────────┤
│                        Master Dashboard                         │
│                                                                 │
│ ┌──────────┬──────────┬──────────┬──────────┬──────────┐       │
│ │ Overview │ Users    │ Admin    │ Config   │ Logs     │       │
│ └──────────┴──────────┴──────────┴──────────┴──────────┘       │
│                                                                 │
│ ┌─ Overview ────────────────────────────────────────────────┐  │
│ │ Total Users: 5,234     │  Total Balance: 234,500 AP      │  │
│ │ New Users (24h): 123   │  Total Earned (24h): 45,200 AP  │  │
│ │                                                             │  │
│ │ Tier Distribution: Gold 45% | Silver 35% | Bronze 20%     │  │
│ └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│ ┌─ Users (Search & Filter) ─────────────────────────────────┐  │
│ │ [Search wallet...] [Filter by tier]                       │  │
│ │                                                             │  │
│ │ Wallet              Balance  Tier    Last Activity        │  │
│ │ 0x234...8a1f       12,500  Gold    2 hours ago [Edit]    │  │
│ │ 0x745...2d3e        8,900  Silver  1 day ago  [Edit]     │  │
│ │ 0x521...0c4b       45,000  Gold    Just now   [Edit]     │  │
│ │                                                             │  │
│ └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│ ┌─ Admin Panel ─────────────────────────────────────────────┐  │
│ │                                                             │  │
│ │ [Reset User] [Bulk Action] [System Config] [View Logs]    │  │
│ │                                                             │  │
│ │ Advanced Operations (Admin Only)                           │  │
│ │ • Audit user activity                                      │  │
│ │ • Manage role assignments                                  │  │
│ │ • View transaction logs                                    │  │
│ │ • Modify system parameters                                 │  │
│ │                                                             │  │
│ └─────────────────────────────────────────────────────────┘  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

### Partner View
```
┌────────────────────────────────────────────────────────────────┐
│ [Logo] Airpoints         Dashboard  │  [Menu]                 │
├────────────────────────────────────────────────────────────────┤
│                     Partner Dashboard                           │
│                                                                 │
│ ┌──────────┬──────────┬──────────┐                             │
│ │ Overview │ My Users │ Earnings │                             │
│ └──────────┴──────────┴──────────┘                             │
│                                                                 │
│ ┌─ Overview ────────────────────────────────────────────────┐  │
│ │ Brand: Flipper Gaming                                      │  │
│ │                                                             │  │
│ │ Your Users: 1,234  │  Total Points Earned: 456,000 AP     │  │
│ │ Avg Balance: 370   │  Users Active (7d): 87%              │  │
│ └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│ ┌─ My Users ───────────────────────────────────────────────┐  │
│ │ [Search] [Filter by tier]                                │  │
│ │                                                             │  │
│ │ Wallet              Balance  Tier    Last Activity        │  │
│ │ 0x234...8a1f         2,500  Gold    2 hours ago          │  │
│ │ 0x745...2d3e         1,900  Silver  1 day ago           │  │
│ │ 0x521...0c4b         5,000  Gold    Just now            │  │
│ │                                                             │  │
│ └─────────────────────────────────────────────────────────┘  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

### User View
```
┌────────────────────────────────────────────────────────────────┐
│ [Logo] Airpoints         Dashboard  │  [Menu]                 │
├────────────────────────────────────────────────────────────────┤
│                      My Airpoints                               │
│                                                                 │
│ ┌──────────┬──────────┬──────────┐                             │
│ │ Balance  │ History  │ Redeem   │                             │
│ └──────────┴──────────┴──────────┘                             │
│                                                                 │
│ ┌─ Balance ─────────────────────────────────────────────────┐  │
│ │                                                             │  │
│ │ Your Current Balance                                        │  │
│ │ ╔═══════════════════════════════════════════════════╗      │  │
│ │ ║                  12,500 AP                        ║      │  │
│ │ ║                                                   ║      │  │
│ │ ║  Tier: Gold ⭐  |  Lifetime Earned: 45,000 AP   ║      │  │
│ │ ║  Last Earned: 2 hours ago                        ║      │  │
│ │ ╚═══════════════════════════════════════════════════╝      │  │
│ │                                                             │  │
│ │ Per-App Breakdown                                           │  │
│ │ ├─ Atlas Gaming: 3,200 AP                                  │  │
│ │ ├─ Flipper: 5,100 AP                                       │  │
│ │ ├─ Treezures: 2,800 AP                                     │  │
│ │ └─ Other Apps: 1,400 AP                                    │  │
│ │                                                             │  │
│ └─────────────────────────────────────────────────────────┘  │
│                                                                 │
│ ┌─ Quick Actions ───────────────────────────────────────────┐  │
│ │ [Earn Points] [Redeem Points] [View History]             │  │
│ └─────────────────────────────────────────────────────────┘  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

---

## Modal Designs

### Redeem Points Modal
```
╔═════════════════════════════════════════╗
║ 💎 Redeem Your Airpoints              ║
║ ═════════════════════════════════════ ║
║                                         ║
║ Current Balance: 12,500 AP            ║
║                                         ║
║ Amount to Redeem:                      ║
║ ┌────────────────────────────────────┐ ║
║ │ 1,000                            │ ║
║ └────────────────────────────────────┘ ║
║                                         ║
║ You will receive: $50.00 USDC         ║
║ Fee: 0 AP                              ║
║                                         ║
║ Redemption will be processed within   ║
║ 24 hours to your wallet.              ║
║                                         ║
║ Sliders:                                ║
║ [━━━━━━━━━━━━━━━━━━━━] 8,000/12,500  ║
║                                         ║
║ ┌──────────────────┬──────────────────┐ ║
║ │ ✕ Cancel         │ ✓ Redeem Now   │ ║
║ └──────────────────┴──────────────────┘ ║
║                                         ║
╚═════════════════════════════════════════╝
```

### Role Assignment Modal (Admin Only)
```
╔═════════════════════════════════════════╗
║ 🔐 Assign Role to User                ║
║ ═════════════════════════════════════ ║
║                                         ║
║ User: alice@example.com               ║
║ Wallet: 0x234...8a1f                  ║
║                                         ║
║ Current Role: User                     ║
║ New Role: (select)                     ║
║ ┌────────────────────────────────────┐ ║
║ │ ▼ Select Role...                  │ ║
║ │ • Admin (Full Access)             │ ║
║ │ • Partner (Brand-Scoped)          │ ║
║ │ • User (Self-Service)             │ ║
║ └────────────────────────────────────┘ ║
║                                         ║
║ Partner ID (if Partner): [__________]  ║
║                                         ║
║ Notes: ┌────────────────────────────┐ ║
║        │ Promote to partner admin  │ ║
║        └────────────────────────────┘ ║
║                                         ║
║ ┌──────────────────┬──────────────────┐ ║
║ │ ✕ Cancel         │ ✓ Assign        │ ║
║ └──────────────────┴──────────────────┘ ║
║                                         ║
╚═════════════════════════════════════════╝
```

---

## Component State Transitions

### Authentication State Machine
```
                    ┌──────────┐
                    │ Loading  │
                    └──┬──┬────┘
                       │  │
                    ✓  │  │  ✗
                       ▼  ▼
                  ┌──────────────┐
                  │ Unauthenticated
                  │ (Show Login)
                  └─────┬────────┘
                        │ login()
                        ▼
                  ┌──────────────┐
                  │ Authenticating
                  │ (Loading...)
                  └─────┬────────┘
                        │
                    ✓   │   ✗
                        ▼
                  ┌──────────────────┐
                  │ Authenticated    │
                  │ Role Loaded      │
                  │ Show Dashboard   │
                  └─────┬────────────┘
                        │ logout()
                        ▼
                  ┌──────────────┐
                  │ Unauthenticated
                  └──────────────┘
```

---

## Responsive Breakpoints

### Mobile-First Approach
```
Mobile (320px - 767px)
- Single column layout
- Stacked cards
- Hamburger menu
- Bottom navigation for main nav

Tablet (768px - 1023px)
- Two column layout
- Side cards
- Top navigation visible
- Expanded sidebar

Desktop (1024px+)
- Three column layout possible
- All features visible
- Full sidebar always visible
- Optimized spacing

Layout Principles:
- All components stack vertically on mobile
- Primary CTA buttons full-width on mobile
- Secondary actions in compact menus
- Text size minimum 16px on mobile
- Touch targets minimum 44x44px
```

---

## Accessibility Features

### Keyboard Navigation
- Tab through all interactive elements in logical order
- Enter/Space to activate buttons
- Escape to close modals
- Arrow keys for select dropdowns

### Screen Reader Support
- All images have alt text
- Form labels associated with inputs
- ARIA roles for custom components
- Live regions for dynamic updates

### Color Contrast
- Text: 4.5:1 ratio (WCAG AA)
- Interactive elements: 3:1 ratio
- No information conveyed by color alone

### Focus Management
- Focus indicator visible on all interactive elements
- Focus trap in modals
- Focus returned to trigger after modal close

---

**Design Status:** Ready for Development  
**Last Updated:** February 9, 2026  
**Version:** 1.0
