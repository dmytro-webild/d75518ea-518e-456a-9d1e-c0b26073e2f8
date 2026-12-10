"use client";

import { useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type ScalingMediaItem = { imageSrc: string; alt?: string } | string;

type ScalingMediaScrollProps = {
  items: ScalingMediaItem[];
  title: string;
  hint?: string;
  scrollPerItem?: number;
  perspective?: number;
  stagger?: number;
  className?: string;
  itemClassName?: string;
};

const SCALE_START = 0.4;
const SCALE_END = 1.5;
const OFFSET_START = 0.4;
const OFFSET_END = 1;
const GOLDEN_ANGLE = 2.399963;
const SEED = 20251124;

const seeded = (seed: number) => {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const anglesFor = (count: number) => {
  const rand = seeded(SEED);
  const offset = rand() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => offset + i * GOLDEN_ANGLE + (rand() - 0.5) * 0.6);
};

const ScalingMediaScroll = ({ items, title, hint, scrollPerItem = 50, perspective = 0, stagger = 0.3, className, itemClassName }: ScalingMediaScrollProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const list = items.map((item) => (typeof item === "string" ? { imageSrc: item, alt: "" } : item));
  const screens = 1 + (list.length * scrollPerItem) / 100;

  useGSAP(
    () => {
      const root = rootRef.current;
      const sticky = stickyRef.current;
      if (!root || !sticky) return;
      const els = gsap.utils.toArray<HTMLElement>("[data-scaling-item]", root);
      const angles = anglesFor(els.length);
      const ps = perspective > 0 ? 1 : 0;
      const clamp = (min: number, max: number, v: number) => Math.min(max, Math.max(min, v));

      const build = (tl: gsap.core.Timeline) => {
        els.forEach((el, i) => {
          const dx = Math.cos(angles[i]);
          const dy = Math.sin(angles[i]);
          const W = () => sticky.clientWidth;
          const H = () => sticky.clientHeight;
          const position = i * stagger;
          tl.fromTo(
            el,
            {
              xPercent: -50,
              yPercent: -50,
              x: () => dx * W() * (OFFSET_START * 0.5 + (1 - SCALE_START) * 0.3),
              y: () => dy * H() * (OFFSET_START * 0.5 + (1 - SCALE_START) * 0.3),
              scale: SCALE_START,
              z: -120 * ps,
              rotationX: () => clamp(-10, 10, -dy * H() * 0.005) * ps,
              rotationY: () => clamp(-12, 12, dx * W() * 0.005) * ps,
              transformOrigin: () => `${el.offsetWidth / 2 - dx * W() * 0.3}px ${el.offsetHeight / 2 - dy * H() * 0.3}px`,
            },
            {
              x: () => dx * W() * (OFFSET_END * 0.5 + (1 - SCALE_END) * 0.3),
              y: () => dy * H() * (OFFSET_END * 0.5 + (1 - SCALE_END) * 0.3),
              scale: SCALE_END,
              z: 80 * ps,
              rotationX: 0,
              rotationY: 0,
              duration: 1,
            },
            position,
          );
          tl.fromTo(el, { autoAlpha: 0, filter: "blur(0.75em)" }, { autoAlpha: 1, filter: "blur(0em)", duration: 0.2 }, position);
          tl.to(el, { autoAlpha: 0, filter: "blur(0.75em)", duration: 0.2 }, position + 0.8);
        });
      };

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true },
        });
        build(tl);
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
        build(tl);
        tl.progress(Math.min(1, 0.95 / tl.duration()));
      });
    },
    { scope: rootRef, dependencies: [list.length, perspective, stagger] },
  );

  return (
    <section
      ref={rootRef}
      aria-label={title}
      style={{ "--scaling-media-h": `${screens * 100}svh` } as CSSProperties}
      className={cn("relative h-[var(--scaling-media-h)] w-full motion-reduce:h-svh", className)}
    >
      <div ref={stickyRef} className="sticky top-0 h-svh w-full overflow-hidden">
        <div className="relative z-[1] flex h-full w-full flex-col items-center justify-center p-[1rem]">
          <h2 className="font-heading max-w-[9em] text-balance break-words text-center text-[clamp(2.5rem,10vw,3.5rem)] leading-[1.05] tracking-[-0.02em] md:text-[clamp(3.5rem,6.25vw,6.75rem)] [font-weight:var(--heading-weight,400)]">
            {title}
          </h2>
          {hint && (
            <p className="font-body absolute bottom-[1.5rem] left-1/2 max-w-[calc(100%-2rem)] -translate-x-1/2 truncate text-center text-[0.8125rem] text-muted-foreground">
              {hint}
            </p>
          )}
        </div>
        <div className="pointer-events-none absolute inset-0">
          <div
            className="relative h-full w-full"
            style={{ perspective: perspective > 0 ? `${perspective}em` : "none" }}
          >
            {list.map((item, i) => (
              <div
                key={`${item.imageSrc}-${i}`}
                data-scaling-item
                className={cn("invisible absolute left-1/2 top-1/2 aspect-square w-[28vw] opacity-0 md:w-[clamp(9em,16vw,18em)]", itemClassName)}
              >
                <img
                  src={item.imageSrc}
                  alt={item.alt ?? ""}
                  loading={i < 4 ? "eager" : "lazy"}
                  decoding="async"
                  className="h-full w-full rounded-[0.5em] object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScalingMediaScroll;
