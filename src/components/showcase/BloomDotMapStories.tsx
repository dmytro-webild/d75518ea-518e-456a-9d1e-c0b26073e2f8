"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import landDots from "./geo/landDots.json";
import { resolveColor, rgba } from "./resolveColor";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Story = {
  quote: string;
  name: string;
  imageSrc: string;
  imageAlt?: string;
};

type BloomDotMapStoriesProps = {
  title: string;
  stories: Story[];
  className?: string;
  ariaLabel?: string;
};

type Dot = {
  x: number;
  y: number;
  r: number;
  size: number;
  spin: number;
  start: number;
  bloomIn: number | null;
  bloomOut: number | null;
  back: number | null;
};

const RAW = landDots.map((line) => [...line].flatMap((digit) => [8, 4, 2, 1].map((bit) => (parseInt(digit, 16) & bit) > 0)));
const COLS = Math.floor(RAW[0].length / 2);
const ROWS = Math.floor(RAW.length / 2);
const ROW_STEP = 0.866;
const ASPECT = COLS / (ROWS * ROW_STEP);
const HOVER = 24;
const FLOWER_IN = 0.65;
const FLOWER_LOOP = 0.75;
const FLOWER_OUT = 0.45;

const hash = (a: number, b: number) => {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
};
const clamp = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeBack = (t: number) => 1 + 2.4 * Math.pow(t - 1, 3) + 1.4 * Math.pow(t - 1, 2);

const isLand = (r: number, c: number) =>
  [RAW[2 * r]?.[2 * c], RAW[2 * r]?.[2 * c + 1], RAW[2 * r + 1]?.[2 * c], RAW[2 * r + 1]?.[2 * c + 1]].filter(Boolean).length >= 2;

const LAND_CELLS: [number, number][] = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (isLand(r, c)) LAND_CELLS.push([r, c]);

const HUBS = Array.from({ length: 34 }, (_, i) => LAND_CELLS[Math.floor(hash(i, 7) * LAND_CELLS.length)]);

const ACTIVE = LAND_CELLS.flatMap(([r, c]) => {
  const near = Math.min(...HUBS.map(([hr, hc]) => Math.hypot(hr - r, (hc - c) * 0.9)));
  const roll = hash(r, c);
  if (near < 2.6 && roll < 0.8 - near * 0.22) return [{ r, c, weight: 1 - near / 3.2 + hash(c, r) * 0.25 }];
  if (roll > 0.972) return [{ r, c, weight: 0.15 + hash(c, r) * 0.2 }];
  return [];
});

const drawFlower = (ctx: CanvasRenderingContext2D, x: number, y: number, size: number, rot: number, ink: string, core: string) => {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = ink;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * size * 0.5, Math.sin(a) * size * 0.5, size * 0.56, size * 0.38, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
};

