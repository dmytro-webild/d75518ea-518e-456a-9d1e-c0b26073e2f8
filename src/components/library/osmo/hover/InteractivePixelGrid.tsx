"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface InteractivePixelGridProps {
  sizeDesktop?: number;
  sizeMobile?: number;
  borderSize?: number;
  borderColor?: string;
  colors?: string[];
  className?: string;
}

const defaultColors = [
  "var(--color-primary)",
  "var(--color-accent)",
  "color-mix(in srgb, var(--color-primary) 55%, var(--color-background))",
  "color-mix(in srgb, var(--color-primary) 25%, var(--color-background))",
  "var(--color-muted)",
];

interface Block {
  x: number;
  y: number;
  color: string;
  alpha: number;
}

const InteractivePixelGrid = ({
  sizeDesktop = 20,
  sizeMobile = 8,
  borderSize = 2,
  borderColor = "color-mix(in srgb, var(--color-foreground) 20%, transparent)",
  colors = defaultColors,
  className,
}: InteractivePixelGridProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = ref.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!el || !canvas || !ctx) return;

    const resolve = (color: string) => {
      const probe = document.createElement("div");
      probe.style.color = color;
      el.appendChild(probe);
      const out = getComputedStyle(probe).color;
      probe.remove();
      return out;
    };
    const palette = colors.map(resolve);
    const stroke = resolve(borderColor);
    const interactive = matchMedia("(prefers-reduced-motion: no-preference)").matches;
    let blocks: Block[] = [];
    let cols = 0;
    let square = 1;
    let last = -1;
    let raf = 0;
    let visible = false;

    const setup = () => {
      canvas.width = el.offsetWidth;
      canvas.height = el.offsetHeight;
      cols = window.innerWidth < 768 ? sizeMobile : sizeDesktop;
      square = canvas.width / cols;
      const rows = Math.ceil(canvas.height / square);
      gsap.killTweensOf(blocks);
      blocks = [];
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) blocks.push({ x: x * square, y: y * square, color: palette[0], alpha: 0 });
      last = -1;
      draw();
    };

    const draw = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = borderSize;
      blocks.forEach((b) => {
        if (b.alpha > 0) {
          ctx.fillStyle = b.color;
          ctx.globalAlpha = b.alpha;
          ctx.fillRect(b.x, b.y, square, square);
          ctx.globalAlpha = 1;
        }
        ctx.strokeRect(b.x, b.y, square, square);
      });
    };

    const loop = () => {
      draw();
      raf = visible ? requestAnimationFrame(loop) : 0;
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const index = Math.floor(my / square) * cols + Math.floor(mx / square);
      if (mx < 0 || my < 0 || mx >= rect.width || index < 0 || index >= blocks.length || index === last) return;
      const b = blocks[index];
      b.color = palette[Math.floor(Math.random() * palette.length)];
      gsap.to(b, { alpha: 1, duration: 0.1, overwrite: true });
      gsap.to(b, { alpha: 0, duration: 2, delay: 0.5 });
      last = index;
    };

    let timeout = 0;
    const onResize = () => {
      window.clearTimeout(timeout);
      timeout = window.setTimeout(setup, 200);
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) raf = requestAnimationFrame(loop);
    });
    const ro = new ResizeObserver(onResize);
    io.observe(el);
    ro.observe(el);
    if (interactive) canvas.addEventListener("pointermove", onMove);
    setup();

    return () => {
      cancelAnimationFrame(raf);
      window.clearTimeout(timeout);
      io.disconnect();
      ro.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      gsap.killTweensOf(blocks);
    };
  }, [sizeDesktop, sizeMobile, borderSize, borderColor, colors]);

  return (
    <div ref={ref} aria-hidden="true" className={cn("absolute inset-0 z-0 bg-background", className)}>
      <canvas ref={canvasRef} className="absolute inset-0 size-full" />
    </div>
  );
};

export default InteractivePixelGrid;
