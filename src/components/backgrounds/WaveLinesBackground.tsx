"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type WaveLinesBackgroundProps = {
  className?: string;
  density?: number;
  rotation?: number;
  strokeWidth?: number;
};

type Spring = { x: number; y: number; vx: number; vy: number; tx: number; ty: number };

const round = (value: number) => Math.round(value * 10) / 10;

const WaveLinesBackground = ({ className = "", density = 18, rotation = -25, strokeWidth = 2 }: WaveLinesBackgroundProps) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const fieldRef = useRef<SVGGElement>(null);

  useEffect(() => {
    const svg = svgRef.current;
    const field = fieldRef.current;
    if (!svg || !field) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cos = Math.cos((rotation * Math.PI) / 180);
    const sin = Math.sin((rotation * Math.PI) / 180);
    const pointer = { x: 0, y: 0, toX: 0, toY: 0, strength: 0, on: false };
    let lines: { path: SVGPathElement; springs: Spring[] }[] = [];
    let width = 0;
    let height = 0;
    let viewWidth = 0;
    let viewHeight = 0;
    let time = 0;
    let last = 0;
    let frame = 0;
    let visible = true;

    const draw = (now: number) => {
      const step = last ? Math.min((now - last) / 16.667, 2) : 1;
      last = now;
      time += step / 60;
      const count = Math.max(8, Math.ceil(width / 30));
      const radius = Math.min(width * 0.36, 240);
      const follow = 1 - Math.exp(-0.16 * step);
      const fromX = pointer.x;
      const fromY = pointer.y;
      pointer.x += (pointer.toX - pointer.x) * follow;
      pointer.y += (pointer.toY - pointer.y) * follow;
      pointer.strength += ((pointer.on ? 1 : 0) - pointer.strength) * follow;
      const speedX = (pointer.x - fromX) / Math.max(step, 0.001);
      const speedY = (pointer.y - fromY) / Math.max(step, 0.001);
      const pull = Math.min(1, (radius * 0.1) / (Math.hypot(speedX, speedY) || 1)) * 3;

      lines.forEach(({ path, springs }, index) => {
        const spread = (index / (lines.length - 1)) * 2 - 1;
        const tall = 900 * (1 + Math.sin(time * 0.17 + spread * 0.6) * 0.22);
        const drift = Math.sin(time * 0.11 + spread * 0.9) * 0.55;
        const points: { x: number; y: number }[] = [];
        for (let i = 0; i <= count; i += 1) {
          const x = (i / count) * (width + 40) - 20;
          const phase = (x / 1440) * Math.PI * 2;
          const y =
            height * (0.5 + spread * 0.5) +
            Math.sin(phase + time * 0.3 + drift + index * 0.13) * tall * 0.055 +
            Math.sin(phase * 1.63 - time * 0.21 + index * 0.19) * tall * 0.024 +
            Math.sin(phase * 0.71 + time * 0.09 + index * 0.23) * tall * 0.018;
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const near = Math.exp(-(dx * dx + dy * dy) / (radius * radius * 0.48)) * pointer.strength;
          springs[i] ??= { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0 };
          springs[i].tx = speedX * pull * near;
          springs[i].ty = (dy + speedY * pull) * near;
          points.push({ x, y });
        }

        const substeps = Math.ceil(step);
        const dt = step / substeps;
        const damping = Math.pow(0.88, dt);
        for (let s = 0; s < substeps; s += 1) {
          springs.forEach((spring, i) => {
            const before = springs[i - 1] ?? spring;
            const after = springs[i + 1] ?? spring;
            spring.vx = (spring.vx + ((spring.tx - spring.x) * 0.028 + (before.x + after.x - 2 * spring.x) * 0.22) * dt) * damping;
            spring.vy = (spring.vy + ((spring.ty - spring.y) * 0.028 + (before.y + after.y - 2 * spring.y) * 0.22) * dt) * damping;
          });
          springs.forEach((spring) => {
            spring.x += spring.vx * dt;
            spring.y += spring.vy * dt;
          });
        }

        points.forEach((point, i) => {
          point.x += springs[i].x;
          point.y += springs[i].y;
        });
        let d = `M${round(points[0].x)},${round(points[0].y)}`;
        for (let i = 0; i < points.length - 1; i += 1) {
          const a = points[i - 1] ?? points[i];
          const b = points[i];
          const c = points[i + 1];
          const e = points[i + 2] ?? c;
          d += ` C${round(b.x + (c.x - a.x) / 6)},${round(b.y + (c.y - a.y) / 6)} ${round(c.x - (e.x - b.x) / 6)},${round(c.y - (e.y - b.y) / 6)} ${round(c.x)},${round(c.y)}`;
        }
        path.setAttribute("d", d);
      });

      if (visible && !calm) frame = requestAnimationFrame(draw);
    };

    const restart = () => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && width) frame = requestAnimationFrame(draw);
    };

    const resize = () => {
      const scale = Math.min(svg.clientWidth, svg.clientHeight) / 900;
      if (!scale) return;
      viewWidth = svg.clientWidth / scale;
      viewHeight = svg.clientHeight / scale;
      width = Math.abs(cos) * viewWidth + Math.abs(sin) * viewHeight;
      height = Math.abs(sin) * viewWidth + Math.abs(cos) * viewHeight;
      const total = Math.max(2, Math.min(60, Math.round((density * height) / 900)));
      lines = Array.from({ length: total }, () => ({ path: document.createElementNS("http://www.w3.org/2000/svg", "path"), springs: [] }));
      field.replaceChildren(...lines.map((line) => line.path));
      svg.setAttribute("viewBox", `0 0 ${round(viewWidth)} ${round(viewHeight)}`);
      field.setAttribute("transform", `translate(${round(viewWidth / 2)} ${round(viewHeight / 2)}) rotate(${rotation}) translate(${round(-width / 2)} ${round(-height / 2)})`);
      restart();
    };

    const move = (event: PointerEvent) => {
      const box = svg.getBoundingClientRect();
      pointer.on = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!pointer.on) return;
      const x = ((event.clientX - box.left) / box.width - 0.5) * viewWidth;
      const y = ((event.clientY - box.top) / box.height - 0.5) * viewHeight;
      pointer.toX = x * cos + y * sin + width / 2;
      pointer.toY = -x * sin + y * cos + height / 2;
      if (pointer.strength < 0.01) Object.assign(pointer, { x: pointer.toX, y: pointer.toY });
    };
    const release = (event: PointerEvent) => {
      if (event.type !== "pointerup" || event.pointerType !== "mouse") pointer.on = false;
    };

    const sizes = new ResizeObserver(resize);
    sizes.observe(svg);
    const views = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      restart();
    });
    views.observe(svg);
    const root = document.documentElement;
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", release);
    root.addEventListener("pointerleave", release);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      views.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", release);
      root.removeEventListener("pointerleave", release);
    };
  }, [density, rotation]);

  return (
    <div className={cn("inset-0 -z-10 overflow-hidden pointer-events-none select-none text-primary", className)} aria-hidden="true">
      <svg ref={svgRef} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeOpacity={0.6} className="block size-full">
        <g ref={fieldRef} />
      </svg>
    </div>
  );
};

export default WaveLinesBackground;
