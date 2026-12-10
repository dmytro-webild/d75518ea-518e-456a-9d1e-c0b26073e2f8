"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type SectionTransitionProps = {
  children: ReactNode;
  pattern?: "shutter" | "pixels";
  rows?: number;
  columns?: number;
  className?: string;
  cellClassName?: string;
};

const SectionTransition = ({ children, pattern = "shutter", rows = pattern === "shutter" ? 9 : 5, columns = pattern === "shutter" ? 1 : 14, className, cellClassName }: SectionTransitionProps) => {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = ref.current;
      if (!section || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const shutter = pattern === "shutter";
      const scatter = shutter ? 0 : 2.2;
      const fromBottom = (edge: string) =>
        gsap.utils
          .toArray<HTMLElement>(`[data-edge=${edge}] > *`, section)
          .map((cell, i) => ({ cell, at: rows - Math.floor(i / columns) + (((i * 7919) % 97) / 97) * scatter }))
          .sort((a, b) => a.at - b.at)
          .map(({ cell }) => cell);
      const closed = shutter ? { scaleY: 1 } : { opacity: 1 };
      const open = shutter ? { scaleY: 0 } : { opacity: 0 };
      const duration = shutter ? 0.6 : 0.12;
      gsap.fromTo(fromBottom("top"), closed, { ...open, duration, ease: "none", stagger: { amount: 1 }, scrollTrigger: { trigger: section, start: "top 95%", end: "top 10%", scrub: 0.2 } });
      gsap.fromTo(fromBottom("bottom"), open, { ...closed, duration, ease: "none", stagger: { amount: 1 }, scrollTrigger: { trigger: section, start: "bottom 95%", end: "bottom 15%", scrub: 0.2 } });
    },
    { scope: ref, dependencies: [pattern, rows, columns], revertOnUpdate: true },
  );

  return (
    <section ref={ref} className={cn("relative h-svh w-full overflow-hidden", className)}>
      {children}
      {(["top", "bottom"] as const).map((edge) => (
        <div
          key={edge}
          data-edge={edge}
          aria-hidden="true"
          style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
          className={cn("pointer-events-none absolute inset-x-0 z-10 grid motion-reduce:hidden", edge === "top" ? "-top-px" : "-bottom-px", pattern === "shutter" && "h-[60svh]")}
        >
          {Array.from({ length: rows * columns }, (_, i) => (
            <div
              key={i}
              className={cn(
                "bg-background outline outline-1 outline-background",
                pattern === "pixels" && "aspect-square",
                edge === "top" ? "origin-top" : "origin-bottom",
                edge === "bottom" && (pattern === "shutter" ? "[transform:scaleY(0)]" : "opacity-0"),
                cellClassName,
              )}
            />
          ))}
        </div>
      ))}
    </section>
  );
};

export default SectionTransition;
