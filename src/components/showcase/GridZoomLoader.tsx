"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CustomEase } from "gsap/CustomEase";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(CustomEase);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type GridZoomLoaderProps = {
  heroSrc: string;
  images: string[];
  onReveal?: () => void;
  onComplete?: () => void;
  className?: string;
  ariaLabel?: string;
};

const ARRIVE = CustomEase.create("grid-zoom-arrive", "0.8, 0, 0.1, 1");
const EXPAND = CustomEase.create("grid-zoom-expand", "0.72, 0, 0.11, 1");
const TILES = 25;
const CENTER = 12;
const DURATION = 5;
const REVEAL_AT = 3.2;
const RELEASE_AT = 4;
const MIN_COUNT = 0.9;
const MAX_WAIT = 8;

const GridZoomLoader = ({ heroSrc, images, onReveal, onComplete, className, ariaLabel = "Loading" }: GridZoomLoaderProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const tiles = useRef<(HTMLDivElement | null)[]>([]);
  const heroImg = useRef<HTMLImageElement>(null);
  const [done, setDone] = useState(false);
  const callbacks = useRef({ onReveal, onComplete });
  useEffect(() => {
    callbacks.current = { onReveal, onComplete };
  });

  const sources = Array.from({ length: TILES }, (_, i) => (i === CENTER ? heroSrc : images[(i < CENTER ? i : i - 1) % Math.max(images.length, 1)] ?? heroSrc));

  useGSAP(
    () => {
      const finish = () => {
        setDone(true);
        callbacks.current.onComplete?.();
      };
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        callbacks.current.onReveal?.();
        finish();
        return;
      }

      const state = { p: 0 };
      const render = () => {
        const W = window.innerWidth;
        const H = window.innerHeight;
        const gap = (30 * W) / 1600;
        const tw = (W - 4 * gap) / 4;
        const th = (tw * H) / W;
        const rowStep = th + gap;
        const colStep = tw + gap;
        const half = rowStep / 2;
        const edge = H + 0.5 * (5 * th + 4 * gap - H);
        const travel = 12 * th;
        const zoom = W / tw;
        const arrive = ARRIVE(Math.min(state.p / 0.65, 1));
        const expand = EXPAND(Math.min(Math.max((state.p - 0.4) / 0.6, 0), 1));
        const scale = 1 + (zoom - 1) * expand;
        for (let t = 0; t < TILES; t++) {
          const el = tiles.current[t];
          if (!el) continue;
          const col = Math.floor(t / 5);
          const row = t % 5;
          const odd = col % 2 === 1;
          const dc = col - 2;
          const spread = Math.abs(dc) * th + 20;
          const start = odd ? -(edge - half + (4 - row) * travel + spread) : edge + row * travel + spread;
          const x = W / 2 + dc * colStep * scale;
          const y = H / 2 + ((row - 2) * rowStep - (odd ? half : 0)) * scale + start * (1 - arrive);
          const isHero = t === CENTER;
          const bw = isHero ? W : tw;
          const bh = isHero ? H : th;
          const s = isHero ? scale / zoom : scale;
          el.style.width = `${bw}px`;
          el.style.height = `${bh}px`;
          el.style.transform = `translate3d(${x - bw / 2}px, ${y - bh / 2}px, 0) scale(${s})`;
        }
        if (heroImg.current) heroImg.current.style.transform = `scale(${1 + 0.5 * (1 - expand)})`;
      };
      render();

      const tl = gsap
        .timeline({ paused: true, onComplete: finish })
        .to(state, { p: 1, duration: DURATION, ease: "none", onUpdate: render }, 0)
        .call(() => callbacks.current.onReveal?.(), [], REVEAL_AT)
        .set(ref.current, { pointerEvents: "none" }, RELEASE_AT);

      let loaded = 0;
      const unique = Array.from(new Set(sources));
      unique.forEach((src) => {
        const image = new Image();
        image.src = src;
        image
          .decode()
          .catch(() => undefined)
          .then(() => {
            loaded += 1;
          });
      });

      const begin = performance.now();
      const tick = () => {
        const elapsed = (performance.now() - begin) / 1000;
        const ratio = elapsed > MAX_WAIT ? 1 : Math.min(loaded / unique.length, elapsed / MIN_COUNT);
        if (ratio >= 1) {
          gsap.ticker.remove(tick);
          tl.play();
        }
      };
      gsap.ticker.add(tick);
      window.addEventListener("resize", render);

      return () => {
        gsap.ticker.remove(tick);
        window.removeEventListener("resize", render);
      };
    },
    { scope: ref },
  );

  if (done) return null;

  return (
    <div ref={ref} role="status" aria-label={ariaLabel} className={cn("fixed inset-0 z-[100] overflow-clip bg-background text-foreground", className)}>
      {sources.map((src, i) => (
        <div
          key={i}
          ref={(el) => {
            tiles.current[i] = el;
          }}
          aria-hidden="true"
          className="absolute left-0 top-0 origin-center overflow-hidden will-change-transform"
        >
          <img ref={i === CENTER ? heroImg : undefined} src={src} alt="" decoding="async" draggable={false} className="h-full w-full object-cover" />
        </div>
      ))}
    </div>
  );
};

export default GridZoomLoader;
