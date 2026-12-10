"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useFullBleed } from "@/components/kit/useFullBleed";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type PhotoArcStatsPhoto = {
  imageSrc: string;
  imageAlt?: string;
};

export type PhotoArcStatsItem = {
  value: string;
  label: string;
};

export type PhotoArcStatsProps = {
  stats: PhotoArcStatsItem[];
  photos: PhotoArcStatsPhoto[];
  className?: string;
  ariaLabel?: string;
};

const STEP = 0.26;

const PhotoArcStats = ({ stats, photos, className, ariaLabel = "Studio in numbers" }: PhotoArcStatsProps) => {
  const bleedRef = useRef<HTMLDivElement>(null);
  useFullBleed(bleedRef);
  const rootRef = useRef<HTMLElement>(null);
  const statRefs = useRef<(HTMLDivElement | null)[]>([]);
  const photoRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const desktop = window.matchMedia("(min-width: 880px)");
    const n = photos.length;
    let target = 0;
    let current = 0;
    let raf = 0;

    const measure = () => {
      const rect = root.getBoundingClientRect();
      const span = rect.height - window.innerHeight;
      target = span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0;
    };

    const place = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const size = Math.min(260, Math.max(150, w * 0.16));
      const cx = w * 0.64;
      const cy = h * 0.5;
      const radius = w * 0.44;
      photoRefs.current.forEach((el, i) => {
        if (!el) return;
        const theta = (i + 1 - current * (n + 3)) * STEP;
        const x = cx - radius * Math.cos(theta) - size / 2;
        const y = cy + radius * Math.sin(theta) * 1.25 - size / 2;
        el.style.width = `${size}px`;
        el.style.height = `${size}px`;
        el.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${theta * 57.2958 * 0.8 - 6}deg)`;
      });
    };

    let visible = true;
    const tick = () => {
      if (!visible) {
        raf = requestAnimationFrame(tick);
        return;
      }
      measure();
      current += (target - current) * (reduced ? 1 : 0.12);
      if (Math.abs(target - current) < 0.0004) current = target;
      if (desktop.matches) place();
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const el = entry.target as HTMLElement;
          el.dataset.on = entry.isIntersecting ? "1" : "0";
        });
      },
      { rootMargin: "-50% 0px -50% 0px" }
    );
    statRefs.current.forEach((el) => el && io.observe(el));
    const vis = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    vis.observe(root);

    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      vis.disconnect();
    };
  }, [photos.length]);

  if (!photos.length || !stats.length) return null;

  return (
    <div ref={bleedRef} className="relative mx-[calc(50%-50vw+var(--sbw,0px)/2)] w-[calc(100vw-var(--sbw,0px))] max-w-none">
    <section
      ref={rootRef}
      aria-label={ariaLabel}
      className={cn("relative w-full bg-background text-foreground", className)}
    >
      <div className="pointer-events-none sticky top-0 hidden h-svh w-full overflow-hidden lg:block">
        <div className="absolute inset-0">
          {photos.map((photo, i) => (
            <div
              key={photo.imageSrc}
              ref={(el) => {
                photoRefs.current[i] = el;
              }}
              className="absolute left-0 top-0 will-change-transform"
            >
              <img src={photo.imageSrc} alt={photo.imageAlt ?? ""} draggable={false} decoding="async" className="h-full w-full object-cover" />
            </div>
          ))}
        </div>
      </div>
      <div className="relative flex flex-col gap-[16svh] px-5 py-[24svh] lg:-mt-[100svh] lg:ml-auto lg:w-[46%] lg:pl-0 lg:pr-[6vw] lg:py-[50svh]">
        <div className="grid grid-cols-3 gap-3 lg:hidden">
          {photos.slice(0, 3).map((photo, i) => (
            <img
              key={photo.imageSrc}
              src={photo.imageSrc}
              alt={photo.imageAlt ?? ""}
              draggable={false}
              decoding="async"
              className={cn("aspect-square w-full object-cover", i === 0 && "-rotate-6", i === 1 && "rotate-3", i === 2 && "-rotate-3")}
            />
          ))}
        </div>
        {stats.map((stat, i) => (
          <div
            key={stat.label}
            ref={(el) => {
              statRefs.current[i] = el;
            }}
            data-on="0"
            className="flex flex-col opacity-100 transition-opacity duration-300 ease-out lg:opacity-20 lg:data-[on='1']:opacity-100"
          >
            <h2 className="text-[clamp(4.5rem,11vw,10rem)] font-medium leading-[0.9] tracking-[-0.04em]">{stat.value}</h2>
            <p className="-mt-1 ml-[10%] max-w-[10ch] font-serif text-[clamp(2.5rem,5.4vw,5rem)] leading-[0.95] text-foreground/75">{stat.label}</p>
          </div>
        ))}
      </div>
    </section>
    </div>
  );
};

export default PhotoArcStats;
