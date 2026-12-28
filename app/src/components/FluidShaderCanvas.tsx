import { useEffect, useRef } from "react";
import { useReducedMotion } from "./MotionPrimitives";

interface FluidShaderCanvasProps {
  className?: string;
  /** "hero" = deep glossy obsidian black liquid ink; "subtle" = lighter graphite sheen */
  variant?: "hero" | "subtle";
}

const VERT_SRC = `
attribute vec2 a_pos;
void main() {
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

// Domain-warped fractional Brownian motion (fBM) glossy black liquid ink shader.
// Original GLSL written for Bulwark; zero external WebGL libraries required.
const FRAG_SRC = `
precision highp float;

uniform vec2 u_res;
uniform float u_time;
uniform vec2 u_mouse;
uniform vec2 u_vel;
uniform float u_variant;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
  for (int i = 0; i < 5; i++) {
    v += a * noise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = gl_FragCoord.xy / u_res.xy;
  float aspect = u_res.x / max(u_res.y, 1.0);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0) * 2.15;

  // Pointer swirl displacement
  vec2 m = (u_mouse - 0.5) * vec2(aspect, 1.0) * 2.15;
  float dist = length(p - m);
  float pull = exp(-dist * 2.2);
  p += u_vel * pull * 0.65;
  p += (p - m) * pull * -0.14;

  float t = u_time * 0.16;

  // Double domain warping -> silky liquid black ink folds
  vec2 q = vec2(
    fbm(p + vec2(0.0, t)),
    fbm(p + vec2(5.2, 1.3 - t * 0.8))
  );

  vec2 r = vec2(
    fbm(p + 3.1 * q + vec2(1.7 + t * 0.5, 9.2)),
    fbm(p + 3.1 * q + vec2(8.3 - t * 0.4, 2.8))
  );

  float f = fbm(p + 2.6 * r + pull * 0.45);

  // Specular ridge lighting simulating wet glossy black oil/ink
  float eps = 0.015;
  float fx = fbm(p + 2.6 * r + vec2(eps, 0.0));
  float fy = fbm(p + 2.6 * r + vec2(0.0, eps));
  vec3 n = normalize(vec3((f - fx) * 6.5, (f - fy) * 6.5, 1.0));
  vec3 lightDir = normalize(vec3(-0.35 + (u_mouse.x - 0.5) * 0.8, 0.45 + (u_mouse.y - 0.5) * 0.8, 0.82));
  float spec = pow(max(dot(n, lightDir), 0.0), 22.0);
  float rim = smoothstep(0.45, 0.92, f);

  // Deep pure black base with liquid charcoal & silver specular silk highlights
  vec3 base = vec3(0.012, 0.012, 0.014);
  vec3 inkMid = vec3(0.085, 0.088, 0.098);
  vec3 silk = vec3(0.32, 0.33, 0.37);
  vec3 highlight = vec3(0.76, 0.78, 0.82);

  vec3 col = mix(base, inkMid, smoothstep(0.18, 0.72, f));
  col = mix(col, silk, rim * 0.48 * u_variant);
  col += highlight * spec * 0.52 * u_variant;
  col += vec3(0.24, 0.25, 0.28) * pull * 0.28 * u_variant;

  // Subtle vignette so crisp hero typography pops cleanly
  float vig = smoothstep(1.45, 0.35, length((uv - 0.5) * vec2(1.05, 1.15)));
  col *= mix(0.62, 1.0, vig);

  gl_FragColor = vec4(col, 1.0);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const s = gl.createShader(type);
  if (!s) return null;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    gl.deleteShader(s);
    return null;
  }
  return s;
}

export function FluidShaderCanvas({ className, variant = "hero" }: FluidShaderCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext("webgl", {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: "high-performance",
    });
    if (!gl) return;

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return;

    const prog = gl.createProgram();
    if (!prog) return;
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const aPos = gl.getAttribLocation(prog, "a_pos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const uRes = gl.getUniformLocation(prog, "u_res");
    const uTime = gl.getUniformLocation(prog, "u_time");
    const uMouse = gl.getUniformLocation(prog, "u_mouse");
    const uVel = gl.getUniformLocation(prog, "u_vel");
    const uVariant = gl.getUniformLocation(prog, "u_variant");

    const mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
    const vel = { x: 0, y: 0 };

    const resize = () => {
      const parent = canvas.parentElement;
      const w = parent ? parent.clientWidth : window.innerWidth;
      const h = parent ? parent.clientHeight : window.innerHeight;
      // Render slightly below native DPR for silky 60fps liquid motion
      const scale = Math.min(window.devicePixelRatio || 1, 1.25) * 0.85;
      canvas.width = Math.max(1, Math.floor(w * scale));
      canvas.height = Math.max(1, Math.floor(h * scale));
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = 1.0 - (e.clientY - rect.top) / rect.height;
      if (nx >= -0.1 && nx <= 1.1 && ny >= -0.1 && ny <= 1.1) {
        mouse.tx = Math.max(0, Math.min(1, nx));
        mouse.ty = Math.max(0, Math.min(1, ny));
      }
    };

    resize();
    window.addEventListener("resize", resize);
    if (!reducedMotion) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
    }

    gl.useProgram(prog);
    gl.uniform1f(uVariant, variant === "hero" ? 1.0 : 0.65);

    const renderFrame = (timeS: number) => {
      const dx = mouse.tx - mouse.x;
      const dy = mouse.ty - mouse.y;
      mouse.x += dx * 0.08;
      mouse.y += dy * 0.08;
      vel.x = vel.x * 0.9 + dx * 2.2;
      vel.y = vel.y * 0.9 + dy * 2.2;

      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform1f(uTime, timeS);
      gl.uniform2f(uMouse, mouse.x, mouse.y);
      gl.uniform2f(uVel, vel.x, vel.y);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };

    // Always render initial frame so static/reduced-motion still shows rich liquid obsidian
    renderFrame(1.4);

    let rafId = 0;
    const start = performance.now();
    const loop = (now: number) => {
      if (!document.hidden && !reducedMotion) {
        renderFrame(1.4 + (now - start) / 1000);
        rafId = window.requestAnimationFrame(loop);
      }
    };

    const onVis = () => {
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
      document.addEventListener("visibilitychange", onVis);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("visibilitychange", onVis);
      gl.deleteBuffer(buf);
      gl.deleteProgram(prog);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [reducedMotion, variant]);

  return (
    <canvas
      ref={canvasRef}
      className={className ? `fluid-shader-canvas ${className}` : "fluid-shader-canvas"}
      aria-hidden="true"
    />
  );
}
