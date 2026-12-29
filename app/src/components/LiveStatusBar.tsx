interface LiveStatusBarProps {
  tone: "neutral" | "done" | "failed";
  running: boolean;
  stepLabel?: string;
  text: string;
  progressPct: number;
}

const isReducedMotion = () =>
  typeof window !== "undefined" &&
  (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);

export function LiveStatusBar({
  tone,
  running,
  stepLabel,
  text,
  progressPct,
}: LiveStatusBarProps) {
  const colors =
    tone === "done"
      ? {
          bg: "var(--green-bg)",
          border: "var(--green-border)",
          fg: "var(--green)",
          bar: "var(--green)",
        }
      : tone === "failed"
        ? {
            bg: "var(--red-bg)",
            border: "var(--red-border)",
            fg: "var(--red)",
            bar: "var(--red)",
          }
        : {
            bg: "var(--paper)",
            border: "var(--line)",
            fg: "var(--ink)",
            bar: "var(--ink)",
          };

  const clampedPct = Math.max(0, Math.min(100, progressPct));

  return (
    <>
      <style>{`
        @keyframes shield-live-pulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.35; transform: scale(0.82); }
        }
        .shield-live-dot {
          width: 8px;
          height: 8px;
          border-radius: 999px;
          background: currentColor;
          flex-shrink: 0;
          animation: shield-live-pulse 1.2s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .shield-live-dot {
            animation: none !important;
          }
        }
      `}</style>
      <div
        aria-live="polite"
        style={{
          position: "sticky",
          top: 72,
          zIndex: 15,
          background: colors.bg,
          border: `1px solid ${colors.border}`,
          color: colors.fg,
          borderRadius: 6,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "10px 14px",
            fontSize: 13.5,
            lineHeight: 1.35,
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          }}
        >
          {running && <span className="shield-live-dot" aria-hidden="true" />}
          {stepLabel && (
            <span className="mono" style={{ fontWeight: 600, flexShrink: 0 }}>
              {stepLabel}
            </span>
          )}
          <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
            {text}
          </span>
        </div>
        <div
          aria-hidden="true"
          style={{
            height: 3,
            width: "100%",
            background: "rgba(128, 128, 128, 0.16)",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${clampedPct}%`,
              background: colors.bar,
              transition: isReducedMotion() ? "none" : "width 0.35s ease",
            }}
          />
        </div>
      </div>
    </>
  );
}
