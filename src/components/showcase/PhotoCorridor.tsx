"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type PhotoCorridorItem = { imageSrc: string; imageAlt?: string };

export type PhotoCorridorProps = {
  items: PhotoCorridorItem[];
  title?: string;
  secondsPerPhoto?: number;
  ariaLabel?: string;
  className?: string;
};

const PER_WALL = 7;
const SPACING = 64;
const NEAR = 18;
const FAR = NEAR - PER_WALL * SPACING;

const place = (side: number, depth: number) => `translate3d(${side * 40}cqw, -50%, ${depth}cqw) rotateY(${side * -12}deg)`;

const PhotoCorridor = ({ items, title, secondsPerPhoto = 4, ariaLabel = "Photo corridor", className }: PhotoCorridorProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const hasItems = items.length > 0;

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const duration = PER_WALL * secondsPerPhoto * 1000;
    const flights = cardRefs.current
      .filter((el): el is HTMLDivElement => !!el)
      .map((el, i) => {
        const side = i % 2 ? 1 : -1;
        const flight = el.animate(
          [{ transform: place(side, FAR), opacity: 0 }, { opacity: 1, offset: 0.25 }, { transform: place(side, NEAR), opacity: 1 }],
          { duration, iterations: Infinity },
        );
        flight.pause();
        flight.currentTime = (duration * (PER_WALL * 2 - 1 - i)) / (PER_WALL * 2);
        return flight;
      });

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let visible = false;
    const update = () => flights.forEach((flight) => (visible && !motion.matches ? flight.play() : flight.pause()));
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      update();
    });
    view.observe(section);
    motion.addEventListener("change", update);

    return () => {
      view.disconnect();
      motion.removeEventListener("change", update);
      flights.forEach((flight) => flight.cancel());
    };
  }, [secondsPerPhoto, hasItems]);

  if (!hasItems) return null;

  return (
    <section ref={sectionRef} aria-label={ariaLabel} className={cn("relative h-svh w-full overflow-hidden [container-type:size]", className)}>
      <div aria-hidden="true" className="absolute inset-0 [perspective:70cqw]">
        <div className="absolute inset-0 [transform-style:preserve-3d]">
          {Array.from({ length: PER_WALL * 2 }, (_, i) => {
            const item = items[i % items.length];
            return (
              <div
                key={i}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                className={cn("absolute top-1/2 aspect-[4/5] h-[max(66cqw,75cqh)] overflow-hidden bg-muted opacity-0", i % 2 ? "left-1/2 origin-left" : "right-1/2 origin-right")}
              >
                <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="h-full w-full object-cover" />
              </div>
            );
          })}
        </div>
      </div>
      {title && (
        <h2 className="pointer-events-none absolute top-1/2 left-1/2 w-min -translate-x-1/2 -translate-y-1/2 text-center text-[clamp(1.75rem,4.6cqw,5.5rem)] leading-none">
          {title}
        </h2>
      )}
    </section>
  );
};

export default PhotoCorridor;
