"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface AcceleratingGlobeProps {
  boost?: number;
  lineWidth?: number;
  pauseOffscreen?: boolean;
  className?: string;
}

const getWidths = (lineWidth: number): [string, string][] => {
  const outer = lineWidth > 1 ? 0 : 1;
  const inner = Math.max(1, lineWidth / 2);
  return [
    ["50%", "37.5%"],
    ["37.5%", "25%"],
    ["25%", "12.5%"],
    [`calc(12.5% + ${outer}px)`, `calc(0% + ${inner}px)`],
    [`calc(0% + ${inner}px)`, `calc(12.5% + ${outer}px)`],
    ["12.5%", "25%"],
    ["25%", "37.5%"],
    ["37.5%", "50%"],
  ];
};

const backRings = [
  "inset-0",
  "top-0 h-[16%] w-1/2",
  "top-[14%] h-[24%] w-[87.5%]",
  "top-[36%] h-[28%] w-full",
  "top-[62%] h-[24%] w-[87.5%]",
  "top-[84%] h-[16%] w-1/2",
];

const AcceleratingGlobe = ({ boost = 0.005, lineWidth = 1, pauseOffscreen = false, className }: AcceleratingGlobeProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const widths = getWidths(lineWidth);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const circles = gsap.utils.toArray<HTMLElement>("[data-globe-circle]", el);
        const tl = gsap.timeline({ repeat: -1, defaults: { duration: 1, ease: "none" } });
        circles.forEach((c, i) => {
          const [fromW, toW] = widths[i];
          tl.fromTo(c, { width: fromW }, { width: toW }, i === 0 ? 0 : "<");
        });

        let lastY = window.scrollY;
        let lastT = performance.now();
        let stop: ReturnType<typeof setTimeout> | undefined;

        const onScroll = () => {
          const now = performance.now();
          const dy = window.scrollY - lastY;
          const dt = now - lastT;
          lastY = window.scrollY;
          lastT = now;
          const velocity = dt > 0 ? (dy / dt) * 1000 : 0;
          tl.timeScale(Math.abs(velocity * boost) + 1);
          clearTimeout(stop);
          stop = setTimeout(() => {
            gsap.to(tl, { timeScale: 1, duration: 0.6, ease: "power2.out", overwrite: true });
          }, 100);
        };

        const view = new IntersectionObserver(([entry]) => tl.paused(!entry.isIntersecting));
        if (pauseOffscreen) view.observe(el);

        window.addEventListener("scroll", onScroll, { passive: true });
        return () => {
          view.disconnect();
          window.removeEventListener("scroll", onScroll);
          clearTimeout(stop);
        };
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [boost, lineWidth, pauseOffscreen] },
  );

  return (
    <div ref={ref} aria-hidden="true" className={cn("relative flex aspect-square w-[min(37.5vw,32rem)] min-w-[12rem] items-center justify-center text-primary", className)}>
      <div className="absolute flex size-full items-center justify-center overflow-hidden rounded-full">
        {backRings.map((r, i) => (
          <div key={i} className={cn("absolute rounded-[50%] border border-current", r)} style={{ borderWidth: lineWidth }} />
        ))}
      </div>
      <div className="absolute size-full">
        {[0, 1].map((side) => (
          <div key={side} className={cn("absolute size-full", side === 1 && "-scale-x-100")}>
            {widths.slice(side * 4, side * 4 + 4).map(([w], i) => (
              <div key={i} data-globe-circle className="absolute right-1/2 h-full overflow-hidden" style={{ width: w }}>
                <div className="absolute h-full w-[200%] rounded-[50%] border border-current" style={{ borderWidth: lineWidth }} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export default AcceleratingGlobe;
