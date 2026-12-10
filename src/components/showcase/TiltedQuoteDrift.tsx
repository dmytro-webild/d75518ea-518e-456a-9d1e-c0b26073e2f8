"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type TiltedQuote = {
  quote: string;
  name: string;
  role?: string;
  tone?: "solid" | "light";
};

type TiltedQuoteDriftProps = {
  items: TiltedQuote[];
  title?: string;
  titleAccent?: string;
  ariaLabel?: string;
  className?: string;
};

const MIN_CARDS = 14;
const OVERLAP = 0.62;
const LERPS = [0.09, 0.1, 0.11];

const QuoteMark = ({ className }: { className: string }) => (
  <svg viewBox="0 0 24 20" aria-hidden className={className} fill="currentColor">
    <path d="M1 1h9v8.5C10 15 7.5 18.5 2.5 19.5L1.6 17c2.6-1 4-2.9 4.2-5.5H1Z M14 1h9v8.5c0 5.5-2.5 9-7.5 10L14.6 17c2.6-1 4-2.9 4.2-5.5H14Z" />
  </svg>
);

const tilt = (i: number) => (2 + ((i * 37) % 30) / 10) * (i % 2 === 0 ? -1 : 1);

const TiltedQuoteDrift = ({
  items,
  title = "Kind words",
  titleAccent = "from our clients",
  ariaLabel = "Client testimonials",
  className,
}: TiltedQuoteDriftProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  const cards: TiltedQuote[] = [];
  if (items.length) while (cards.length < Math.max(MIN_CARDS, items.length)) cards.push(items[cards.length % items.length]);

  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track) return;
    const els = Array.from(track.children) as HTMLElement[];
    if (!els.length) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let step = 0;
    let cardW = 0;
    let total = 0;
    let mult = 2;
    let target = 0;
    const lerped = [0, 0, 0];
    let active = false;
    let dragging = false;
    let dragBase = 0;
    let downX = 0;
    let raf = 0;
    let last = performance.now();

    const render = () => {
      const lag = reduce ? 0 : (lerped[0] - target) * 0.03;
      const wobble = Math.sign(lag) * 10 * (1 - Math.exp(-Math.abs(lag) / 10));
      els.forEach((el, i) => {
        const raw = i * step - lerped[i % 3] + cardW;
        const x = (((raw % total) + total) % total) - cardW;
        el.style.transform = `translate3d(${x}px, 0, 0) rotate(${tilt(i) + wobble}deg)`;
      });
    };

    const measure = () => {
      cardW = els[0].offsetWidth;
      step = cardW * OVERLAP;
      total = step * els.length;
      mult = window.innerWidth < 650 ? 3.5 : 2;
      track.style.height = `${Math.max(...els.map((el) => el.offsetTop + el.offsetHeight))}px`;
      render();
    };

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const ratio = Math.min((now - last) / (1000 / 60), 4);
      last = now;
      if (!active) return;
      if (!reduce && !dragging) target += 0.5 * ratio;
      LERPS.forEach((f, i) => {
        lerped[i] = reduce ? target : lerped[i] + (target - lerped[i]) * Math.min(f * ratio, 1);
      });
      render();
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      dragging = true;
      downX = e.clientX;
      dragBase = target + e.clientX * mult;
    };
    const onMove = (e: PointerEvent) => {
      if (dragging) target = dragBase - e.clientX * mult;
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      if (Math.abs(e.clientX - downX) >= 10 && step) target = Math.round(target / step) * step;
    };
    const onWheel = (e: WheelEvent) => {
      if (active) target += (e.deltaY + e.deltaX) * 0.5;
    };

    const io = new IntersectionObserver(([entry]) => {
      active = entry.isIntersecting;
    });
    io.observe(section);
    const ro = new ResizeObserver(measure);
    ro.observe(section);
    measure();

    section.addEventListener("pointerdown", onDown);
    section.addEventListener("pointermove", onMove);
    section.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      section.removeEventListener("pointerdown", onDown);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [cards.length]);

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel}
      className={cn("relative w-full cursor-grab touch-pan-y select-none overflow-hidden py-[7svh] active:cursor-grabbing", className)}
    >
      <h2 className="mx-auto text-balance px-5 text-center text-[clamp(3.25rem,7.5vw,6.5rem)] leading-[0.9] text-[var(--foreground)]">
        {title}
        <br />
        <em className="italic">{titleAccent}</em>
      </h2>
      <div ref={trackRef} role="list" className="relative mt-[5svh] w-full lg:mt-[6svh]">
        {cards.map((item, i) => {
          const solid = (item.tone ?? "solid") === "solid";
          return (
            <figure
              key={i}
              role="listitem"
              aria-hidden={i >= items.length || undefined}
              className={cn(
                "absolute left-0 top-[1.5rem] flex border border-[color-mix(in_srgb,currentColor_22%,transparent)] shadow-[0_1px_2px_color-mix(in_srgb,var(--foreground)_10%,transparent),0_16px_36px_-14px_color-mix(in_srgb,var(--foreground)_18%,transparent)] w-[min(85vw,21rem)] origin-left flex-col items-center gap-[1.25rem] rounded-[var(--radius-card)] px-[2rem] pb-[2.75rem] pt-[3rem] text-center will-change-transform even:top-[11rem] lg:w-[25rem] lg:px-[3rem] lg:pb-[3.5rem] lg:pt-[3.5rem] lg:even:top-[13rem]",
                solid ? "bg-[var(--accent)] text-[var(--accent-foreground)]" : "bg-[var(--primary)] text-[var(--primary-foreground)]",
              )}
            >
              <QuoteMark className="absolute right-5 top-4 h-4 w-auto lg:right-7 lg:top-6 lg:h-5" />
              <blockquote className="text-[1.05rem] leading-[1.35] lg:text-[1.2rem]">
                <p>{item.quote}</p>
              </blockquote>
              <figcaption className="flex flex-col items-center gap-1">
                <p className="text-[0.85rem] font-semibold">{item.name}</p>
                {item.role && <p className="text-[0.85rem] opacity-75">{item.role}</p>}
              </figcaption>
              <QuoteMark className="absolute bottom-4 left-5 h-4 w-auto rotate-180 lg:bottom-6 lg:left-7 lg:h-5" />
            </figure>
          );
        })}
      </div>
    </section>
  );
};

export default TiltedQuoteDrift;
