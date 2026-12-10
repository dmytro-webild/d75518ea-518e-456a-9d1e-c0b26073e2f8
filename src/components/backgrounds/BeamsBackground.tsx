"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type BeamsBackgroundProps = {
  className?: string;
  lines?: number;
  beams?: number;
};

type Point = [number, number];

const STEPS = 72;
const TRAIL = 0.28;

const bezier = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};

const sweep = (shift: number, width: number, height: number): Point[] => {
  const start: Point = [-0.1 + shift * 0.35, -0.2 - shift * 0.35];
  const middle: Point = [0.45 + shift * 0.6, 0.5 - shift * 0.6];
  const end: Point = [1.05 + shift * 0.75, 1.2 - shift * 0.5];
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = (i / STEPS) * 2;
    const [x, y] =
      t <= 1
        ? [bezier(start[0], start[0], middle[0] - 0.35, middle[0], t), bezier(start[1], start[1] + 0.55, middle[1], middle[1], t)]
        : [bezier(middle[0], middle[0] + 0.35, end[0], end[0], t - 1), bezier(middle[1], middle[1], end[1] - 0.6, end[1], t - 1)];
    return [x * width, y * height];
  });
};

const BeamsBackground = ({ className = "", lines = 46, beams = 44 }: BeamsBackgroundProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLCanvasElement>(null);
  const beamsRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = ref.current;
    const still = linesRef.current?.getContext("2d");
    const live = beamsRef.current?.getContext("2d");
    if (!root || !still || !live) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lights = Array.from({ length: beams }, (_, i) => ({
      line: Math.floor(((i * 0.618) % 1) * lines),
      speed: 1 / (9 + ((i * 5) % 7)),
      offset: (i * 0.7549) % 1,
    }));
    let curves: Point[][] = [];
    let width = 0;
    let height = 0;
    let time = 0;
    let last = 0;
    let frame = 0;

    const draw = () => {
      live.clearRect(0, 0, width, height);
      lights.forEach(({ line, speed, offset }) => {
        const head = ((time * speed + offset) % 1) * (1 + TRAIL);
        const from = Math.max(0, Math.ceil((head - TRAIL) * STEPS));
        const to = Math.min(STEPS, Math.floor(head * STEPS) + 1);
        const curve = curves[line];
        if (!curve) return;
        for (let i = from; i < to; i += 1) {
          const strength = 1 - (head - i / STEPS) / TRAIL;
          const tip = Math.min(1, Math.max(0, head * STEPS - i));
          const [x, y] = curve[i];
          const [nextX, nextY] = curve[i + 1];
          live.globalAlpha = Math.min(1, Math.max(0, strength)) ** 1.5;
          live.beginPath();
          live.moveTo(x, y);
          live.lineTo(x + (nextX - x) * tip, y + (nextY - y) * tip);
          live.stroke();
        }
      });
    };

    const tick = (now: number) => {
      time += last ? Math.min(now - last, 50) / 1000 : 0;
      last = now;
      draw();
      frame = requestAnimationFrame(tick);
    };

    const resize = () => {
      width = root.clientWidth;
      height = root.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const color = getComputedStyle(root).color;
      [still, live].forEach((context) => {
        context.canvas.width = Math.round(width * ratio);
        context.canvas.height = Math.round(height * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        context.strokeStyle = color;
      });
      still.globalAlpha = 0.26;
      still.lineWidth = 1;
      live.lineWidth = 2.5;
      curves = Array.from({ length: lines }, (_, i) => sweep((i / Math.max(1, lines - 1)) * 2 - 1, width, height));
      still.beginPath();
      curves.forEach((curve) => curve.forEach(([x, y], i) => (i ? still.lineTo(x, y) : still.moveTo(x, y))));
      still.stroke();
      draw();
    };

    const sizes = new ResizeObserver(resize);
    sizes.observe(root);
    const views = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting && !calm) frame = requestAnimationFrame(tick);
    });
    views.observe(root);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      views.disconnect();
    };
  }, [lines, beams]);

  return (
    <div ref={ref} className={cn("inset-0 -z-10 overflow-hidden pointer-events-none select-none text-primary", className)} aria-hidden="true">
      <canvas ref={linesRef} className="absolute inset-0 size-full" />
      <canvas ref={beamsRef} className="absolute inset-0 size-full" />
    </div>
  );
};

export default BeamsBackground;
