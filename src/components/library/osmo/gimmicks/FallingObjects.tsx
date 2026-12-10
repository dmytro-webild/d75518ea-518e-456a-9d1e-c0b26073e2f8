"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface FallingObjectsProps {
  images?: string[];
  amount?: number;
  restitution?: number;
  gravity?: number;
  className?: string;
}

interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  a: number;
  img: number;
}

const pexels = (id: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=400`;

const DEFAULT_IMAGES = [1179863, 10499488, 3184465, 1640777, 2079249, 323780, 1571460, 3769138, 2253275, 1350789].map(pexels);

const FallingObjects = ({ images = DEFAULT_IMAGES, amount = 14, restitution = 0.55, gravity = 2, className }: FallingObjectsProps) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const srcKey = images.join("|");

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!box || !canvas || !ctx || !srcKey) return;

    const sources = srcKey.split("|");
    const ring = getComputedStyle(box).getPropertyValue("--background").trim() || "#fff";
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const accel = gravity * 1000;
    const h = 1 / 180;

    const pics = sources.map((src) => {
      const img = new Image();
      img.decoding = "async";
      img.src = src;
      img.onload = () => {
        if (!raf) draw();
      };
      return img;
    });

    let w = 0;
    let ht = 0;
    let r = 0;
    const bodies: Body[] = [];
    let spawned = 0;
    let spawnClock = 0;
    let raf = 0;
    let last = 0;
    let visible = false;
    let started = false;
    const pointer = { x: 0, y: 0, id: -1 };
    let grab: Body | null = null;

    const resize = () => {
      const ow = w;
      w = box.clientWidth;
      ht = box.clientHeight;
      r = Math.max(w / 14, Math.min(w, ht) / 8);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(ht * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      if (ow) {
        const k = w / ow;
        bodies.forEach((b) => {
          b.x *= k;
          b.y *= k;
        });
      }
    };

    const spawn = () => {
      bodies.push({ x: r + Math.random() * (w - r * 2), y: -r, vx: (Math.random() - 0.5) * 200, vy: 0, a: (Math.random() - 0.5) * 0.6, img: spawned % pics.length });
      spawned++;
    };

    const bounce = (v: number) => (Math.abs(v) < 40 ? 0 : -v * restitution);

    const step = () => {
      for (const b of bodies) {
        if (b === grab) {
          b.vx = (pointer.x - b.x) * 12;
          b.vy = (pointer.y - b.y) * 12;
        } else {
          b.vy += accel * h;
          b.vx *= 0.997;
          b.vy *= 0.997;
        }
        b.x += b.vx * h;
        b.y += b.vy * h;
        b.a += (b.vx * h) / r;
      }
      for (let i = 0; i < bodies.length; i++) {
        for (let j = i + 1; j < bodies.length; j++) {
          const p = bodies[i];
          const q = bodies[j];
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d >= r * 2 || d === 0) continue;
          const nx = dx / d;
          const ny = dy / d;
          const overlap = r * 2 - d;
          const pw = p === grab ? 0 : q === grab ? 1 : 0.5;
          p.x -= nx * overlap * pw;
          p.y -= ny * overlap * pw;
          q.x += nx * overlap * (1 - pw);
          q.y += ny * overlap * (1 - pw);
          const vn = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny;
          if (vn >= 0) continue;
          const e = Math.abs(vn) < 40 ? 0 : restitution;
          const jn = (-(1 + e) * vn) / 2;
          p.vx -= jn * nx;
          p.vy -= jn * ny;
          q.vx += jn * nx;
          q.vy += jn * ny;
        }
      }
      for (const b of bodies) {
        if (b.x < r) {
          b.x = r;
          b.vx = bounce(b.vx);
        } else if (b.x > w - r) {
          b.x = w - r;
          b.vx = bounce(b.vx);
        }
        if (b.y > ht - r) {
          b.y = ht - r;
          b.vy = bounce(b.vy);
          b.vx *= 0.98;
        }
      }
    };

    const drawBall = (b: Body) => {
      const img = pics[b.img];
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.a);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fillStyle = ring;
      ctx.fill();
      const inner = r * 0.96;
      ctx.beginPath();
      ctx.arc(0, 0, inner, 0, Math.PI * 2);
      ctx.clip();
      if (img.complete && img.naturalWidth) {
        const s = Math.max((inner * 2) / img.naturalWidth, (inner * 2) / img.naturalHeight);
        const iw = img.naturalWidth * s;
        const ih = img.naturalHeight * s;
        ctx.drawImage(img, -iw / 2, -ih / 2, iw, ih);
      }
      ctx.restore();
    };

    const draw = () => {
      ctx.clearRect(0, 0, w, ht);
      bodies.forEach(drawBall);
    };

    const frame = (t: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((t - (last || t)) / 1000, 1 / 20);
      last = t;
      spawnClock += dt;
      while (spawned < amount && spawnClock >= 0.12) {
        spawnClock -= 0.12;
        spawn();
      }
      const n = Math.max(1, Math.round(dt / h));
      for (let i = 0; i < n; i++) step();
      draw();
    };

    const play = () => {
      if (raf || !visible || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const pause = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };

    const start = () => {
      if (started) return;
      started = true;
      if (reduce) {
        while (spawned < amount) {
          spawn();
          for (let i = 0; i < 60; i++) step();
        }
        for (let i = 0; i < 1500; i++) step();
        draw();
        return;
      }
      play();
    };

    const local = (e: PointerEvent) => {
      const b = canvas.getBoundingClientRect();
      return { x: e.clientX - b.left, y: e.clientY - b.top };
    };
    const onDown = (e: PointerEvent) => {
      if (reduce) return;
      const p = local(e);
      const hit = bodies.find((b) => Math.hypot(b.x - p.x, b.y - p.y) < r);
      if (!hit) return;
      grab = hit;
      pointer.x = p.x;
      pointer.y = p.y;
      pointer.id = e.pointerId;
      canvas.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== pointer.id) return;
      const p = local(e);
      pointer.x = p.x;
      pointer.y = p.y;
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== pointer.id) return;
      grab = null;
      pointer.id = -1;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (grab) e.preventDefault();
    };
    const onVisibility = () => (document.hidden ? pause() : play());

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (!raf) draw();
    });
    ro.observe(box);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) {
        start();
        if (!reduce) play();
      } else pause();
    });
    io.observe(box);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onMove);
    canvas.addEventListener("pointerup", onUp);
    canvas.addEventListener("pointercancel", onUp);
    canvas.addEventListener("touchmove", onTouchMove, { passive: false });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      pause();
      ro.disconnect();
      io.disconnect();
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("touchmove", onTouchMove);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [srcKey, amount, restitution, gravity]);

  return (
    <div ref={boxRef} className={cn("relative h-[80svh] w-full overflow-hidden", className)}>
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full touch-pan-y" />
    </div>
  );
};

export default FallingObjects;
