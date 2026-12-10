import { useEffect, useRef } from "react";

type DotRepelTextProps = {
  lines?: string[];
  fontFamily?: string;
  className?: string;
  ariaLabel?: string;
};

type Dot = { hx: number; hy: number; x: number; y: number; vx: number; vy: number; sx: number; sy: number };

const DEFAULT_LINES = ["Good sites", "get read.", "Great sites", "get felt."];
const FONT_HREF = "https://fonts.googleapis.com/css2?family=Anton&display=swap";

const DotRepelText = ({
  lines = DEFAULT_LINES,
  fontFamily = "Anton",
  className = "",
  ariaLabel,
}: DotRepelTextProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const text = lines.join("\n");

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!section || !canvas || !ctx) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const rows = text.split("\n").map((l) => l.toUpperCase());
    let dots: Dot[] = [];
    let w = 0;
    let h = 0;
    let step = 7;
    let radius = 1.5;
    let reach = 170;
    let mx = -9999;
    let my = -9999;
    let raf = 0;
    let last = 0;
    let acc = 0;
    let visible = true;
    let alive = true;

    let rev = reduced ? 1 : 0;
    let revStart = 0;
    let started = reduced;

    const draw = () => {
      ctx.clearRect(0, 0, w, h);
      const e = 1 - (1 - rev) ** 3;
      if (e <= 0) return;
      const k = 1 - e;
      ctx.fillStyle = getComputedStyle(section).color;
      ctx.globalAlpha = 0.5 * e;
      ctx.beginPath();
      for (const d of dots) {
        const px = d.x + d.sx * k;
        const py = d.y + d.sy * k;
        ctx.moveTo(px + radius, py);
        ctx.arc(px, py, radius, 0, Math.PI * 2);
      }
      ctx.fill();
      if (rev < 1) {
        ctx.globalAlpha = 1;
        return;
      }
      const glow = reach * 1.12;
      for (const d of dots) {
        const dist = Math.hypot(d.x - mx, d.y - my);
        if (dist >= glow) continue;
        const l = 1 - dist / glow;
        ctx.globalAlpha = l;
        ctx.beginPath();
        ctx.arc(d.x, d.y, radius * (1 + 1.6 * l), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    };

    const physics = () => {
      let moving = 0;
      for (const d of dots) {
        const dx = d.x - mx;
        const dy = d.y - my;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < reach) {
          const f = 9 * ((reach - dist) / reach) ** 2 * (reach / 170);
          d.vx += (dx / dist) * f;
          d.vy += (dy / dist) * f;
        }
        d.vx = (d.vx + (d.hx - d.x) * 0.055) * 0.78;
        d.vy = (d.vy + (d.hy - d.y) * 0.055) * 0.78;
        d.x += d.vx;
        d.y += d.vy;
        moving = Math.max(moving, Math.abs(d.vx) + Math.abs(d.vy));
      }
      return moving;
    };

    const tick = (now: number) => {
      raf = 0;
      acc = Math.min(acc + (last ? now - last : 16.7), 100);
      last = now;
      if (started && rev < 1) {
        if (!revStart) revStart = now;
        rev = Math.min(1, (now - revStart) / 1400);
      }
      let moving = 0;
      while (acc >= 16.7) {
        moving = physics();
        acc -= 16.7;
      }
      draw();
      if (visible && (rev < 1 || mx > -9999 || moving > 0.02)) raf = requestAnimationFrame(tick);
      else last = 0;
    };

    const wake = () => {
      if (!reduced && visible && !raf) raf = requestAnimationFrame(tick);
    };

    const build = () => {
      w = section.clientWidth;
      h = section.clientHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const off = document.createElement("canvas");
      off.width = w;
      off.height = h;
      const o = off.getContext("2d", { willReadFrequently: true });
      if (!o) return;
      o.font = `400 100px ${fontFamily}`;
      const widest = Math.max(...rows.map((r) => o.measureText(r).width), 1);
      const size = Math.min(170, w < 880 ? 170 : w * 0.1, (w * 0.9 * 100) / widest, (h * 0.8) / (rows.length * 0.96));
      step = Math.min(7, Math.max(4, Math.round(size / 22)));
      radius = Math.max(1.1, step * 0.215);
      reach = 170 * (step / 7);
      const lead = size * 0.96;
      o.font = `400 ${size}px ${fontFamily}`;
      o.textAlign = "center";
      o.textBaseline = "middle";
      o.fillStyle = "#fff";
      const top = h / 2 - (lead * rows.length) / 2 + lead / 2;
      rows.forEach((r, i) => o.fillText(r, w / 2, top + i * lead));
      const data = o.getImageData(0, 0, w, h).data;
      dots = [];
      for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
          if (data[(Math.floor(y) * w + Math.floor(x)) * 4 + 3] <= 50) continue;
          const a = Math.random() * Math.PI * 2;
          const r = (0.2 + Math.random() * 0.8) * Math.min(w, h) * 0.35;
          dots.push({ hx: x, hy: y, x, y, vx: 0, vy: 0, sx: Math.cos(a) * r, sy: Math.sin(a) * r });
        }
      }
      draw();
    };

    const toLocal = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      mx = e.clientX - r.left;
      my = e.clientY - r.top;
      wake();
    };
    const clear = () => {
      mx = -9999;
      my = -9999;
      wake();
    };
    const release = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") clear();
    };

    let lastW = 0;
    const ro = new ResizeObserver(() => {
      if (section.clientWidth === lastW && dots.length) return;
      lastW = section.clientWidth;
      build();
    });
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) started = true;
      if (visible) wake();
    });

    document.fonts.load(`400 100px ${fontFamily}`).catch(() => undefined).then(() => {
      if (!alive) return;
      build();
      lastW = section.clientWidth;
      ro.observe(section);
      io.observe(section);
      if (reduced) return;
      section.addEventListener("pointermove", toLocal);
      section.addEventListener("pointerdown", toLocal);
      section.addEventListener("pointerleave", clear);
      section.addEventListener("pointercancel", clear);
      section.addEventListener("pointerup", release);
    });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      section.removeEventListener("pointermove", toLocal);
      section.removeEventListener("pointerdown", toLocal);
      section.removeEventListener("pointerleave", clear);
      section.removeEventListener("pointercancel", clear);
      section.removeEventListener("pointerup", release);
    };
  }, [text, fontFamily]);

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel ?? lines.join(" ")}
      className={`relative h-svh w-full touch-pan-y overflow-hidden bg-background text-foreground ${className}`}
    >
      <link rel="stylesheet" href={FONT_HREF} precedence="default" />
      <h2 className="sr-only">{lines.join(" ")}</h2>
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
    </section>
  );
};

export default DotRepelText;
