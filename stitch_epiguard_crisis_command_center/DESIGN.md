---
name: EpiGuard Command
colors:
  surface: '#081425'
  surface-dim: '#081425'
  surface-bright: '#2f3a4c'
  surface-container-lowest: '#040e1f'
  surface-container-low: '#111c2d'
  surface-container: '#152031'
  surface-container-high: '#1f2a3c'
  surface-container-highest: '#2a3548'
  on-surface: '#d8e3fb'
  on-surface-variant: '#c3c6d7'
  inverse-surface: '#d8e3fb'
  inverse-on-surface: '#263143'
  outline: '#8d90a0'
  outline-variant: '#434655'
  surface-tint: '#b4c5ff'
  primary: '#b4c5ff'
  on-primary: '#002a78'
  primary-container: '#2563eb'
  on-primary-container: '#eeefff'
  inverse-primary: '#0053db'
  secondary: '#ffb3ad'
  on-secondary: '#68000a'
  secondary-container: '#a40217'
  on-secondary-container: '#ffaea8'
  tertiary: '#ffb95f'
  on-tertiary: '#472a00'
  tertiary-container: '#996100'
  on-tertiary-container: '#ffeedd'
  error: '#ffb4ab'
  on-error: '#690005'
  error-container: '#93000a'
  on-error-container: '#ffdad6'
  primary-fixed: '#dbe1ff'
  primary-fixed-dim: '#b4c5ff'
  on-primary-fixed: '#00174b'
  on-primary-fixed-variant: '#003ea8'
  secondary-fixed: '#ffdad7'
  secondary-fixed-dim: '#ffb3ad'
  on-secondary-fixed: '#410004'
  on-secondary-fixed-variant: '#930013'
  tertiary-fixed: '#ffddb8'
  tertiary-fixed-dim: '#ffb95f'
  on-tertiary-fixed: '#2a1700'
  on-tertiary-fixed-variant: '#653e00'
  background: '#081425'
  on-background: '#d8e3fb'
  surface-variant: '#2a3548'
typography:
  display-lg:
    fontFamily: Space Grotesk
    fontSize: 48px
    fontWeight: '700'
    lineHeight: 56px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 32px
    fontWeight: '600'
    lineHeight: 40px
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
  body-lg:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '400'
    lineHeight: 28px
  body-md:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  data-mono:
    fontFamily: JetBrains Mono
    fontSize: 14px
    fontWeight: '500'
    lineHeight: 20px
    letterSpacing: 0.02em
  label-caps:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.1em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 36px
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  base: 4px
  xs: 8px
  sm: 16px
  md: 24px
  lg: 40px
  xl: 64px
  gutter: 20px
  margin-mobile: 16px
  margin-desktop: 32px
---

## Brand & Style
The design system is engineered for high-stakes medical crisis management where speed of cognition is the primary metric for success. The brand personality is **authoritative, precise, and resilient**. It avoids the softness of consumer healthcare in favor of a "Dark Command Center" aesthetic—mirroring military avionics and tactical interfaces.

The visual style is a hybrid of **Modern Corporate** and **Technical Brutalism**. It utilizes high-density information displays, strictly organized layouts, and a utilitarian approach to ornamentation. The goal is to evoke an emotional response of "controlled urgency"—providing the operator with the calm confidence that the data is accurate and the tools are robust. All interfaces must be optimized for legibility in low-light environments and under high-stress conditions.

## Colors
The palette is built on a "Deep Navy" foundation to minimize eye strain and screen glare during long shifts. 
- **Primary (Electric Blue):** Used for active states, primary actions, and "Current Focus" indicators.
- **Critical Red / Warning Amber:** Reserved strictly for alerts and escalating medical crises. These must never be used decoratively.
- **Emerald Safe:** Indicates stable vitals or resolved protocols.
- **Neutrals:** Used for structural borders and secondary text to maintain hierarchy without cluttering the visual field.

## Typography
Typography is localized for **French**, ensuring that longer word lengths do not break the tactical grid.
- **Space Grotesk** (Headers): Provides a geometric, futuristic tone that remains legible at large scales.
- **Inter** (Body): Selected for its high x-height and exceptional readability in paragraphs and instructions.
- **JetBrains Mono** (Technical Data): Used for all numerical values, coordinates, timestamps, and medical dosages. The monospaced nature ensures that fluctuating values do not cause visual "jitter" on the dashboard.

## Layout & Spacing
The design system employs a **12-column rigid grid** for desktop and a **4-column grid** for mobile. 
- **Tactile Margins:** A minimum touch target area is enforced across the layout. 
- **Density:** While the aesthetic is "data-heavy," spacing between functional groups (e.g., Patient Vitals vs. Resource Mapping) is generous to prevent accidental input.
- **Breakpoints:** 
  - Mobile: < 600px (Single column, stacked controls).
  - Tablet: 600px - 1024px (2-column data dashboard).
  - Desktop: > 1024px (Full command center view with persistent sidebars).

## Elevation & Depth
Depth in this design system is achieved through **Tonal Layering** rather than shadows. 
- **Level 0 (Background):** #0A0E1A. The base "void."
- **Level 1 (Cards/Panels):** #0F1629. Slightly lifted, defined by a 0.5px solid border (#1E293B).
- **Level 2 (Popovers/Modals):** #161E35. Highest contrast, often accompanied by a 20% opacity primary color glow to indicate focus.

Shadows are avoided to maintain the "flat-panel display" aesthetic common in military hardware. When an element is "active," it should be indicated by a stroke color change (e.g., Electric Blue border) rather than a shadow cast.

## Shapes
The shape language is **Soft (0.25rem)**. This provides a subtle nod to modern hardware interfaces while maintaining the "hard-edged" professional look. 
- **Standard Radius:** 4px for inputs and small cards.
- **Large Radius:** 8px for main dashboard containers.
- **Sharp Elements:** Data dividers and progress bars remain at 0px radius to emphasize mathematical precision.

## Components
- **Buttons:** Minimum height of **52px** for all primary and secondary actions to accommodate gloved interaction. Labels are centered, Bold Inter, in uppercase for maximum impact.
- **Status Chips:** Small, monospaced text indicators with high-contrast backgrounds (e.g., Red for "CRITIQUE", Green for "STABLE").
- **Input Fields:** Dark backgrounds (#0A0E1A) with 0.5px borders. Focused states use a 1px Electric Blue border and a subtle internal glow.
- **Data Cards:** Every card must feature a `label-caps` header and a `data-mono` footer timestamp to track when data was last synced.
- **Tactical Lists:** High-density rows with 52px minimum vertical hit-areas. Use hairline dividers (#1E293B) between items.
- **Critical Action Slide:** For high-consequence actions (e.g., "DÉPLOYER L'UNITÉ"), use a "Slide to Confirm" component to prevent accidental taps.