import { useEffect, useRef, type ReactNode } from "react";

interface HeatPixelFieldProps {
  children?: ReactNode;
  className?: string;
  ariaLabel?: string;
  cell?: number;
  colors?: [string, string, string, string, string, string];
}

const HeatPixelField = ({
  children,
  className = "",
  ariaLabel = "Interactive pixel field",
  cell = 9,
  colors,
}: HeatPixelFieldProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!root || !canvas || !ctx) return;

    const styles = getComputedStyle(root);
    const primary = styles.getPropertyValue("--primary").trim();
    const fore = styles.getPropertyValue("--foreground").trim();
    const back = styles.getPropertyValue("--background").trim();
    const mix = (a: string, pct: number, b: string) => `color-mix(in srgb, ${a} ${pct}%, ${b})`;
    const palette = colors ?? [mix(primary, 30, back), mix(primary, 60, back), primary, mix(primary, 60, fore), mix(primary, 25, "white"), fore];
    const gridColor = mix(fore, 6, "transparent");
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = !window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const seed = Math.random() * 1000;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const brush = 10;
    const thresholds = [0.3, 0.46, 0.62, 0.78];

    let w = 0;
    let h = 0;
    let cols = 0;
    let rows = 0;
    let heat = new Float32Array(0);
    let time = 0;
    let intro = 0;
    let last = 0;
    let raf = 0;
    let shake = 0;
    let px = -1;
    let py = -1;
    let charging = false;
    let chargeStart = 0;
    let cx = 0;
    let cy = 0;
    let waves: { x: number; y: number; t0: number; pow: number }[] = [];

    const hash = (c: number, r: number) => {
      const n = Math.sin(c * 127.1 + r * 311.7 + seed * 0.13) * 43758.5453;
      return n - Math.floor(n);
    };

    const base = (nx: number, ny: number, t: number) => {
      const x = nx + Math.sin(ny * 5 + t * 0.5 + seed) * 0.05;
      const y = ny + Math.cos(nx * 5 - t * 0.4) * 0.05;
      const v =
        Math.sin(x * 5.6 + seed * 1.3 + t * 0.3) * Math.cos(y * 4.7 - seed * 0.7 + t * 0.22) +
        Math.sin((x * 1.4 + y * 1.7) * 4.1 - seed + t * 0.16) +
        Math.sin(y * 9 + seed * 2.1 + x * 3) * 0.5 +
        Math.sin(x * 13 - seed * 1.7) * 0.28;
      return 0.5 + 0.5 * (v / 2.55);
    };

    const deposit = (x: number, y: number, amount: number, sigma: number) => {
      const cc = x / cell;
      const cr = y / cell;
      const rad = Math.min(60, Math.ceil(sigma * 1.6));
      const inv = 1 / (2 * sigma * sigma * 0.18);
      for (let dr = -rad; dr <= rad; dr++) {
        for (let dc = -rad; dc <= rad; dc++) {
          const c = Math.floor(cc) + dc;
          const r = Math.floor(cr) + dr;
          if (c < 0 || r < 0 || c >= cols || r >= rows) continue;
          const dx = c + 0.5 - cc;
          const dy = r + 0.5 - cr;
          const wt = Math.exp(-(dx * dx + dy * dy) * inv);
          if (wt < 0.02) continue;
          const id = r * cols + c;
          heat[id] = Math.min(1, heat[id] + amount * wt);
        }
      }
    };

    const follow = (x: number, y: number) => {
      if (px < 0) {
        px = x;
        py = y;
      }
      const dx = x - px;
      const dy = y - py;
      const steps = Math.max(1, Math.min(48, Math.round(Math.hypot(dx, dy) / (cell * 0.8))));
      for (let s = 1; s <= steps; s++) {
        const f = s / steps;
        deposit(px + dx * f, py + dy * f, 0.16, brush);
      }
      px = x;
      py = y;
    };

    const resize = () => {
      const rect = root.getBoundingClientRect();
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      cols = Math.ceil(w / cell) + 1;
      rows = Math.ceil(h / cell) + 1;
      heat = new Float32Array(cols * rows);
      waves = [];
      px = -1;
      draw(0);
    };

    const local = (e: PointerEvent) => {
      const rect = root.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const onMove = (e: PointerEvent) => {
      if (touch || e.pointerType === "touch") return;
      const p = local(e);
      cx = p.x;
      cy = p.y;
      follow(p.x, p.y);
    };

    const onDown = (e: PointerEvent) => {
      if (touch || e.pointerType === "touch") return;
      const p = local(e);
      cx = p.x;
      cy = p.y;
      charging = true;
      chargeStart = time;
    };

    const onUp = () => {
      if (!charging) return;
      charging = false;
      const charge = Math.min((time - chargeStart) / 2.2, 1);
      waves.push({ x: cx, y: cy, t0: time, pow: 0.35 + charge * 2.1 });
    };

    const onLeave = () => {
      px = -1;
    };

    const draw = (dt: number) => {
      time += dt;
      intro = Math.min(intro + dt, 3);
      const introFrac = Math.min(intro / 1.6, 1);
      const decay = Math.pow(0.878, dt * 60);
      for (let i = 0; i < heat.length; i++) heat[i] *= decay;

      if (touch && !reduced) {
        const tx = w * (0.5 + 0.34 * Math.sin(time * 0.7));
        const ty = h * (0.55 + 0.25 * Math.sin(time * 0.9 + 1.3));
        follow(tx, ty);
      }

      if (charging) {
        const chg = Math.min((time - chargeStart) / 2.2, 1);
        deposit(cx, cy, 0.45 + chg * 0.5, brush * (2 + chg * 6));
        shake = Math.max(shake, 0.12 + chg * 0.35);
      }

      const diag = Math.hypot(w, h);
      for (let wi = waves.length - 1; wi >= 0; wi--) {
        const wv = waves[wi];
        const age = time - wv.t0;
        if (age > 1.5) {
          waves.splice(wi, 1);
          continue;
        }
        const radius = age * diag * 1.7;
        const sig = cell * 5.5 * wv.pow;
        const amp = Math.max(0, 1 - age / 1.5) * 1.2 * wv.pow;
        const inv = 1 / (2 * sig * sig);
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const dx = (c + 0.5) * cell - wv.x;
            const dy = (r + 0.5) * cell - wv.y;
            const d = Math.sqrt(dx * dx + dy * dy);
            const g = amp * Math.exp(-((d - radius) * (d - radius)) * inv);
            if (g > 0.02) {
              const id = r * cols + c;
              if (g > heat[id]) heat[id] = g;
            }
          }
        }
      }

      ctx.save();
      if (shake > 0.01) {
        shake *= Math.pow(0.9, dt * 60);
        ctx.translate((Math.random() - 0.5) * shake * 20, (Math.random() - 0.5) * shake * 20);
      } else shake = 0;
      ctx.clearRect(-40, -40, w + 80, h + 80);

      ctx.strokeStyle = gridColor;
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = 0; gx <= w; gx += cell) {
        ctx.moveTo(gx + 0.5, 0);
        ctx.lineTo(gx + 0.5, h);
      }
      for (let gy = 0; gy <= h; gy += cell) {
        ctx.moveTo(0, gy + 0.5);
        ctx.lineTo(w, gy + 0.5);
      }
      ctx.stroke();

      const fieldTop = h * 0.3;
      const size = cell - 1;
      for (let r = 0; r < rows; r++) {
        const y = r * cell;
        for (let c = 0; c < cols; c++) {
          let v = heat[r * cols + c] * 0.9;
          const ragged =
            Math.max(
              0,
              (Math.sin(c * 0.5 + seed) + Math.sin(c * 0.21 - seed * 1.3)) * 0.16 +
                hash(Math.floor(c / 2) + 3.3, Math.floor(r / 4)) * 0.6 +
                0.15
            ) *
            h *
            0.12;
          const inBand = y > fieldTop + ragged * 0.6 && y + ragged < h * 0.72;
          if (inBand && hash(c * 1.7 + 11.3, r * 1.3 + 5.1) < introFrac) {
            v +=
              base((c * cell) / w, y / h, time) +
              (hash(c, r) - 0.5) * 0.12 +
              Math.sin(c * 0.6 + r * 0.8 + time * 1.7) * 0.045;
          }
          if (v < thresholds[0]) continue;
          let color = palette[0];
          if (v >= thresholds[1]) color = palette[1];
          if (v >= thresholds[2]) color = palette[2];
          if (v >= thresholds[3]) color = palette[3];
          if (v >= 0.86 && v < 1.02) color = palette[4];
          if (v >= 1.02) color = palette[5];
          ctx.fillStyle = color;
          ctx.fillRect(c * cell, y, size, size);
        }
      }
      ctx.restore();
    };

    let visible = true;
    const loop = (ts: number) => {
      if (!visible) {
        raf = 0;
        return;
      }
      const dt = last ? Math.min((ts - last) / 1000, 0.05) : 0;
      last = ts;
      draw(dt);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf && !reduced) {
        last = 0;
        raf = requestAnimationFrame(loop);
      }
    });
    io.observe(root);

    const observer = new ResizeObserver(() => {
      const rect = root.getBoundingClientRect();
      if (Math.round(rect.width) !== Math.round(w) || Math.round(rect.height) !== Math.round(h)) resize();
    });
    observer.observe(root);
    resize();

    if (reduced) {
      intro = 3;
      draw(0);
    } else {
      raf = requestAnimationFrame(loop);
      root.addEventListener("pointermove", onMove);
      root.addEventListener("pointerdown", onDown);
      root.addEventListener("pointerleave", onLeave);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    }

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      observer.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerdown", onDown);
      root.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [cell, colors]);

  return (
    <div
      ref={rootRef}
      role="img"
      aria-label={ariaLabel}
      className={`relative w-full select-none overflow-hidden bg-background text-foreground ${className}`}
    >
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 h-full w-full" />
      {children ? <div className="pointer-events-none relative z-10 h-full w-full">{children}</div> : null}
    </div>
  );
};

export default HeatPixelField;
