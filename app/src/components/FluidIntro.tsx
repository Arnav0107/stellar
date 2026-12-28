import { useEffect, useState } from "react";
import { AnimatePresence, animate, motion } from "motion/react";
import { useReducedMotion } from "./MotionPrimitives";

let hasPlayedIntro = false;
const LETTERS = ["B", "U", "L", "W", "A", "R", "K"];

interface FluidIntroProps {
  onComplete?: () => void;
}

/**
 * CRZ.STUDIO-faithful opening sequence:
 * 1. Pure #ffffff canvas with massive bottom-aligned BULWARK.
 * 2. Tracking `0% → 100%` counter riding above the rising wordmark.
 * 3. Each letter rises staggered from a clipped baseline mask carrying liquid
 *    black/obsidian fluid energy inside the letterform, solidifying to crisp ink at 100%.
 * 4. Smoothly sweeps upward in a viscous black-ink wipe to reveal the live interactive
 *    WebGL fBM black fluid hero beneath.
 */
export function FluidIntro({ onComplete }: FluidIntroProps) {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => !reducedMotion && !hasPlayedIntro);
  const [phase, setPhase] = useState<"loading" | "pour" | "done">("loading");
  const [pct, setPct] = useState(0);

  useEffect(() => {
    if (reducedMotion || hasPlayedIntro) {
      hasPlayedIntro = true;
      setVisible(false);
      onComplete?.();
      return;
    }

    document.body.style.overflow = "hidden";

    const controls = animate(0, 100, {
      duration: 1.45,
      ease: [0.65, 0, 0.35, 1],
      onUpdate: (v) => setPct(Math.round(v)),
      onComplete: () => {
        setPct(100);
        setPhase("pour");
      },
    });

    const revealTimer = window.setTimeout(() => {
      setPhase("done");
      document.body.style.overflow = "";
    }, 1820);

    const endTimer = window.setTimeout(() => {
      hasPlayedIntro = true;
      setVisible(false);
      onComplete?.();
    }, 2680);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        controls.stop();
        window.clearTimeout(revealTimer);
        window.clearTimeout(endTimer);
        hasPlayedIntro = true;
        document.body.style.overflow = "";
        setVisible(false);
        onComplete?.();
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      controls.stop();
      window.clearTimeout(revealTimer);
      window.clearTimeout(endTimer);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [reducedMotion, onComplete]);

  if (reducedMotion || !visible) return null;

  // How many letters have risen based on live percentage
  const trackX = `${Math.min(92, Math.max(0, pct * 0.9))}%`;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className={`crz-loader ${phase === "pour" ? "is-pour" : ""} ${phase === "done" ? "is-done" : ""}`}
          aria-hidden="true"
          animate={
            phase === "done"
              ? { clipPath: "inset(0% 0% 100% 0%)" }
              : { clipPath: "inset(0% 0% 0% 0%)" }
          }
          transition={{ duration: 1.05, ease: [0.77, 0, 0.175, 1] }}
        >
          {/* Rising liquid black curtain that floods behind the letters right before reveal */}
          <motion.div
            className="crz-loader-flood"
            initial={{ y: "102%" }}
            animate={phase === "pour" || phase === "done" ? { y: "0%" } : { y: "102%" }}
            transition={{ duration: 0.55, ease: [0.76, 0, 0.24, 1] }}
          />

          <div className="crz-loader-stage">
            <motion.div
              className="crz-loader-pct-track"
              animate={phase === "pour" ? { opacity: 0, y: -12 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
            >
              <span className="crz-loader-pct mono" style={{ left: trackX }}>
                {pct}%
              </span>
            </motion.div>

            <div className="crz-loader-word" aria-hidden="true">
              {LETTERS.map((ch, i) => {
                const startAt = i * 11;
                const localProgress = Math.max(0, Math.min(1, (pct - startAt) / 28));
                // Smooth cubic ease-out per letter
                const eased = 1 - Math.pow(1 - localProgress, 3);
                const ty = (1 - eased) * 108;
                return (
                  <span key={`${ch}-${i}`} className="crz-loader-mask">
                    <span
                      className={`crz-loader-char ${pct >= 98 ? "is-solid" : ""}`}
                      style={{
                        transform: `translate3d(0, ${ty.toFixed(2)}%, 0)`,
                        color: phase === "pour" || phase === "done" ? "#ffffff" : undefined,
                      }}
                    >
                      {ch}
                    </span>
                  </span>
                );
              })}
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
