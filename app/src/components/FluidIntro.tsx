import { useEffect, useState } from "react";
import { AnimatePresence, animate, motion } from "motion/react";
import { useReducedMotion } from "./MotionPrimitives";

// Module-level flag: plays on every fresh page load/refresh, skipped on SPA return from #/app
let hasPlayedIntro = false;

interface FluidIntroProps {
  onComplete?: () => void;
}

/**
 * Viscous black fluid opening curtain inspired by crz.studio's monochrome ink intro.
 * Uses pure GPU-composited SVG bezier waves + soft graphite liquid sheen (zero WebGL bloat).
 * Automatically skipped when `prefers-reduced-motion: reduce` is active.
 */
export function FluidIntro({ onComplete }: FluidIntroProps) {
  const reducedMotion = useReducedMotion();
  const [visible, setVisible] = useState(() => !reducedMotion && !hasPlayedIntro);
  const [exiting, setExiting] = useState(false);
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
      duration: 1.15,
      ease: [0.65, 0, 0.35, 1],
      onUpdate: (v) => setPct(Math.round(v)),
      onComplete: () => {
        setPct(100);
        setExiting(true);
        document.body.style.overflow = "";
      },
    });

    const hideTimer = window.setTimeout(() => {
      hasPlayedIntro = true;
      setVisible(false);
      onComplete?.();
    }, 2200);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        controls.stop();
        window.clearTimeout(hideTimer);
        document.body.style.overflow = "";
        setExiting(true);
        window.setTimeout(() => {
          hasPlayedIntro = true;
          setVisible(false);
          onComplete?.();
        }, 350);
      }
    };
    window.addEventListener("keydown", onKey);

    return () => {
      controls.stop();
      window.clearTimeout(hideTimer);
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [reducedMotion, onComplete]);

  if (reducedMotion || !visible) return null;

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className={`fluid-intro ${exiting ? "is-exiting" : ""}`}
          aria-hidden="true"
          initial={{ y: "0%" }}
          animate={exiting ? { y: "-128%" } : { y: "0%" }}
          transition={{ duration: 0.92, ease: [0.76, 0, 0.24, 1] }}
        >
          {/* Main liquid obsidian body */}
          <div className="fluid-body">
            {/* Ambient drifting liquid ink lobes */}
            <div className="fluid-lobes">
              <div className="fluid-lobe fluid-lobe-1" />
              <div className="fluid-lobe fluid-lobe-2" />
              <div className="fluid-lobe fluid-lobe-3" />
            </div>

            {/* Subtle SVG turbulence grain sheen for tactile fluid surface */}
            <svg className="fluid-grain" width="100%" height="100%" aria-hidden="true">
              <filter id="bwk-fluid-noise">
                <feTurbulence
                  type="fractalNoise"
                  baseFrequency="0.72"
                  numOctaves="2"
                  stitchTiles="stitch"
                />
                <feColorMatrix type="saturate" values="0" />
              </filter>
              <rect width="100%" height="100%" filter="url(#bwk-fluid-noise)" opacity="0.065" />
            </svg>

            {/* Centered crisp Swiss loader frame */}
            <motion.div
              className="fluid-center"
              animate={exiting ? { y: -36, opacity: 0 } : { y: 0, opacity: 1 }}
              transition={{ duration: 0.42, ease: [0.23, 1, 0.32, 1] }}
            >
              <div className="fluid-word">BULWARK</div>
              <div className="fluid-meta-row">
                <span className="fluid-brand">BWK.</span>
                <span className="fluid-pct mono">{String(pct).padStart(3, "0")}%</span>
              </div>
              <div className="fluid-bar-track">
                <div
                  className="fluid-bar-fill"
                  style={{ transform: `scaleX(${pct / 100})` }}
                />
              </div>
            </motion.div>
          </div>

          {/* Trailing organic black fluid wave edge */}
          <svg
            className="fluid-wave"
            viewBox="0 0 1440 220"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <motion.path
              fill="#000000"
              initial={{
                d: "M0,0 L1440,0 L1440,18 C1180,58 920,4 700,40 C460,76 210,12 0,48 Z",
              }}
              animate={
                exiting
                  ? {
                      d: "M0,0 L1440,0 L1440,86 C1160,218 890,72 640,174 C380,224 190,104 0,148 Z",
                    }
                  : {
                      d: [
                        "M0,0 L1440,0 L1440,18 C1180,58 920,4 700,40 C460,76 210,12 0,48 Z",
                        "M0,0 L1440,0 L1440,42 C1120,10 880,68 620,26 C370,0 180,62 0,24 Z",
                        "M0,0 L1440,0 L1440,18 C1180,58 920,4 700,40 C460,76 210,12 0,48 Z",
                      ],
                    }
              }
              transition={
                exiting
                  ? { duration: 0.85, ease: [0.65, 0, 0.35, 1] }
                  : { duration: 2.2, repeat: Infinity, ease: "easeInOut" }
              }
            />
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
