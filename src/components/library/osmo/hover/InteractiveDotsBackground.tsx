"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface InteractiveDotsBackgroundProps {
  gap?: string;
  dotSize?: string;
  shape?: "circle" | "square";
  colorInactive?: string;
  colorActive?: string;
  dotMaxScale?: number;
  pressScale?: number;
  hoverRadius?: number;
  easeDuration?: number;
  className?: string;
}

const InteractiveDotsBackground = ({
  gap = "1em",
  dotSize = "0.125em",
  shape = "circle",
  colorInactive = "color-mix(in srgb, var(--color-foreground) 20%, transparent)",
  colorActive = "color-mix(in srgb, var(--color-foreground) 75%, transparent)",
  dotMaxScale = 1.75,
  pressScale = 1.5,
  hoverRadius = 12,
  easeDuration = 0.5,
  className,
}: InteractiveDotsBackgroundProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!el || !canvas || !ctx) return;

    const hasPointer = matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches;
    const pointer = { x: 0, y: 0, cx: 0, cy: 0, active: false };
    const hover = { value: 0, from: 0, to: 0, start: 0 };
    const press = { value: 0, from: 0, to: 0, start: 0 };
    let dpr = 1;
    let size = 0;
    let spacing = 1;
    let radius = 1;
    let width = 0;
    let height = 0;
    let raf = 0;
    let visible = false;
    let lastTime = performance.now();

    const toPx = (value: string) => {
      const probe = document.createElement("div");
      probe.style.cssText = `position:absolute;visibility:hidden;width:${value};`;
      el.appendChild(probe);
      const px = probe.getBoundingClientRect().width;
      probe.remove();
      return px;
    };

    const parseColor = (color: string) => {
      const probe = document.createElement("div");
      probe.style.color = color;
      el.appendChild(probe);
      const resolved = getComputedStyle(probe).color;
      probe.remove();
      const c = document.createElement("canvas").getContext("2d");
      if (!c) return [0, 0, 0, 0];
      c.fillStyle = resolved;
      c.fillRect(0, 0, 1, 1);
      const data = [...c.getImageData(0, 0, 1, 1).data];
      data[3] /= 255;
      return data;
    };

    const inactive = parseColor(colorInactive);
    const active = parseColor(colorActive);
    const mix = (p: number) => `rgba(${inactive.map((v, i) => v + (active[i] - v) * p).join(",")})`;

    const setEase = (s: typeof hover, to: number) => Object.assign(s, { from: s.value, to, start: performance.now() });
    const updateEase = (s: typeof hover, time: number) => {
      if (!easeDuration) {
        s.value = s.to;
        return;
      }
      const p = Math.min(Math.max((time - s.start) / (easeDuration * 1000), 0), 1);
      s.value = s.from + (s.to - s.from) * (1 - Math.pow(1 - p, 4));
    };

    const render = () => {
      const rect = el.getBoundingClientRect();
      const px = pointer.cx - rect.left;
      const py = pointer.cy - rect.top;
      const maxScale = dotMaxScale * (1 + (pressScale - 1) * press.value);
      ctx.clearRect(0, 0, width, height);
      const cols = Math.ceil(width / spacing);
      const rows = Math.ceil(height / spacing);
      for (let row = 0; row <= rows; row++) {
        const y = row * spacing;
        for (let col = 0; col <= cols; col++) {
          const x = col * spacing;
          const influence = hasPointer && hover.value ? Math.max(0, 1 - Math.hypot(x - px, y - py) / radius) * hover.value : 0;
          const s = size * (1 + (maxScale - 1) * influence);
          ctx.fillStyle = mix(influence);
          if (shape === "square") {
            ctx.fillRect(x - s / 2, y - s / 2, s, s);
          } else {
            ctx.beginPath();
            ctx.arc(x, y, s / 2, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    };

    const tick = (time: number) => {
      raf = 0;
      if (!visible) return;
      const delta = Math.min((time - lastTime) / 1000, 0.1);
      lastTime = time;
      updateEase(hover, time);
      updateEase(press, time);
      if (!easeDuration) {
        pointer.cx = pointer.x;
        pointer.cy = pointer.y;
      } else {
        const k = 1 - Math.exp((-delta * 6) / easeDuration);
        pointer.cx += (pointer.x - pointer.cx) * k;
        pointer.cy += (pointer.y - pointer.cy) * k;
      }
      render();
      raf = requestAnimationFrame(tick);
    };

    const start = () => {
      if (hasPointer && !raf && visible) {
        lastTime = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const resize = () => {
      dpr = Math.min(devicePixelRatio || 1, 2);
      size = toPx(dotSize);
      spacing = size + toPx(gap);
      radius = spacing * hoverRadius;
      const rect = el.getBoundingClientRect();
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render();
      start();
    };

    const onMove = (e: PointerEvent) => {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
      const r = el.getBoundingClientRect();
      const inside = pointer.x >= r.left && pointer.x <= r.right && pointer.y >= r.top && pointer.y <= r.bottom;
      if (inside !== pointer.active) {
        pointer.active = inside;
        setEase(hover, +inside);
        if (inside) {
          pointer.cx = pointer.x;
          pointer.cy = pointer.y;
        } else {
          setEase(press, 0);
        }
      }
      start();
    };
    const onDown = () => {
      if (pointer.active) setEase(press, 1);
    };
    const onUp = () => setEase(press, 0);

    if (hasPointer) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("pointerdown", onDown);
      window.addEventListener("pointerup", onUp);
    }

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (hasPointer) start();
      else render();
    });
    const ro = new ResizeObserver(resize);
    io.observe(el);
    ro.observe(el);
    resize();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, [gap, dotSize, shape, colorInactive, colorActive, dotMaxScale, pressScale, hoverRadius, easeDuration]);

  return (
    <div ref={ref} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 size-full", className)}>
      <canvas ref={canvasRef} className="pointer-events-none absolute inset-0 size-full" />
    </div>
  );
};

export default InteractiveDotsBackground;
