"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { resolveColor, type Rgba } from "./resolveColor";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type DotsGridBackgroundProps = {
  gap?: string;
  dotSize?: string;
  shape?: "circle" | "square";
  hoverRadius?: number;
  maxScale?: number;
  pressScale?: number;
  easeDuration?: number;
  inactiveColor?: string;
  activeColor?: string;
  initialPointer?: { x: number; y: number };
  className?: string;
};

type Ease = { from: number; to: number; at: number };

const easeOutQuart = (t: number) => 1 - Math.pow(1 - t, 4);

const DotsGridBackground = ({
  gap = "1em",
  dotSize = "0.125em",
  shape = "circle",
  hoverRadius = 12,
  maxScale = 1.75,
  pressScale = 1.5,
  easeDuration = 0.5,
  inactiveColor = "color-mix(in srgb, var(--foreground) 20%, transparent)",
  activeColor = "color-mix(in srgb, var(--foreground) 75%, transparent)",
  initialPointer,
  className,
}: DotsGridBackgroundProps) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const seedX = initialPointer?.x;
  const seedY = initialPointer?.y;

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !host || !ctx) return;

    const duration = easeDuration * 1000;
    const canHover = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    let width = 0;
    let height = 0;
    let size = 2;
    let spacing = 18;
    let radius = 216;
    let inactive: Rgba = [0, 0, 0, 0.2];
    let active: Rgba = [0, 0, 0, 0.75];
    const seeded = seedX !== undefined && seedY !== undefined;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const hover: Ease = { from: 0, to: seeded ? 1 : 0, at: 0 };
    const press: Ease = { from: 0, to: 0, at: 0 };
    let hoverValue = hover.to;
    let pressValue = 0;
    let dirty = true;
    let visible = false;
    let raf = 0;
    let last = 0;

    const toPx = (value: string) => {
      const probe = document.createElement("div");
      probe.style.cssText = `position:absolute;visibility:hidden;width:${value}`;
      host.appendChild(probe);
      const px = probe.getBoundingClientRect().width;
      probe.remove();
      return px;
    };

    const measure = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = host.clientWidth;
      height = host.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      size = Math.max(toPx(dotSize), 0.5);
      spacing = size + toPx(gap);
      radius = spacing * hoverRadius;
      inactive = resolveColor(host, inactiveColor);
      active = resolveColor(host, activeColor);
      if (seeded && !pointer.tx && !pointer.ty) {
        pointer.tx = pointer.x = width * (seedX ?? 0);
        pointer.ty = pointer.y = height * (seedY ?? 0);
      }
      dirty = true;
    };

    const setEase = (ease: Ease, current: number, to: number, now: number) => {
      if (ease.to === to) return;
      ease.from = current;
      ease.to = to;
      ease.at = now;
    };

    const easeValue = (ease: Ease, now: number) => ease.from + (ease.to - ease.from) * easeOutQuart(Math.min(1, (now - ease.at) / duration));

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      const rect = host.getBoundingClientRect();
      const top = Math.max(0, -rect.top);
      const bottom = Math.min(height, window.innerHeight - rect.top);
      const cols = Math.ceil(width / spacing);
      const firstRow = Math.max(0, Math.floor(top / spacing));
      const lastRow = Math.ceil(bottom / spacing);
      const offsetX = (width - (cols - 1) * spacing) / 2;
      const half = size / 2;
      const reach = radius * radius;
      const strength = hoverValue;
      const near: [number, number, number][] = [];

      ctx.fillStyle = `rgba(${inactive[0]},${inactive[1]},${inactive[2]},${inactive[3]})`;
      ctx.beginPath();
      for (let row = firstRow; row <= lastRow; row++) {
        const y = row * spacing + spacing / 2;
        for (let col = 0; col < cols; col++) {
          const x = offsetX + col * spacing;
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const dist = dx * dx + dy * dy;
          if (strength > 0.001 && dist < reach) {
            near.push([x, y, (1 - Math.sqrt(dist) / radius) * strength]);
            continue;
          }
          if (shape === "square") ctx.rect(x - half, y - half, size, size);
          else {
            ctx.moveTo(x + half, y);
            ctx.arc(x, y, half, 0, Math.PI * 2);
          }
        }
      }
      ctx.fill();

      for (const [x, y, influence] of near) {
        const scale = (1 + (maxScale - 1) * influence) * (1 + (pressScale - 1) * pressValue * influence);
        const s = size * scale;
        const c = inactive.map((v, i) => v + (active[i] - v) * influence);
        ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},${c[3]})`;
        ctx.beginPath();
        if (shape === "square") ctx.rect(x - s / 2, y - s / 2, s, s);
        else ctx.arc(x, y, s / 2, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const frame = (now: number) => {
      const dt = last ? Math.min((now - last) / 1000, 0.1) : 0;
      last = now;
      const follow = 1 - Math.exp((-dt * 6) / easeDuration);
      const moving = Math.abs(pointer.tx - pointer.x) + Math.abs(pointer.ty - pointer.y) > 0.1;
      pointer.x += (pointer.tx - pointer.x) * follow;
      pointer.y += (pointer.ty - pointer.y) * follow;
      const easing = now - hover.at < duration || now - press.at < duration;
      hoverValue = easeValue(hover, now);
      pressValue = easeValue(press, now);
      if (dirty || moving || easing) draw();
      dirty = false;
      raf = requestAnimationFrame(frame);
    };

    const run = () => {
      if (raf || !visible || !canHover) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const onMove = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      pointer.tx = x;
      pointer.ty = y;
      const inside = x >= 0 && y >= 0 && x <= rect.width && y <= rect.height;
      setEase(hover, hoverValue, inside ? 1 : 0, performance.now());
    };
    const onLeave = () => setEase(hover, hoverValue, 0, performance.now());
    const onDown = () => setEase(press, pressValue, 1, performance.now());
    const onUp = () => setEase(press, pressValue, 0, performance.now());
    const onScroll = () => {
      dirty = true;
      if (!canHover) draw();
    };

    measure();
    draw();

    const resize = new ResizeObserver(() => {
      measure();
      draw();
    });
    resize.observe(host);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) run();
      else stop();
    });
    io.observe(host);
    document.fonts?.ready.then(() => {
      measure();
      draw();
    }).catch(() => {});

    window.addEventListener("scroll", onScroll, { passive: true });
    if (canHover) {
      window.addEventListener("pointermove", onMove, { passive: true });
      document.documentElement.addEventListener("pointerleave", onLeave);
      window.addEventListener("pointerdown", onDown);
      window.addEventListener("pointerup", onUp);
    }

    return () => {
      stop();
      resize.disconnect();
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
    };
  }, [gap, dotSize, shape, hoverRadius, maxScale, pressScale, easeDuration, inactiveColor, activeColor, seedX, seedY]);

  return <canvas ref={canvasRef} aria-hidden="true" className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} />;
};

export default DotsGridBackground;
