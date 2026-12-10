"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type CascadingSliderItem = { imageSrc: string; title: string; alt?: string };

type CascadingSliderProps = {
  items: CascadingSliderItem[];
  label?: string;
  title?: string;
  showNav?: boolean;
  height?: string;
  autoplay?: number;
  duration?: number;
  ease?: string;
  ariaLabel?: string;
  className?: string;
};

const BREAKPOINTS = [
  { maxWidth: 479, activeWidth: 0.78, siblingWidth: 0.08 },
  { maxWidth: 767, activeWidth: 0.7, siblingWidth: 0.1 },
  { maxWidth: 991, activeWidth: 0.6, siblingWidth: 0.1 },
  { maxWidth: Infinity, activeWidth: 0.6, siblingWidth: 0.13 },
];

const CascadingSlider = ({ items, label, title, showNav = true, height, autoplay = 0, duration = 0.65, ease = "power3.inOut", ariaLabel = "Featured", className }: CascadingSliderProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const goRef = useRef<(step: number) => void>(() => {});
  const holdRef = useRef(false);
  const [active, setActive] = useState(0);
  const count = items.length;
  const total = count > 0 && count < 9 ? Math.ceil(9 / count) * count : count;

  useGSAP(
    (_, contextSafe) => {
      const viewport = viewportRef.current;
      if (!viewport || !contextSafe) return;
      const slides = Array.from(viewport.querySelectorAll<HTMLElement>("[data-slide]"));
      const totalSlides = slides.length;
      if (!totalSlides) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const dur = reduce ? 0 : duration;
      let activeIndex = 0;
      let isAnimating = false;
      let slideWidth = 0;
      const centers: Record<number, number> = {};
      const widths: Record<number, number> = {};

      const offsetOf = (index: number, from = activeIndex) => {
        let distance = index - from;
        const half = totalSlides / 2;
        if (distance > half) distance -= totalSlides;
        if (distance < -half) distance += totalSlides;
        return distance;
      };

      const measure = () => {
        const settings = BREAKPOINTS.find((b) => window.innerWidth <= b.maxWidth) ?? BREAKPOINTS[BREAKPOINTS.length - 1];
        const vw = viewport.offsetWidth;
        const gap = parseFloat(getComputedStyle(viewport).fontSize) * 0.5;
        const activeW = vw * settings.activeWidth;
        const siblingW = vw * settings.siblingWidth;
        const farW = Math.max(0, (vw - activeW - 2 * siblingW - 4 * gap) / 2);
        slideWidth = activeW;
        const slots: [number, number][] = [
          [-2, farW],
          [-1, siblingW],
          [0, activeW],
          [1, siblingW],
          [2, farW],
        ];
        let x = 0;
        slots.forEach(([slot, w]) => {
          centers[slot] = x + w / 2;
          widths[slot] = w;
          x += w + gap;
        });
        centers[-3] = centers[-2] - farW - gap;
        widths[-3] = farW;
        centers[3] = centers[2] + farW + gap;
        widths[3] = farW;
        slides.forEach((slide) => {
          slide.style.width = `${slideWidth}px`;
        });
      };

      const propsOf = (offset: number) => {
        const slot = Math.max(-3, Math.min(3, offset));
        return { x: centers[slot] - slideWidth / 2, "--clip": Math.max(0, (slideWidth - widths[slot]) / 2), zIndex: 10 - Math.abs(slot) };
      };

      const layout = (animate: boolean, previous?: number) => {
        slides.forEach((slide, index) => {
          const offset = offsetOf(index);
          slide.dataset.status = offset === 0 ? "active" : "inactive";
          slide.setAttribute("aria-hidden", offset === 0 && index < count ? "false" : "true");
          if (offset < -3 || offset > 3) {
            const edge = propsOf(offset < 0 ? -3 : 3);
            if (animate && previous !== undefined) {
              const before = offsetOf(index, previous);
              if (before >= -2 && before <= 2) {
                gsap.to(slide, { ...propsOf(before < 0 ? -3 : 3), duration: dur, ease, overwrite: true });
                return;
              }
            }
            gsap.set(slide, edge);
            return;
          }
          if (animate) gsap.to(slide, { ...propsOf(offset), duration: dur, ease, overwrite: true });
          else gsap.set(slide, propsOf(offset));
        });
      };

      const goTo = contextSafe((targetIndex: number) => {
        const next = ((targetIndex % totalSlides) + totalSlides) % totalSlides;
        if (isAnimating || next === activeIndex) return;
        isAnimating = true;
        const previous = activeIndex;
        const travel = offsetOf(next, previous) > 0 ? 1 : -1;
        slides.forEach((slide, index) => {
          const before = offsetOf(index, previous);
          const after = offsetOf(index, next);
          if ((before < -3 || before > 3) && after >= -2 && after <= 2) gsap.set(slide, propsOf(travel > 0 ? 3 : -3));
          if (Math.abs(before) >= 3 && Math.abs(after) === 3 && before * after < 0) gsap.set(slide, propsOf(after > 0 ? 3 : -3));
        });
        activeIndex = next;
        setActive(next % count);
        layout(true, previous);
        gsap.delayedCall(dur + 0.05, () => {
          isAnimating = false;
        });
      });

      goRef.current = (step: number) => goTo(activeIndex + step);

      const offClicks = slides.map((slide, index) => {
        const onClick = () => goTo(index);
        slide.addEventListener("click", onClick);
        return () => slide.removeEventListener("click", onClick);
      });

      measure();
      layout(false);
      let timeout = 0;
      let lastW = viewport.offsetWidth;
      const ro = new ResizeObserver(() => {
        if (viewport.offsetWidth === lastW) return;
        lastW = viewport.offsetWidth;
        window.clearTimeout(timeout);
        timeout = window.setTimeout(() => {
          measure();
          layout(false);
        }, 100);
      });
      ro.observe(viewport);

      return () => {
        window.clearTimeout(timeout);
        ro.disconnect();
        offClicks.forEach((off) => off());
        goRef.current = () => {};
      };
    },
    { scope: rootRef, dependencies: [total, count, duration, ease] },
  );

  useEffect(() => {
    if (autoplay <= 0 || count < 2) return;
    const id = window.setInterval(() => {
      if (!holdRef.current && !document.hidden) goRef.current(1);
    }, autoplay * 1000);
    return () => window.clearInterval(id);
  }, [autoplay, count]);

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      goRef.current(-1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      goRef.current(1);
    }
  };

  const hasHeader = Boolean(label || title || showNav);

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onPointerEnter={() => {
        holdRef.current = true;
      }}
      onPointerLeave={() => {
        holdRef.current = false;
      }}
      className={cn("relative mx-auto flex w-full max-w-[90em] flex-col gap-[2em] rounded-[var(--radius-card)] outline-none focus-visible:ring-2 focus-visible:ring-foreground/40 md:gap-[2.5em]", className)}
    >
      {hasHeader && (
        <div className="flex items-end justify-between gap-[1.5em]">
          <div className="flex min-w-0 flex-col gap-[0.75em]">
            {label && <p className="font-label truncate text-xs uppercase tracking-[0.12em] text-muted-foreground">{label}</p>}
            {title && <h2 className="line-clamp-2 text-balance text-[clamp(2.25rem,4.6vw,4.5rem)] leading-[1.05] tracking-[-0.02em]">{title}</h2>}
          </div>
          {showNav && count > 1 && (
            <div className="flex shrink-0 items-center gap-[0.5em]">
              <p className="font-label hidden min-w-[4.5rem] text-center text-xs tabular-nums tracking-[0.12em] text-muted-foreground md:block">
                {String(active + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
              </p>
              <button type="button" aria-label="Previous slide" onClick={() => goRef.current(-1)} className="btn-secondary flex size-10 cursor-pointer items-center justify-center rounded-[var(--radius-button)] bg-secondary text-secondary-foreground">
                <ArrowLeft className="size-4" strokeWidth={1.5} />
              </button>
              <button type="button" aria-label="Next slide" onClick={() => goRef.current(1)} className="btn-primary flex size-10 cursor-pointer items-center justify-center rounded-[var(--radius-button)] bg-primary text-primary-foreground">
                <ArrowRight className="size-4" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </div>
      )}
      <div ref={viewportRef} style={height ? { height } : undefined} className="relative h-[28em] w-full overflow-hidden md:h-[35em]">
        {Array.from({ length: total }, (_, i) => {
          const item = items[i % count];
          return (
            <div
              key={i}
              data-slide
              role="group"
              aria-roledescription="slide"
              aria-label={item.title}
              className="group/slide absolute left-0 top-0 h-full cursor-pointer select-none will-change-[transform,clip-path] [--clip:0] [clip-path:inset(0px_calc(var(--clip)*1px)_round_var(--radius-image,0.75em))] data-[status=active]:cursor-default"
            >
              <div className="relative h-full w-full overflow-hidden bg-muted">
                <img src={item.imageSrc} alt={i < count ? (item.alt ?? "") : ""} loading={i < 3 || i >= total - 3 ? "eager" : "lazy"} draggable={false} className="absolute inset-0 h-full w-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/60 to-transparent pb-[2.5em] pl-[2em] pr-[2em] pt-[3em] text-white md:pb-[3em] md:pl-[2.5em]">
                  <h3 className="line-clamp-2 translate-y-[0.25em] text-[1.875em] leading-[1.05] tracking-[-0.02em] opacity-0 transition-[opacity,translate] delay-0 duration-300 ease-[cubic-bezier(0.645,0.045,0.355,1)] group-data-[status=active]/slide:translate-y-0 group-data-[status=active]/slide:opacity-100 group-data-[status=active]/slide:delay-[400ms] md:text-[2.75em]">
                    {item.title}
                  </h3>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default CascadingSlider;
