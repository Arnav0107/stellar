import { useEffect, useState } from "react";
import { DEPLOYMENT } from "../oracle";
import { BlackoutResultJson } from "../replay";
import { HealthFactorRing } from "./HealthFactorRing";
import { isReducedMotion, useTween } from "./shieldScenario";

interface BlackoutJobState {
  running: boolean;
  job: string | null;
  logLines: string[];
}

interface BlackoutSectionProps {
  blackout: BlackoutResultJson | null;
  serverOnline: boolean | null;
  job: BlackoutJobState;
  onRunBlackout: () => void;
}

const STAGES = [
  {
    label: "1. Record",
    text: "Keeper records Shield B's health factor while oracle prices are available.",
  },
  {
    label: "2. Blackout",
    text: "Reference feeds go offline; Bulwark Oracle returns NO PRICE (RED).",
  },
  {
    label: "3. defend() fails",
    text: "Normal defend() is rejected in simulation (no transaction) because no price is available.",
  },
  {
    label: "4. Blackout Repay",
    text: "Shield B executes blackout_repay using the recorded health snapshot, reducing debt without a price.",
  },
  {
    label: "5. Price returns",
    text: "Feeds return 20% lower; Shield A falls below 1.00 while Shield B stays above 1.00.",
  },
  {
    label: "6. Liquidation check",
    text: "Auction simulation confirms Shield A is LIQUIDATABLE while Shield B is SAFE.",
  },
];

function shortId(id: string): string {
  if (!id || id.length <= 12) return id || "—";
  return `${id.slice(0, 6)}…${id.slice(-5)}`;
}

