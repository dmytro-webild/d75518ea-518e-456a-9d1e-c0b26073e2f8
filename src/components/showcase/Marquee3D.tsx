"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type Marquee3DItem = { imageSrc: string; imageAlt?: string };

export type Marquee3DProps = {
  items: Marquee3DItem[];
  columns?: number;
  imageRatio?: number;
  secondsPerImage?: number;
  ariaLabel?: string;
  className?: string;
};

const Marquee3D = ({ items, columns = 6, imageRatio = 4 / 5, secondsPerImage = 16, ariaLabel = "Photo wall", className }: Marquee3DProps) => {
  const wallRef = useRef<HTMLElement>(null);
  const columnRefs = useRef<(HTMLDivElement | null)[]>([]);
  const perColumn = Math.ceil(columns * imageRatio) + 1;
  const hasItems = items.length > 0;

  useEffect(() => {
    const wall = wallRef.current;
    if (!wall) return;
    const drifts = columnRefs.current
      .slice(0, columns)
      .filter((el): el is HTMLDivElement => !!el)
      .map((el, i) => {
        const duration = perColumn * secondsPerImage * (1 + (i % 3) * 0.15) * 1000;
        const drift = el.animate([{ transform: "translate3d(0, 0, 0)" }, { transform: "translate3d(0, -50%, 0)" }], {
          duration,
          iterations: Infinity,
          direction: i % 2 ? "reverse" : "normal",
        });
        drift.pause();
        drift.currentTime = duration * ((i * 0.37) % 1);
        return drift;
      });

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const update = () => drifts.forEach((drift) => (visible && !motion.matches ? drift.play() : drift.pause()));
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    view.observe(wall);
    motion.addEventListener("change", update);

    return () => {
      view.disconnect();
      motion.removeEventListener("change", update);
      drifts.forEach((drift) => drift.cancel());
    };
  }, [columns, perColumn, secondsPerImage, hasItems]);

  if (!hasItems) return null;

  return (
    <section ref={wallRef} role="img" aria-label={ariaLabel} className={cn("relative h-svh w-full overflow-hidden [container-type:size]", className)}>
      <div
        aria-hidden="true"
        className="absolute top-1/2 left-1/2 flex size-[calc(72cqw+112cqh)] [transform:translate(-50%,-50%)_rotateX(50deg)_rotateZ(-45deg)]"
      >
        {Array.from({ length: columns }, (_, c) => (
          <div
            key={c}
            ref={(el) => {
              columnRefs.current[c] = el;
            }}
            className="h-max min-w-0 flex-1 will-change-transform"
          >
            {Array.from({ length: perColumn * 2 }, (_, i) => {
              const item = items[(c * perColumn + (i % perColumn)) % items.length];
              return (
                <div key={i} className="relative w-full" style={{ aspectRatio: imageRatio }}>
                  <img
                    src={item.imageSrc}
                    alt={item.imageAlt ?? ""}
                    draggable={false}
                    decoding="async"
                    className="absolute inset-[2.5%] h-[95%] w-[95%] rounded-[0.75rem] bg-muted object-cover"
                  />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </section>
  );
};

export default Marquee3D;
