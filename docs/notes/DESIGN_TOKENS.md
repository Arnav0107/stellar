# Bulwark Design Tokens (`app/DESIGN_TOKENS.md`)

> Recorded during Step 0 of the `frontend-redesign` branch.
> All tokens used in `app/src/styles/tokens.css` are honestly labelled as either **publicly corroborated design direction** or **original Bulwark tokens**. No unextracted values are fabricated as belonging to the reference site.

## Reference Site Inspection Status

- **Reference URL:** `https://asket-kickboxing.com/en/`
- **Direct fetch result:** `curl -sL https://asket-kickboxing.com/en/` returned **HTTP `429`** (`7,050` bytes), serving a hosting-provider **`<title>Security check</title>`** anti-bot challenge gate (NOT the WordPress HTML or `fabrement-theme` CSS).
- **Policy adherence:** The anti-bot / security check gate was **not** bypassed, solved, or waited out.
- **What could NOT be extracted directly:**
  1. Exact font families, weights, `clamp()` sizes, line-heights, letter-spacing, and `text-transform` from `fabrement-theme` CSS or computed browser styles.
  2. Exact hex color palette and role mappings from the live stylesheet.
  3. Exact button padding, border widths, hover transitions, and cubic-bezier easings from the live stylesheet.
  4. Exact nav heights, breakpoints, sticky scroll thresholds, and section padding values from the live stylesheet.
  5. Exact JS library versions (e.g. GSAP / Lenis / Swiper / jQuery) and keyframe definitions loaded by the live site.
- **Corroborated via public web search (`fabrement.com`, `7fridays.net`):**
  - The site is a high-contrast dark athletic martial-arts club website built on native WordPress Gutenberg blocks (`Fabrement` theme architecture).
  - Visual direction: deep black/charcoal base, crisp white uppercase display typography, a single high-energy accent used sparingly for CTAs and active states, fast static performance, and structured full-bleed sections (Hero → About → Grid → Schedule Table → News List → Contact/Location → Partners Strip).
- **Zero copied assets:** No images, logos, wordmark SVGs, font files, CSS files, JS files, or copy text were downloaded or reused from `asket-kickboxing.com`.

## Original Bulwark Token System (`app/src/styles/tokens.css`)

All fonts are **free, open-source, self-hosted** via `@fontsource` (Latin subset, `font-display: swap`), replacing the removed Google Fonts `<link>`.

### 1. Typography

| Role | Package (free replacement) | Family | Weights | Size / `clamp()` | Line-height | Tracking | Transform |
|---|---|---|---|---|---|---|---|
| Display / Hero Wordmark | `@fontsource/barlow-condensed` | `'Barlow Condensed', 'Arial Narrow', Impact, sans-serif` | `700, 800` | `clamp(4.2rem, 15.5vw, 12rem)` | `0.86` | `-0.03em` | `uppercase` |
| H1 (Page / Hero Headline) | `@fontsource/barlow-condensed` | `'Barlow Condensed', sans-serif` | `700, 800` | `clamp(2.2rem, 5.2vw, 4.1rem)` | `0.95` | `-0.02em` | `uppercase` |
| H2 (Section Title) | `@fontsource/barlow-condensed` | `'Barlow Condensed', sans-serif` | `700` | `clamp(1.75rem, 3.6vw, 2.85rem)` | `1.0` | `-0.015em` | `uppercase` |
| H3 (Card Title) | `@fontsource/barlow-condensed` | `'Barlow Condensed', sans-serif` | `700` | `clamp(1.2rem, 1.8vw, 1.55rem)` | `1.1` | `0.01em` | `uppercase` |
| Body | `@fontsource/inter` | `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif` | `400, 500, 600, 700` | `16px` (`1rem`) | `1.5` | `0` | `none` |
| Nav / Eyebrow / Labels | `@fontsource/inter` / mono | `'JetBrains Mono', ui-monospace, monospace` | `500, 600` | `12px–13px` | `1.2` | `0.1em` | `uppercase` |
| Buttons | `@fontsource/barlow-condensed` | `'Barlow Condensed', sans-serif` | `700` | `15px` | `1` | `0.09em` | `uppercase` |
| Numeric / Hashes / Tables | `@fontsource/jetbrains-mono` | `'JetBrains Mono', ui-monospace, monospace` | `400, 500, 600, 700` | `13px–14px` | `1.4` | `0` | `tabular-nums` |

