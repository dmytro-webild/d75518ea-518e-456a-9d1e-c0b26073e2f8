"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type TiltedMarqueeItem = { imageSrc: string; title: string; alt?: string };

type TiltedMarqueeRowsProps = {
  items: TiltedMarqueeItem[];
  durations?: [number, number, number];
  className?: string;
  ariaLabel?: string;
};

const RATIOS = ["4 / 3", "3 / 4", "1 / 1", "16 / 10"];
const COPIES = 6;
const DURATIONS: [number, number, number] = [90, 70, 110];

const TiltedMarqueeRows = ({ items, durations = DURATIONS, className, ariaLabel = "Gallery" }: TiltedMarqueeRowsProps) => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animations = Array.from(root.querySelectorAll<HTMLElement>("[data-track]")).map((track, i) => {
      const reverse = i % 2 === 1;
      return track.animate(
        [{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }],
        { duration: durations[i % durations.length] * 1000, iterations: Infinity, easing: "linear", direction: reverse ? "reverse" : "normal" }
      );
    });
    const io = new IntersectionObserver(([entry]) => animations.forEach((a) => (entry.isIntersecting ? a.play() : a.pause())));
    io.observe(root);
    return () => {
      io.disconnect();
      animations.forEach((a) => a.cancel());
    };
  }, [durations]);

  const rows = [0, 1, 2].map((r) => items.filter((_, i) => i % 3 === r));

  return (
    <div
      ref={rootRef}
      role="region"
      aria-label={ariaLabel}
      className={cn("relative w-full overflow-hidden py-10", className)}
    >
      <div
        className="-mx-[6vw] flex origin-center -rotate-2 scale-[1.04] flex-col gap-2 lg:gap-4"
        style={{
          maskImage: "linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)",
          WebkitMaskImage: "linear-gradient(to right, transparent, #000 6%, #000 94%, transparent)",
        }}
      >
        {rows.map((row, r) => (
          <div key={r} className="w-full overflow-hidden">
            <div data-track className="flex w-max gap-2 will-change-transform lg:gap-4">
              {Array.from({ length: COPIES }).map((_, c) => (
                <div key={c} aria-hidden={c > 0} className="flex shrink-0 gap-2 lg:gap-4">
                  {row.map((item, i) => (
                    <div
                      key={i}
                      className="relative h-44 shrink-0 overflow-hidden rounded-2xl lg:h-56"
                      style={{ aspectRatio: RATIOS[(i + r) % RATIOS.length] }}
                    >
                      <img
                        src={item.imageSrc}
                        alt={c === 0 ? (item.alt ?? item.title) : ""}
                        decoding="async"
                        draggable={false}
                        className="absolute inset-0 h-full w-full object-cover"
                      />
                      <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/70 to-transparent" />
                      <div className="absolute inset-x-3 bottom-3 flex flex-col">
                        <p className="truncate text-sm font-medium leading-tight text-white">{item.title}</p>
                      </div>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default TiltedMarqueeRows;
