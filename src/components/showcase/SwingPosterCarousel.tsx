"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent, PointerEvent as ReactPointerEvent } from "react";
import gsap from "gsap";

type SwingPosterItem = {
  title: string;
  imageSrc: string;
  imageAlt?: string;
  description?: string;
  href?: string;
};

type SwingPosterCarouselProps = {
  items: SwingPosterItem[];
  title?: string;
  prevLabel?: string;
  nextLabel?: string;
  initialIndex?: number;
  className?: string;
  ariaLabel?: string;
};

const ELASTIC =
  "linear(0, .2178 2.1%, 1.1144 8.49%, 1.2959 10.7%, 1.3463 11.81%, 1.3705 12.94%, 1.3726, 1.3643 14.48%, 1.3151 16.2%, 1.0317 21.81%, .941 24.01%, .8912 25.91%, .8694 27.84%, .8698 29.21%, .8824 30.71%, 1.0122 38.33%, 1.0357, 1.046 42.71%, 1.0416 45.7%, .9961 53.26%, .9839 57.54%, .9853 60.71%, 1.0012 68.14%, 1.0056 72.24%, .9981 86.66%, 1 100%)";

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const SwingPosterCarousel = ({
  items,
  title,
  prevLabel = "Previous project",
  nextLabel = "Next project",
  initialIndex = 1,
  className = "",
  ariaLabel = "Selected work",
}: SwingPosterCarouselProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef({ id: -1, x: 0, y: 0, t: 0, w: 1, active: false, moved: false });
  const [active, setActive] = useState(() => clamp(initialIndex, 0, Math.max(0, items.length - 1)));
  const [drag, setDrag] = useState<number | null>(null);
  const [reduce, setReduce] = useState(false);

  const count = items.length;
  const go = (i: number) => setActive(clamp(i, 0, count - 1));

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || reduce) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const tilts = Array.from(root.querySelectorAll<HTMLElement>("[data-tilt]"));
    const cleanups = tilts.map((el) => {
      const card = el.querySelector<HTMLElement>("[data-card]");
      const visual = el.querySelector<HTMLElement>("[data-visual]");
      if (!card || !visual) return () => {};
      const proxy = { rx: 0, ry: 0 };
      gsap.set(visual, { scale: 1.2 });
      const apply = () => {
        gsap.set(card, { rotationX: proxy.rx, rotationY: proxy.ry });
        gsap.set(visual, { x: -proxy.ry * 3, y: proxy.rx * 3, rotationX: -proxy.rx * 1.5, rotationY: -proxy.ry * 1.5 });
      };
      let raf = 0;
      let mx = 0;
      let my = 0;
      const update = () => {
        const r = el.getBoundingClientRect();
        const nx = clamp((mx - (r.left + r.width / 2)) / (r.width / 2 || 1), -1, 1);
        const ny = clamp((my - (r.top + r.height / 2)) / (r.height / 2 || 1), -1, 1);
        gsap.to(proxy, { rx: -ny * 10, ry: nx * 10, duration: 0.3, ease: "power3.out", overwrite: true, onUpdate: apply });
      };
      const onMove = (e: PointerEvent) => {
        if (e.pointerType !== "mouse" || !fine.matches) return;
        mx = e.clientX;
        my = e.clientY;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(update);
      };
      const onLeave = () => {
        cancelAnimationFrame(raf);
        gsap.to(proxy, { rx: 0, ry: 0, duration: 0.5, ease: "power3.out", overwrite: true, onUpdate: apply });
      };
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerleave", onLeave);
      return () => {
        cancelAnimationFrame(raf);
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerleave", onLeave);
        gsap.killTweensOf(proxy);
        gsap.set(card, { clearProps: "transform" });
        gsap.set(visual, { clearProps: "transform" });
      };
    });
    return () => cleanups.forEach((fn) => fn());
  }, [reduce, items]);

  const onDown = (e: ReactPointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest("button")) return;
    const d = dragRef.current;
    d.id = e.pointerId;
    d.x = e.clientX;
    d.y = e.clientY;
    d.t = performance.now();
    d.w = stackRef.current?.clientWidth || 1;
    d.active = false;
    d.moved = false;
  };

  const onMove = (e: ReactPointerEvent) => {
    const d = dragRef.current;
    if (e.pointerId !== d.id) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (!d.active) {
      if (Math.abs(dx) < 5 || Math.abs(dx) < Math.abs(dy)) {
        if (Math.abs(dy) > 10) d.id = -1;
        return;
      }
      d.active = true;
      d.moved = true;
      stackRef.current?.setPointerCapture(e.pointerId);
    }
    const edge = (active === 0 && dx > 0) || (active === count - 1 && dx < 0) ? 0.15 : 1;
    setDrag((dx * edge) / d.w);
  };

  const onUp = (e: ReactPointerEvent) => {
    const d = dragRef.current;
    if (e.pointerId !== d.id) return;
    d.id = -1;
    if (!d.active) return;
    d.active = false;
    const dx = e.clientX - d.x;
    const quick = performance.now() - d.t < 300 && Math.abs(dx) > 10;
    if (Math.abs(dx) > d.w * 0.5 || quick) go(active - Math.sign(dx));
    setDrag(null);
  };

  const onCardClick = (e: ReactMouseEvent, i: number) => {
    if (dragRef.current.moved) {
      dragRef.current.moved = false;
      e.preventDefault();
      return;
    }
    if (i !== active) {
      e.preventDefault();
      go(i);
    }
  };

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      go(active - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      go(active + 1);
    }
  };

  const still = reduce || drag !== null;

  if (!count) return null;

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel}
      aria-roledescription="carousel"
      onKeyDown={onKey}
      className={`relative w-full overflow-hidden bg-background py-[4rem] text-foreground lg:py-[5rem] ${className}`}
    >
      {title && <h2 className="mx-auto max-w-[14em] px-[1.25rem] text-center font-heading text-[clamp(2.5rem,5.6vw,5rem)] leading-[1] tracking-[-0.04em] text-balance">{title}</h2>}
      <div className={`relative mx-auto w-full px-[1rem] min-[480px]:px-[1.5rem] lg:w-[60vw] lg:max-w-[64rem] lg:px-0 ${title ? "mt-[2.5rem] lg:mt-[4rem]" : ""}`}>
        <div
          ref={stackRef}
          onPointerDown={onDown}
          onPointerMove={onMove}
          onPointerUp={onUp}
          onPointerCancel={onUp}
          className="relative grid touch-pan-y select-none"
        >
          {items.map((item, i) => {
            const raw = i - active + (drag ?? 0);
            const p = clamp(raw, -2, 2);
            const isActive = i === active;
            return (
              <div
                key={`${item.title}-${i}`}
                role="group"
                aria-roledescription="slide"
                aria-label={`${i + 1} of ${count}: ${item.title}`}
                aria-hidden={!isActive || undefined}
                style={{
                  zIndex: count - Math.abs(Math.round(raw)),
                  transform: `translate3d(${p * 80}%,0,0)`,
                  transitionDuration: still ? "0ms" : "800ms",
                }}
                className="[grid-area:1/1] transition-transform ease-[ease] [perspective:1000px]"
              >
                <div
                  style={{
                    transform: `rotateY(${-p * 25}deg) rotateX(${Math.abs(p) * 15}deg)`,
                    transitionDuration: still ? "0ms" : "800ms",
                  }}
                  className="transition-transform ease-[cubic-bezier(.36,.33,0,1)] [perspective:800px]"
                >
                  <div data-tilt className="block">
                    <a
                      data-card
                      href={item.href ?? "#"}
                      tabIndex={isActive ? 0 : -1}
                      draggable={false}
                      onClick={(e) => onCardClick(e, i)}
                      className="group/card relative mx-auto flex w-[78%] flex-col gap-[1rem] text-foreground no-underline outline-offset-4 min-[480px]:w-[60%] min-[480px]:max-w-[22rem] lg:max-w-[22vw]"
                    >
                      <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[1rem] bg-card">
                        <div data-visual className="absolute inset-0 scale-[1.2]">
                          <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="pointer-events-none h-full w-full object-cover" />
                        </div>
                      </div>
                      <div
                        style={{ opacity: clamp(1 - Math.abs(raw), 0, 1), transitionDuration: still ? "0ms" : "800ms" }}
                        className="flex flex-col items-start gap-[0.375rem] transition-opacity ease-[cubic-bezier(.36,.33,0,1)]"
                      >
                        <h3 className="text-[1.5rem] leading-[1.05] tracking-[-0.03em] lg:text-[clamp(1.5rem,1.8vw,1.875rem)]">{item.title}</h3>
                        {item.description && <p className="text-[0.9375rem] leading-[1.35] tracking-[-0.01em] text-muted-foreground">{item.description}</p>}
                      </div>
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="pointer-events-none absolute inset-0 z-[50] flex items-center justify-between px-[0.25rem] lg:px-0">
          <button
            type="button"
            aria-label={prevLabel}
            disabled={active === 0}
            onClick={() => go(active - 1)}
            style={{ transitionTimingFunction: ELASTIC }}
            className="pointer-events-auto grid cursor-pointer size-[3rem] place-items-center rounded-full bg-foreground/10 text-foreground backdrop-blur-md transition-all duration-[1200ms] hover:scale-110 disabled:pointer-events-none disabled:opacity-20 motion-reduce:transition-none"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-[1.125rem]" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={nextLabel}
            disabled={active === count - 1}
            onClick={() => go(active + 1)}
            style={{ transitionTimingFunction: ELASTIC }}
            className="pointer-events-auto grid cursor-pointer size-[3rem] place-items-center rounded-full bg-foreground/10 text-foreground backdrop-blur-md transition-all duration-[1200ms] hover:scale-110 disabled:pointer-events-none disabled:opacity-20 motion-reduce:transition-none"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="size-[1.125rem]" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </div>
      </div>
      <p aria-live="polite" className="sr-only">{`${active + 1} of ${count}: ${items[active]?.title ?? ""}`}</p>
    </section>
  );
};

export default SwingPosterCarousel;
