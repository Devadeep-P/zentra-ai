---
name: Terracotta & Ink Merchant
colors:
  surface: '#fbf8fc'
  surface-dim: '#dcd9dd'
  surface-bright: '#fbf8fc'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f6f2f7'
  surface-container: '#f0edf1'
  surface-container-high: '#eae7eb'
  surface-container-highest: '#e4e1e6'
  on-surface: '#1b1b1e'
  on-surface-variant: '#5a413a'
  inverse-surface: '#303033'
  inverse-on-surface: '#f3f0f4'
  outline: '#8f7068'
  outline-variant: '#e3beb5'
  surface-tint: '#b12d00'
  primary: '#ad2c00'
  on-primary: '#ffffff'
  primary-container: '#d34011'
  on-primary-container: '#fffbff'
  inverse-primary: '#ffb5a0'
  secondary: '#75584d'
  on-secondary: '#ffffff'
  secondary-container: '#fed7ca'
  on-secondary-container: '#795c51'
  tertiary: '#795347'
  on-tertiary: '#ffffff'
  tertiary-container: '#946b5e'
  on-tertiary-container: '#fffbff'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#ffdbd1'
  primary-fixed-dim: '#ffb5a0'
  on-primary-fixed: '#3b0900'
  on-primary-fixed-variant: '#872000'
  secondary-fixed: '#ffdbce'
  secondary-fixed-dim: '#e4beb2'
  on-secondary-fixed: '#2b160f'
  on-secondary-fixed-variant: '#5b4137'
  tertiary-fixed: '#ffdbd0'
  tertiary-fixed-dim: '#edbbac'
  on-tertiary-fixed: '#2f140b'
  on-tertiary-fixed-variant: '#613e33'
  background: '#fbf8fc'
  on-background: '#1b1b1e'
  surface-variant: '#e4e1e6'
typography:
  headline-xl:
    fontFamily: Space Grotesk
    fontSize: 36px
    fontWeight: '600'
    lineHeight: 44px
    letterSpacing: -0.03em
  headline-xl-mobile:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Space Grotesk
    fontSize: 28px
    fontWeight: '500'
    lineHeight: 36px
    letterSpacing: -0.02em
  headline-lg-mobile:
    fontFamily: Space Grotesk
    fontSize: 22px
    fontWeight: '500'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Space Grotesk
    fontSize: 18px
    fontWeight: '500'
    lineHeight: 24px
    letterSpacing: -0.01em
  body-lg:
    fontFamily: Hanken Grotesk
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
    letterSpacing: 0em
  body-md:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
    letterSpacing: 0em
  body-sm:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Hanken Grotesk
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 18px
    letterSpacing: 0.02em
  label-md:
    fontFamily: Hanken Grotesk
    fontSize: 12px
    fontWeight: '600'
    lineHeight: 16px
    letterSpacing: 0.03em
  label-sm:
    fontFamily: Hanken Grotesk
    fontSize: 10px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.05em
rounded:
  sm: 0.125rem
  DEFAULT: 0.25rem
  md: 0.375rem
  lg: 0.5rem
  xl: 0.75rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-sm: 0.75rem
  margin: 1.25rem
  margin-sm: 1rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2.25rem
---

## Brand & Style

This design system is tailored for modern small shopkeepers, boutique artisans, and independent merchants managing their day-to-day operations through ambient AI intelligence. The visual identity bridges artisanal warmth with high-precision operational clarity. 

The aesthetic is grounded in **Refined Editorial Minimalism**:
- Crisp, unyielding flat surfaces with zero blur, zero glassmorphism, and strictly **no gradients**.
- A curated editorial balance that treats operational metrics and inventory lists like a high-end trade catalog or architecture monograph.
- High-contrast typography paired with generous, deliberate whitespace to alleviate cognitive fatigue during frantic retail hours.
- Tactile, deliberate color blocking using warm terracotta, burnt sienna, and bone-white porcelain flats.

## Colors

The palette relies entirely on pure solid swatches. Under no circumstances should linear, radial, or angular gradients be introduced.

- **Primary (`#D84315` - Deep Burnt Amber / Terracotta)**: Reserved for primary intentional actions, core operational triggers, active tab states, and key metric emphasis.
- **Secondary (`#8D6E63` - Muted Clay)**: Supporting analytical elements, subtle secondary icon states, and secondary status indicators.
- **Tertiary (`#FFCCBC` - Bisque Tint)**: High-contrast alert badges, soft highlight backgrounds, and subtle tint chips.
- **Neutral Dark (`#18181B` - Deep Ink Charcoal)**: Primary text, high-emphasis icons, and structural divider elements.
- **Surface Canvas (`#FAFAF7` - Warm Alabaster/Bone)**: Base canvas background that softens harsh screen brightness on retail floors.
- **Surface Container (`#F5F4F0` - Muted Porcelain)**: Flat card containers, sheet drawers, and interactive input backings.
- **Border / Hairline (`#EAE5DE` - Raw Linen)**: Crisp, 1px solid dividers, outline borders, and structure lines.

## Typography

The typography couples the architectural, structured geometric authority of **Space Grotesk** for numerical insights, operational headlines, and merchant dashboards with the ultra-legible, modern neutrality of **Hanken Grotesk** for long-form inventory notes, automated agent insights, and metadata.

