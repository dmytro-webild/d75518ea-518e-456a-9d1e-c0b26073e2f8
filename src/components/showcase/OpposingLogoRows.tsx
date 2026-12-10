"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useFullBleed } from "@/components/kit/useFullBleed";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type OpposingLogoRowsProps = {
  heading: string;
  topRow: string[];
  bottomRow: string[];
  className?: string;
  ariaLabel?: string;
};

const OpposingLogoRows = ({ heading, topRow, bottomRow, className, ariaLabel }: OpposingLogoRowsProps) => {
  const bleedRef = useRef<HTMLDivElement>(null);
  useFullBleed(bleedRef);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const tracks = Array.from(root.querySelectorAll<HTMLElement>("[data-track]"));
    const shifts = Array.from(root.querySelectorAll<HTMLElement>("[data-shift]"));
    let animations: Animation[] = [];
    let visible = true;
    let raf = 0;
    let rate = 1;
    let target = 1;
    let lastY = window.scrollY;

    const build = () => {
      animations.forEach((a) => a.cancel());
      animations = tracks.map((track, i) => {
        const copy = track.firstElementChild as HTMLElement;
        const duration = Math.max(20, (60 * copy.offsetWidth) / window.innerWidth) * 1000;
        const anim = track.animate(
          [{ transform: "translateX(0)" }, { transform: "translateX(-50%)" }],
          { duration, iterations: Infinity, easing: "linear", direction: i % 2 === 0 ? "normal" : "reverse" }
        );
        anim.currentTime = duration * 100;
        return anim;
      });
    };

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible) return;
      const y = window.scrollY;
      if (y !== lastY) {
        target = y > lastY ? -1 : 1;
        lastY = y;
      }
      rate += (target - rate) * 0.08;
      animations.forEach((a) => (a.playbackRate = rate));
      const rect = root.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (window.innerHeight - rect.top) / (window.innerHeight + rect.height)));
      const offset = (0.5 - p) * 0.2 * window.innerWidth;
      shifts.forEach((el, i) => (el.style.transform = `translate3d(${i % 2 === 0 ? offset : -offset}px,0,0)`));
    };

    build();
    raf = requestAnimationFrame(tick);
    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    io.observe(root);
    let timer = 0;
    let width = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth === width) return;
      width = window.innerWidth;
      window.clearTimeout(timer);
      timer = window.setTimeout(build, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      animations.forEach((a) => a.cancel());
    };
  }, [topRow, bottomRow]);

  return (
    <div ref={bleedRef} className="relative mx-[calc(50%-50vw+var(--sbw,0px)/2)] w-[calc(100vw-var(--sbw,0px))] max-w-none">
    <div ref={rootRef} role="region" aria-label={ariaLabel} className={cn("w-full overflow-hidden py-24", className)}>
      <h2 className="mx-auto mb-14 text-balance max-w-[14ch] px-5 text-center text-[clamp(2.5rem,5vw,4.5rem)] leading-[1.05] tracking-tight">{heading}</h2>
      <div className="flex flex-col gap-3 lg:gap-5">
        {[topRow, bottomRow].map((row, r) => (
          <div key={r} className="w-full overflow-hidden">
            <div data-shift className="-ml-[10%] w-[120%] will-change-transform">
              <div data-track className="flex w-max will-change-transform">
                {[0, 1].map((c) => (
                  <div key={c} aria-hidden={c > 0} className="flex shrink-0">
                    {[...row, ...row].map((name, i) => (
                      <div
                        key={i}
                        className="m-[1vw] flex h-[clamp(118px,8.57vw,164px)] w-[clamp(216px,15.63vw,300px)] shrink-0 items-center justify-center rounded-3xl bg-foreground/[0.07] px-4"
                      >
                        <p className="truncate text-[clamp(1.1rem,1.6vw,1.6rem)] font-medium tracking-tight">{name}</p>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
    </div>
  );
};

export default OpposingLogoRows;
