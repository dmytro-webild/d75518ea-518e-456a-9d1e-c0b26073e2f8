"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type ScrollFillProjectListItem = {
  title: string;
  description?: string;
  imageSrc: string;
  imageAlt?: string;
};

type ScrollFillProjectListProps = {
  items: ScrollFillProjectListItem[];
  className?: string;
  ariaLabel?: string;
};

const STEP = 0.55;
const HOLD = 0.3;
const FULL = "inset(0% 0% 0% 0%)";
const BELOW = "inset(100% 0% 0% 0%)";
const ABOVE = "inset(0% 0% 100% 0%)";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const ScrollFillProjectList = ({ items, className, ariaLabel = "Selected projects" }: ScrollFillProjectListProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const fillRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const layerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const descRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const prevRef = useRef(-1);
  const zRef = useRef(1);
  const [active, setActive] = useState(0);
  const count = items.length;

  useGSAP(
    () => {
      const track = trackRef.current;
      if (!track || count === 0) return;
      const mm = gsap.matchMedia();
      mm.add("(min-width: 880px)", () => {
        const cycle = (count - 1) * STEP;
        const span = cycle / (cycle + HOLD);
        const render = (p: number) => {
          const g = span > 0 ? Math.min(Math.max(p / span, 0), 1) * (count - 1) : 0;
          const index = Math.min(Math.floor(g), count - 1);
          const frac = g - index;
          setActive(index);
          fillRefs.current.forEach((f, k) => {
            if (!f) return;
            const amount = k <= index ? 1 : k === index + 1 ? frac : 0;
            f.style.clipPath = `inset(0% ${((1 - amount) * 100).toFixed(2)}% 0% 0%)`;
          });
        };
        ScrollTrigger.create({
          trigger: track,
          start: "top top",
          end: "bottom bottom",
          invalidateOnRefresh: true,
          onUpdate: (self) => render(self.progress),
          onRefresh: (self) => render(self.progress),
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [count] },
  );

  useEffect(() => {
    const prev = prevRef.current;
    prevRef.current = active;
    const reduce = reducedMotion();
    const first = prev === -1;

    descRefs.current.forEach((el, i) => {
      if (!el) return;
      gsap.killTweensOf(el);
      if (i !== active) {
        gsap.set(el, { autoAlpha: 0 });
        return;
      }
      gsap.set(el, { autoAlpha: 1 });
      if (reduce || first) gsap.set(el, { yPercent: 0 });
      else gsap.fromTo(el, { yPercent: 110 }, { yPercent: 0, duration: 0.55, ease: "power3.out" });
    });

    const layers = layerRefs.current;
    if (first) layers.forEach((l) => l && gsap.set(l, { clipPath: BELOW }));
    const layer = layers[active];
    if (layer && prev !== active) {
      zRef.current += 1;
      layer.style.zIndex = String(zRef.current);
      if (reduce || first) gsap.set(layer, { clipPath: FULL });
      else gsap.fromTo(layer, { clipPath: active > prev ? BELOW : ABOVE }, { clipPath: FULL, duration: 0.6, ease: "power2.inOut", overwrite: true });
    }
  }, [active]);

  if (!count) return null;

  return (
    <section ref={rootRef} aria-label={ariaLabel} className={cn("relative w-full bg-background text-foreground", className)}>
      <div ref={trackRef} className="relative hidden min-[880px]:block" style={{ height: `${((count - 1) * STEP + HOLD + 1) * 100}svh` }}>
        <div className="sticky top-0 grid h-svh grid-cols-[33.4%_1fr] grid-rows-[auto_1fr] overflow-hidden pt-[6svh] pr-[3%] pb-[1svh]">
          <ul className="col-start-2 row-start-1 m-0 list-none p-0">
            {items.map((item, i) => (
              <li key={item.title + i} className="border-b border-foreground/15 py-[0.3em] text-[clamp(2.25rem,3.2vw,3.25rem)] leading-none">
                <div className="relative inline-block align-top">
                  <p className={cn("m-0 font-heading text-[clamp(2.25rem,3.2vw,3.25rem)] leading-[1.15] tracking-[-0.02em] transition-colors duration-[250ms]", i === active ? "text-foreground" : "text-foreground/35")}>{item.title}</p>
                  <p
                    ref={(el) => {
                      fillRefs.current[i] = el;
                    }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 m-0 font-heading text-[clamp(2.25rem,3.2vw,3.25rem)] leading-[1.15] tracking-[-0.02em] text-foreground"
                    style={{ clipPath: "inset(0% 100% 0% 0%)" }}
                  >
                    {item.title}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="col-start-1 row-start-2 flex flex-col justify-end pb-[3svh] pl-[7%] pr-[10%] pt-[7svh]">
            <div className="grid overflow-hidden">
              {items.map((item, i) => (
                <p
                  key={item.title + i}
                  ref={(el) => {
                    descRefs.current[i] = el;
                  }}
                  aria-hidden={i !== active}
                  className="invisible m-0 max-w-[18rem] self-end text-[0.9375rem] leading-[1.35] text-foreground/80 [grid-area:1/1]"
                >
                  {item.description}
                </p>
              ))}
            </div>
          </div>
          <div className="relative col-start-2 row-start-2 mt-[7svh] block overflow-hidden bg-muted">
            {items.map((item, i) => (
              <div
                key={item.title + i}
                ref={(el) => {
                  layerRefs.current[i] = el;
                }}
                className="absolute inset-0"
              >
                <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-[3rem] px-5 py-[4rem] min-[880px]:hidden">
        {items.map((item, i) => (
          <div key={item.title + i}>
            <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
              <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} loading="lazy" decoding="async" className="h-full w-full object-cover" />
            </div>
            <div className="mt-[1.25rem] border-b border-foreground/15 pb-[1.5rem]">
              <h3 className="m-0 text-balance text-[2rem] leading-[1.1] tracking-[-0.02em]">{item.title}</h3>
              {item.description && <p className="mt-[0.5rem] mb-0 text-pretty text-[0.9375rem] leading-[1.45] text-foreground/70">{item.description}</p>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ScrollFillProjectList;