function fmtUsd(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `$${v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtToken(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `${v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} tUSDC`;
}

function stepFromLogs(logLines: string[]): number {
  let step = 0;
  for (const line of logLines) {
    if (line.includes("[record_health]")) step = Math.max(step, 1);
    if (line.includes("[pre:defend_fail]")) step = Math.max(step, 2);
    if (line.includes("[blackout_and_defend_fail]")) step = Math.max(step, 3);
    if (line.includes("[blackout_repay]")) step = Math.max(step, 4);
    if (line.includes("[restore_feeds_lower]")) step = Math.max(step, 5);
    if (line.includes("[liquidation_check]")) step = Math.max(step, 5);
  }
  return step;
}

export function BlackoutSection({
  blackout,
  serverOnline,
  job,
  onRunBlackout,
}: BlackoutSectionProps) {
  const isLiveRunning = job.running && job.job === "blackout";
  const last = STAGES.length - 1;
  const [stage, setStage] = useState(() => (isReducedMotion() ? last : 0));
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (isLiveRunning) {
      setPlaying(false);
      setStage(stepFromLogs(job.logLines));
    }
  }, [isLiveRunning, job.logLines]);

  useEffect(() => {
    if (!playing || isLiveRunning) return;
    if (stage >= last) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setStage((s) => s + 1), 1600);
    return () => window.clearTimeout(id);
  }, [playing, stage, last, isLiveRunning]);

  const activeStage = isLiveRunning ? stepFromLogs(job.logLines) : stage;
  const isBlackoutPhase = activeStage >= 1 && activeStage <= 3;
  const afterBlackoutRepay = activeStage >= 3;
  const priceReturned = activeStage >= 4;
  const atVerdict = activeStage >= 5;

  const sideA = blackout?.shieldA ?? null;
  const sideB = blackout?.shieldB ?? null;

  // Derive collateral USD value from recorded HF, debt, and Pool B tXLM c_factor (0.75)
  const collValue = (
    hf: number | null | undefined,
    debt: number | null | undefined
  ): number | null => {
    if (
      hf === null ||
      hf === undefined ||
      debt === null ||
      debt === undefined ||
      !Number.isFinite(hf) ||
      !Number.isFinite(debt)
    ) {
      return null;
    }
    return (hf * debt) / 0.75;
  };

  const aTargetHf = isBlackoutPhase
    ? null
    : priceReturned
      ? sideA?.hfAfterRestore ?? null
      : sideA?.hfInitial ?? null;
  const bTargetHf = isBlackoutPhase
    ? null
    : priceReturned
      ? sideB?.hfAfterRestore ?? null
      : sideB?.hfInitial ?? null;

  const aTargetDebt = sideA ? (afterBlackoutRepay ? sideA.debtAfter : sideA.debtInitial) : null;
  const bTargetDebt = sideB ? (afterBlackoutRepay ? sideB.debtAfter : sideB.debtInitial) : null;

  const aTargetReserve = sideA
    ? afterBlackoutRepay
      ? sideA.reserveAfter
      : sideA.reserveInitial
    : null;
  const bTargetReserve = sideB
    ? afterBlackoutRepay
      ? sideB.reserveAfter
      : sideB.reserveInitial
    : null;

  const aTargetColl = isBlackoutPhase
    ? null
    : collValue(aTargetHf, aTargetDebt);
  const bTargetColl = isBlackoutPhase
    ? null
    : collValue(bTargetHf, bTargetDebt);

  const aHf = useTween(aTargetHf, 650);
  const bHf = useTween(bTargetHf, 650);
  const aDebt = useTween(aTargetDebt, 650);
  const bDebt = useTween(bTargetDebt, 650);
  const aReserve = useTween(aTargetReserve, 650);
  const bReserve = useTween(bTargetReserve, 650);
  const aColl = useTween(aTargetColl, 650);
  const bColl = useTween(bTargetColl, 650);

  const oracleBadge = isBlackoutPhase
    ? { label: "Oracle: NO PRICE (RED)", cls: "status-unavailable" }
    : priceReturned
      ? { label: "Oracle: Price back (−20%)", cls: "status-used" }
      : { label: "Oracle: Price OK", cls: "status-used" };

  return (
    <section className="card tunnel-card" aria-label="Blackout Repay replay">
      <div className="tunnel-head">
        <div>
          <div className="eyebrow">
            {blackout?.ranAt
              ? `Recorded run · ${new Date(blackout.ranAt).toLocaleString()}`
              : "No saved blackout run yet"}
          </div>
          <h2>Blackout Repay · Shield A (OFF) vs Shield B (ON)</h2>
          <p className="card-hint" style={{ marginTop: 4 }}>
            Testnet, mock price feeds. The blackout is simulated by clearing feeds. In this demo the keeper account also owns Shield B.
          </p>
        </div>

        <div className="tunnel-controls" style={{ flexWrap: "wrap" }}>
          {serverOnline === true && (
            <button
              type="button"
              className="btn-attack safe"
              style={{ padding: "6px 12px", fontSize: 12.5 }}
              disabled={job.running}
              onClick={onRunBlackout}
            >
              Run replay
            </button>
          )}
          <button
            type="button"
            className="btn-ghost small"
            disabled={isLiveRunning}
            onClick={() => {
              if (stage >= last) setStage(0);
              setPlaying((p) => !p);
            }}
          >
            {playing ? "Pause" : "Play"}
          </button>
          <button
            type="button"
            className="btn-ghost small"
            disabled={isLiveRunning}
            onClick={() => {
              setStage(0);
              setPlaying(true);
            }}
          >
            Replay
          </button>
          <button
            type="button"
            className="btn-ghost small"
            disabled={isLiveRunning}
            onClick={() => {
              setPlaying(false);
              setStage((s) => (s >= last ? 0 : s + 1));
            }}
          >
            Step ({activeStage + 1}/{STAGES.length})
          </button>
        </div>
      </div>

      <style>{`
        .blackout-stages {
          grid-template-columns: repeat(6, minmax(0, 1fr));
        }
        .blackout-stages::before, .blackout-stages::after { content: none; }
        @media (max-width: 720px) {
          .blackout-stages {
            grid-template-columns: repeat(3, minmax(0, 1fr));
            font-size: 10px;
          }
        }
      `}</style>
      <div
        className="tunnel-stages blackout-stages"
        role="list"
      >
        {STAGES.map((s, i) => (
          <div
            key={s.label}
            role="listitem"
            className={`tunnel-stage-col ${i <= activeStage ? "active" : ""} ${i === activeStage ? "current" : ""}`}
          >
            {s.label}
          </div>
        ))}
      </div>
      <p className="card-hint shield-caption" aria-live="polite">
        {STAGES[activeStage].text}
      </p>

      {isLiveRunning && job.logLines.length > 0 && (
        <pre className="live-log" style={{ marginBottom: 14 }}>
          <span className="log-running">● Running blackout replay…{"\n"}</span>
          {job.logLines.slice(-12).join("\n")}
        </pre>
      )}

      {/* Oracle status badge between the two columns */}
      <div
        style={{
          display: "flex",
          justifyContent: "center",
          marginBottom: 14,
        }}
      >
        <span className={`status-chip ${oracleBadge.cls}`} style={{ fontSize: 12.5 }}>
          {oracleBadge.label}
        </span>
      </div>

      <div className="pool-grid">
        {/* LEFT: Blackout Repay OFF */}
        <div className="card pool-col pool-a">
          <div className="pool-header">
            <div>
              <div className="eyebrow">Shield A · Pool B</div>
              <h2>Blackout Repay OFF</h2>
              {sideA?.shieldId && (
                <a
                  href={`${DEPLOYMENT.explorerBase}/contract/${sideA.shieldId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="pool-link"
                >
                  <code>{shortId(sideA.shieldId)}</code> ↗
                </a>
              )}
            </div>
            {atVerdict && sideA ? (
              <span className="verdict-badge verdict-bad">{sideA.auctionOutcome}</span>
            ) : (
              <span className="status-chip status-outlier">Disabled</span>
            )}
          </div>

          <div className="subpanel">
            <div className="subpanel-title">Position</div>
            <div className="price-grid">
              <div className="mini-stat">
                <span className="stat-label">Debt</span>
                <span className="stat-value mono">{fmtToken(aDebt)}</span>
              </div>
              <div className="mini-stat">
                <span className="stat-label">Reserve</span>
                <span className="stat-value mono">{fmtToken(aReserve)}</span>
              </div>
              <div className="mini-stat">
                <span className="stat-label">Collateral value</span>
                <span className="stat-value mono">
                  {isBlackoutPhase ? "unknown" : fmtUsd(aColl)}
                </span>
              </div>
            </div>
          </div>

          <div className="subpanel">
            <div className="subpanel-title">Health Factor</div>
            <div className="pos-row">
              <div>
                <div className="pos-name">Shield A</div>
                <div className="pos-nums">
                  {isBlackoutPhase
                    ? "unknown (oracle RED)"
                    : atVerdict && sideA
                      ? `Liquidation check: ${sideA.auctionOutcome} (simulated, succeeded)`
                      : "No blackout protection"}
                </div>
              </div>
              {isBlackoutPhase ? (
                <span className="status-chip status-unavailable">unknown</span>
              ) : (
                <HealthFactorRing hf={aHf} triggerHf={1.1} />
              )}
            </div>
          </div>
        </div>

        {/* RIGHT: Blackout Repay ON */}
        <div className="card pool-col pool-b">
          <div className="pool-header">
            <div>
              <div className="eyebrow">Shield B · Pool B</div>
              <h2>Blackout Repay ON</h2>
              {sideB?.shieldId && (
                <a
                  href={`${DEPLOYMENT.explorerBase}/contract/${sideB.shieldId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="pool-link"
                >
                  <code>{shortId(sideB.shieldId)}</code> ↗
                </a>
              )}
            </div>
            {atVerdict && sideB ? (
              <span className="verdict-badge verdict-good">{sideB.auctionOutcome}</span>
            ) : (
              <span className="status-chip status-used">Enabled</span>
            )}
          </div>

          <div className="subpanel">
            <div className="subpanel-title">Position</div>
            <div className="price-grid">
              <div className="mini-stat">
                <span className="stat-label">Debt</span>
                <span className="stat-value mono">{fmtToken(bDebt)}</span>
              </div>
              <div className="mini-stat">
                <span className="stat-label">Reserve</span>
                <span className="stat-value mono">{fmtToken(bReserve)}</span>
              </div>
              <div className="mini-stat">
                <span className="stat-label">Collateral value</span>
                <span className="stat-value mono">
                  {isBlackoutPhase ? "unknown" : fmtUsd(bColl)}
                </span>
              </div>
            </div>
          </div>

          <div className="subpanel">
            <div className="subpanel-title">Health Factor &amp; Transactions</div>
            <div className="pos-row">
              <div>
                <div className="pos-name">Shield B</div>
                <div className="pos-nums">
                  {isBlackoutPhase
                    ? "unknown (oracle RED)"
                    : atVerdict && sideB
                      ? `Repaid ${fmtToken(sideB.repaid)} · auction rejected in simulation (no transaction)`
                      : "Protected by recorded HF"}
                </div>
              </div>
              {isBlackoutPhase ? (
                <span className="status-chip status-unavailable">unknown</span>
              ) : (
                <HealthFactorRing hf={bHf} triggerHf={1.3} />
              )}
            </div>
            {sideB && (
              <ul className="step-log" style={{ marginTop: 10 }}>
                {sideB.recordHealthTx && (
                  <li>
                    <span>record_health()</span>
                    <a
                      href={`${DEPLOYMENT.explorerBase}/tx/${sideB.recordHealthTx}`}
                      target="_blank"
                      rel="noreferrer"
                      className="tx-link"
                    >
                      {shortId(sideB.recordHealthTx)} ↗
                    </a>
                  </li>
                )}
                <li>
                  <span>defend() during blackout</span>
                  <span className="muted">rejected in simulation (no transaction)</span>
                </li>
                {sideB.blackoutRepayTx && (
                  <li>
                    <span>blackout_repay()</span>
                    <a
                      href={`${DEPLOYMENT.explorerBase}/tx/${sideB.blackoutRepayTx}`}
                      target="_blank"
                      rel="noreferrer"
                      className="tx-link"
                    >
                      {shortId(sideB.blackoutRepayTx)} ↗
                    </a>
                  </li>
                )}
                <li>
                  <span>Liquidation auction check</span>
                  <span className="muted">rejected in simulation (no transaction)</span>
                </li>
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
