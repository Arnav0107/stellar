import { useEffect, useRef } from "react";

interface NetworkBackgroundProps {
  interactive?: boolean;
  dimmed?: boolean;
}

interface NodeDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
}

export function NetworkBackground({
  interactive = false,
  dimmed = false,
}: NetworkBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reducedMotion =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;

    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const count = Math.max(20, Math.min(48, Math.floor((width * height) / 32000)));
    const nodes: NodeDot[] = Array.from({ length: count }, (_, i) => {
      const rx = ((i * 73) % 100) / 100;
      const ry = ((i * 137) % 100) / 100;
      const angle = ((i * 53) % 360) * (Math.PI / 180);
      const speed = 0.18 + (i % 5) * 0.05;
      return {
        x: rx * width,
        y: ry * height,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        r: 1.2 + (i % 3) * 0.4,
      };
    });

    const pointer = { x: -9999, y: -9999, active: false };
    const onPointerMove = (e: MouseEvent) => {
      if (!interactive) return;
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      pointer.active = true;
    };
    const onPointerLeave = () => {
      pointer.active = false;
    };

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };

    window.addEventListener("resize", onResize);
    if (interactive) {
      window.addEventListener("mousemove", onPointerMove, { passive: true });
      window.addEventListener("mouseleave", onPointerLeave);
    }

    const dotAlpha = dimmed ? 0.18 : 0.34;
    const lineAlpha = dimmed ? 0.05 : 0.11;
    const maxDist = 140;

    const drawFrame = () => {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        if (!reducedMotion) {
          if (interactive && pointer.active) {
            const dx = a.x - pointer.x;
            const dy = a.y - pointer.y;
            const d2 = dx * dx + dy * dy;
            const repelR = 120;
            if (d2 > 1 && d2 < repelR * repelR) {
              const d = Math.sqrt(d2);
              const force = ((repelR - d) / repelR) * 0.4;
              a.x += (dx / d) * force;
              a.y += (dy / d) * force;
            }
          }
          a.x += a.vx;
          a.y += a.vy;
          if (a.x < 0) a.x = width;
          if (a.x > width) a.x = 0;
          if (a.y < 0) a.y = height;
          if (a.y > height) a.y = 0;
        }

        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < maxDist) {
            const alpha = lineAlpha * (1 - dist / maxDist);
            ctx.strokeStyle = `rgba(96, 165, 250, ${alpha.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
        }
      }

      for (const n of nodes) {
        ctx.fillStyle = `rgba(148, 163, 184, ${dotAlpha})`;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawFrame();

    // Cap canvas loop at ~30 FPS and pause when tab is hidden
    let rafId = 0;
    let lastTs = 0;
    const minFrameMs = 1000 / 30;
    const loop = (ts: number) => {
      if (!document.hidden && !reducedMotion) {
        if (ts - lastTs >= minFrameMs) {
          lastTs = ts;
          drawFrame();
        }
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const onVisibilityChange = () => {
      if (document.hidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
      } else if (!reducedMotion && !rafId) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    if (!reducedMotion) {
      rafId = window.requestAnimationFrame(loop);
      document.addEventListener("visibilitychange", onVisibilityChange);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      if (interactive) {
        window.removeEventListener("mousemove", onPointerMove);
        window.removeEventListener("mouseleave", onPointerLeave);
      }
    };
  }, [interactive, dimmed]);

  return (
    <div
      className={`net-bg ${dimmed ? "net-bg-dim" : ""}`}
      aria-hidden="true"
    >
      <div className="net-bg-grid" />
      <div className="net-bg-glow" />
      <canvas ref={canvasRef} className="net-bg-canvas" />
    </div>
  );
}
