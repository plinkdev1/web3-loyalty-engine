# Airpoints Brand Guidelines

## Logo & Visual Identity

### Primary Logo
- **File**: Airpoints logo (vertical bars design)
- **Colors**: White, Black, Gray on Blue background
- **Usage**: Primary branding element throughout dashboard
- **Style**: Modern, minimalist, geometric

### Logo Application

#### Admin Gate (Login Modal)
- **Size**: 120x120px
- **Container**: 32x32rem (128px) rounded-3xl
- **Background**: Gradient from blue-400 to blue-600
- **Position**: Center-top of modal
- **Shadow**: Shadow-lg for depth
- **Effects**: Soft edges with rounded corners

#### Dashboard Header
- **Size**: 40x40px (12x12rem)
- **Container**: 12x12rem rounded-2xl
- **Background**: Gradient from blue-400 to blue-600
- **Position**: Center-top of header (flexbox centered)
- **Shadow**: Subtle, integrated with header

### Color Scheme

**Primary Colors**
- Blue-600: Main accent (#2563eb)
- Blue-400: Light accent (#60a5fa)
- Blue-50 to Blue-100: Light backgrounds
- Slate-900 to Slate-800: Dark backgrounds

**Gradients**
- Logo Container: `from-blue-400 to-blue-600`
- Text (Light Mode): `from-blue-600 to-blue-400`
- Text (Dark Mode): `from-blue-400 to-blue-300`

### Typography

**Font Family**: Geist (Sans-serif)

**Usage**:
- Logo Text "Airpoints": 24px bold with gradient text
- Subtitle "Master Dashboard": 12px font-medium uppercase tracking-widest
- Secondary Text: 12px muted-foreground

### Design System Integration

#### Soft Edges
- **Radius**: `rounded-xl` (12px) for inputs, buttons
- **Radius**: `rounded-2xl` (16px) for logo containers
- **Radius**: `rounded-3xl` (24px) for large feature elements

#### Spacing
- **Modal Logo Gap**: 32px (mb-8)
- **Header Logo Gap**: 16px (gap-4)
- **Padding**: 32px (p-8) for modal cards

#### Effects
- **Backdrop**: `backdrop-blur-sm`
- **Borders**: `border-primary/20` for subtle styling
- **Shadows**: `shadow-lg` for modal, integrated header

## Component Locations

### Admin Gate (Login Screen)
**File**: `/components/admin-gate.tsx`

```
┌─────────────────────────────────────────┐
│                                         │
│         [Airpoints Logo Container]      │
│              120x120px                  │
│        (rounded-3xl, gradient bg)       │
│                                         │
│           AIRPOINTS (Text)              │
│        Master Dashboard (Subtitle)      │
│                                         │
│  ────────────────────────────────────  │
│                                         │
│       Admin Access Required             │
│                                         │
│     [Password Input Field]              │
│     [Unlock Dashboard Button]           │
│                                         │
│  Demo password: admin123                │
│  v1.0 • Production Ready                │
│                                         │
└─────────────────────────────────────────┘
```

### Dashboard Header
**File**: `/components/header.tsx`

```
┌──────────────────────────────────────────────┐
│  [Logo] Airpoints      [Theme Toggle Button] │
│         Master Dashboard                      │
└──────────────────────────────────────────────┘
```

## Implementation Details

### Logo Container Styling
```css
/* Admin Gate */
.logo-container {
  position: relative;
  width: 8rem;      /* 128px */
  height: 8rem;
  border-radius: 1.5rem;  /* rounded-3xl */
  overflow: hidden;
  background: linear-gradient(to bottom right, #60a5fa, #2563eb);
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 10px 15px -3px rgba(0, 0, 0, 0.1);
}

/* Header */
.header-logo {
  position: relative;
  width: 3rem;      /* 48px */
  height: 3rem;
  border-radius: 1rem;  /* rounded-2xl */
  overflow: hidden;
  background: linear-gradient(to bottom right, #60a5fa, #2563eb);
  display: flex;
  align-items: center;
  justify-content: center;
}
```

### Text Gradient
```css
.airpoints-text {
  background: linear-gradient(to right, #2563eb, #60a5fa);
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}

/* Dark Mode */
.dark .airpoints-text {
  background: linear-gradient(to right, #60a5fa, #93c5fd);
}
```

## Cohesive Design Principles

1. **Soft Edges**: All interactive elements use rounded corners (12-24px radius)
2. **Gradient Accents**: Blue gradients throughout for consistency
3. **Subtle Depth**: Shadow-lg on major containers, shadow-md on secondary
4. **Color Harmony**: Blue-centric palette with dark/light theme support
5. **Spacing**: Consistent 16px or 32px gaps between major sections
6. **Typography**: Single font family (Geist) for clean, modern look

## Brand Values
- **Modern**: Geometric, minimalist logo
- **Professional**: Clean layout, cohesive design
- **Trustworthy**: Consistent branding throughout
- **Accessible**: Clear typography, good contrast ratios

## Future Expansion
- Favicon using logo
- Social media profile images
- Email templates with logo
- Mobile app launch screen with logo
- Team documentation header

---

**Last Updated**: February 2026
**Version**: 1.0
**Status**: Production Ready
