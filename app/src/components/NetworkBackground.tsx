interface NetworkBackgroundProps {
  interactive?: boolean;
  dimmed?: boolean;
}

/**
 * Pure Swiss architectural drafting grid on white paper (replaces dark neon canvas).
 * Zero runtime overhead, 100% static under reduced motion, honors dimmed prop.
 */
export function NetworkBackground({ dimmed = false }: NetworkBackgroundProps) {
  return (
    <div
      className={`swiss-bg ${dimmed ? "swiss-bg-dim" : ""}`}
      aria-hidden="true"
    >
      <div className="swiss-bg-lines" />
    </div>
  );
}
