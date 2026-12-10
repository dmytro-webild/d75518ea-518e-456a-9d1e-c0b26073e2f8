"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

type RingItem = { imageSrc: string; alt?: string; caption?: string };
type RingButton = { text: string; href: string };

type PhotoRingShowcaseProps = {
  items: RingItem[];
  title: string;
  description?: string;
  primaryButton?: RingButton;
  secondaryButton?: RingButton;
  ariaLabel?: string;
  className?: string;
};

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const PhotoRingShowcase = ({ items, title, description, primaryButton, secondaryButton, ariaLabel, className = "h-[300svh]" }: PhotoRingShowcaseProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const geo = useRef({ Rx: 0, Ay: 0, h: 0 });
  const rot = useRef(0);
  const activeRef = useRef(0);
  const [active, setActive] = useState(0);
  const [narrow, setNarrow] = useState(() => typeof window !== "undefined" && window.innerWidth < 768);

  const count = items.length;
  const slots = narrow ? (count >= 6 ? Math.min(count, 8) : count * 2) : count >= 10 ? count : count * Math.ceil(10 / count);
  const step = (Math.PI * 2) / slots;
  const hasCaptions = items.some((item) => item.caption);

  const apply = () => {
    const { Rx, Ay, h } = geo.current;
    cardRefs.current.forEach((card, index) => {
      if (!card) return;
      const a = index * step - rot.current;
      const c = Math.cos(a);
      const s = Math.sin(a);
      const depth = (c + 1) / 2;
      card.style.transform = `translate3d(${s * Rx}px, ${c * Ay}px, 0) perspective(${h * 4}px) rotateY(${s * 0.6}rad) scale(${0.55 + 0.45 * depth})`;
      card.style.opacity = String(0.45 + 0.55 * depth);
      const z = String(Math.round((c + 1) * 50));
      if (card.style.zIndex !== z) card.style.zIndex = z;
    });
    const front = (((Math.round(rot.current / step) % slots) + slots) % slots) % count;
    if (front !== activeRef.current) {
      activeRef.current = front;
      setActive(front);
    }
  };

  const measure = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const mobile = W < 768;
    if (mobile !== narrow) setNarrow(mobile);
    const h = mobile ? Math.min(H * 0.24, W * 0.5) : Math.min(H * 0.3, W * 0.2);
    const w = h * 0.75;
    const Rx = mobile ? W * 0.6 : Math.min(W * 0.4, H * 0.75);
    const Ay = h / 2 + H * (mobile ? 0.15 : 0.135);
    geo.current = { Rx, Ay, h };
    cardRefs.current.forEach((card) => {
      if (!card) return;
      card.style.width = `${w}px`;
      card.style.height = `${h}px`;
      card.style.left = `${W / 2 - w / 2}px`;
      card.style.top = `${H * 0.48 - h / 2}px`;
    });
  };

  const target = () => {
    const section = sectionRef.current;
    if (!section) return 0;
    const rect = section.getBoundingClientRect();
    const runway = rect.height - window.innerHeight;
    const p = runway > 0 ? clamp01(-rect.top / runway) : 0;
    return p * Math.max(count - 1, 1) * step;
  };

  useLayoutEffect(() => {
    measure();
    rot.current = target();
    apply();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, slots]);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;

    const tick = () => {
      const goal = target();
      const diff = goal - rot.current;
      if (Math.abs(diff) > 0.0001) {
        rot.current = reduce ? goal : rot.current + diff * 0.14;
        apply();
      }
      raf = requestAnimationFrame(tick);
    };

    const io = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(raf);
      if (entry.isIntersecting) raf = requestAnimationFrame(tick);
    });
    io.observe(section);

    const ro = new ResizeObserver(() => {
      measure();
      apply();
    });
    ro.observe(stage);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, slots]);

  return (
    <section ref={sectionRef} aria-label={ariaLabel ?? title} className={`relative w-full overflow-x-clip ${className}`}>
      <div ref={stageRef} className="sticky top-0 h-svh w-full overflow-hidden">
        {Array.from({ length: slots }, (_, index) => {
          const item = items[index % count];
          return (
            <div
              key={index}
              ref={(el) => {
                cardRefs.current[index] = el;
              }}
              className="pointer-events-none absolute overflow-hidden rounded-[var(--radius-image)] will-change-transform"
            >
              <img src={item.imageSrc} alt={item.alt ?? ""} loading="eager" decoding="async" draggable={false} className="h-full w-full object-cover" />
            </div>
          );
        })}
        <div className="absolute left-1/2 top-[48%] z-[57] flex w-[min(78vw,36rem)] -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-4 text-center">
          <h2 className="line-clamp-3 text-balance text-[clamp(1.75rem,3.4vw,3rem)]">{title}</h2>
          {description && <p className="line-clamp-2 max-w-md text-base text-muted-foreground md:text-lg">{description}</p>}
          {(primaryButton || secondaryButton) && (
            <div className="mt-1 flex flex-wrap justify-center gap-3">
              {primaryButton && (
                <a href={primaryButton.href} className="btn-primary inline-flex h-10 items-center justify-center rounded-[var(--radius-button)] bg-primary px-5 text-[0.85rem] text-primary-foreground">
                  {primaryButton.text}
                </a>
              )}
              {secondaryButton && (
                <a href={secondaryButton.href} className="btn-secondary inline-flex h-10 items-center justify-center rounded-[var(--radius-button)] bg-secondary px-5 text-[0.85rem] text-secondary-foreground">
                  {secondaryButton.text}
                </a>
              )}
            </div>
          )}
        </div>
        {hasCaptions && (
          <div className="absolute bottom-5 left-1/2 z-[110] flex w-[min(88vw,32rem)] -translate-x-1/2 items-center justify-center gap-3">
            <p className="font-label shrink-0 text-xs text-muted-foreground">
              {String(active + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
            </p>
            <AnimatePresence mode="wait" initial={false}>
              <motion.p
                key={active}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.25 }}
                className="truncate text-sm"
              >
                {items[active]?.caption}
              </motion.p>
            </AnimatePresence>
          </div>
        )}
      </div>
    </section>
  );
};

export default PhotoRingShowcase;