const BloomMap = () => {
  const boxRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const box = boxRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!box || !canvas || !ctx) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = window.matchMedia("(hover: none)").matches;
    const base = document.createElement("canvas");
    const ink = rgba(resolveColor(box, "var(--foreground)"));
    const pale = resolveColor(box, "var(--foreground)");
    pale[3] = 0.2;
    const core = rgba(resolveColor(box, "var(--background)"));
    let w = 0;
    let h = 0;
    let gap = 0;
    let dots: Dot[] = [];
    let started = -1;
    let visible = false;
    let frame = 0;
    let dirty = true;

    const layout = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = box.clientWidth;
      h = box.clientHeight;
      gap = w / COLS;
      canvas.width = base.width = Math.round(w * dpr);
      canvas.height = base.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const b = base.getContext("2d");
      if (b) {
        b.setTransform(dpr, 0, 0, dpr, 0, 0);
        b.fillStyle = rgba(pale);
        LAND_CELLS.forEach(([r, c]) => {
          b.beginPath();
          b.arc((c + 0.5) * gap, (r + 0.5) * gap * ROW_STEP, gap * 0.17, 0, Math.PI * 2);
          b.fill();
        });
      }
      const previous = dots;
      dots = ACTIVE.map(({ r, c, weight }, i) => ({
        x: (c + 0.5) * gap,
        y: (r + 0.5) * gap * ROW_STEP,
        r: gap * (0.16 + weight * 0.34),
        size: gap * (0.9 + hash(i, 3) * 0.9),
        spin: hash(i, 9) * Math.PI * 2,
        start: previous[i]?.start ?? Infinity,
        bloomIn: previous[i]?.bloomIn ?? null,
        bloomOut: previous[i]?.bloomOut ?? null,
        back: previous[i]?.back ?? null,
      }));
      dirty = true;
    };

    const intro = (now: number) => {
      started = now;
      dots.forEach((dot, i) => {
        dot.start = calm ? -Infinity : now + 0.1 + i * 0.002;
        if (!calm && Math.random() > 0.85) {
          dot.bloomIn = dot.start;
          dot.bloomOut = dot.start + FLOWER_IN + FLOWER_LOOP * (1 + Math.random());
          dot.back = dot.bloomOut + FLOWER_OUT + 0.3;
        }
      });
      dirty = true;
    };

    const draw = (now: number) => {
      let busy = false;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(base, 0, 0, w, h);
      dots.forEach((dot) => {
        let scale = now < dot.start ? 0 : calm ? 1 : easeOut(clamp((now - dot.start) / 0.3));
        if (scale < 1 && dot.start !== Infinity) busy = true;
        if (dot.bloomIn !== null && now >= dot.bloomIn) {
          busy = true;
          const age = now - dot.bloomIn;
          let s: number;
          let rot = dot.spin + age * 0.6;
          if (dot.bloomOut !== null && now >= dot.bloomOut) {
            const q = clamp((now - dot.bloomOut) / FLOWER_OUT);
            s = 1 - q * q;
            rot += q * 0.8;
            if (q >= 1) dot.bloomIn = null;
          } else if (age < FLOWER_IN) {
            const p = clamp(age / FLOWER_IN);
            s = easeBack(p);
            rot -= (1 - p) * 1.4;
          } else {
            s = 1 + 0.06 * Math.sin(((age - FLOWER_IN) / FLOWER_LOOP) * Math.PI * 2);
          }
          if (s > 0.01) drawFlower(ctx, dot.x, dot.y, dot.size * s, rot, ink, core);
          scale = 0;
        } else if (dot.back !== null) {
          const q = clamp((now - dot.back) / 0.6);
          scale *= easeOut(q);
          if (q < 1) busy = true;
          else dot.back = null;
        }
        if (scale > 0.01) {
          ctx.fillStyle = ink;
          ctx.beginPath();
          ctx.arc(dot.x, dot.y, dot.r * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      });
      return busy;
    };

    const tick = () => {
      frame = 0;
      if (!visible) return;
      const now = performance.now() / 1000;
      if (started < 0) intro(now);
      dirty = draw(now);
      if (dirty) frame = requestAnimationFrame(tick);
    };

    const wake = () => {
      dirty = true;
      if (!frame && visible) frame = requestAnimationFrame(tick);
    };

    const onMove = (event: MouseEvent) => {
      if (started < 0 || calm) return;
      const rect = canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (x < -HOVER || y < -HOVER || x > rect.width + HOVER || y > rect.height + HOVER) return;
      const now = performance.now() / 1000;
      let changed = false;
      dots.forEach((dot) => {
        const near = Math.hypot(dot.x - x, dot.y - y) < HOVER;
        const open = dot.bloomIn !== null && dot.bloomOut === null;
        if (near && !open) {
          dot.bloomIn = now;
          dot.bloomOut = null;
          dot.back = null;
          changed = true;
        } else if (!near && open && dot.bloomIn !== null) {
          dot.bloomOut = Math.max(now, dot.bloomIn + FLOWER_IN);
          dot.back = dot.bloomOut + FLOWER_OUT + 0.3;
          changed = true;
        }
      });
      if (changed) wake();
    };

    layout();
    const resize = new ResizeObserver(() => {
      layout();
      wake();
    });
    resize.observe(box);
    const seen = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible) wake();
      },
      { rootMargin: "0px 0px -25% 0px" },
    );
    seen.observe(box);
    if (!touch) window.addEventListener("mousemove", onMove, { passive: true });

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      seen.disconnect();
      window.removeEventListener("mousemove", onMove);
    };
  }, []);

  return (
    <div ref={boxRef} className="relative w-full" style={{ aspectRatio: `${ASPECT}` }}>
      <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />
    </div>
  );
};

