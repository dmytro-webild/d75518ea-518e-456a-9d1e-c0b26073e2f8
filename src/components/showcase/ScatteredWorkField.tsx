"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type ScatteredWorkFieldPhoto = {
  imageSrc: string;
  imageAlt?: string;
};

type ScatteredWorkFieldProps = {
  photos: ScatteredWorkFieldPhoto[];
  className?: string;
  ariaLabel?: string;
};

type Slot = { x: number; y: number; w: number; mx: number; my: number; mw: number; size: "s" | "m" | "l" };

const SLOTS: Slot[] = [
  { x: 0, y: 14, w: 16, mx: -4, my: 12, mw: 40, size: "l" },
  { x: 41, y: 3, w: 15.5, mx: 56, my: 2, mw: 32, size: "m" },
  { x: 66, y: 6, w: 15.5, mx: 66, my: 20, mw: 30, size: "l" },
  { x: 87, y: 24, w: 7.5, mx: 6, my: 30, mw: 22, size: "s" },
  { x: 25, y: 26, w: 7.5, mx: 30, my: 14, mw: 24, size: "s" },
  { x: 58, y: 32, w: 7.5, mx: 70, my: 38, mw: 24, size: "s" },
  { x: 34, y: 50, w: 15.5, mx: 8, my: 46, mw: 36, size: "m" },
  { x: 72, y: 56, w: 24, mx: 52, my: 58, mw: 42, size: "l" },
  { x: 17, y: 66, w: 7.5, mx: 64, my: 68, mw: 22, size: "s" },
  { x: 0, y: 76, w: 16, mx: -4, my: 78, mw: 38, size: "l" },
  { x: 44, y: 84, w: 15.5, mx: 34, my: 88, mw: 32, size: "m" },
  { x: 86, y: 92, w: 8, mx: 76, my: 94, mw: 20, size: "s" },
];

const AMP = { s: 20, m: 30, l: 60 };
const TRAVEL = { s: 25, m: 15, l: 8 };

const ScatteredWorkField = ({ photos, className = "", ariaLabel = "Scattered work field" }: ScatteredWorkFieldProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        root.querySelectorAll<HTMLElement>("[data-item]").forEach((item, index) => {
          const travel = TRAVEL[item.dataset.size as "s" | "m" | "l"];
          const shift = () => window.innerHeight * (travel / 100);
          gsap.fromTo(
            item.querySelector("[data-shift]"),
            { y: () => -shift() },
            {
              y: shift,
              ease: "none",
              scrollTrigger: { trigger: item, start: () => `top-=${shift()} bottom`, end: () => `bottom+=${shift()} top`, scrub: 0.2, invalidateOnRefresh: true },
            },
          );
          if (index < 5) {
            gsap.from(item, {
              autoAlpha: 0,
              ease: "none",
              scrollTrigger: { trigger: root, start: () => `top+=${window.innerHeight * 0.06 * index} bottom-=${window.innerHeight * 0.1}`, end: () => `top+=${window.innerHeight * (0.06 * index + 0.4)} bottom-=${window.innerHeight * 0.1}`, scrub: true, invalidateOnRefresh: true },
            });
          }
        });

        if (!window.matchMedia("(hover: hover)").matches) return;

        const media = Array.from(root.querySelectorAll<HTMLElement>("[data-media]"));
        const target = { x: 0, y: 0 };
        const current = { x: 0, y: 0 };
        const onMove = (event: MouseEvent) => {
          target.x = (event.clientX / window.innerWidth) * -2 + 1;
          target.y = (event.clientY / window.innerHeight) * -2 + 1;
        };
        const tick = () => {
          current.x += (target.x - current.x) * 0.09;
          current.y += (target.y - current.y) * 0.09;
          media.forEach((el) => {
            const amp = AMP[el.dataset.size as "s" | "m" | "l"];
            gsap.set(el, { x: current.x * amp, y: current.y * amp });
          });
        };
        window.addEventListener("mousemove", onMove);
        gsap.ticker.add(tick);
        return () => {
          window.removeEventListener("mousemove", onMove);
          gsap.ticker.remove(tick);
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [photos.length] },
  );

  if (!photos.length) return null;

  return (
    <section ref={rootRef} aria-label={ariaLabel} className={cn("relative w-full overflow-x-clip bg-background text-foreground", className)}>
      <div className="relative h-[220svh]">
        {photos.map((photo, index) => {
          const slot = SLOTS[index % SLOTS.length];
          const amp = AMP[slot.size];
          return (
            <div
              key={`${photo.imageSrc}-${index}`}
              data-item=""
              data-size={slot.size}
              style={
                {
                  "--x": `${slot.x}%`,
                  "--y": `${slot.y}%`,
                  "--w": `${slot.w}%`,
                  "--mx": `${slot.mx}%`,
                  "--my": `${slot.my}%`,
                  "--mw": `${slot.mw}%`,
                } as React.CSSProperties
              }
              className="absolute left-[var(--mx)] top-[var(--my)] w-[var(--mw)] lg:left-[var(--x)] lg:top-[var(--y)] lg:w-[var(--w)]"
            >
              <div data-shift="" className="relative w-full overflow-hidden pt-[130%]">
                <img
                  data-media=""
                  data-size={slot.size}
                  src={photo.imageSrc}
                  alt={photo.imageAlt ?? ""}
                  draggable={false}
                  loading="lazy"
                  decoding="async"
                  style={{ left: -amp, top: -amp, width: `calc(100% + ${amp * 2}px)`, height: `calc(100% + ${amp * 2}px)` }}
                  className="absolute max-w-none object-cover will-change-transform"
                />
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default ScatteredWorkField;
