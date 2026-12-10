"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
const pad2 = (v: number) => String(v).padStart(2, "0");
const PAD = 0.3;
const WIPE = 0.9;
const HOLD = 0.6;
const END = 0.3;

type StripeWipeSlidesItem = {
  imageSrc: string;
  imageAlt?: string;
  title: string;
  text: string;
};

type StripeWipeSlidesProps = {
  items: StripeWipeSlidesItem[];
  className?: string;
  ariaLabel?: string;
};

const StripeWipeSlides = ({ items, className, ariaLabel }: StripeWipeSlidesProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const count = items.length;

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root || count === 0) return;

      const mm = gsap.matchMedia();
      mm.add(
        { reduce: "(prefers-reduced-motion: reduce)", motion: "(prefers-reduced-motion: no-preference)" },
        (ctx) => {
          const { reduce } = ctx.conditions as { reduce: boolean };
          const q = (sel: string) => gsap.utils.toArray<HTMLElement>(sel, root);
          const layers = q("[data-layer]");
          const insets = q("[data-inset]");
          const insetImgs = q("[data-inset-img]");
          const groups = [q("[data-title]"), q("[data-text]")];

          groups.forEach((g) => gsap.set(g.slice(1), reduce ? { autoAlpha: 0 } : { yPercent: 130 }));
          if (reduce) gsap.set([...layers, ...insets].slice(0), { "--p": 1, "--m": 0 });
          else {
            gsap.set(layers, { "--p": 0 });
            gsap.set(layers[0], { "--p": 1 });
            gsap.set(insets, { "--m": 100 });
            gsap.set(insets[0], { "--m": 0 });
          }
          if (reduce) {
            gsap.set(layers.slice(1), { autoAlpha: 0 });
            gsap.set(insets.slice(1), { autoAlpha: 0 });
          }

          let current = 0;
          const swap = (from: number, to: number) => {
            const dir = to > from ? 1 : -1;
            groups.forEach((g, gi) => {
              const out = g[from];
              const inn = g[to];
              if (!out || !inn) return;
              gsap.killTweensOf([out, inn]);
              if (reduce) {
                gsap.to(out, { autoAlpha: 0, duration: 0.4 });
                gsap.to(inn, { autoAlpha: 1, duration: 0.4 });
                return;
              }
              const delay = gi * 0.08;
              gsap.to(out, { yPercent: -130 * dir, duration: 1.2, ease: "expo.out", delay });
              gsap.fromTo(inn, { yPercent: 130 * dir }, { yPercent: 0, duration: 1.2, ease: "expo.out", delay: delay + 0.1 });
            });
          };

          const fill = root.querySelector<HTMLElement>("[data-fill]");
          const counter = root.querySelector<HTMLElement>("[data-count]");

          if (count > 1) {
            const startAt = (i: number) => PAD + (i - 1) * (WIPE + HOLD);
            const total = PAD + (count - 1) * WIPE + (count - 2) * HOLD + END;
            const tl = gsap.timeline({
              defaults: { ease: "none", duration: WIPE },
              scrollTrigger: {
                trigger: root,
                start: "top top",
                end: () => `+=${total * window.innerHeight}`,
                pin: true,
                scrub: 0.3,
                invalidateOnRefresh: true,
                onUpdate: (self) => {
                  if (fill) fill.style.transform = `scaleX(${self.progress})`;
                  const t = self.progress * total;
                  let k = 0;
                  for (let i = 1; i < count; i++) if (t >= startAt(i) + WIPE / 2) k = i;
                  if (k !== current) {
                    swap(current, k);
                    current = k;
                    if (counter) counter.textContent = `${pad2(k + 1)} / ${pad2(count)}`;
                  }
                },
              },
            });
            layers.forEach((l, i) => {
              if (i === 0) return;
              const at = startAt(i);
              if (reduce) {
                tl.to(l, { autoAlpha: 1 }, at);
                tl.to(insets[i], { autoAlpha: 1 }, at);
              } else {
                tl.fromTo(l, { "--p": 0 }, { "--p": 1 }, at);
                tl.fromTo(insets[i], { "--m": 100 }, { "--m": 0 }, at);
              }
            });
            if (!reduce) tl.fromTo(insetImgs, { scale: 1 }, { scale: 1.1, duration: total }, 0);
            tl.set({}, {}, total);
          }

        },
      );
    },
    { scope: rootRef, dependencies: [count] },
  );

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel ?? "Slides"}
      className={cn("relative h-svh min-h-[560px] w-full overflow-hidden bg-background [--band:28px] min-[880px]:[--band:56px]", className)}
    >
      {items.map((item, i) => (
        <div
          key={i}
          data-layer
          className="absolute inset-0"
          style={{
            WebkitMaskImage: "repeating-linear-gradient(to bottom, #000 0, #000 calc(var(--p, 1) * var(--band)), transparent calc(var(--p, 1) * var(--band)), transparent var(--band))",
            maskImage: "repeating-linear-gradient(to bottom, #000 0, #000 calc(var(--p, 1) * var(--band)), transparent calc(var(--p, 1) * var(--band)), transparent var(--band))",
          }}
        >
          <img src={item.imageSrc} alt="" draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-black/35" />
        </div>
      ))}

      <div className="absolute left-1/2 top-1/2 z-10 flex h-[min(72svh,600px)] w-[88%] max-w-[420px] -translate-x-1/2 -translate-y-1/2 flex-col items-center bg-card px-6 pt-6 text-card-foreground min-[880px]:w-[420px] min-[880px]:px-7 min-[880px]:pt-8">
        <div className="relative h-[3.2rem] w-full overflow-hidden min-[880px]:h-[3.6rem]">
          {items.map((item, i) => (
            <h3 key={i} data-title className="absolute inset-0 flex items-center justify-center text-balance text-center text-[1.5rem] leading-[1.05] min-[880px]:text-[1.75rem]">
              {item.title}
            </h3>
          ))}
        </div>

        <div className="relative mt-[3svh] aspect-[3/2] w-full overflow-hidden">
          {items.map((item, i) => (
            <div key={i} data-inset className="absolute inset-0" style={{ clipPath: "inset(calc(var(--m, 0) * 1%) 0 0 0)" }}>
              <img data-inset-img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="h-full w-full object-cover" />
            </div>
          ))}
        </div>

        <div className="relative mt-[3svh] h-[7.5rem] w-full overflow-hidden">
          {items.map((item, i) => (
            <p key={i} data-text className="absolute inset-0 text-balance text-center text-[0.95rem] leading-[1.35]">
              {item.text}
            </p>
          ))}
        </div>
      </div>

      {count > 1 && (
        <div className="absolute bottom-6 left-1/2 z-20 flex w-[min(88vw,76rem)] -translate-x-1/2 items-center gap-4 text-white min-[880px]:bottom-8">
          <div className="relative h-[2px] flex-1 overflow-hidden rounded-full bg-white/30">
            <div data-fill className="absolute inset-0 origin-left bg-white" style={{ transform: "scaleX(0)" }} />
          </div>
          <p data-count className="shrink-0 text-sm tabular-nums opacity-80">{`01 / ${pad2(count)}`}</p>
        </div>
      )}
    </section>
  );
};

export default StripeWipeSlides;
