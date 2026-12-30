# Bulwark CRZ-Inspired Design Tokens (`app/DESIGN_TOKENS_CRZ.md`)

> Extracted directly from `https://www.crz.studio/` (HTML + `/_next/static/immutable/chunks/399myhlujzg3z.css` + Playwright computed styles and screenshots at `1440×900`).
> Zero images, logos, wordmark font files, or copy text were copied from `crz.studio`.

## 1. Directly Extracted Tokens from `https://www.crz.studio/`

- **Framework:** Next.js (Turbopack) + Tailwind v4 CSS utility sheet (`399myhlujzg3z.css`, `42,441` bytes)
- **Primary font:** `switzer` (`@font-face`, variable weight `100 900`, `font-display: swap`, fallback metrics `ascent-override: 96.67%; descent-override: 24.66%; line-gap-override: 8.88%; size-adjust: 101.38%`). Brand wordmark font (`CRZ Wordmark`) is custom and NOT copied.
- **Type scale (CSS custom properties):**
  - `--text-xs: clamp(13px, 0.9722vw, 25px)` / `line-height: 1.2857` / `letter-spacing: -0.04em`
  - `--text-xl: clamp(28px, 2.7778vw, 72px)` / `line-height: 1.1` / `letter-spacing: -0.05em` / `weight: 500`
  - `--text-2xl: clamp(36px, 4.4444vw, 114px)` / `line-height: 1.0625` / `letter-spacing: -0.05em` / `weight: 500`
  - `--text-3xl: clamp(48px, 6.6667vw, 172px)` / `line-height: 1.0417` / `letter-spacing: -0.05em` / `weight: 500`
- **Case:** Sentence case (NOT all-caps!) with ultra-tight negative tracking (`-0.04em` to `-0.05em`).
- **Color palette (strict monochrome Swiss editorial):**
  - `--color-paper: #ffffff`
  - `--color-ink: #000000`
  - `--color-muted: #a2a2a2`
  - `--color-line: #a5a5a5`
  - `--color-error: #b3361d`
- **Spacing tokens:**
  - `--spacing-margin: clamp(16px, 2.7778vw, 72px)`
  - `--spacing-gutter: clamp(12px, 1.3889vw, 36px)`
  - `--spacing-2xs: clamp(4px, 0.3472vw, 9px)`
  - `--spacing-xs: clamp(8px, 0.6944vw, 18px)`
  - `--spacing-sm: clamp(12px, 1.3889vw, 36px)`
- **Buttons & Geometry:** `border-radius: 0px` (sharp architectural corners). Primary CTA is a **split rectangular button**: solid `#000` label cell (`14px` white text) joined to a crisp `#fff` square arrow box (`→`). Text links use tight horizontal underline + right arrow (`All work →`).
- **Navigation:** Fixed top bar (`height: 100px`, transparent). 3-zone Swiss grid: bold wordmark left (`BWK.` / `28px`), **stacked vertical nav links** center-left (`Work / Studio / Contact` → `Replay / Oracle / Shield / Proof / Run it`), and split rectangular CTA right.
- **Architectural layout:** Full-height `1px` vertical column dividers on white `#fff` paper, giant tight-tracked titles anchored top, generous negative space in middle, hairline horizontal feature ledger anchored at bottom. Edge-to-edge monumental wordmark (`100vw`) across hero and overlapping showcase imagery strip.
- **Easing curves extracted from CSS:**
  - `cubic-bezier(0.23, 1, 0.32, 1)` (primary crisp ease-out)
  - `cubic-bezier(0.65, 0, 0.35, 1)` (symmetric in-out)
  - `cubic-bezier(0.4, 0, 0.2, 1)` (default micro transition)
- **Not extractable:** `@keyframes` array was empty in `crz.css` (animations are driven in JS bundles rather than CSS keyframes), and proprietary `Switzer` / `CRZ Wordmark` font files are not redistributed.

## 2. Bulwark Adaptation & Free Self-Hosted Font Equivalents

| Role | `crz.studio` | Bulwark (`app/src/styles/tokens.css`) |
|---|---|---|
| Display & UI sans | `Switzer` (variable `100–900`) | `@fontsource-variable/inter-tight` (free, self-hosted, tight neo-grotesk matching `-0.05em` tracking) |
| Body sans | `Switzer` | `@fontsource/inter` (free, self-hosted, crisp readability at `15px–16px`) |
| Mono / Hashes / Data | system monospace | `@fontsource/space-mono` (free, self-hosted, Swiss editorial tabular mono) |
| Paper / Ink | `#ffffff` / `#000000` | `--paper: #ffffff`, `--ink: #000000`, `--surface: #f7f7f6`, `--surface-2: #efefed`, `--line: #d4d4d4`, `--line-strong: #000000` |
| Error / Alert | `#b3361d` | `--red: #b3361d` (exact terracotta-crimson match, AA ≥ 6.4:1 on `#fff`) |
| Safe / Pass tier | — | `--green: #0f7a3d` (deep forest green, AA ≥ 5.3:1 on `#fff`) |
| Warn / Outlier tier | — | `--amber: #9a5b00` (rich ochre, AA ≥ 5.2:1 on `#fff`) |
