import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Layers,
  ShieldCheck,
} from "lucide-react";
import { BUNDLED_RESULTS, BUNDLED_SHIELD } from "../bundledResults";
import { DEPLOYMENT } from "../oracle";
import { ReplayResultJson, getExtendedDeployment } from "../replay";
import { TopBar } from "./TopBar";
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
      className="copy-btn"
      onClick={onCopy}
      aria-label={label ? `Copy ${label}` : "Copy to clipboard"}
      title={copied ? "Copied!" : "Copy"}
    >
      {copied ? <Check size={14} /> : <Copy size={14} />}
      <span>{copied ? "Copied" : "Copy"}</span>
    </button>
  );
}

const PARTNERS = [
  "STELLAR",
  "BLEND",
  "REFLECTOR",
  "REDSTONE",
  "CHAINLINK",
] as const;

export function LandingPage() {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const heroWordRef = useRef<HTMLHeadingElement | null>(null);
  const marqueeTrackRef = useRef<HTMLDivElement | null>(null);

  const s1a = BUNDLED_RESULTS.s1A;
  const s1b = BUNDLED_RESULTS.s1B;
  const s2a = BUNDLED_RESULTS.s2A;
  const s2b = BUNDLED_RESULTS.s2B;
  const s3b = BUNDLED_RESULTS.s3B;
  const s4 = BUNDLED_SHIELD;
  const ext = getExtendedDeployment();
  const hasV2 = Boolean(DEPLOYMENT.contracts.bulwarkOracleV2);

  // Lazy-load Lenis (smooth scroll) & GSAP + ScrollTrigger ONLY on landing route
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
          duration: 1.05,
          easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
          smoothWheel: true,
        });

        let rafId = 0;
        const onLenisScroll = () => ScrollTrigger.update();
        lenis.on("scroll", onLenisScroll);
        const raf = (time: number) => {
          lenis.raf(time);
          rafId = window.requestAnimationFrame(raf);
        };
        rafId = window.requestAnimationFrame(raf);

        destroyLenis = () => {
          window.cancelAnimationFrame(rafId);
          lenis.off("scroll", onLenisScroll);
          lenis.destroy();
        };

        const ctx = gsap.context(() => {
          if (heroWordRef.current) {
            gsap.to(heroWordRef.current, {
              yPercent: 22,
              opacity: 0.25,
              ease: "none",
              scrollTrigger: {
                trigger: ".land-hero",
                start: "top top",
                end: "bottom top",
                scrub: 0.4,
              },
            });
          }

          gsap.fromTo(
            ".scenario-card",
            { y: 28, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.65,
              stagger: 0.08,
              ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: ".scenario-grid",
                start: "top 82%",
                once: true,
              },
            }
          );

          gsap.fromTo(
            ".value-card",
            { y: 22, opacity: 0 },
            {
              y: 0,
              opacity: 1,
              duration: 0.6,
              stagger: 0.07,
              ease: "power3.out",
              clearProps: "transform",
              scrollTrigger: {
                trigger: ".value-grid",
                start: "top 84%",
                once: true,
              },
            }
          );

          if (marqueeTrackRef.current) {
            gsap.to(marqueeTrackRef.current, {
              xPercent: -50,
              duration: 28,
              ease: "none",
              repeat: -1,
            });
          }
        }, rootRef);

        revertGsap = () => ctx.revert();
      } catch {
        // Progressive enhancement: content remains completely visible if chunks fail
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
      title: "Shield defend repaid debt within 24h cap",
      detail: s4
        ? `HF ${fmtHf(s4.hfBeforeDefend)} → ${fmtHf(s4.hfAfterDefend)} · repaid ${fmtUsd(s4.repaid)}`
        : "Defended honest crash",
      txHash: s4Tx.txHash!,
      url: s4Tx.explorerUrl!,
      tone: "green",
      ts: s4?.ranAt ?? "",
    },
    s3bTx && {
      code: "S3",
      title: "Pool B failed closed on source blackout",
      detail: `RED · lastprice = None · ${s3b?.verdict ?? "BLOCKED: NO SECOND SOURCE"}`,
      txHash: s3bTx.txHash!,
      url: s3bTx.explorerUrl!,
      tone: "green",
      ts: s3b?.ranAt ?? "",
    },
    s2bTx && {
      code: "S2B",
      title: "Pool B rejected wrongful −45% liquidation",
      detail: `AMBER · HF ${fmtHf(s2b?.afterDropHealthFactor)} · ${s2b?.verdict ?? "ALICE SAFE"}`,
      txHash: s2bTx.txHash!,
      url: s2bTx.explorerUrl!,
      tone: "green",
      ts: s2b?.ranAt ?? "",
    },
    s2aTx && {
      code: "S2A",
      title: "Stock Pool A opened auction on fake −45% crash",
      detail: `HF ${fmtHf(s2a?.initialHealthFactor)} → ${fmtHf(s2a?.afterDropHealthFactor)} · ${s2a?.verdict ?? "ALICE LIQUIDATABLE"}`,
      txHash: s2aTx.txHash!,
      url: s2aTx.explorerUrl!,
      tone: "red",
      ts: s2a?.ranAt ?? "",
    },
    s1bTx && {
      code: "S1B",
      title: "Pool B blocked ×100 over-borrow; normal borrow passed",
      detail: `${s1b?.verdict ?? "ATTACK BLOCKED"} · legit ${fmtUsd(s1b?.bobUsdcReceived)} OK`,
      txHash: s1bTx.txHash!,
      url: s1bTx.explorerUrl!,
      tone: "green",
      ts: s1b?.ranAt ?? "",
    },
    s1aTx && {
      code: "S1A",
      title: "Stock Pool A drained on single manipulated feed",
      detail: `Borrowed ${fmtUsd(s1a?.bobUsdcReceived)} vs ${fmtUsd(s1a?.trueCollateralUsd)} real collateral`,
      txHash: s1aTx.txHash!,
      url: s1aTx.explorerUrl!,
      tone: "red",
      ts: s1a?.ranAt ?? "",
    },
  ].filter((x): x is NonNullable<typeof x> => Boolean(x));

  const commands = [
    {
      label: "Run end-to-end S1–S4 demo",
      cmd: "bash scripts/demo.sh",
    },
    {
      label: "Start local keeper server",
      cmd: "node keeper/server.mjs",
    },
    {
      label: "Launch dashboard locally",
      cmd: "npm --prefix app run dev -- --host 127.0.0.1 --port 5173",
    },
    {
      label: "Build & verify frontend",
      cmd: "npm --prefix app run build",
    },
  ];

  const contracts = [
    hasV2 && {
      name: "Bulwark Oracle v2 (BTC/BTCDEMO/XLM)",
      id: DEPLOYMENT.contracts.bulwarkOracleV2!,
    },
    {
      name: "Bulwark Oracle v1 (Pool B)",
      id: DEPLOYMENT.contracts.bulwarkOracle,
    },
    ext.pools?.A?.id && {
      name: "Pool A · Stock (raw chaos_feed)",
      id: ext.pools.A.id,
    },
    ext.pools?.B?.id && {
      name: "Pool B · Protected (Oracle v1)",
      id: ext.pools.B.id,
    },
    DEPLOYMENT.contracts.shieldFactory && {
      name: "ShieldFactory",
      id: DEPLOYMENT.contracts.shieldFactory,
    },
    {
      name: "Reflector SEP-40",
      id: DEPLOYMENT.contracts.reflector,
    },
    {
      name: "RedStone Multi-feed",
      id: DEPLOYMENT.contracts.redstoneMulti,
    },
    DEPLOYMENT.contracts.chainlinkProxy && {
      name: "Chainlink Data Feeds Proxy",
      id: DEPLOYMENT.contracts.chainlinkProxy,
    },
  ].filter((x): x is { name: string; id: string } => Boolean(x));

  const scenarioCards = [
    {
      code: "S1",
      title: "Over-Borrow Spike",
      sub: "YieldBlox-style ×100 thin-feed pump",
      leftLabel: "Pool A · Stock",
      leftVerdict: s1a?.verdict ?? "POOL DRAINED",
      leftMetric: s1a ? fmtUsd(s1a.bobUsdcReceived) : "$939,141.68",
      leftBad: true,
      rightLabel: "Pool B · Bulwark",
      rightVerdict: s1b?.verdict ?? "ATTACK BLOCKED",
      rightMetric: s1b ? `${fmtUsd(s1b.bobUsdcReceived)} legit` : "Blocked (#1205)",
      tab: "replay",
    },
    {
      code: "S2",
      title: "Wrongful Liquidation",
      sub: "Synthetic −45% single-feed crash",
      leftLabel: "Pool A · Stock",
      leftVerdict: s2a?.verdict ?? "ALICE LIQUIDATABLE",
      leftMetric: s2a ? `HF ${fmtHf(s2a.afterDropHealthFactor)}` : "HF 0.9735",
      leftBad: true,
      rightLabel: "Pool B · Bulwark",
      rightVerdict: s2b?.verdict ?? "ALICE SAFE",
      rightMetric: s2b ? `HF ${fmtHf(s2b.afterDropHealthFactor)}` : "HF 1.7700",
      tab: "replay",
    },
    {
      code: "S3",
      title: "Oracle Blackout",
      sub: "Reference feeds cleared — quorum lost",
      leftLabel: "Single Feed",
      leftVerdict: "NO QUORUM CHECK",
      leftMetric: "Blindly trusts 1 feed",
      leftBad: true,
      rightLabel: "Pool B · Bulwark",
      rightVerdict: s3b?.verdict ?? "BLOCKED: NO SECOND SOURCE",
      rightMetric: "RED · None (halted)",
      tab: "replay",
    },
    {
      code: "S4",
      title: "Honest Crash Defense",
      sub: "Real drop triggers 24h-capped Shield",
      leftLabel: "Without Shield",
      leftVerdict: "EXPOSED LOAN",
      leftMetric: s4 ? `HF ${fmtHf(s4.hfBeforeDefend)}` : "HF 1.2750",
      leftBad: true,
      rightLabel: "With Shield",
      rightVerdict: s4?.verdict ?? "DEFENDED",
      rightMetric: s4 ? `HF ${fmtHf(s4.hfAfterDefend)}` : "HF 1.6000",
      tab: "shield",
    },
  ];

  return (
    <div ref={rootRef} className="land-root" id="top">
      <a href="#land-main" className="skip-link">
        Skip to content
      </a>

      <TopBar mode="landing" />

      <main id="land-main">
        {/* 1. Full-bleed athletic hero */}
        <section className="land-hero" aria-label="Bulwark overview">
          <div className="hero-art" aria-hidden="true">
            <div className="hero-band-grid" />
            <div className="hero-glow" />
            <svg
              className="hero-shield-svg"
              viewBox="0 0 600 680"
              fill="none"
            >
              <path
                d="M120 40H480L560 120V320C560 475 450 580 300 640C150 580 40 475 40 320V120L120 40Z"
                stroke="rgba(59, 130, 246, 0.22)"
                strokeWidth="1.5"
              />
              <path
                d="M168 100H432L494 162V312C494 432 412 518 300 568C188 518 106 432 106 312V162L168 100Z"
                stroke="rgba(244, 245, 247, 0.08)"
                strokeWidth="1"
              />
              <line x1="0" y1="260" x2="600" y2="260" stroke="rgba(59, 130, 246, 0.14)" strokeDasharray="6 8" />
              <line x1="0" y1="340" x2="600" y2="340" stroke="rgba(244, 245, 247, 0.07)" />
              <line x1="0" y1="420" x2="600" y2="420" stroke="rgba(59, 130, 246, 0.14)" strokeDasharray="6 8" />
            </svg>
          </div>

          <div className="land-container hero-content">
            <motion.p
              className="hero-eyebrow"
              initial={reducedMotion ? false : { opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
            >
              STELLAR HACKS: FULL ORBIT // TESTNET LIVE // UNAUDITED
            </motion.p>

            <motion.h1
              ref={heroWordRef}
              className="hero-massive-word"
              initial={reducedMotion ? false : { opacity: 0, y: 26 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
            >
              BULWARK
            </motion.h1>

            <motion.p
              className="hero-two-line"
              initial={reducedMotion ? false : { opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12, duration: 0.65, ease: [0.16, 1, 0.3, 1] }}
            >
              BUILT TO HOLD.
              <br />
              <span>PRICED TO BE TRUSTED.</span>
            </motion.p>

            <motion.div
              className="hero-cta-row"
              initial={reducedMotion ? false : { opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.24, duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
            >
              <Magnetic>
                <a href="#/app?tab=replay" className="btn-primary btn-lg">
                  <span>Watch the exploit replay</span>
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              </Magnetic>
              <a
                href={GITHUB_URL}
                target="_blank"
                rel="noreferrer"
                className="btn-secondary btn-lg"
              >
                Read the code
                <ArrowUpRight size={15} aria-hidden="true" />
              </a>
            </motion.div>

            <motion.div
              className="hero-proof-strip"
              initial={reducedMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.38, duration: 0.55 }}
            >
              <div className="proof-metric">
                <strong>
                  $<CountUp value={10} decimals={0} />M
                </strong>
                <span>Exploit replayed</span>
              </div>
              <div className="proof-metric">
                <strong>
                  <CountUp value={3} decimals={0} />
                </strong>
                <span>Real oracles</span>
              </div>
              <div className="proof-metric">
                <strong>
                  <CountUp value={4} decimals={0} />
                </strong>
                <span>Testnet scenarios</span>
              </div>
              <div className="proof-metric">
                <strong>SEP-40</strong>
                <span>Stellar Testnet</span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* 2. About: "An oracle that refuses fake prices" */}
        <section className="land-section" aria-labelledby="about-heading">
          <div className="land-container">
            <div className="sec-head">
              <span className="sec-kicker">01 // DEFENSE DOCTRINE</span>
              <h2 id="about-heading" className="sec-title">
                An oracle that refuses fake prices.
              </h2>
              <p className="sec-prose">
                Modelled on the{" "}
                <a href={YIELDBLOX_URL} target="_blank" rel="noreferrer">
                  February 2026 YieldBlox incident
                </a>
                , where one thin-market DEX feed spiked ~100× and let an
                attacker drain over $10M. Bulwark drops outliers before a pool
                can lend against them — and defends users when real crashes hit.
              </p>
            </div>

            <div className="value-grid">
              <article className="value-card">
                <div className="value-top">
                  <span className="value-num">01</span>
                  <Layers size={20} className="value-icon" aria-hidden="true" />
                </div>
                <h3>Cross-check</h3>
                <p>
                  Normalizes Reflector (14dp, s), RedStone (8dp, ms), and
                  Chainlink (18dp, s) into one SEP-40 median. Pyth is not
                  integrated.
                </p>
              </article>

              <article className="value-card">
                <div className="value-top">
                  <span className="value-num">02</span>
                  <AlertTriangle size={20} className="value-icon" aria-hidden="true" />
                </div>
                <h3>Fail-closed tiers</h3>
                <p>
                  Publishes GREEN within ±1%, AMBER when outliers are excluded
                  (±3%), and returns <code>None</code> (RED) when quorum breaks.
                </p>
              </article>

              <article className="value-card">
                <div className="value-top">
                  <span className="value-num">03</span>
                  <ShieldCheck size={20} className="value-icon" aria-hidden="true" />
                </div>
                <h3>24h Shield</h3>
                <p>
                  During an honest crash, permissionless keepers call{" "}
                  <code>defend()</code> on a user&apos;s smart account to repay
                  debt inside a rolling 24-hour cap.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* 3. Scenario cards grid S1–S4 */}
        <section
          id="scenarios"
          className="land-section land-section-alt"
          aria-labelledby="scenarios-heading"
        >
          <div className="land-container">
            <div className="sec-head sec-head-split">
              <div>
                <span className="sec-kicker">02 // VERIFIED REPLAYS</span>
                <h2 id="scenarios-heading" className="sec-title">
                  Four rounds. Pool A vs Pool B.
                </h2>
              </div>
              <a href="#/app?tab=replay" className="btn-secondary">
                Open Live Replay
                <ArrowRight size={15} aria-hidden="true" />
              </a>
            </div>

            <div className="scenario-grid">
              {scenarioCards.map((sc) => (
                <a
                  key={sc.code}
                  href={`#/app?tab=${sc.tab}`}
                  className="scenario-card"
                >
                  <div className="scenario-card-top">
                    <span className="scenario-code-lg">{sc.code}</span>
                    <ArrowUpRight size={18} className="scenario-arrow" aria-hidden="true" />
                  </div>
                  <h3 className="scenario-card-title">{sc.title}</h3>
                  <p className="scenario-card-sub">{sc.sub}</p>

                  <div className="scenario-verdicts">
                    <div className="sv-box sv-bad">
                      <span className="sv-label">{sc.leftLabel}</span>
                      <span className="sv-verdict">{sc.leftVerdict}</span>
                      <span className="sv-metric mono">{sc.leftMetric}</span>
                    </div>
                    <div className="sv-box sv-good">
                      <span className="sv-label">{sc.rightLabel}</span>
                      <span className="sv-verdict">{sc.rightVerdict}</span>
                      <span className="sv-metric mono">{sc.rightMetric}</span>
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* 4. Comparison Table */}
        <section className="land-section" aria-labelledby="compare-heading">
          <div className="land-container">
            <div className="sec-head">
              <span className="sec-kicker">03 // SCORECARD</span>
              <h2 id="compare-heading" className="sec-title">
                Stock pool vs Bulwark vs Shield.
              </h2>
            </div>

            <div className="comp-table-wrap">
              <table className="comp-table">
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
                      <span className="comp-code">S1</span>
                      <span className="comp-name">Over-borrow (×100)</span>
                    </td>
                    <td data-label="Stock Pool (Pool A)">
                      <span className="comp-badge bad">{s1a?.verdict ?? "POOL DRAINED"}</span>
                      <div className="comp-num mono">
                        {s1a
                          ? `${fmtUsd(s1a.bobUsdcReceived)} borrowed @ ${fmtUsd(s1a.oraclePriceAfterSpike)}`
                          : "Bundled run missing"}
                      </div>
                    </td>
                    <td data-label="Bulwark Pool (Pool B)">
                      <span className="comp-badge good">{s1b?.verdict ?? "ATTACK BLOCKED"}</span>
                      <div className="comp-num mono">
                        {s1b
                          ? `AMBER · legit ${fmtUsd(s1b.bobUsdcReceived)} OK`
                          : "Bundled run missing"}
                      </div>
                    </td>
                    <td data-label="Shield Account">
                      <span className="comp-muted">Not needed (attack rejected at oracle)</span>
                    </td>
                  </tr>

                  <tr>
                    <td data-label="Scenario">
                      <span className="comp-code">S2</span>
                      <span className="comp-name">Wrongful liquidation (−45%)</span>
                    </td>
                    <td data-label="Stock Pool (Pool A)">
                      <span className="comp-badge bad">{s2a?.verdict ?? "ALICE LIQUIDATABLE"}</span>
                      <div className="comp-num mono">
                        {s2a
                          ? `HF ${fmtHf(s2a.initialHealthFactor)} → ${fmtHf(s2a.afterDropHealthFactor)}`
                          : "Bundled run missing"}
                      </div>
                    </td>
                    <td data-label="Bulwark Pool (Pool B)">
                      <span className="comp-badge good">{s2b?.verdict ?? "ALICE SAFE"}</span>
                      <div className="comp-num mono">
                        {s2b
                          ? `HF ${fmtHf(s2b.afterDropHealthFactor)} · auction rejected (#1211)`
                          : "Bundled run missing"}
                      </div>
                    </td>
                    <td data-label="Shield Account">
                      <span className="comp-muted">Not triggered (outlier dropped)</span>
                    </td>
                  </tr>

                  <tr>
                    <td data-label="Scenario">
                      <span className="comp-code">S3</span>
                      <span className="comp-name">Blackout (single source)</span>
                    </td>
                    <td data-label="Stock Pool (Pool A)">
                      <span className="comp-muted">No reference check (single feed)</span>
                    </td>
                    <td data-label="Bulwark Pool (Pool B)">
                      <span className="comp-badge good">{s3b?.verdict ?? "BLOCKED: NO SECOND SOURCE"}</span>
                      <div className="comp-num mono">RED · lastprice = None (fail-closed)</div>
                    </td>
                    <td data-label="Shield Account">
                      <span className="comp-muted">Pool halted cleanly</span>
                    </td>
                  </tr>

                  <tr>
                    <td data-label="Scenario">
                      <span className="comp-code">S4</span>
                      <span className="comp-name">Honest crash (Shield)</span>
                    </td>
                    <td data-label="Stock Pool (Pool A)">
                      <span className="comp-muted">
                        Exposed: HF drops to {s4 ? fmtHf(s4.hfBeforeDefend) : "1.2750"}
                      </span>
                    </td>
                    <td data-label="Bulwark Pool (Pool B)">
                      <span className="comp-muted">Reflects real consensus drop</span>
                    </td>
                    <td data-label="Shield Account">
                      <span className="comp-badge good">{s4?.verdict ?? "DEFENDED"}</span>
                      <div className="comp-num mono">
                        {s4
                          ? `HF ${fmtHf(s4.hfBeforeDefend)} → ${fmtHf(s4.hfAfterDefend)} · repaid ${fmtUsd(s4.repaid)}`
                          : "Bundled run missing"}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            <p className="honesty-note">
              <strong>Demo transparency:</strong> Mock pool tokens (
              <code>tUSTRY</code>, <code>tUSDC</code>, <code>tXLM</code>) use
              controllable DEMO stand-in feeds (<code>chaos_feed</code>,{" "}
              <code>ref_feed_1</code>, <code>ref_feed_2</code>). Live Oracle v1
              is bound to Pool B; Oracle v2 adds Chainlink (<code>BTC</code>{" "}
              uses 3 real feeds only) and oldest-timestamp reporting. All
              contracts are <strong>testnet-only and unaudited</strong>.
            </p>
          </div>
        </section>

        {/* 5. Latest On-Chain Proof */}
        <section
          id="proof"
          className="land-section land-section-alt"
          aria-labelledby="proof-heading"
        >
          <div className="land-container">
            <div className="sec-head">
              <span className="sec-kicker">04 // ON-CHAIN RECEIPTS</span>
              <h2 id="proof-heading" className="sec-title">
                Latest on-chain proof.
              </h2>
            </div>

            <ul className="proof-list">
              {proofItems.map((item) => (
                <li key={`${item.code}-${item.txHash}`} className="proof-row">
                  <span className={`proof-code proof-${item.tone}`}>
                    {item.code}
                  </span>
                  <div className="proof-body">
                    <strong>{item.title}</strong>
                    <span className="proof-detail mono">{item.detail}</span>
                  </div>
                  <div className="proof-actions">
                    <CopyButton value={item.txHash} label={`${item.code} tx hash`} />
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="proof-link mono"
                    >
                      {shortHash(item.txHash)}
                      <ArrowUpRight size={13} aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 6. Run it yourself */}
        <section
          id="run-it"
          className="land-section"
          aria-labelledby="run-heading"
        >
          <div className="land-container">
            <div className="sec-head">
              <span className="sec-kicker">05 // VERIFY LOCALLY</span>
              <h2 id="run-heading" className="sec-title">
                Run it yourself.
              </h2>
            </div>

            <div className="run-grid">
              <div className="run-col">
                <h3 className="run-col-title">Commands</h3>
                <div className="cmd-list">
                  {commands.map((c) => (
                    <div key={c.cmd} className="cmd-card">
                      <div className="cmd-card-head">
                        <span>{c.label}</span>
                        <CopyButton value={c.cmd} label={c.label} />
                      </div>
                      <code className="cmd-code">{c.cmd}</code>
                    </div>
                  ))}
                </div>
              </div>

              <div className="run-col">
                <h3 className="run-col-title">Deployed Contracts (Testnet)</h3>
                <div className="addr-list">
                  {contracts.map((c) => (
                    <a
                      key={c.id}
                      href={`${DEPLOYMENT.explorerBase}/contract/${c.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="addr-row"
                    >
                      <span className="addr-name">{c.name}</span>
                      <span className="addr-id mono">
                        {shortHash(c.id)}
                        <ArrowUpRight size={13} aria-hidden="true" />
                      </span>
                    </a>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 7. Built on strip (GSAP marquee) */}
        <section className="marquee-section" aria-label="Built on">
          <div className="marquee-label">BUILT ON</div>
          <div className="marquee-viewport">
            <div ref={marqueeTrackRef} className="marquee-track">
              {[...PARTNERS, ...PARTNERS, ...PARTNERS, ...PARTNERS].map(
                (name, i) => (
                  <span
                    key={`${name}-${i}`}
                    className={`marquee-word ${i % 2 === 1 ? "is-outline" : ""}`}
                    aria-hidden={i >= PARTNERS.length}
                  >
                    {name}
                    <span className="marquee-sep" aria-hidden="true">
                      /
                    </span>
                  </span>
                )
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="land-footer">
        <div className="land-container land-footer-inner">
          <span>BULWARK · MIT LICENSE · STELLAR TESTNET · UNAUDITED</span>
          <div className="land-footer-links">
            <a href="#/app?tab=oracle">Oracle</a>
            <a href="#/app?tab=replay">Replay</a>
            <a href="#/app?tab=shield">Shield</a>
            <a href={GITHUB_URL} target="_blank" rel="noreferrer">
              GitHub ↗
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
