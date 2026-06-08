# Airpoints Brand Assets Registry

## Primary Logo Asset

**Asset Name**: Airpoints Master Logo
**Format**: PNG with transparent background
**Source URL**: `/images/screenshot-202026-02-09-20175304.jpg

## Logo Specifications

### Visual Characteristics
- **Style**: Modern Minimalist Geometric
- **Elements**: 5 vertical bars + text "AIRPOINTS"
- **Bar Colors**: Black, White, Gray, White, Gray (left to right)
- **Background**: Bright blue (#3376FF approximately)
- **Text**: White "AIRPOINTS" centered below bars

### Meaning & Symbolism
- **Vertical Bars**: Represent sound/frequency waves, data flow, upward momentum
- **Multiple Colors**: Symbolize diversity of slave applications
- **Blue Background**: Trust, stability, technology
- **Modern Style**: Forward-thinking, innovative platform

## Implementation Locations

### Location 1: Admin Gate (Login Modal)
**Component File**: `/components/admin-gate.tsx`

**Display Properties**:
- **Container Size**: 128x128px (w-32 h-32)
- **Image Size**: 120x120px (width={120} height={120})
- **Container Styling**:
  - `rounded-3xl` (24px border radius)
  - `bg-gradient-to-br from-blue-400 to-blue-600`
  - `flex items-center justify-center`
  - `shadow-lg`
- **Position**: Center-top of modal (mb-8)
- **Overflow**: Hidden (overflow-hidden)

**Usage Context**:
- First impression for users
- Authentication page branding
- Conveys professionalism and trust

**Code Reference**:
```jsx
<div className="relative w-32 h-32 rounded-3xl overflow-hidden bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center shadow-lg">
  <Image
    src="https://..."
    alt="Airpoints Logo"
    width={120}
    height={120}
    className="object-contain"
    priority
  />
</div>
```

### Location 2: Dashboard Header
**Component File**: `/components/header.tsx`

**Display Properties**:
- **Container Size**: 48x48px (w-12 h-12)
- **Image Size**: 40x40px (width={40} height={40})
- **Container Styling**:
  - `rounded-2xl` (16px border radius)
  - `bg-gradient-to-br from-blue-400 to-blue-600`
  - `flex items-center justify-center`
  - `flex-shrink-0`
- **Position**: Header center-left (within centered flex container)
- **Gap**: 16px from adjacent text (gap-4)

**Usage Context**:
- Consistent branding throughout dashboard
- Visual anchor in header
- Reinforces brand identity

**Code Reference**:
```jsx
<div className="relative w-12 h-12 rounded-2xl overflow-hidden bg-gradient-to-br from-blue-400 to-blue-600 flex items-center justify-center flex-shrink-0">
  <Image
    src="https://..."
    alt="Airpoints Logo"
    width={40}
    height={40}
    className="object-contain"
    priority
  />
</div>
```

## Color Specifications

### Logo Container Gradient
- **Direction**: `to-br` (top-left to bottom-right)
- **Start Color**: `from-blue-400` (#60a5fa)
- **End Color**: `to-blue-600` (#2563eb)

### Brand Text Gradients
- **Light Mode**: `from-blue-600 to-blue-400`
- **Dark Mode**: `from-blue-400 to-blue-300`

## Design System Integration

### Tailwind Classes Used
```
# Border Radius
rounded-3xl (24px) - Admin gate logo container
rounded-2xl (16px) - Header logo container
rounded-xl (12px) - Form elements

# Colors
from-blue-400 - Gradient light
to-blue-600 - Gradient dark
blue-600 - Primary text
blue-400 - Secondary text

# Spacing
w-32 h-32 (128px) - Admin gate container
w-12 h-12 (48px) - Header container
gap-4 - Logo to text spacing
mb-8 - Logo to content spacing

