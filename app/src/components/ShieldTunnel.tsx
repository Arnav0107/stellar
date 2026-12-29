import { useEffect, useRef, useState } from "react";
import { ShieldResultJson } from "../replay";
import { HealthFactorRing } from "./HealthFactorRing";

// Scenario inputs, mirroring replay/shield.mjs and replay/lib.mjs
const PRICE_BEFORE = 0.118;
const PRICE_AFTER = 0.085;
const COLLATERAL = 100_000;
const BORROWED = 5_000;
const TRIGGER_HF = 1.3;
const TARGET_HF = 1.6;

const STAGES = [
  { label: "1. Position", text: "Shield holds 100,000 tXLM and owes 5,000 tUSDC. Reserve is funded." },
  { label: "2. Crash", text: "All three feeds drop tXLM to $0.085. This is a real price move." },
  { label: "3. Trigger", text: "Health factor is below the 1.30 trigger, so a keeper may act." },
  { label: "4. Defend", text: "The Shield repays part of the debt from its own reserve and pays the keeper tip." },
  { label: "5. Safe", text: "Health factor is back at the 1.60 target." },
];

const reducedMotion = () =>
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

/** Eases the displayed number toward its target. */
function useTween(target: number, ms = 900): number {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (reducedMotion() || from === target) {
      current.current = target;
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / ms);
      current.current = from + (target - from) * (1 - Math.pow(1 - t, 3));
      setValue(current.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, ms]);
  return value;
}

const num = (v: number, dp = 2) =>
  v.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });

function Stat({
  label,
  value,
  target,
  format,
  max,
}: {
  label: string;
  value: number;
  target: number;
  format: (v: number) => string;
  max?: number;
}) {
  const moving = Math.abs(value - target) > 1e-4;
  return (
    <div className={`mini-stat shield-stat ${moving ? "is-changing" : ""}`}>
      <span className="stat-label">{label}</span>
      <span className="stat-value mono">{format(value)}</span>
      {max !== undefined && (
        <span className="shield-bar" aria-hidden="true">
          <span style={{ width: `${Math.max(0, Math.min(100, (value / max) * 100))}%` }} />
        </span>
      )}
    </div>
  );
}

export function ShieldTunnel({ shield }: { shield: ShieldResultJson }) {
  const last = STAGES.length - 1;
  const [stage, setStage] = useState(() => (reducedMotion() ? last : 0));
  const [playing, setPlaying] = useState(() => !reducedMotion());

  useEffect(() => {
    if (!playing) return;
    if (stage >= last) {
      setPlaying(false);
      return;
    }
    const id = window.setTimeout(() => setStage((s) => s + 1), 1600);
    return () => window.clearTimeout(id);
  }, [playing, stage, last]);

  const crashed = stage >= 1;
  const defended = stage >= 3;
  const paid = shield.repaid + shield.tip;
  const reserveAfter = shield.reserveAfter ?? 0;
  const capAfter = shield.remainingCap ?? 0;

  const targets = {
    price: crashed ? PRICE_AFTER : PRICE_BEFORE,
    hf: defended
      ? shield.hfAfterDefend ?? 0
      : crashed
        ? shield.hfBeforeDefend ?? 0
        : shield.hfInitial ?? 0,
    debt: defended ? BORROWED - shield.repaid : BORROWED,
    reserve: defended ? reserveAfter : reserveAfter + paid,
    cap: defended ? capAfter : capAfter + paid,
  };
  const price = useTween(targets.price);
  const hf = useTween(targets.hf);
  const debt = useTween(targets.debt);
  const reserve = useTween(targets.reserve);
  const cap = useTween(targets.cap);

  return (
    <section className="card tunnel-card" aria-label="Shield defense replay">
      <div className="tunnel-head">
        <div>
          <div className="eyebrow">Replay of testnet run</div>
          <h2>Shield Tunnel · S4 (Honest Crash)</h2>
        </div>
        <div className="tunnel-controls">
          <button
            type="button"
            className="btn-ghost small"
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
            onClick={() => {
              setPlaying(false);
              setStage((s) => (s >= last ? 0 : s + 1));
            }}
          >
            Step ({stage + 1}/{STAGES.length})
          </button>
        </div>
      </div>

      <div className="tunnel-stages shield-stages" role="list">
        {STAGES.map((s, i) => (
          <div
            key={s.label}
            role="listitem"
            className={`tunnel-stage-col ${i <= stage ? "active" : ""} ${i === stage ? "current" : ""}`}
          >
            {s.label}
          </div>
        ))}
      </div>
      <p className="card-hint shield-caption" aria-live="polite">{STAGES[stage].text}</p>

      <div className="shield-visual">
        <div className="shield-hf">
          <span className="stat-label">Health factor</span>
          <HealthFactorRing hf={hf} triggerHf={TRIGGER_HF} />
          <span className="muted">
            Trigger {TRIGGER_HF.toFixed(2)} · Target {TARGET_HF.toFixed(2)}
          </span>
        </div>
        <div className="price-grid">
          <Stat label="tXLM price" value={price} target={targets.price} format={(v) => `$${v.toFixed(3)}`} max={PRICE_BEFORE} />
          <Stat label="Collateral value" value={price * COLLATERAL} target={targets.price * COLLATERAL} format={(v) => `$${num(v)}`} max={PRICE_BEFORE * COLLATERAL} />
          <Stat label="Debt (tUSDC)" value={debt} target={targets.debt} format={num} max={BORROWED} />
          <Stat label="Shield reserve (tUSDC)" value={reserve} target={targets.reserve} format={num} max={reserveAfter + paid} />
          <Stat label="Keeper tip (tUSDC)" value={defended ? shield.tip : 0} target={defended ? shield.tip : 0} format={num} />
          <Stat label="Remaining 24h cap (tUSDC)" value={cap} target={targets.cap} format={num} max={shield.dailyCap} />
        </div>
      </div>
    </section>
  );
}
