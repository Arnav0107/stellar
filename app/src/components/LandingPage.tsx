import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, ArrowUpRight, Check, Copy } from "lucide-react";
import { BUNDLED_RESULTS, BUNDLED_SHIELD } from "../bundledResults";
import { DEPLOYMENT } from "../oracle";
import { ReplayResultJson, getExtendedDeployment } from "../replay";
import { TopBar } from "./TopBar";
import { FluidIntro } from "./FluidIntro";
import { FluidShaderCanvas } from "./FluidShaderCanvas";
import { CountUp, Magnetic, useReducedMotion } from "./MotionPrimitives";

const GITHUB_URL = "https://github.com/sscodings/stellar";
const YIELDBLOX_URL = "https://github.com/DK27ss/YieldBlox-10M-PoC";

function fmtUsd(v: number | null | undefined, dp = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "Not run";
  return `$${v.toLocaleString("en-US", {
    minimumFractionDigits: dp,
    maximumFractionDigits: dp,
  })}`;
}

function fmtHf(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return v.toFixed(4);
}

function shortHash(hash: string): string {
  if (!hash || hash.length <= 14) return hash || "—";
  return `${hash.slice(0, 7)}…${hash.slice(-6)}`;
}

function findTx(res: ReplayResultJson | null, labels: string[]) {
  if (!res) return null;
  for (const label of labels) {
    const match = res.steps.find((s) => s.label === label && s.txHash);
    if (match) return match;
  }
  return [...res.steps].reverse().find((s) => s.txHash) ?? null;
}

