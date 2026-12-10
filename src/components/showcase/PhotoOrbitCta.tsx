"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type PhotoOrbitImage = { imageSrc: string; imageAlt?: string };
type PhotoOrbitLink = { label: string; href: string };

export type PhotoOrbitCtaProps = {
  title: string;
  cta?: PhotoOrbitLink;
  images: PhotoOrbitImage[];
  className?: string;
  ariaLabel?: string;
};

const SPEED = (Math.PI * 2) / 72;
const START = -Math.PI / 2;
const unit = (v: number) => Math.max(0, Math.min(1, v));
const easeOutQuad = (v: number) => 1 - (1 - v) * (1 - v);

const PhotoOrbitCta = ({ title, cta, images, className, ariaLabel }: PhotoOrbitCtaProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLDivElement | null)[]>([]);
  const visualRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pausedRef = useRef(false);
  const syncRef = useRef<() => void>(() => {});

  useEffect(() => {
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = (value: boolean) => {
      pausedRef.current = value;
      syncRef.current();
    };
    apply(reduced.matches);
    const onChange = (e: MediaQueryListEvent) => apply(e.matches);
    reduced.addEventListener("change", onChange);
    return () => reduced.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const copy = copyRef.current;
    if (!section || !copy) return;
    const items = itemRefs.current.filter((el): el is HTMLDivElement => !!el);
    const visuals = visualRefs.current.filter((el): el is HTMLDivElement => !!el);
    const count = items.length;
    const mobile = window.matchMedia("(max-width: 879px)");
    let angle = START;
    let visible = false;
    let reveal = 0;
    let raf = 0;
    let entranceFrame = 0;
    let last = 0;

    const draw = () => {
      const size = items[0]?.offsetWidth ?? 0;
      const radius = mobile.matches
        ? Math.max(0, (section.clientWidth - size - 32) / 2)
        : Math.min(window.innerWidth * 0.26, 310) * 1.15;
      items.forEach((item, i) => {
        const a = angle + (i * Math.PI * 2) / count;
        item.style.transform = `translate3d(calc(-50% + ${Math.cos(a) * radius}px), calc(-50% + ${Math.sin(a) * radius}px), 0)`;
      });
    };

    const tick = (time: number) => {
      raf = 0;
      const dt = Math.min((time - last) / 1000 || 1 / 60, 0.05);
      last = time;
      if (!pausedRef.current && !document.hidden && visible && reveal > 0) {
        angle = (angle + SPEED * dt) % (Math.PI * 2);
        draw();
        request();
      }
    };

    const request = () => {
      if (!raf && !document.hidden) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    };

    const entrances = () => {
      entranceFrame = 0;
      const vh = window.innerHeight;
      const top = section.getBoundingClientRect().top;
      const progress = pausedRef.current ? 1 : unit((vh * 0.85 - top) / (vh * 0.7));
      const copyP = easeOutQuad(unit(progress * 1.6));
      copy.style.opacity = String(copyP);
      copy.style.transform = `translate3d(0, ${35 * (1 - copyP)}px, 0)`;
      visuals.forEach((visual, i) => {
        const rank = (1 - Math.cos((i * Math.PI * 2) / count)) / 2;
        const p = easeOutQuad(unit(progress * 1.6 - rank * 0.6));
        visual.style.opacity = String(p);
        visual.style.filter = p >= 1 ? "none" : `blur(${24 * (1 - p)}px)`;
        visual.style.transform = `perspective(700px) rotateX(${10 * (1 - p)}deg) scale(${0.8 + 0.2 * p})`;
      });
      reveal = progress;
      if (progress === 0) {
        angle = START;
        draw();
      } else request();
    };

    const schedule = () => {
      if (!entranceFrame) entranceFrame = requestAnimationFrame(entrances);
    };
    const onResize = () => {
      draw();
      schedule();
    };

    syncRef.current = () => {
      schedule();
      request();
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      request();
    });
    io.observe(section);

    const onVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else request();
    };

    draw();
    entrances();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVisibility);
    document.fonts?.ready.then(schedule);

    return () => {
      syncRef.current = () => {};
      io.disconnect();
      cancelAnimationFrame(raf);
      cancelAnimationFrame(entranceFrame);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [images.length]);

  if (images.length === 0) return null;

  return (
    <div className={cn("relative isolate w-full overflow-hidden bg-background text-foreground", className)}>
      <section
        ref={sectionRef}
        aria-label={ariaLabel ?? "Call to action"}
        className="relative flex min-h-[680px] items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--foreground)_7%,transparent)_0,transparent_60%)] lg:min-h-[940px]"
      >
        <div aria-hidden="true" className="absolute left-1/2 top-1/2 h-0 w-0">
          {images.map((image, i) => (
            <div
              key={image.imageSrc}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              className="absolute left-0 top-0 size-[70px] will-change-transform lg:size-[117px]"
            >
              <div
                ref={(el) => {
                  visualRefs.current[i] = el;
                }}
                className="size-full overflow-hidden rounded-full border border-white/10 opacity-0 shadow-[0_8px_25px_rgba(0,0,0,0.13)]"
              >
                <img src={image.imageSrc} alt={image.imageAlt ?? ""} loading="lazy" decoding="async" draggable={false} className="size-full object-cover" />
              </div>
            </div>
          ))}
        </div>
        <div ref={copyRef} className="relative z-[2] flex flex-col items-center px-[24px] text-center opacity-0">
          <h2 className="text-balance font-heading text-[clamp(40px,5.5vw,80px)] font-light leading-[1.1] tracking-[-0.05em]">{title}</h2>
          {cta && (
            <a
              href={cta.href}
              className="mt-[28px] inline-flex min-h-[48px] cursor-pointer items-center gap-[16px] rounded-full border border-foreground/45 px-[19px] py-[12px] text-[15px] leading-[1.2] tracking-[-0.01em] transition-colors duration-[250ms] hover:bg-foreground/10 lg:px-[26px] lg:py-[14px]"
            >
              {cta.label}
              <svg width="15" height="11" viewBox="0 0 15 11" fill="none" aria-hidden="true">
                <path d="M0 5.5h13.5M9 1l4.5 4.5L9 10" stroke="currentColor" strokeWidth="1.2" />
              </svg>
            </a>
          )}
        </div>
      </section>
    </div>
  );
};

export default PhotoOrbitCta;
