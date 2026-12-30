# Frontend redesign report

## 1. Checklist (pass/fail per item of Section 7 with evidence)

1. **`app/DESIGN_TOKENS.md` exists with extracted tokens & explicit unextractable list:** **PASS** — Created [app/DESIGN_TOKENS.md](app/DESIGN_TOKENS.md). Documents honestly that `curl -sL https://asket-kickboxing.com/en/` returned **HTTP `429`** (`<title>Security check</title>` bot gate), which was not bypassed, and lists every unextractable value plus the original free Bulwark token system.
2. **`npm --prefix app run build` passes; gzip size before and after:** **PASS** — `tsc --noEmit && vite build` exited `0`. Total JS gzip: `380.05 kB` → `503.00 kB` (`+122.95 kB`, within the `~150 kB` budget); initial `index` chunk gzip: `350.08 kB` → `401.38 kB` (`+51.30 kB`). CSS gzip: `8.48 kB` → `9.25 kB` (`+0.77 kB`).
3. **All three tabs, asset selector, attack panel, replay buttons, and Shield view still work:** **PASS (UI/navigation & read paths) / NOT VERIFIED (live write tx clicks)** — Verified via Playwright (`app/scripts/shots.mjs`) against `vite preview`:
   - Landing → `#/app?tab=oracle`: live `XLM` price `$0.109568` (`GREEN`), `PriceBand`, `Source Pipeline`, `Tier History`, `Deployed Contracts` rendered.
   - `Edge cases` button: clicked and displayed `REDTEST: pairs Reflector XLM with an unset ChaosFeed and min_agree = 2...`.
   - `Guided Tour`: clicked `Tour` (`1. Normal price`), clicked `Next →` (`2. Attack demo`), closed with `Skip`.
   - `02 · Exploit Replay` tab: rendered `Execution Tunnel`, `Keeper ready` badge, Pool A live positions & verdicts, Pool B verdicts.
   - `03 · Shield` tab: rendered `Keeper ready`, `Factory-Deployed Shields` (`1 REGISTERED`), `Latest S4 Run` (`DEFENDED`, `HF 1.2750 → 1.6000`).
   - Mobile `400px` menu button: opened (`#bulwark-mobile-menu` visible) and closed with `Escape`.
   - Zero console errors (`CONSOLE_ERRORS: 0 []`), zero page errors (`PAGE_ERRORS: 0 []`).
   - Live mutating clicks (`Spike ×100`, `Run S1/S2/S3/S4`) were **not** executed during screenshot QA to avoid altering shared testnet state.
4. **`docs/screenshots/*.png` created and visually reviewed:** **PASS** — 11 PNGs captured via `npm --prefix app run shots` using Playwright Chromium v1260 and visually inspected with `read_file`. Fixed 6 visual/responsive issues found in the first pass and re-ran.
5. **Reduced-motion behaviour verified:** **PASS** — Playwright context with `reducedMotion: "reduce"` printed: `{"heroOpacity":"1","marqueeTransform":"none","mqMatches":true}`, confirming hero text is immediately visible at opacity `1` and the GSAP marquee does not run/transform. Lenis, GSAP parallax/staggers, `CountUp`, and `Magnetic` all check `prefers-reduced-motion: reduce`.
6. **Lighthouse numbers for landing page:** **NOT VERIFIED** — Lighthouse CLI is not installed in this environment.
7. **No assets/text copied from reference; all imagery original; fonts self-hosted; Google Fonts link removed:** **PASS** — `index.html` contains zero Google Fonts `<link>` tags; search across `app/index.html` and `app/src/**` returned zero matches for `fonts.googleapis`, `fonts.gstatic`, or `asket`. Hero artwork is original CSS grid + inline SVG. Fonts are self-hosted Latin `.woff2` files via `@fontsource`.
8. **Committed on `frontend-redesign`, clean `git status`, merge decision:** **PARTIAL (branch clean, NOT merged into `main`)** — All redesign work is cleanly committed strictly inside `app/`, `docs/screenshots/`, and `FRONTEND_REPORT.md` on branch `frontend-redesign` (`git status` clean). **Not merged into `main`** because: (a) `frontend-redesign` was branched from `ssadds` which already contained 15 unmerged commits ahead of `main`, and (b) Lighthouse (item 6) is `NOT VERIFIED`.

