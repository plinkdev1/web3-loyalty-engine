# Airpoints Logo - Brand Symbol

## Logo Overview

**Name**: Airpoints Master Logo
**Style**: Modern Minimalist Geometric
**Primary Use**: Dashboard branding, modals, headers, marketing

## Visual Description

The Airpoints logo consists of 5 vertical bars with varying heights and colors:
- **Left Bar 1**: Black (small)
- **Bar 2**: White (tall)
- **Center Bar 3**: Black (medium)
- **Bar 4**: Gray (tall)
- **Right Bar 5**: White (small)

**Background**: Bright Blue (RGB: 51, 118, 255 / Hex: #3376FF)

**Text**: "AIRPOINTS" in white, centered below the bars

**Concept**: Visual representation of sound/frequency waves, symbolizing connection, communication, and rewards flowing through the platform.

## Brand Symbolism

- **Vertical Bars**: Data flow, transactions, upward momentum
- **Mixed Colors**: Diversity of applications (slave apps)
- **Blue Background**: Trust, stability, technology
- **Modern Style**: Forward-thinking, innovative platform

## Implementation in Dashboard

### Admin Gate (Login Modal)
```
┌──────────────────────────────────┐
│                                  │
│   ╔════════════════════════════╗ │
│   ║  [Logo Container]          ║ │
│   ║  - Size: 128x128px         ║ │
│   ║  - Rounded: rounded-3xl    ║ │
│   ║  - BG: blue-gradient       ║ │
│   ║  - Logo: centered          ║ │
│   ║  - Shadow: lg              ║ │
│   ╚════════════════════════════╝ │
│                                  │
│   AIRPOINTS (gradient text)      │
│   Master Dashboard (uppercase)   │
│                                  │
│   ─────────────────────────────  │
│                                  │
│   Admin Access Required          │
│   [Password Input]               │
│   [Unlock Button]                │
│                                  │
└──────────────────────────────────┘
```

### Dashboard Header
```
┌─────────────────────────────────────────────┐
│  [Logo]                  [Theme Toggle]     │
│   Airpoints              Button              │
│   Master Dashboard                          │
└─────────────────────────────────────────────┘
```

## Color Specifications

### Logo Container
- **Gradient**: from-blue-400 (60a5fa) to-blue-600 (2563eb)
- **Direction**: Bottom-right (to-br)
- **Opacity**: 100% (opaque)

### Logo Container Border Radius
- **Admin Gate**: 24px (rounded-3xl)
- **Header**: 16px (rounded-2xl)

### Text Colors (Gradient)
- **Light Mode**: from-blue-600 to-blue-400
- **Dark Mode**: from-blue-400 to-blue-300

## Technical Implementation

### Image Integration
```typescript
<Image
  src="/images/screenshot-202026-02-09-20175304.png"
  alt="Airpoints Logo"
  width={120}  // Admin Gate
  height={120}
  className="object-contain"
  priority  // Load above fold
/>
```

### Container Styling
```jsx
// Admin Gate
<div className="w-32 h-32 rounded-3xl overflow-hidden bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center shadow-lg">
  {/* Logo Image */}
</div>

// Header
<div className="relative w-12 h-12 rounded-2xl overflow-hidden bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0">
  {/* Logo Image */}
</div>
```

## Usage Guidelines

### Sizes
- **Large** (Admin Gate): 120x120px image in 128x128px container
- **Medium** (Header): 40x40px image in 48x48px container
- **Small** (Favicon): 32x32px (future)

### Spacing
- **Around Logo** (Admin Gate): 32px (mb-8)
- **Around Logo** (Header): 16px (gap-4)

### Backgrounds
- **Always** use one of the brand gradient backgrounds
- **Never** use plain white or transparent backgrounds
- **Always** maintain the 24px shadow on large containers

### Theme Support
- **Dark Mode**: Gradients shift lighter for visibility
- **Light Mode**: Gradients remain primary
- **Auto-detection**: Uses next-themes for automatic switching

## Variations

### Future Variations (Not Yet Implemented)
1. **Logo Only** (symbol without text) - for favicon
2. **Horizontal** (bars arranged horizontally) - for wide headers
3. **Monochrome** (black/white only) - for print
4. **Animated** (bars flowing) - for loading states

## Brand Consistency Checklist

- ✅ Logo displayed prominently on login
- ✅ Logo displayed in header center-top
- ✅ Consistent gradient colors throughout
- ✅ Soft edges (rounded corners) applied
- ✅ Professional shadow effects
- ✅ Dark/light theme support
- ✅ Responsive sizing across devices
- ✅ Image optimization with Next.js
- ✅ Accessibility features (alt text)
- ✅ No hardcoded colors (uses Tailwind classes)

## Design Principles Applied

1. **Cohesion**: Logo color palette matches throughout
2. **Hierarchy**: Logo largest in modal, smaller in header
3. **Consistency**: Soft edges and gradients unified
4. **Accessibility**: High contrast ratios maintained
5. **Responsiveness**: Logo adapts to screen size
6. **Performance**: Image optimized with Next.js priority loading

## Brand Asset Locations

| Location | File | Size | Container |
|----------|------|------|-----------|
| Admin Gate | `/components/admin-gate.tsx` | 120x120 | 128x128 rounded-3xl |
| Header | `/components/header.tsx` | 40x40 | 48x48 rounded-2xl |
| Documentation | `/docs/BRANDING_GUIDE.md` | - | Reference guide |
| Summary | `BRANDING_IMPLEMENTATION.md` | - | Implementation details |

---

**Logo Asset**: Airpoints (geometric bars + text)
**Source**: Brand guidelines provided
**Integrated**: ✅ Complete
**Status**: Production Ready
**Theme Support**: ✅ Light & Dark Modes
**Responsive**: ✅ Mobile to Desktop
