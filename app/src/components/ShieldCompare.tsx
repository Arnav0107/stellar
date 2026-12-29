import { useEffect, useRef, useState } from "react";
import { FactoryShieldSummary, ShieldResultJson, fetchFactoryShields } from "../replay";
import { HealthFactorRing } from "./HealthFactorRing";
import { LiveStatusBar } from "./LiveStatusBar";

const PRICE_BEFORE = 0.118;
const PRICE_AFTER = 0.085;
const COLLATERAL = 100_000;
const BORROWED = 5_000;
const TRIGGER_HF = 1.3;

type LivePhase = "Position" | "Crash" | "Defended";

interface ShieldJobState {
  running: boolean;
  job: string | null;
  pool: string | null;
  logLines: string[];
  exitCode: number | null;
}

interface ShieldCompareProps {
  keeperOnline: boolean;
  shield: ShieldResultJson | null;
  job: ShieldJobState;
  lastRunFailed: boolean;
}

const isReducedMotion = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

function useTween(target: number | null, ms = 650): number | null {
  const [value, setValue] = useState<number | null>(target);
  const currentRef = useRef<number | null>(target);

  useEffect(() => {
    if (target === null || !Number.isFinite(target)) {
      currentRef.current = null;
      setValue(null);
      return;
    }
    const from = currentRef.current;
    if (isReducedMotion() || from === null || !Number.isFinite(from) || from === target) {
      currentRef.current = target;
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      const eased = 1 - Math.pow(1 - t, 3);
      const next = from + (target - from) * eased;
      currentRef.current = next;
      setValue(next);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);

  return value;
}

const STEP_BY_LABEL: Record<string, { step: number; text: string }> = {
  reset_feeds: {
    step: 2,
    text: "Finding the borrower's Shield account in ShieldFactory",
  },
  factory_lookup: {
    step: 3,
    text: "Preparing a clean position and supplying 100,000 tXLM as collateral",
  },
  factory_create_shield: {
    step: 3,
    text: "Preparing a clean position and supplying 100,000 tXLM as collateral",
  },
  unpause: {
    step: 3,
    text: "Preparing a clean position and supplying 100,000 tXLM as collateral",
  },
  set_params: {
    step: 3,
    text: "Preparing a clean position and supplying 100,000 tXLM as collateral",
  },
  cleanup_prior_debt: {
    step: 3,
    text: "Preparing a clean position and supplying 100,000 tXLM as collateral",
  },
  cleanup_prior_collateral: {
    step: 3,
    text: "Preparing a clean position and supplying 100,000 tXLM as collateral",
  },
  supply_collateral: {
    step: 4,
    text: "Borrowing 5,000 tUSDC through the Shield",
  },
  borrow: {
    step: 5,
    text: "Funding the Shield's repay reserve",
  },
  deposit_reserve: {
    step: 6,
    text: "Market crash: lowering tXLM from $0.118 to $0.085 on all three feeds",
  },
  crash_txlm_feeds: {
    step: 7,
    text: "Health factor is below 1.30: keeper is calling defend()",
  },
  defend: {
    step: 8,
    text: "Shield repaid part of the debt: reading the final values",
  },
};

function currentStepFromLogs(logLines: string[]): { step: number; text: string } {
  let current = {
    step: 1,
    text: "Resetting all price feeds to true prices",
  };
  for (const line of logLines) {
    const matches = line.matchAll(/\[([a-z0-9_]+)\]/g);
    for (const m of matches) {
      const next = STEP_BY_LABEL[m[1]];
      if (next) current = next;
    }
  }
  return current;
}

function phaseFromLogs(logLines: string[]): LivePhase {
  let seenCrash = false;
  let seenDefend = false;
  for (const line of logLines) {
    if (line.includes("[crash_txlm_feeds]")) seenCrash = true;
    if (line.includes("[defend]")) seenDefend = true;
  }
  if (seenDefend) return "Defended";
  if (seenCrash) return "Crash";
  return "Position";
}

function fmtUsd(v: number | null | undefined): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `$${v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

function fmtAmount(v: number | null | undefined, suffix = "tUSDC"): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  return `${v.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${suffix}`;
}

function dropUntilLiqText(hf: number | null): string {
  if (hf === null || !Number.isFinite(hf) || hf <= 0) return "—";
  const pct = (1 - 1 / hf) * 100;
  if (pct <= 0) return "0.0% (liquidatable)";
  return `${pct.toFixed(1)}%`;
}

export function ShieldCompare({ shield, job, lastRunFailed, keeperOnline }: ShieldCompareProps) {
  const isShieldJob = job.job === "shield";
  const isRunning = job.running && isShieldJob;
  const phase: LivePhase = isRunning ? phaseFromLogs(job.logLines) : "Defended";
  const liveStep = currentStepFromLogs(isShieldJob ? job.logLines : []);

  const [liveShield, setLiveShield] = useState<FactoryShieldSummary | null>(null);
  const [hasCompletedRun, setHasCompletedRun] = useState(false);
  const wasRunningRef = useRef(false);

  useEffect(() => {
    if (isRunning) {
      wasRunningRef.current = true;
      setHasCompletedRun(false);
    } else if (wasRunningRef.current) {
      wasRunningRef.current = false;
      if (!lastRunFailed) {
        setHasCompletedRun(true);
      }
    }
  }, [isRunning, lastRunFailed]);

  useEffect(() => {
    if (!isRunning) {
      setLiveShield(null);
      return;
    }

    let cancelled = false;
    const poll = async () => {
      try {
        const list = await fetchFactoryShields();
        if (cancelled) return;
        const match =
          (shield?.shieldId
            ? list.find((item) => item.shieldId === shield.shieldId)
            : undefined) ?? list[0] ?? null;
        setLiveShield(match);
      } catch {
        // Keep last polled snapshot during transient RPC failures
      }
    };

    poll();
    const id = window.setInterval(poll, 3000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [isRunning, shield?.shieldId]);

  const crashed = isRunning ? phase !== "Position" : true;
  const targetPrice = crashed ? PRICE_AFTER : PRICE_BEFORE;
  const targetCollateral = targetPrice * COLLATERAL;

  // Left column: Without Shield (calculated)
  const leftTargetHf = isRunning
    ? crashed
      ? shield?.hfBeforeDefend ?? 1.275
      : shield?.hfInitial ?? 1.77
    : shield
      ? shield.hfBeforeDefend ?? 1.275
      : null;
  const leftTargetDebt = isRunning || shield ? BORROWED : null;

  // Right column: With Shield
  const rightTargetHf = isRunning
    ? liveShield
      ? liveShield.healthFactor
      : phase === "Position"
        ? shield?.hfInitial ?? 1.77
        : phase === "Crash"
          ? shield?.hfBeforeDefend ?? 1.275
          : null
    : shield
      ? shield.hfAfterDefend
      : null;

  const rightTargetDebt = isRunning
    ? liveShield?.healthFactor === null
      ? null
      : phase === "Defended"
        ? null
        : BORROWED
    : shield
      ? BORROWED - shield.repaid
      : null;

  const rightTargetReserve = isRunning
    ? liveShield?.reserveUsd ?? null
    : shield?.reserveAfter ?? null;

  const rightTargetCap = isRunning
    ? liveShield?.remainingCap ?? null
    : shield?.remainingCap ?? null;

  const rightTargetRepaid = isRunning ? null : shield?.repaid ?? null;
  const rightTargetTip = isRunning ? null : shield?.tip ?? null;

  // Tweened values
  const price = useTween(targetPrice);
  const coll = useTween(targetCollateral);
  const leftHf = useTween(leftTargetHf);
  const leftDebt = useTween(leftTargetDebt);

  const rightHf = useTween(rightTargetHf);
  const rightDebt = useTween(rightTargetDebt);
  const rightReserve = useTween(rightTargetReserve);
  const rightCap = useTween(rightTargetCap);
  const rightRepaid = useTween(rightTargetRepaid);
  const rightTip = useTween(rightTargetTip);

  const leftStatus = lastRunFailed && !isRunning
    ? "Run failed"
    : !isRunning && !shield
      ? "No saved run"
      : isRunning && phase === "Position"
        ? "Safe before crash"
        : "At risk · exposed to further drop";

  const rightStatus = lastRunFailed && !isRunning
    ? "Run failed"
    : isRunning
      ? liveShield?.healthFactor === null
        ? "No debt (cleanup)"
        : phase === "Position"
          ? "Position open"
          : phase === "Crash"
            ? "Crash detected · below 1.30"
            : "Defending · waiting for result"
      : shield?.verdict === "DEFENDED"
        ? "Defended · HF restored"
        : shield
          ? `Verdict: ${shield.verdict}`
          : "No saved run";

  const headerTag = isRunning
    ? `Live · ${phase}`
    : lastRunFailed
      ? "Run failed"
      : shield?.ranAt
        ? `Last run · ${new Date(shield.ranAt).toLocaleString()}`
        : "No saved run";

  const statusTone =
    !isRunning && hasCompletedRun && !lastRunFailed && shield
      ? "done"
      : !isRunning && lastRunFailed
        ? "failed"
        : "neutral";

  const statusText = isRunning
    ? liveStep.text
    : statusTone === "done" && shield
      ? `Done: Shield repaid ${shield.repaid.toFixed(2)} tUSDC and health factor went ${(shield.hfBeforeDefend ?? 0).toFixed(2)} -> ${(shield.hfAfterDefend ?? 0).toFixed(2)}`
      : statusTone === "failed"
        ? `Run failed at step ${liveStep.step}/8. See the log above.`
        : keeperOnline
          ? "Last run shown. Click Run S4 (Shield) to watch it happen live."
          : "Showing the last saved testnet run. Live runs need the local keeper.";

  const progressPct = isRunning
    ? (liveStep.step / 8) * 100
    : statusTone === "done"
      ? 100
      : statusTone === "failed"
        ? (liveStep.step / 8) * 100
        : 0;

  return (
    <>
      <LiveStatusBar
        tone={statusTone}
        running={isRunning}
        stepLabel={isRunning ? `Step ${liveStep.step}/8` : undefined}
        text={statusText}
        progressPct={progressPct}
      />

      <div className="pool-grid">
      {/* LEFT: Without Shield */}
      <div className="card pool-col pool-a">
        <div className="pool-header">
          <div>
            <div className="eyebrow">
              Calculated: same loan with no Shield (not a separate on-chain position)
            </div>
            <h2>Without Shield</h2>
          </div>
          <span
            className={`status-chip ${
              lastRunFailed && !isRunning
                ? "status-stale"
                : isRunning && phase === "Position"
                  ? "status-used"
                  : "status-outlier"
            }`}
          >
            {isRunning ? `Live · ${phase}` : lastRunFailed ? "Run failed" : "Unprotected"}
          </span>
        </div>

        <div className="subpanel">
          <div className="subpanel-title">Position Snapshot (100,000 tXLM / 5,000 tUSDC)</div>
          <div className="price-grid">
            <div className="mini-stat">
              <span className="stat-label">tXLM price</span>
              <span className="stat-value mono">
                {price !== null ? `$${price.toFixed(3)}` : "—"}
              </span>
            </div>
            <div className="mini-stat">
              <span className="stat-label">Collateral value</span>
              <span className="stat-value mono">{fmtUsd(coll)}</span>
            </div>
            <div className="mini-stat">
              <span className="stat-label">Debt</span>
              <span className="stat-value mono">{fmtAmount(leftDebt)}</span>
            </div>
            <div className="mini-stat">
              <span className="stat-label">Further price drop until liquidation</span>
              <span className="stat-value mono">{dropUntilLiqText(leftHf)}</span>
            </div>
          </div>
        </div>

        <div className="subpanel">
          <div className="subpanel-title">Health &amp; Status</div>
          <div className="pos-row">
            <div>
              <div className="pos-name">Unprotected borrower</div>
              <div className="pos-nums">{leftStatus}</div>
            </div>
            <HealthFactorRing hf={leftHf} triggerHf={TRIGGER_HF} />
          </div>
        </div>
      </div>

      {/* RIGHT: With Shield */}
      <div className="card pool-col pool-b">
        <div className="pool-header">
          <div>
            <div className="eyebrow">Auto-repay smart account · Pool B</div>
            <h2>With Shield</h2>
          </div>
          <span
            className={`status-chip ${
              lastRunFailed && !isRunning
                ? "status-stale"
                : isRunning
                  ? "status-outlier"
                  : shield?.verdict === "DEFENDED"
                    ? "status-used"
                    : "status-stale"
            }`}
          >
            {headerTag}
          </span>
        </div>

        <div className="subpanel">
          <div className="subpanel-title">Position Snapshot (100,000 tXLM / 5,000 tUSDC)</div>
          <div className="price-grid">
            <div className="mini-stat">
              <span className="stat-label">tXLM price</span>
              <span className="stat-value mono">
                {price !== null ? `$${price.toFixed(3)}` : "—"}
              </span>
            </div>
            <div className="mini-stat">
              <span className="stat-label">Collateral value</span>
              <span className="stat-value mono">{fmtUsd(coll)}</span>
            </div>
            <div className="mini-stat">
              <span className="stat-label">Debt</span>
              <span className="stat-value mono">
                {isRunning && liveShield?.healthFactor === null
                  ? "No debt"
                  : isRunning && phase === "Defended"
                    ? "Pending"
                    : fmtAmount(rightDebt)}
              </span>
            </div>
            <div className="mini-stat">
              <span className="stat-label">Further price drop until liquidation</span>
              <span className="stat-value mono">{dropUntilLiqText(rightHf)}</span>
            </div>
          </div>
        </div>

        <div className="subpanel">
          <div className="subpanel-title">Shield Reserve &amp; Defense</div>
          <div className="price-grid">
            <div className="mini-stat">
              <span className="stat-label">Shield reserve</span>
              <span className="stat-value mono">
                {isRunning && rightTargetReserve === null
                  ? "Pending"
                  : fmtAmount(rightReserve)}
              </span>
            </div>
            <div className="mini-stat">
              <span className="stat-label">Amount repaid</span>
              <span className="stat-value mono">
                {isRunning ? "Pending" : fmtAmount(rightRepaid)}
              </span>
            </div>
            <div className="mini-stat">
              <span className="stat-label">Keeper tip</span>
              <span className="stat-value mono">
                {isRunning ? "Pending" : fmtAmount(rightTip)}
              </span>
            </div>
            <div className="mini-stat">
              <span className="stat-label">Remaining 24h cap</span>
              <span className="stat-value mono">
                {isRunning && rightTargetCap === null
                  ? "Pending"
                  : fmtAmount(rightCap)}
              </span>
            </div>
          </div>
        </div>

        <div className="subpanel">
          <div className="subpanel-title">Health &amp; Status</div>
          <div className="pos-row">
            <div>
              <div className="pos-name">Shield account</div>
              <div className="pos-nums">{rightStatus}</div>
            </div>
            <HealthFactorRing hf={rightHf} triggerHf={TRIGGER_HF} />
          </div>
        </div>
      </div>
      </div>
    </>
  );
}