## 2. Design tokens extracted (fonts, colours, buttons, motion) and anything not extractable

- **Reference fetch:** `curl -sL https://asket-kickboxing.com/en/` returned **HTTP `429`** (`7,050` bytes), serving a hosting-provider `<title>Security check</title>` gate. Per policy, this gate was not bypassed.
- **NOT extractable from live site:** exact `fabrement-theme` CSS font families/weights/`clamp()` values, exact hex palette, exact button/nav timings/easings, exact section paddings/breakpoints, and exact JS library list.
- **Corroborated direction (via public web search on `fabrement.com` / `7fridays.net`):** dark high-contrast athletic club site built with clean native Gutenberg blocks, bold uppercase typography, minimal chrome, and a single sparing accent color.
- **Original Bulwark tokens (`app/src/styles/tokens.css`):**
  - Fonts (self-hosted Latin subsets, `font-display: swap`): `Barlow Condensed` (`600, 700, 800`) for display/headings/buttons; `Inter` (`400, 500, 600, 700`) for body (`16px`, line-height `1.5`); `JetBrains Mono` (`400, 500, 600, 700`) for hashes, labels, and `tabular-nums` data.
  - Palette: `--bg: #08090b`, `--bg-elev: #0c0e12`, `--surface: #0f1115`, `--surface-2: #15181e`, `--surface-3: #1c2029`, `--border: #242933`, `--border-strong: #3a4252`, `--text: #f4f5f7`, `--muted: #a0a9b8`, `--dim: #737d8f`.
  - Brand accent (non-colliding): `--accent: #3b82f6` (Signal Cobalt), `--accent-bright: #60a5fa`.
  - Semantic tiers: `--green: #22c55e`, `--amber: #f59e0b`, `--red: #ef4444`.
  - Buttons: hard athletic `2px` radius, uppercase `Barlow Condensed` `700` tracked `0.08em`, primary `.btn-primary` fill-slide `::before` hover (`translateX(-101%) → 0`, `260ms cubic-bezier(0.16, 1, 0.3, 1)`), `:active` `translateY(1px)`, `:focus-visible` `2px solid #60a5fa` ring (`3px` offset); secondary `.btn-secondary` outline with `::after` underline sweep.
  - Motion: `--ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1)`, `--dur-micro: 180ms`, `--dur-hover: 260ms`, `--dur-reveal: 650ms`, `--dur-flash: 600ms`.

## 3. What changed per screen (landing, nav, oracle, replay, shield, tour)