const BloomDotMapStories = ({ title, stories, className, ariaLabel }: BloomDotMapStoriesProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const mapRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const thumbRefs = useRef<(HTMLImageElement | null)[]>([]);

  useEffect(() => {
    const stage = stageRef.current;
    const heading = headingRef.current;
    const map = mapRef.current;
    if (!stage || !heading || !map) return;
    gsap.registerPlugin(ScrollTrigger);
    const mm = gsap.matchMedia();
    mm.add("(min-width: 880px) and (prefers-reduced-motion: no-preference)", () => {
      const cards = cardRefs.current.filter((card): card is HTMLElement => !!card);
      const travel = 0.5 + (cards[0]?.offsetHeight ?? window.innerHeight * 0.5) / window.innerHeight / 2;
      const gap = travel * 0.75;
      const units = (cards.length - 1) * gap + travel * 2;
      gsap.set(cards, { opacity: 1 });
      const story = gsap.timeline({
        defaults: { ease: "none" },
        scrollTrigger: { trigger: stage, start: "top top", end: () => `+=${units * window.innerHeight}`, pin: true, scrub: 0.3, invalidateOnRefresh: true },
      });
      cards.forEach((card, i) => {
        story.fromTo(
          card,
          { xPercent: -50, scale: 0.5, y: () => window.innerHeight / 2 },
          { xPercent: -50, scale: 1, y: () => -card.offsetHeight / 2, duration: travel },
          i * gap,
        );
        const thumb = thumbRefs.current[i];
        if (thumb) story.fromTo(thumb, { scale: 2 }, { scale: 1, duration: travel }, i * gap);
        story.to(card, { xPercent: -50, y: () => -card.offsetHeight - window.innerHeight / 2, duration: travel }, i * gap + travel);
      });
    });
    return () => mm.revert();
  }, [stories.length]);

  return (
    <section aria-label={ariaLabel ?? title} className={cn("relative w-full bg-background text-foreground", className)}>
      <div
        ref={stageRef}
        className="relative flex w-full flex-col items-center pb-[4rem] pt-[7rem] lg:motion-safe:grid lg:motion-safe:h-svh lg:motion-safe:grid-rows-[auto_minmax(0,1fr)] lg:motion-safe:justify-items-center lg:motion-safe:overflow-hidden lg:motion-safe:pb-0 lg:motion-safe:pt-[8rem]"
      >
        <h2
          ref={headingRef}
          className="w-[86%] max-w-[18ch] text-center text-[clamp(2.25rem,4.2vw,4.25rem)] leading-[1.04] tracking-[-0.03em] [text-wrap:balance] lg:motion-safe:w-[80%] lg:motion-safe:text-[clamp(1.75rem,3vw,3rem)]"
        >
          {title}
        </h2>
        <div ref={mapRef} className="mt-[3rem] flex w-full justify-center lg:motion-safe:mt-[2rem] lg:motion-safe:h-full lg:motion-safe:items-start">
          <div className="w-[min(94vw,76rem)] lg:w-[min(88vw,76rem,calc((100svh-17rem)*2.2))]">
            <BloomMap />
          </div>
        </div>
        <div className="relative z-[2] mt-[3rem] w-full lg:motion-safe:absolute lg:motion-safe:left-1/2 lg:motion-safe:top-1/2 lg:motion-safe:mt-0">
          <div className="flex w-full snap-x snap-mandatory gap-[0.75rem] overflow-x-auto px-[1rem] pb-[1rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden lg:motion-safe:block lg:motion-safe:overflow-visible lg:motion-safe:p-0">
            {stories.map((item, i) => (
              <article
                key={item.name}
                ref={(node) => {
                  cardRefs.current[i] = node;
                }}
                className="flex w-[calc(100%-62px)] max-w-[22.5rem] shrink-0 snap-center flex-col gap-[0.75rem] rounded-[1rem] bg-card p-[0.75rem] text-card-foreground lg:motion-safe:absolute lg:motion-safe:left-0 lg:motion-safe:top-0 lg:motion-safe:aspect-[613/404] lg:motion-safe:w-[59.8%] lg:motion-safe:max-w-[38rem] lg:motion-safe:flex-row lg:motion-safe:gap-[1.5rem] lg:motion-safe:p-[1.5rem] lg:motion-safe:opacity-0 xl:motion-safe:aspect-[766/505] xl:motion-safe:w-[44.3%] xl:motion-safe:max-w-[48rem]"
              >
                <figure className="relative aspect-[271/217] shrink-0 overflow-hidden rounded-[0.5rem] lg:motion-safe:aspect-auto lg:motion-safe:h-full lg:motion-safe:w-1/2 lg:motion-safe:rounded-[1rem]">
                  <img
                    ref={(node) => {
                      thumbRefs.current[i] = node;
                    }}
                    src={item.imageSrc}
                    alt={item.imageAlt ?? ""}
                    loading="lazy"
                    draggable={false}
                    decoding="async"
                    className="absolute inset-0 size-full object-cover object-top"
                  />
                </figure>
                <div className="flex flex-1 flex-col justify-between gap-[2rem] px-[0.5rem] pb-[0.25rem] lg:motion-safe:px-0 lg:motion-safe:pb-0">
                  <p className="text-left text-[1.25rem] leading-[1.2] tracking-[-0.02em] [text-wrap:pretty] lg:motion-safe:max-w-[92%] lg:motion-safe:text-[clamp(1.25rem,1.75vw,1.75rem)]">{item.quote}</p>
                  <p className="text-[0.9375rem] tracking-[-0.01em]">{item.name}</p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default BloomDotMapStories;