- Large metric numbers and currency values must always render in **Space Grotesk** with tight tracking (`-0.02em` to `-0.03em`) to mimic boutique receipt typography.
- Tabular figures (`font-variant-numeric: tabular-nums`) must be enforced across all ledger and monetary figures.
- Micro labels and badges leverage uppercase treatment with expanded tracking (`0.05em`) in **Hanken Grotesk Bold** to preserve readability at small mobile scales.

## Layout & Spacing

Designed primarily for single-thumb and handheld mobile navigation at the point of sale.

- **Grid Architecture**: Mobile layouts adhere to a 4-column layout model with `1rem` (16px) gutters and `1.25rem` (20px) outer edge margins, expanding to an 8-column layout on compact tablet terminals.
- **Rhythm**: Spacing relies strictly on an 8pt base grid (with a 4pt sub-unit for tight badge and label padding).
- **Touch Targets**: Minimum interactive tap target areas are strictly 48x48px, padded internally using `space-sm` or `space-md` while keeping visual bounds slim and elegant.
- **Comfortable Whitespace**: Modules and AI-generated insights are separated by `space-xl` to let dense retail data breathe.

## Elevation & Depth

This system intentionally eliminates cast shadows, drop blurs, and volumetric trickery in favor of an **Architectural Tonal Planar** structure:

1. **Flat Tonal Hierarchy**:
   - **Ground Layer**: Base canvas `#FAFAF7`.
   - **Primary Surface**: Flat `#FFFFFF` or `#F5F4F0` blocks for active workspace cards and AI message groupings.
   - **Interactive / Overlay Layer**: Solid `#FFFFFF` sheets docked to the screen bottom, resting on flat `#18181B` scrim overlays with 24% fixed opacity (pure alpha flat, never blurred).

2. **Low-Contrast Outlines ("Ghost Borders")**:
   - Depth is articulated exclusively through crisp, 1px solid hairline borders in `#EAE5DE`.
   - Selected or focused states do not gain elevation; they gain a crisp 1.5px border of `#D84315` or an inverted solid `#18181B` fill.

3. **Zero Shadow Policy**:
   - `box-shadow: none` is globally enforced across modals, cards, popovers, and sticky footers.

## Shapes

The shape system adopts a **Soft Architectural** geometry (`roundedness: 1`):
- Standard cards, sheet surfaces, and containers utilize `0.25rem` (4px) or `0.5rem` (8px via `rounded-lg`) corner radii, preserving an editorial, paper-like tactile feel.
- Inputs, primary touch buttons, and segment tabs use a uniform `0.25rem` (4px) radius.
- Small indicator badges, tag chips, and count markers use fully squared or minimal `0.25rem` corners to avoid generic pill-shaped consumer tropes, reinforcing an intentional merchant ledger aesthetic.

## Components

### Buttons
- **Primary**: Solid burnt orange `#D84315` fill, `#FAFAF7` text, no border, 0.25rem radius, 48px height. Active state shifts to a solid deeper clay `#BF360C`.
- **Secondary / Outline**: Solid `#FAFAF7` background with a crisp 1px solid `#18181B` border, `#18181B` text.
- **Tertiary / Ghost**: Transparent fill, `#D84315` text, 0 padding horizontal for inline table/ledger triggers.

### Cards & Ledger Tiles
- Clean `#FFFFFF` or `#F5F4F0` solid surfaces framed with a 1px solid `#EAE5DE` perimeter.
- Zero shadow. Generous internal padding using `space-md` (16px) or `space-lg` (24px).
- Header sections inside cards are delineated by a 1px solid horizontal border in `#EAE5DE`.

### Input Fields
- Flat `#FFFFFF` background with a 1px solid `#EAE5DE` perimeter; shifts to a 1.5px solid `#D84315` on focus.
- Placeholder text in `#8D6E63` at 40% opacity. Text entry set in `body-md` Space Grotesk for crisp legibility.
- Helper and validation states use solid `#D84315` for errors and `#18181B` for operational hints.

### Badges & Chips
- **Status Badges**: Solid `#FFCCBC` (soft terracotta tint) fill with `#D84315` solid text. Never use translucent blurs or gradients.
- **Filter Chips**: Unselected states use flat `#F5F4F0` with a 1px solid `#EAE5DE` border. Selected states invert to solid `#18181B` background with `#FAFAF7` text.

### Selection Controls (Checkboxes & Radios)
- **Checkboxes**: Crisp 18x18px square with 2px radius. Unchecked has a 1.5px solid border in `#8D6E63`. Checked has a solid `#D84315` fill with a sharp white checkmark.
- **Radio Buttons**: 18x18px circular outline with a solid `#D84315` concentric flat circle dot when active.

### Lists & Ledger Rows
- Edge-to-edge list rows separated by 1px solid `#EAE5DE` hairline dividers.
- Active tap states produce a solid, instant tint of `#F5F4F0` without transitions.

### AI Copilot & Merchant Agent Insights
- Banners and suggestions are encapsulated in solid `#F5F4F0` tiles with a left accent border: 3px solid `#D84315`.
- Monospaced metadata or confidence stamps are set using `label-sm` in bold charcoal `#18181B`.