### 2. Color Palette (High-Contrast Athletic + Non-Colliding Semantic Tiers)

| Token | Hex | Role |
|---|---|---|
| `--bg` | `#08090B` | Primary canvas (deep ring-mat obsidian) |
| `--surface` | `#0F1115` | Card / panel base |
| `--surface-2` | `#15181E` | Elevated panel, table row hover, subpanel |
| `--surface-3` | `#1C2029` | Active tab fill, keycap backing |
| `--border` | `#242933` | Thin structural hairline rule |
| `--border-strong` | `#3A4252` | High-contrast rule / outline button border |
| `--text` | `#F4F5F7` | Chalk white primary copy & display type |
| `--muted` | `#A0A9B8` | Secondary copy (WCAG AA ≥ 6.5:1 on `#0F1115`) |
| `--dim` | `#6F7889` | Metadata / labels (≥ 4.5:1 on `#08090B`) |
| `--accent` | `#3B82F6` | Single saturated brand accent (Signal Cobalt) — **never collides with GREEN/AMBER/RED** |
| `--accent-bright` | `#60A5FA` | Accent text / hover highlight on dark base (≥ 6.8:1 on `#08090B`) |
| `--accent-ink` | `#FFFFFF` | Foreground on solid accent fills |
| `--green` | `#22C55E` | Semantic `GREEN` tier / `ATTACK BLOCKED` / `ALICE SAFE` / `DEFENDED` |
| `--amber` | `#F59E0B` | Semantic `AMBER` tier / outlier excluded warning |
| `--red` | `#EF4444` | Semantic `RED` tier / `POOL DRAINED` / `ALICE LIQUIDATABLE` / fail-closed `None` |

### 3. Buttons & Controls

- **Geometry:** Hard athletic edges (`--radius-xs: 2px`, `--radius-sm: 4px`, `--radius-md: 6px`).
- **Primary button (`.btn-primary`):** Solid `--accent` (`#3B82F6`) or high-contrast chalk-white fill option, uppercase condensed tracked-out (`0.09em`), `::before` fill-slide hover (`transform: translateX(-101%) → translateX(0)`, `260ms`, `cubic-bezier(0.16, 1, 0.3, 1)`), `:active` press (`translateY(1px)`), `2px solid var(--accent-bright)` `:focus-visible` ring with `3px` offset.
- **Secondary button (`.btn-secondary`):** `1px solid var(--border-strong)`, transparent background, animated underline sweep (`::after` `scaleX(0) → scaleX(1)`), hover border shift to chalk white.

### 4. Motion & Timing

- `--ease-out-expo`: `cubic-bezier(0.16, 1, 0.3, 1)`
- `--ease-standard`: `cubic-bezier(0.22, 1, 0.36, 1)`
- `--dur-micro`: `180ms`
- `--dur-hover`: `260ms`
- `--dur-reveal`: `650ms`
- `--dur-flash`: `600ms` (live price/tier change highlight flash)
- **Hero intro:** ≤ `1.1s` total, opacity/transform only, content remains readable even without JS animation completion.
- **Reduced motion (`prefers-reduced-motion: reduce`):** Disables Lenis smooth scroll, GSAP parallax/marquee/count-ups, transform reveals, and magnetic hero hover; renders final numeric values immediately.

### 5. Library Decisions

- **Fonts:** `@fontsource/barlow-condensed`, `@fontsource/inter`, `@fontsource/jetbrains-mono` (self-hosted Latin subsets).
- **Smooth scroll:** `lenis` (lazy-loaded inside `LandingPage` only; never on inner dashboard tables).
- **Scroll choreography:** `gsap` + `ScrollTrigger` (lazy-loaded inside `LandingPage` only; reverted on unmount with `gsap.context()`).
- **Component & route transitions:** `motion` (`motion/react`) for `AnimatePresence` tab transitions, `layoutId` sliding nav underline, mobile full-screen menu stagger, magnetic hero CTA (`useMotionValue`/`useSpring`), count-up (`animate()`), and tier-badge transitions.
- **Icons:** `lucide-react` (tree-shaken icons only: external link, copy, check, alert, shield, menu, x, refresh, arrow-right).
