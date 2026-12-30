import { useEffect, useRef, useState } from "react";

// Scenario inputs, mirroring replay/shield.mjs and replay/lib.mjs
export const PRICE_BEFORE = 0.118;
export const PRICE_AFTER = 0.085;
export const COLLATERAL = 100_000;
export const BORROWED = 5_000;
export const TRIGGER_HF = 1.3;
export const TARGET_HF = 1.6;

export const isReducedMotion = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

export function useTween(target: number, ms?: number): number;
export function useTween(target: number | null, ms?: number): number | null;
/** Eases the displayed number toward its target (respects reduced motion and null targets). */
export function useTween(target: number | null, ms = 900): number | null {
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