function CopyButton({ value, label }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <button
      type="button"
      className="crz-copy-btn"
      onClick={onCopy}
      aria-label={label ? `Copy ${label}` : "Copy to clipboard"}
    >
      {copied ? <Check size={12} /> : <Copy size={12} />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

function ScenarioArtwork({ code }: { code: "S1" | "S2" | "S3" | "S4" }) {
  if (code === "S1") {
    return (
      <svg viewBox="0 0 400 260" className="poster-svg" aria-hidden="true">
        <rect width="400" height="260" fill="#111111" />
        <g stroke="rgba(255,255,255,0.12)" strokeWidth="1">
          <line x1="0" y1="65" x2="400" y2="65" />
          <line x1="0" y1="130" x2="400" y2="130" />
          <line x1="0" y1="195" x2="400" y2="195" />
        </g>
        <polyline
          points="0,205 110,205 145,205 170,38 195,205 400,205"
          fill="none"
          stroke="#b3361d"
          strokeWidth="3"
        />
        <line x1="0" y1="205" x2="400" y2="205" stroke="#ffffff" strokeWidth="2" strokeDasharray="6 6" />
        <circle cx="170" cy="38" r="6" fill="#b3361d" />
        <text x="184" y="42" fill="#ffffff" fontSize="11" fontFamily="Space Mono, monospace">×100 outlier</text>
        <text x="20" y="232" fill="#a2a2a2" fontSize="11" fontFamily="Space Mono, monospace">Bulwark median holds $1.06</text>
      </svg>
    );
  }
  if (code === "S2") {
    return (
      <svg viewBox="0 0 400 260" className="poster-svg" aria-hidden="true">
        <rect width="400" height="260" fill="#ededeb" />
        <rect x="0" y="92" width="400" height="58" fill="#0f7a3d" fillOpacity="0.14" />
        <line x1="0" y1="92" x2="400" y2="92" stroke="#0f7a3d" strokeWidth="1" strokeDasharray="5 5" />
        <line x1="0" y1="150" x2="400" y2="150" stroke="#0f7a3d" strokeWidth="1" strokeDasharray="5 5" />
        <line x1="0" y1="121" x2="400" y2="121" stroke="#000000" strokeWidth="2" />
        <polyline
          points="0,121 155,121 185,222 215,121 400,121"
          fill="none"
          stroke="#b3361d"
          strokeWidth="3"
        />
        <circle cx="185" cy="222" r="5" fill="#b3361d" />
        <text x="198" y="226" fill="#000000" fontSize="11" fontFamily="Space Mono, monospace">−45% fake drop</text>
        <text x="20" y="34" fill="#595959" fontSize="11" fontFamily="Space Mono, monospace">Safe band ±3%</text>
      </svg>
    );
  }
  if (code === "S3") {
    return (
      <svg viewBox="0 0 400 260" className="poster-svg" aria-hidden="true">
        <rect width="400" height="260" fill="#1b1b1a" />
        <line x1="40" y1="40" x2="360" y2="220" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
        <line x1="360" y1="40" x2="40" y2="220" stroke="rgba(255,255,255,0.14)" strokeWidth="1" />
        <rect x="120" y="88" width="160" height="84" fill="none" stroke="#ffffff" strokeWidth="2" />
        <text x="200" y="126" textAnchor="middle" fill="#ffffff" fontSize="18" fontFamily="Space Mono, monospace">None</text>
        <text x="200" y="148" textAnchor="middle" fill="#a2a2a2" fontSize="10" fontFamily="Space Mono, monospace">FAIL-CLOSED / RED</text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 400 260" className="poster-svg" aria-hidden="true">
      <rect width="400" height="260" fill="#f5f5f3" />
      <rect x="28" y="170" width="52" height="58" fill="#000000" />
      <rect x="108" y="142" width="52" height="86" fill="#000000" />
      <rect x="188" y="114" width="52" height="114" fill="#b3361d" />
      <rect x="268" y="74" width="52" height="154" fill="#0f7a3d" />
      <line x1="20" y1="128" x2="380" y2="128" stroke="#000000" strokeDasharray="4 4" strokeWidth="1" />
      <text x="268" y="60" fill="#0f7a3d" fontSize="11" fontFamily="Space Mono, monospace">HF 1.60</text>
      <text x="188" y="102" fill="#b3361d" fontSize="11" fontFamily="Space Mono, monospace">1.27</text>
      <text x="28" y="34" fill="#595959" fontSize="11" fontFamily="Space Mono, monospace">24h spend cap</text>
    </svg>
  );
}

const PARTNERS = [
  "Stellar",
  "Blend",
  "Reflector",
  "RedStone",
  "Chainlink",
] as const;

export function LandingPage() {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroWordRef = useRef<HTMLHeadingElement | null>(null);
  const footerWordRef = useRef<HTMLDivElement | null>(null);
  const showcaseWordRef = useRef<HTMLDivElement | null>(null);
  const galleryTrackRef = useRef<HTMLDivElement | null>(null);
  const studioThumbRef = useRef<HTMLDivElement | null>(null);
  const studioTextRef = useRef<HTMLParagraphElement | null>(null);
  const marqueeTrackRef = useRef<HTMLDivElement | null>(null);
  const [scrollPct, setScrollPct] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);
  const [galleryProgress, setGalleryProgress] = useState(0.25);

  const s1a = BUNDLED_RESULTS.s1A;
  const s1b = BUNDLED_RESULTS.s1B;
  const s2a = BUNDLED_RESULTS.s2A;
  const s2b = BUNDLED_RESULTS.s2B;
  const s3b = BUNDLED_RESULTS.s3B;
  const s4 = BUNDLED_SHIELD;
  const ext = getExtendedDeployment();
  const hasV2 = Boolean(DEPLOYMENT.contracts.bulwarkOracleV2);

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(100, Math.round((window.scrollY / max) * 100)) : 0);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Lazy-load Lenis + GSAP ScrollTrigger on landing route only
  useEffect(() => {
    if (reducedMotion) return;

    let cancelled = false;
    let destroyLenis: (() => void) | null = null;
    let revertGsap: (() => void) | null = null;

    (async () => {
      try {
        const [{ default: Lenis }, gsapMod, stMod] = await Promise.all([
          import("lenis"),
          import("gsap"),
          import("gsap/ScrollTrigger"),
        ]);
        if (cancelled) return;

        const gsap = gsapMod.gsap || gsapMod.default;
        const ScrollTrigger = stMod.ScrollTrigger;
        gsap.registerPlugin(ScrollTrigger);

        const lenis = new Lenis({
          duration: 1.25,
          easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          smoothWheel: true,
          wheelMultiplier: 0.9,
          touchMultiplier: 1.1,
        });

        // Drive Lenis and ScrollTrigger from ONE unified GSAP ticker to eliminate micro-jitter
        const onLenisScroll = () => ScrollTrigger.update();
        lenis.on("scroll", onLenisScroll);
        const tickerFn = (time: number) => {
          lenis.raf(time * 1000);
        };
        gsap.ticker.add(tickerFn);
        gsap.ticker.lagSmoothing(0);

        destroyLenis = () => {
          gsap.ticker.remove(tickerFn);
          lenis.off("scroll", onLenisScroll);
          lenis.destroy();
        };

        const ctx = gsap.context(() => {
          if (heroWordRef.current) {
            gsap.to(heroWordRef.current, {
              yPercent: 18,
              opacity: 0.35,
              ease: "none",
              scrollTrigger: {
                trigger: ".crz-hero",
                start: "top top",
                end: "bottom top",
                scrub: 1.1,
              },
            });
          }

          if (showcaseWordRef.current) {
            gsap.fromTo(
              showcaseWordRef.current,
              { xPercent: -4.5 },
              {
                xPercent: 4.5,
                ease: "none",
                scrollTrigger: {
                  trigger: ".crz-poster-wrap",
                  start: "top bottom",
                  end: "bottom top",
                  scrub: 1.1,
                },
              }
            );
          }

          // Image 1 signature: floated thumbnail clip-reveal + silky scale settle
          if (studioThumbRef.current) {
            gsap.fromTo(
              studioThumbRef.current,
              { clipPath: "inset(100% 0% 0% 0%)", scale: 1.06 },
              {
                clipPath: "inset(0% 0% 0% 0%)",
                scale: 1,
                duration: 1.05,
                ease: "expo.out",
                scrollTrigger: {
                  trigger: ".crz-studio-section",
                  start: "top 80%",
                  once: true,
                },
              }
            );
          }

          // Image 1 signature: buttery scrubbed word-by-word ink opacity reveal
          if (studioTextRef.current) {
            const words = studioTextRef.current.querySelectorAll(".crz-scrub-word");
            if (words.length > 0) {
              gsap.fromTo(
                words,
                { opacity: 0.16 },
                {
                  opacity: 1,
                  stagger: 0.035,
                  ease: "none",
                  scrollTrigger: {
                    trigger: ".crz-studio-section",
                    start: "top 82%",
                    end: "bottom 56%",
                    scrub: 1.05,
                  },
                }
              );
            }
          }

          // Silky vertical parallax depth drift — fills full viewport width with zero clipping
          if (galleryTrackRef.current && window.innerWidth >= 1024) {
            const cards = galleryTrackRef.current.querySelectorAll(".crz-poster-card");
            cards.forEach((card, idx) => {
              gsap.to(card, {
                y: idx % 2 === 0 ? -16 : 16,
                ease: "none",
                scrollTrigger: {
                  trigger: ".crz-work-section",
                  start: "top 80%",
                  end: "bottom 15%",
                  scrub: 1.15,
                  onUpdate:
                    idx === 0
                      ? (self) => {
                          setGalleryProgress(Math.max(0.25, Math.min(1, 0.25 + self.progress * 0.75)));
                        }
                      : undefined,
                },
              });
            });
          }

          // Smooth staggered entrance on gallery poster cards
          gsap.fromTo(
            ".crz-poster-card",
            { y: 32, clipPath: "inset(10% 0% 0% 0%)" },
            {
              y: 0,
              clipPath: "inset(0% 0% 0% 0%)",
              duration: 0.9,
              stagger: 0.08,
              ease: "expo.out",
              clearProps: "transform,clipPath",
              scrollTrigger: {
                trigger: ".crz-poster-wrap",
                start: "top 85%",
                once: true,
              },
            }
          );

          gsap.fromTo(
            ".crz-pillar",
            { y: 26, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.85,
              stagger: 0.1,
              ease: "expo.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: ".crz-pillars",
                start: "top 84%",
                once: true,
              },
            }
          );

          if (marqueeTrackRef.current) {
            gsap.to(marqueeTrackRef.current, {
              xPercent: -50,
              duration: 34,
              ease: "none",
              repeat: -1,
            });
          }

          if (footerWordRef.current) {
            gsap.fromTo(
              footerWordRef.current,
              { yPercent: 20, opacity: 0.35 },
              {
                yPercent: 0,
                opacity: 1,
                ease: "none",
                scrollTrigger: {
                  trigger: ".crz-footer-fluid",
                  start: "top bottom",
                  end: "bottom bottom",
                  scrub: 1.1,
                },
              }
            );
          }
        }, rootRef);

        revertGsap = () => ctx.revert();
      } catch {
        // Content remains visible without JS animation
      }
    })();

    return () => {
      cancelled = true;
      revertGsap?.();
      destroyLenis?.();
    };
  }, [reducedMotion]);

  const s1aTx = findTx(s1a, ["borrow_attempt"]);
  const s1bTx = findTx(s1b, ["normal_borrow", "spike_thin_feed"]);
  const s2aTx = findTx(s2a, ["liquidation_auction"]);
  const s2bTx = findTx(s2b, ["drop_thin_feed"]);
  const s3bTx = findTx(s3b, ["spike_thin_feed", "clear_reference_feeds"]);
  const s4Tx = s4
    ? s4.steps.find((s) => s.label === "defend" && s.txHash) ??
      (s4.defendTx
        ? {
            label: "defend",
            txHash: s4.defendTx,
            explorerUrl: `${DEPLOYMENT.explorerBase}/tx/${s4.defendTx}`,
          }
        : null)
    : null;

  const proofItems = [
    s4Tx && {
      code: "S4",
      title: "Shield defend repaid debt inside 24h spend cap",
      detail: s4 ? `HF ${fmtHf(s4.hfBeforeDefend)} → ${fmtHf(s4.hfAfterDefend)} · repaid ${fmtUsd(s4.repaid)}` : "Defended",
      txHash: s4Tx.txHash!,
      url: s4Tx.explorerUrl!,
      tone: "green",
    },
    s3bTx && {
      code: "S3",
      title: "Pool B failed closed on reference blackout",
      detail: `RED · lastprice = None · ${s3b?.verdict ?? "BLOCKED"}`,
      txHash: s3bTx.txHash!,
      url: s3bTx.explorerUrl!,
      tone: "green",
    },
    s2bTx && {
      code: "S2B",
      title: "Pool B rejected wrongful −45% liquidation",
      detail: `AMBER · HF ${fmtHf(s2b?.afterDropHealthFactor)} · ${s2b?.verdict ?? "ALICE SAFE"}`,
      txHash: s2bTx.txHash!,
      url: s2bTx.explorerUrl!,
      tone: "green",
    },
    s2aTx && {
      code: "S2A",
      title: "Stock Pool A opened auction on fake −45% crash",
      detail: `HF ${fmtHf(s2a?.initialHealthFactor)} → ${fmtHf(s2a?.afterDropHealthFactor)}`,
      txHash: s2aTx.txHash!,
      url: s2aTx.explorerUrl!,
      tone: "red",
    },
    s1bTx && {
      code: "S1B",
      title: "Pool B blocked ×100 over-borrow; normal borrow passed",
      detail: `${s1b?.verdict ?? "ATTACK BLOCKED"} · legit ${fmtUsd(s1b?.bobUsdcReceived)}`,
      txHash: s1bTx.txHash!,
      url: s1bTx.explorerUrl!,
      tone: "green",
    },
    s1aTx && {
      code: "S1A",
      title: "Stock Pool A drained on single manipulated feed",
      detail: `Borrowed ${fmtUsd(s1a?.bobUsdcReceived)} vs ${fmtUsd(s1a?.trueCollateralUsd)} collateral`,
      txHash: s1aTx.txHash!,
      url: s1aTx.explorerUrl!,
      tone: "red",
    },
  ].filter((x): x is NonNullable<typeof x> => Boolean(x));

  const commands = [
    { label: "End-to-end S1–S4 demo", cmd: "bash scripts/demo.sh" },
    { label: "Local keeper server", cmd: "node keeper/server.mjs" },
    { label: "Run dashboard locally", cmd: "npm --prefix app run dev -- --host 127.0.0.1 --port 5173" },
    { label: "Build production bundle", cmd: "npm --prefix app run build" },
  ];

  const contracts = [
    hasV2 && { name: "Oracle v2 (BTC / BTCDEMO / XLM)", id: DEPLOYMENT.contracts.bulwarkOracleV2! },
    { name: "Oracle v1 (Pool B)", id: DEPLOYMENT.contracts.bulwarkOracle },
    ext.pools?.A?.id && { name: "Pool A · Stock (chaos_feed)", id: ext.pools.A.id },
    ext.pools?.B?.id && { name: "Pool B · Protected (Oracle v1)", id: ext.pools.B.id },
    DEPLOYMENT.contracts.shieldFactory && { name: "ShieldFactory", id: DEPLOYMENT.contracts.shieldFactory },
    { name: "Reflector SEP-40", id: DEPLOYMENT.contracts.reflector },
    { name: "RedStone Multi-feed", id: DEPLOYMENT.contracts.redstoneMulti },
    DEPLOYMENT.contracts.chainlinkProxy && { name: "Chainlink Proxy", id: DEPLOYMENT.contracts.chainlinkProxy },
  ].filter((x): x is { name: string; id: string } => Boolean(x));

  const posters = [
    {
      code: "S1" as const,
      title: "Over-borrow spike",
      cat: "YieldBlox replay",
      meta: "Pool A vs Pool B · ×100 thin-feed spike · Testnet",
      desc: "One manipulated thin-market USTRY print drained over $10M on YieldBlox. On testnet, Stock Pool A lends $939k against $13.7k collateral while Bulwark Pool B rejects the outlier and blocks the oversized borrow.",
      stat: `${s1a ? fmtUsd(s1a.bobUsdcReceived) : "$939k"} drained vs blocked`,
      verdict: s1b?.verdict ?? "ATTACK BLOCKED",
      href: "#/app?tab=replay",
    },
    {
      code: "S2" as const,
      title: "Wrongful liquidation",
      cat: "Flash-crash filter",
      meta: "Pool A vs Pool B · −45% synthetic drop · Testnet",
      desc: "A single thin-market feed prints −45% while deeper feeds stay flat. Stock Pool A opens a liquidation auction against Alice (HF 0.9735); Bulwark drops the outlier and keeps Alice safe (HF 1.7700).",
      stat: "−45% fake drop rejected",
      verdict: s2b?.verdict ?? "ALICE SAFE",
      href: "#/app?tab=replay",
    },
    {
      code: "S3" as const,
      title: "Source blackout",
      cat: "Fail-closed quorum",
      meta: "Pool B · Reference feeds cleared · Testnet",
      desc: "When backup feeds go dark or stale and fewer than two sources agree, Bulwark refuses to guess. It shifts to RED, returns None, and halts risky borrows cleanly until quorum returns.",
      stat: "Quorum lost → fail-closed",
      verdict: "RED · None",
      href: "#/app?tab=replay",
    },
    {
      code: "S4" as const,
      title: "Honest crash shield",
      cat: "Auto-repay defense",
      meta: "ShieldFactory · 24h spend cap · Pool B",
      desc: "During a genuine consensus crash, a permissionless keeper calls defend() on the user's Shield smart account to repay debt strictly within a rolling 24-hour cap, lifting HF 1.2750 → 1.6000.",
      stat: s4 ? `HF ${fmtHf(s4.hfBeforeDefend)} → ${fmtHf(s4.hfAfterDefend)}` : "HF 1.275 → 1.600",
      verdict: s4?.verdict ?? "DEFENDED",
      href: "#/app?tab=shield",
    },
  ];
  const activePoster = posters[activeIdx] ?? posters[0];
  const studioWords =
    "We built Bulwark to stop one bad print from emptying a lending pool. It cross-checks Reflector, RedStone, and Chainlink into one conservative median, fails closed when quorum breaks, and pairs every user position with a capped auto-repay shield for honest crashes.".split(
      " "
    );

  const pillars = [
    {
      title: "Cross-check",
      desc: "Normalizes heterogeneous Stellar feeds into one conservative SEP-40 median before any lending pool can borrow or liquidate.",
      items: ["Reflector (14dp, s)", "RedStone (8dp, ms)", "Chainlink (18dp, s)", "Pyth excluded"],
    },
    {
      title: "Fail-closed",
      desc: "Bad prints are flagged instead of trusted. When reference feeds disappear, Bulwark returns None rather than lending on one feed.",
      items: ["GREEN within ±1%", "AMBER within ±3%", "RED returns None", "Oldest agreeing timestamp"],
    },
    {
      title: "Auto-repay",
      desc: "Real crashes cannot be filtered out. A per-user smart account lets permissionless keepers repay debt strictly inside a daily cap.",
      items: ["ShieldFactory registry", "Rolling 24h spend cap", "Repay-only authority", "Permissionless defend()"],
    },
  ];

  return (
    <div ref={rootRef} className="crz-page" id="top">
      <FluidIntro />
      <a href="#crz-main" className="skip-link">
        Skip to content
      </a>

      <TopBar mode="landing" />

      <main id="crz-main">
        {/* 1. Full-Bleed Interactive Black Fluid WebGL Hero */}
        <section className="crz-hero crz-hero-fluid" aria-label="Bulwark introduction">
          <FluidShaderCanvas variant="hero" />
          <div className="crz-hero-grid">
            <div className="crz-hero-top">
              <div className="crz-hero-lead">
                <p className="crz-hero-eyebrow">
                  Stellar Hacks: Full Orbit · Testnet live · Unaudited
                </p>
                <motion.p
                  className="crz-hero-statement"
                  initial={reducedMotion ? false : { opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.65, ease: [0.23, 1, 0.32, 1] }}
                >
                  An oracle that refuses fake prices, and a shield that only
                  protects.
                </motion.p>
              </div>

              <motion.div
                className="crz-hero-actions"
                initial={reducedMotion ? false : { opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.12, duration: 0.6, ease: [0.23, 1, 0.32, 1] }}
              >
                <Magnetic>
                  <a href="#/app?tab=replay" className="crz-split-btn crz-split-lg">
                    <span className="crz-split-label">Watch exploit replay</span>
                    <span className="crz-split-arrow" aria-hidden="true">
                      <ArrowRight size={16} strokeWidth={2} />
                    </span>
                  </a>
                </Magnetic>
                <a
                  href={GITHUB_URL}
                  target="_blank"
                  rel="noreferrer"
                  className="crz-underline-link"
                >
                  Read the code <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              </motion.div>
            </div>

            <div className="crz-hero-bottom">
              <div className="crz-hero-meta-row">
                <span className="mono crz-pct">{scrollPct}%</span>
                <span className="crz-hero-stats-inline">
                  <span>$<CountUp value={10} />M exploit replayed</span>
                  <span><CountUp value={3} /> real oracles</span>
                  <span><CountUp value={4} /> scenarios</span>
                  <span>SEP-40</span>
                </span>
              </div>

              <motion.h1
                ref={heroWordRef}
                className="crz-mega-word"
                initial={reducedMotion ? false : { opacity: 0, y: 28 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.72, ease: [0.23, 1, 0.32, 1] }}
              >
                BULWARK
              </motion.h1>
            </div>
          </div>
        </section>

        {/* 2. Signature CRZ Studio Statement: Floated Live Preview + Word-by-Word Scrub Reveal */}
        <section className="crz-studio-section" aria-label="About Bulwark">
          <div className="crz-container crz-studio-grid">
            <div className="crz-studio-label">
              <span className="crz-underline-tag">Bulwark</span>
            </div>

            <div className="crz-studio-copy">
              <div ref={studioThumbRef} className="crz-studio-float">
                <ScenarioArtwork code={activePoster.code} />
              </div>
              <p ref={studioTextRef} className="crz-studio-paragraph">
                {studioWords.map((word, idx) => (
                  <span key={`${word}-${idx}`} className="crz-scrub-word">
                    {word}{" "}
                  </span>
                ))}
              </p>
            </div>
          </div>
        </section>

        {/* 3. Asymmetric Active Scenario Spotlight + Staggered Horizontal Scroll Gallery */}
        <section id="work" className="crz-work-section" aria-labelledby="work-heading">
          <div className="crz-container">
            <div className="crz-featured-row">
              <AnimatePresence mode="wait">
                <motion.div
                  key={`meta-${activePoster.code}`}
                  className="crz-featured-meta"
                  initial={reducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                  transition={{ duration: 0.25, ease: [0.23, 1, 0.32, 1] }}
                >
                  <div className="crz-meta-strong">{activePoster.cat}</div>
                  <div className="crz-meta-muted">{activePoster.meta}</div>
                </motion.div>
              </AnimatePresence>

              <div className="crz-featured-body">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={`body-${activePoster.code}`}
                    initial={reducedMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reducedMotion ? undefined : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.28, ease: [0.23, 1, 0.32, 1] }}
                  >
                    <h2 id="work-heading" className="crz-featured-title">
                      {activePoster.title}
                    </h2>
                    <p className="crz-featured-desc">
                      {activePoster.desc}{" "}
                      <a href={YIELDBLOX_URL} target="_blank" rel="noreferrer" className="crz-inline-link">
                        YieldBlox-10M-PoC ↗
                      </a>
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="crz-featured-link-row">
                  <a href="#/app?tab=replay" className="crz-underline-link">
                    All scenarios <ArrowRight size={14} aria-hidden="true" />
                  </a>
                  <div className="crz-gallery-progress" aria-hidden="true">
                    <span style={{ transform: `scaleX(${galleryProgress})` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="crz-poster-wrap">
            <div ref={galleryTrackRef} className="crz-poster-grid crz-gallery-stagger">
              {posters.map((p, idx) => (
                <a
                  key={p.code}
                  href={p.href}
                  className={`crz-poster-card crz-poster-pos-${idx} ${activeIdx === idx ? "is-selected" : ""}`}
                  onMouseEnter={() => setActiveIdx(idx)}
                  onFocus={() => setActiveIdx(idx)}
                >
                  <div className="crz-poster-art">
                    <ScenarioArtwork code={p.code} />
                  </div>
                  <div className="crz-poster-info">
                    <div className="crz-poster-top">
                      <span className="mono">{p.code}</span>
                      <span className="crz-poster-verdict">{p.verdict}</span>
                    </div>
                    <h3>{p.title}</h3>
                    <p>{p.stat}</p>
                  </div>
                </a>
              ))}
            </div>
            <div ref={showcaseWordRef} className="crz-showcase-overlay" aria-hidden="true">
              BULWARK
            </div>
          </div>
        </section>

        {/* 3. Full-Height 3-Column Hairline Pillars (exact crz.studio architecture) */}
        <section className="crz-pillars-section" aria-labelledby="pillars-heading">
          <div className="crz-container crz-pillars-intro">
            <h2 id="pillars-heading" className="crz-big-statement">
              Every price we publish must do three things: cross-check sources,
              fail closed on doubt, and defend real crashes.
            </h2>
          </div>

          <div className="crz-pillars">
            {pillars.map((col) => (
              <article key={col.title} className="crz-pillar">
                <div className="crz-pillar-head">
                  <h3>{col.title}</h3>
                  <p>{col.desc}</p>
                </div>
                <div className="crz-pillar-foot">
                  <div className="crz-includes-label">Includes</div>
                  <ul>
                    {col.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* 4. Hairline Scorecard Table */}
        <section className="crz-section" aria-labelledby="score-heading">
          <div className="crz-container">
            <div className="crz-sec-header">
              <span className="crz-sec-label">Scorecard</span>
              <h2 id="score-heading" className="crz-sec-heading">
                Pool A vs Pool B vs Shield
              </h2>
            </div>

            <div className="crz-table-wrap">
              <table className="crz-table">
                <thead>
                  <tr>
                    <th>Scenario</th>
                    <th>Stock Pool (Pool A)</th>
                    <th>Bulwark Pool (Pool B)</th>
                    <th>Shield Account</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td data-label="Scenario">
                      <strong>S1</strong> · Over-borrow (×100)
                    </td>
                    <td data-label="Stock Pool (Pool A)">
                      <span className="crz-badge bad">{s1a?.verdict ?? "POOL DRAINED"}</span>
                      <div className="crz-cell-sub mono">
                        {s1a ? `${fmtUsd(s1a.bobUsdcReceived)} @ ${fmtUsd(s1a.oraclePriceAfterSpike)}` : "Not run"}
                      </div>
                    </td>
                    <td data-label="Bulwark Pool (Pool B)">
                      <span className="crz-badge good">{s1b?.verdict ?? "ATTACK BLOCKED"}</span>
                      <div className="crz-cell-sub mono">
                        {s1b ? `AMBER · legit ${fmtUsd(s1b.bobUsdcReceived)} OK` : "Not run"}
                      </div>
                    </td>
                    <td data-label="Shield Account" className="crz-cell-muted">
                      Rejected at oracle
                    </td>
                  </tr>
                  <tr>
                    <td data-label="Scenario">
                      <strong>S2</strong> · Wrongful liquidation (−45%)
                    </td>
                    <td data-label="Stock Pool (Pool A)">
                      <span className="crz-badge bad">{s2a?.verdict ?? "ALICE LIQUIDATABLE"}</span>
                      <div className="crz-cell-sub mono">
                        {s2a ? `HF ${fmtHf(s2a.initialHealthFactor)} → ${fmtHf(s2a.afterDropHealthFactor)}` : "Not run"}
                      </div>
                    </td>
                    <td data-label="Bulwark Pool (Pool B)">
                      <span className="crz-badge good">{s2b?.verdict ?? "ALICE SAFE"}</span>
                      <div className="crz-cell-sub mono">
                        {s2b ? `HF ${fmtHf(s2b.afterDropHealthFactor)} · rejected (#1211)` : "Not run"}
                      </div>
                    </td>
                    <td data-label="Shield Account" className="crz-cell-muted">
                      Not triggered
                    </td>
                  </tr>
                  <tr>
                    <td data-label="Scenario">
                      <strong>S3</strong> · Source blackout
                    </td>
                    <td data-label="Stock Pool (Pool A)" className="crz-cell-muted">
                      No reference check
                    </td>
                    <td data-label="Bulwark Pool (Pool B)">
                      <span className="crz-badge good">{s3b?.verdict ?? "BLOCKED: NO SECOND SOURCE"}</span>
                      <div className="crz-cell-sub mono">RED · lastprice = None</div>
                    </td>
                    <td data-label="Shield Account" className="crz-cell-muted">
                      Pool halted cleanly
                    </td>
                  </tr>
                  <tr>
                    <td data-label="Scenario">
                      <strong>S4</strong> · Honest crash
                    </td>
                    <td data-label="Stock Pool (Pool A)" className="crz-cell-muted">
                      HF drops to {s4 ? fmtHf(s4.hfBeforeDefend) : "1.2750"}
                    </td>
                    <td data-label="Bulwark Pool (Pool B)" className="crz-cell-muted">
                      Tracks consensus drop
                    </td>
                    <td data-label="Shield Account">
                      <span className="crz-badge good">{s4?.verdict ?? "DEFENDED"}</span>
                      <div className="crz-cell-sub mono">
                        {s4 ? `HF ${fmtHf(s4.hfBeforeDefend)} → ${fmtHf(s4.hfAfterDefend)} · repaid ${fmtUsd(s4.repaid)}` : "Not run"}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="crz-honesty-bar">
              <strong>Transparency:</strong> Mock pool tokens (<code>tUSTRY</code>,{" "}
              <code>tUSDC</code>, <code>tXLM</code>) use controllable DEMO stand-in
              feeds (<code>chaos_feed</code>, <code>ref_feed_1</code>,{" "}
              <code>ref_feed_2</code>). Oracle v1 is bound to Pool B; Oracle v2 adds
              Chainlink and oldest-timestamp reporting.{" "}
              <strong>Testnet-only and unaudited.</strong>
            </p>
          </div>
        </section>

        {/* 5. Latest On-Chain Proof */}
        <section id="proof" className="crz-section crz-section-tint" aria-labelledby="proof-heading">
          <div className="crz-container">
            <div className="crz-sec-header">
              <span className="crz-sec-label">On-chain receipts</span>
              <h2 id="proof-heading" className="crz-sec-heading">
                Latest proof
              </h2>
            </div>

            <ul className="crz-proof-list">
              {proofItems.map((item) => (
                <li key={`${item.code}-${item.txHash}`} className="crz-proof-row">
                  <span className={`crz-proof-code tone-${item.tone}`}>{item.code}</span>
                  <div className="crz-proof-body">
                    <strong>{item.title}</strong>
                    <span className="mono">{item.detail}</span>
                  </div>
                  <div className="crz-proof-actions">
                    <CopyButton value={item.txHash} label={`${item.code} tx hash`} />
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="crz-underline-link mono"
                    >
                      {shortHash(item.txHash)} <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 6. Run it yourself */}
        <section id="run-it" className="crz-section" aria-labelledby="run-heading">
          <div className="crz-container">
            <div className="crz-sec-header">
              <span className="crz-sec-label">Verify locally</span>
              <h2 id="run-heading" className="crz-sec-heading">
                Run it yourself
              </h2>
            </div>

            <div className="crz-run-grid">
              <div className="crz-run-col">
                <div className="crz-col-kicker">Commands</div>
                {commands.map((c) => (
                  <div key={c.cmd} className="crz-cmd-row">
                    <div className="crz-cmd-head">
                      <span>{c.label}</span>
                      <CopyButton value={c.cmd} label={c.label} />
                    </div>
                    <code className="crz-cmd-code">{c.cmd}</code>
                  </div>
                ))}
              </div>

              <div className="crz-run-col">
                <div className="crz-col-kicker">Deployed contracts (Testnet)</div>
                <div className="crz-addr-list">
                  {contracts.map((c) => (
                    <a
                      key={c.id}
                      href={`${DEPLOYMENT.explorerBase}/contract/${c.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="crz-addr-row"
                    >
                      <span>{c.name}</span>
                      <span className="mono crz-addr-id">
                        {shortHash(c.id)} <ArrowUpRight size={12} aria-hidden="true" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Built On Marquee */}
        <section className="crz-marquee" aria-label="Built on">
          <div ref={marqueeTrackRef} className="crz-marquee-track">
            {[...PARTNERS, ...PARTNERS, ...PARTNERS, ...PARTNERS].map((name, i) => (
              <span
                key={`${name}-${i}`}
                className={`crz-marquee-word ${i % 2 === 1 ? "is-ghost" : ""}`}
                aria-hidden={i >= PARTNERS.length}
              >
                {name}
                <span className="crz-marquee-dot" aria-hidden="true">·</span>
              </span>
            ))}
          </div>
        </section>
      </main>

      <footer className="crz-footer crz-footer-fluid" aria-label="Closing call to action">
        <FluidShaderCanvas variant="hero" />
        <div className="crz-footer-grid">
          <div className="crz-footer-top">
            <div className="crz-footer-lead">
              <p className="crz-hero-eyebrow">
                Stellar Testnet · Open Source · MIT License
              </p>
              <h2 className="crz-footer-statement">
                Inspect every source, replay the attack, and verify on-chain.
              </h2>
            </div>

            <div className="crz-hero-actions">
              <Magnetic>
                <a href="#/app?tab=oracle" className="crz-split-btn crz-split-lg">
                  <span className="crz-split-label">Launch live dashboard</span>
                  <span className="crz-split-arrow" aria-hidden="true">
                    <ArrowRight size={16} strokeWidth={2} />
                  </span>
                </a>
              </Magnetic>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                className="crz-underline-link"
              >
                View source on GitHub <ArrowUpRight size={14} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="crz-footer-bottom">
            <div className="crz-footer-bar">
              <span className="crz-footer-word">BWK.</span>
              <div className="crz-footer-links">
                <a href="#/app?tab=oracle">Oracle</a>
                <a href="#/app?tab=replay">Replay</a>
                <a href="#/app?tab=shield">Shield</a>
                <a href="#top" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                  Back to top ↑
                </a>
              </div>
              <span className="mono crz-footer-note">MIT · Stellar Testnet · Unaudited</span>
            </div>

            <div ref={footerWordRef} className="crz-mega-word crz-footer-mega" aria-hidden="true">
              BULWARK
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