# Effects
shadow-lg - Logo container shadow
overflow-hidden - Rounded container
flex items-center justify-center - Logo centering
```

## Image Optimization

### Next.js Image Configuration
- **Component**: `next/image`
- **Priority**: `true` (above-fold loading)
- **Object Fit**: `contain` (preserves aspect ratio)
- **Alt Text**: "Airpoints Logo"
- **Sizes**: Responsive sizes configured

### Performance Benefits
- Lazy loading (except priority)
- Automatic WebP conversion
- Responsive image scaling
- Format optimization

## Responsive Behavior

### Mobile (< 768px)
- Admin gate: Logo remains 128x128px (large, centered)
- Header: Logo remains 48x48px (compact)
- Full width modal with proper padding
- Touch-friendly sizing

### Tablet (768px - 1024px)
- Admin gate: Proportionally scaled with container
- Header: Fixed size, responsive padding
- Optimal spacing maintained

### Desktop (> 1024px)
- Admin gate: Full 128x128px display
- Header: Fixed 48x48px in centered layout
- Premium appearance on large screens

## Theme Support

### Dark Mode
- Logo container: Same gradient (translates to darker palette)
- Text gradients: `from-blue-400 to-blue-300` (lighter)
- Background: Dark slate (slate-900)
- Auto-applied via `next-themes`

### Light Mode
- Logo container: Same gradient (translates to lighter palette)
- Text gradients: `from-blue-600 to-blue-400` (darker)
- Background: Light blue (blue-50)
- Auto-applied via `next-themes`

## Asset Variations (Future)

### Favicon (32x32px)
- Logo symbol only, no text
- For browser tab display
- Implementation: Add to `public/favicon.ico`

### Horizontal Logo (for wide headers)
- Bars arranged horizontally
- "AIRPOINTS" text on right
- For social media profiles

### Monochrome (black/white only)
- For print materials
- For official documents
- Accessibility alternative

### Animated
- Bars flowing/pulsing animation
- For loading states
- For interactive features

## Brand Asset Checklist

✅ **Primary Logo**: Integrated in 2 locations
✅ **Color Palette**: Blue-centric, gradient-based
✅ **Soft Edges**: Rounded corners applied consistently
✅ **Theme Support**: Light and dark modes working
✅ **Responsive**: Adapts to all screen sizes
✅ **Accessible**: Alt text, high contrast, semantic HTML
✅ **Optimized**: Next.js Image component used
✅ **Documentation**: Complete guidelines provided
✅ **Future-Ready**: Variations documented

## Usage Guidelines

### DO ✅
- Use logo with blue gradient background
- Maintain aspect ratio (square)
- Apply soft edges (rounded corners)
- Use in branded contexts
- Respect minimum sizing (32px)
- Use high-quality PNG format

### DON'T ❌
- Stretch or distort logo
- Remove gradient background
- Use plain white/transparent backgrounds
- Overlay other graphics on logo
- Use below 32px without upscaling
- Modify colors without documentation

## Maintenance

### When to Update
- Brand refresh or redesign
- New color palette adoption
- Scale/resolution improvements
- New use cases discovered

### How to Update
1. Create new logo asset
2. Update source URL references
3. Update documentation
4. Test in all components
5. Deploy to production

## Brand Asset Inventory

| Asset | Location | Size | Format | Status |
|-------|----------|------|--------|--------|
| Primary Logo | Admin Gate | 120x120 | PNG | ✅ Active |
| Primary Logo | Header | 40x40 | PNG | ✅ Active |
| Logo Guide | `/docs/BRANDING_GUIDE.md` | - | MD | ✅ Complete |
| Logo Reference | `/docs/LOGO_REFERENCE.md` | - | MD | ✅ Complete |

---

## Quick Reference

**Logo URL**: `/images/screenshot-202026-02-09-20175304.jpg

**Admin Gate Display**: 120x120px in 128x128px blue-gradient container with rounded-3xl corners

**Header Display**: 40x40px in 48x48px blue-gradient container with rounded-2xl corners

**Gradient**: `from-blue-400 to-blue-600` (top-left to bottom-right)

**Status**: ✅ **Production Ready**

---

**Last Updated**: February 9, 2026
**Version**: 1.0
**Registry Status**: Complete