- **Nav (`app/src/components/TopBar.tsx`):** Sticky athletic top bar (transparent over landing hero, frosted `#08090b` + hairline border on scroll/dashboard), `Shield` icon mark + `BULWARK` condensed wordmark + `TESTNET` badge, links `Home / Replay / Oracle / Shield / Proof / Run it` with Motion `layoutId` sliding underline, live tier pill + Tour + Refresh controls on dashboard, and full-screen staggered mobile menu (`AnimatePresence` + Escape close).
- **Landing (`app/src/components/LandingPage.tsx`):** Full-viewport hero with massive live-text `BULWARK` wordmark, `BUILT TO HOLD. / PRICED TO BE TRUSTED.`, magnetic primary CTA (`Watch the exploit replay`) + secondary (`Read the code`), animated proof strip (`$10M / 3 / 4 / SEP-40`), original CSS/SVG shield & price-band grid art. Followed by: 3-column Defense Doctrine, S1–S4 Scenario Cards Grid (from bundled results), responsive Comparison Table (stacks to cards ≤ `760px`), Latest On-Chain Proof list with copy + explorer links, Run It Yourself copyable commands + deployed contract directory, and GSAP infinite horizontal marquee (`STELLAR / BLEND / REFLECTOR / REDSTONE / CHAINLINK`). Lazy-loads `lenis`, `gsap`, and `ScrollTrigger` only on landing.
- **Oracle (`app/src/App.tsx`):** Restyled to split token system with `AnimatePresence` tab transitions, `aria-live="polite"` price & tier badge with `600ms` CSS `flash-change` highlight on live updates, tier scale animation, hard-edged `PriceBand` SVG with non-overlapping ticks, `Source Pipeline`, `Tier History`, `ActivityStrip`, and `Saved Attack Replay` / live `BTCDEMO` attack panel.
- **Replay (`app/src/components/ExploitReplay.tsx` styled via `components.css`):** Hard-edged red/green top-border Pool A vs Pool B cards, updated `ExecutionTunnel` cells, `HealthFactorRing` colors matching semantic tokens, crisp monospace verdict badges.
- **Shield (`app/src/components/ShieldTab.tsx` styled via `components.css`):** Athletic typography, aligned `Keeper ready` header badge, clean tabular `Factory-Deployed Shields` registry and `Latest S4 Run` log.
- **Tour (`GuidedTour` styled via `components.css`):** High-contrast fixed dock with cobalt accent left border, condensed uppercase step heading, crisp highlight outline.
- **Background (`app/src/components/NetworkBackground.tsx`):** Restyled to `#08090b` + cobalt palette, node count lowered, canvas FPS capped at ~30 FPS, paused when tab hidden, disabled under `prefers-reduced-motion`.

## 4. Libraries added and where each is used (name, version, file)

| Package | Version (`app/package.json`) | Where used |
|---|---|---|
| `@fontsource/barlow-condensed` | `^6.0.1` | `app/src/main.tsx` (Latin 600/700/800) |
| `@fontsource/inter` | `^6.0.1` | `app/src/main.tsx` (Latin 400/500/600/700) |
| `@fontsource/jetbrains-mono` | `^6.0.1` | `app/src/main.tsx` (Latin 400/500/600/700) |
| `gsap` | `^3.15.1` | `app/src/components/LandingPage.tsx` (lazy-loaded ScrollTrigger parallax, card staggers, marquee) |
| `lenis` | `^1.3.32` | `app/src/components/LandingPage.tsx` (lazy-loaded smooth scroll, disabled for reduced motion) |
| `motion` | `^15.0.3` | `app/src/components/TopBar.tsx`, `app/src/components/MotionPrimitives.tsx`, `app/src/components/LandingPage.tsx`, `app/src/App.tsx` |
| `lucide-react` | `^1.96.0` | `app/src/components/TopBar.tsx`, `app/src/components/LandingPage.tsx` |
| `playwright` (devDependency) | `^1.66.1` | `app/scripts/shots.mjs` (`npm run shots`) |

## 5. Bundle size before/after

Measured with `node app/scripts/measure-dist.mjs`:

| Metric | Before (baseline) | After (`frontend-redesign`) | Delta |
|---|---:|---:|---:|
| Total JS (raw) | `1681.80 kB` | `2015.44 kB` | `+333.64 kB` |
| **Total JS (gzip)** | **`380.05 kB`** | **`503.00 kB`** | **`+122.95 kB`** (within `~150 kB` budget) |
| Initial `index` JS chunk (gzip) | `350.08 kB` | `401.38 kB` | `+51.30 kB` |
| Lazy `lenis` JS chunk (gzip) | — | `7.20 kB` | lazy (landing only) |
| Lazy `gsap` + `ScrollTrigger` (gzip) | — | `27.44 kB` + `17.86 kB` | lazy (landing only) |
| Total CSS (raw) | `40.31 kB` | `50.49 kB` | `+10.18 kB` |
| **Total CSS (gzip)** | **`8.48 kB`** | **`9.25 kB`** | **`+0.77 kB`** |
| Self-hosted Latin fonts (raw `.woff2`) | `0 kB` (Google Fonts) | `239.96 kB` | local assets |

## 6. Screenshots list (file names) and issues found and fixed

Saved in `docs/screenshots/`:
- `01-landing-hero.png` (1440×900)
- `02-landing-scenarios.png` (1440×900)
- `03-landing-comparison.png` (1440×900)
- `04-landing-proof.png` (1440×900)
- `05-landing-run-marquee.png` (1440×900)
- `06-dashboard-oracle.png` (1440×900, fullPage)
- `07-dashboard-replay.png` (1440×900, fullPage)
- `08-dashboard-shield.png` (1440×900, fullPage)
- `09-reduced-motion-landing.png` (1280×800, `reducedMotion: "reduce"`)
- `10-mobile-landing.png` (400×844)
- `11-mobile-oracle.png` (400×844)

**Issues found during visual review & fixed:**
1. Hero proof strip `$10M` stacked vertically (`$ / 10 / M`) and `3`/`4` shrank to `11px` because `.proof-metric span` matched `<CountUp>`'s inner `<span>`. Fixed with direct child selector `.proof-metric > span`.
2. `PriceBand` SVG ticks `-1%` and `+1%` overlapped `median $0.109568` along the bottom axis. Moved `±ok%` ticks above the green band with zero collision.
3. Mobile `landing-400` overflowed horizontally (`scrollW=522 clientW=400`). Fixed by adding `min-width: 0` on `.run-grid`, `.run-col`, `.cmd-list`, `.cmd-card`, `.addr-list`, `.land-container` and `overflow-x: clip` on `.land-section` — verified `scrollW=400 clientW=400 ok=true`.
4. `Shield` tab `Keeper ready` badge wrapped below the card heading. Fixed with `.card-head > div:first-child { flex: 1 1 260px; min-width: 0; }`.
5. Mobile `activity-tag` wrapped `SAVED TESTNET RUN` onto two lines. Fixed with `white-space: nowrap; flex-shrink: 0;`.
6. Mobile dashboard module tabs wrapped onto two rows at `400px`. Tightened mobile `.dash-tab-btn` padding/size so all 3 tabs sit cleanly on one row.

## 7. NOT VERIFIED items and known visual issues

- **Live `asket-kickboxing.com/en/` tokens:** NOT VERIFIED (HTTP `429` Security check gate, not bypassed).
- **Lighthouse performance/accessibility score:** NOT VERIFIED (Lighthouse CLI not installed).
- **Live Oracle v2 (`BTC` / `BTCDEMO` AMBER attack) screenshot:** NOT VERIFIED (`bulwarkOracleV2` is not yet deployed in `deployments/testnet.json`; Oracle tab displays live `XLM` on Oracle v1).
- **Mutating button runs (`Spike ×100`, `Run S1/S2/S3/S4`):** NOT VERIFIED via Playwright click (avoided mutating shared testnet state).
- **Display font `<link rel="preload">` tag:** Not manually injected into `index.html` because Vite hashes `.woff2` filenames on build; fonts load locally via `@fontsource` CSS with `font-display: swap`.
- **Pre-existing Pool B replay view message:** In `07-dashboard-replay.png`, Pool B live oracle preview shows `"Unable to decode oracle price result"` and top-nav badge shows `RED` (consistent with live on-chain Oracle v1 state; data/on-chain code was intentionally left untouched).
- **Branch merge:** Not merged into `main` because `frontend-redesign` branched from `ssadds` (15 commits ahead of `main`) and Lighthouse is `NOT VERIFIED`.

## 8. Commands for me to run and review

```bash
# Review branch & diff against ssadds
git checkout frontend-redesign
git log -n 5 --oneline
git diff ssadds..frontend-redesign --stat

# Install & build
npm --prefix app install
npm --prefix app run build
node app/scripts/measure-dist.mjs   # run from app/

# Run locally (interactive mode)
node keeper/server.mjs &
npm --prefix app run dev -- --host 127.0.0.1 --port 5173

# Re-capture screenshots & overflow/interaction checks
npm --prefix app run shots
```
