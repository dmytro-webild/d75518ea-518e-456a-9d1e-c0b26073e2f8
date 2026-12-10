"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, SplitText);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type ArcDriftCardsItem = {
  imageSrc: string;
  imageAlt?: string;
  name?: string;
};

export type ArcDriftCardsProps = {
  label?: string;
  tag?: string;
  title: string;
  paragraphs?: string[];
  items: ArcDriftCardsItem[];
  marks?: string[];
  className?: string;
  ariaLabel?: string;
};

const FLOAT_DURATIONS = [2.2, 3.1, 2.6, 2.9];

const ArcDriftCards = ({ label, tag, title, paragraphs = [], items, marks, className, ariaLabel = "Project photos" }: ArcDriftCardsProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const laneRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const kickRefs = useRef<(HTMLDivElement | null)[]>([]);
  const floatRefs = useRef<(HTMLDivElement | null)[]>([]);
  const liftRefs = useRef<(HTMLDivElement | null)[]>([]);
  const dimRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pointerPick = useRef<number | null>(null);
  const focusPick = useRef<number | null>(null);
  const selectRef = useRef<(index: number | null) => void>(() => {});

  const pick = () => selectRef.current(pointerPick.current ?? focusPick.current);

  useGSAP(
    () => {
      const lane = laneRef.current;
      const root = rootRef.current;
      const content = contentRef.current;
      const heading = titleRef.current;
      if (!lane || !root || !content || !heading) return;
      const mm = gsap.matchMedia();
      mm.add(
        { desktop: "(min-width: 880px)", reduced: "(prefers-reduced-motion: reduce)" },
        (ctx) => {
          const { desktop, reduced } = ctx.conditions as { desktop: boolean; reduced: boolean };
          const cards = cardRefs.current.filter((el): el is HTMLDivElement => !!el);
          const kicks = kickRefs.current.filter((el): el is HTMLDivElement => !!el);
          const floats = floatRefs.current.filter((el): el is HTMLDivElement => !!el);
          const lifts = liftRefs.current.filter((el): el is HTMLDivElement => !!el);
          const dims = dimRefs.current.filter((el): el is HTMLDivElement => !!el);
          let current: number | null = null;

          gsap.set(lifts, { transformPerspective: 1600, transformOrigin: "50% 50%" });
          selectRef.current = (index) => {
            if (index === current) return;
            current = index;
            lifts.forEach((el, i) => {
              const active = index === i;
              const peer = index !== null && !active;
              gsap.set(cards[i], { zIndex: active ? 2 : 0 });
              gsap.to(el, {
                scale: reduced ? 1 : active ? 1.05 : peer ? 0.98 : 1,
                z: reduced ? 0 : active ? 55 : peer ? -10 : 0,
                duration: reduced ? 0.15 : 0.55,
                ease: "power3.out",
                overwrite: true,
              });
              gsap.to(dims[i], { opacity: peer ? 0.1 : 0, duration: reduced ? 0.15 : 0.55, ease: "power2.out", overwrite: true });
            });
          };

          if (reduced) return () => {
            selectRef.current = () => {};
          };

          const split = SplitText.create(heading, {
            type: "lines",
            mask: "lines",
            autoSplit: true,
            aria: "auto",
            onSplit: (self) => {
              gsap.set(self.masks, { paddingBottom: "0.12em", marginBottom: "-0.12em" });
              return gsap.from(self.lines, {
                yPercent: 125,
                duration: 0.85,
                stagger: 0.055,
                ease: "power3.out",
                scrollTrigger: { trigger: heading, start: "top 85%", once: true },
              });
            },
          });

          gsap.set(cards, { xPercent: -50, force3D: true });
          gsap.set([...kicks, ...floats], { transformPerspective: 1600, transformOrigin: "50% 50%", force3D: true });
          const setters = cards.map((el) => ({
            x: gsap.quickSetter(el, "x", "px"),
            y: gsap.quickSetter(el, "y", "px"),
            rotation: gsap.quickSetter(el, "rotation", "deg"),
            rotationY: gsap.quickSetter(el, "rotationY", "deg"),
          }));
          const progress = { value: 0 };
          const arc = desktop ? 0.06 : 0.095;
          const gap = desktop ? 0.1 : 0.09;
          let width = 0;
          let spacing = 0;
          let start = 0;
          let rise = 0;
          let travel = 0;
          let hold = 0;
          const measure = () => {
            width = lane.clientWidth;
            const card = cards[0]?.offsetWidth ?? 0;
            spacing = card + width * gap;
            start = width / 2 + card * 0.7;
            rise = width * arc;
            travel = start * 2 + spacing * (cards.length - 1);
            hold = Math.max(0, travel - window.innerHeight - lane.offsetHeight);
          };
          const draw = () => {
            const reach = width * 0.65;
            setters.forEach((s, i) => {
              const x = start + i * spacing - progress.value * travel;
              const u = gsap.utils.clamp(-1.3, 1.3, x / reach);
              s.x(x);
              s.y(rise * (u * u - 1));
              s.rotation(((Math.atan((2 * rise * u) / reach) * 180) / Math.PI) * 0.65 + (i % 2 ? 2 : -2));
              s.rotationY(-u * 6);
            });
          };

          const bobs = floats.map((el, i) =>
            gsap.fromTo(
              el,
              { y: desktop ? -8 : -5, rotation: i % 2 ? -1.2 : 1.2 },
              {
                y: desktop ? 14 : 8,
                rotation: i % 2 ? 1.2 : -1.2,
                duration: FLOAT_DURATIONS[i % 4],
                delay: i * 0.25,
                ease: "sine.inOut",
                repeat: -1,
                yoyo: true,
                paused: true,
              },
            ),
          );
          const kickTo = kicks.map((el, i) => {
            const vars = { duration: 0.8 + i * 0.04, ease: "power3.out" };
            return { y: gsap.quickTo(el, "y", vars), rx: gsap.quickTo(el, "rotationX", vars), rz: gsap.quickTo(el, "rotation", vars) };
          });

          measure();
          draw();
          const pinTrigger = ScrollTrigger.create({
            trigger: root,
            start: "center center",
            end: () => `+=${hold}`,
            pin: true,
            invalidateOnRefresh: true,
            onRefreshInit: measure,
          });
          const sweep = gsap.to(progress, {
            value: 1,
            ease: "none",
            onUpdate: draw,
            scrollTrigger: {
              trigger: lane,
              start: "top bottom",
              end: () => `+=${travel}`,
              scrub: true,
              invalidateOnRefresh: true,
              onRefresh: draw,
              onToggle: ({ isActive }) => bobs.forEach((b) => (isActive ? b.play() : b.pause())),
            },
          });
          if (sweep.scrollTrigger?.isActive) bobs.forEach((b) => b.play());

          gsap.to(content, {
            y: "25svh",
            ease: "none",
            scrollTrigger: {
              trigger: root,
              start: () => pinTrigger.end,
              end: () => pinTrigger.end + root.offsetHeight / 2 + window.innerHeight / 2,
              scrub: true,
              invalidateOnRefresh: true,
            },
          });

          let lastY = window.scrollY;
          let lastV = 0;
          const tick = () => {
            const y = window.scrollY;
            const raw = y - lastY;
            lastY = y;
            const v = sweep.scrollTrigger?.isActive ? Math.round(gsap.utils.clamp(-90, 90, raw)) : 0;
            if (v === lastV) return;
            lastV = v;
            kickTo.forEach((k, i) => {
              k.y(v * (desktop ? 0.3 : 0.18));
              k.rx(-v * 0.045);
              k.rz(v * 0.018 * (i % 2 ? 1 : -1));
            });
          };
          gsap.ticker.add(tick);

          return () => {
            gsap.ticker.remove(tick);
            split.revert();
            selectRef.current = () => {};
          };
        },
      );
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [items.length] },
  );

  if (items.length === 0) return null;

  return (
    <section ref={rootRef} aria-label={ariaLabel} className={cn("relative w-full overflow-x-clip", className)}>
      <div
        ref={contentRef}
        className="relative z-0 grid w-full grid-cols-1 gap-x-8 px-5 pb-[calc(5vw+8svh)] min-[880px]:grid-cols-12 min-[880px]:px-[2.75vw]"
      >
        {(label || tag) && (
          <div className="col-span-full mb-[8vw] flex items-center justify-between border-t border-[var(--border)] pt-[6vw] min-[880px]:mb-[5vw] min-[880px]:pt-[4vw]">
            <div className="flex items-center gap-[1.5vw] min-[880px]:gap-[1vw]">
              <div className="h-[4vw] w-[4vw] rounded-[0.5vw] bg-[var(--foreground)] min-[880px]:h-[1.3vw] min-[880px]:w-[1.3vw] min-[880px]:rounded-[0.2vw]" />
              {label && <p className="text-[clamp(1.25rem,2.4vw,2.25rem)] font-semibold leading-none tracking-[-0.04em]">{label}</p>}
            </div>
            {tag && <p className="text-[clamp(1.25rem,2.4vw,2.25rem)] font-semibold leading-none tracking-[-0.04em]">{tag}</p>}
          </div>
        )}
        <div className="col-span-full mb-[12vw] flex flex-col justify-between gap-[6vw] min-[880px]:col-span-5 min-[880px]:mb-0">
          <h2
            ref={titleRef}
            className="max-w-[11ch] text-balance text-[12vw] font-semibold! leading-[0.92]! tracking-[-0.05em]! min-[880px]:text-[5.8vw]"
          >
            {title}
          </h2>
          {marks && marks.length > 0 && (
            <div className="hidden grid-cols-3 gap-x-8 gap-y-[2.5vw] opacity-35 min-[880px]:grid">
              {marks.map((mark) => (
                <p key={mark} className="text-[1.4vw] font-semibold leading-tight tracking-[-0.02em]">{mark}</p>
              ))}
            </div>
          )}
        </div>
        <div className="col-span-full flex flex-col gap-[8vw] min-[880px]:col-span-5 min-[880px]:col-start-7 min-[880px]:gap-[4vw]">
          {paragraphs.map((text) => (
            <p key={text} className="text-pretty text-[5.4vw] font-semibold leading-[1.12] tracking-[-0.035em] min-[880px]:text-[2.2vw]">{text}</p>
          ))}
        </div>
      </div>
      <div
        ref={laneRef}
        role="region"
        aria-label="Projects"
        className="pointer-events-none absolute inset-x-0 top-1/2 z-10 h-[30vw] -translate-y-1/2 [perspective:1200px] min-[880px]:h-[20vw] motion-reduce:pointer-events-auto motion-reduce:static motion-reduce:grid motion-reduce:h-auto motion-reduce:translate-y-0 motion-reduce:grid-cols-2 motion-reduce:gap-[4vw] motion-reduce:px-5 motion-reduce:pb-[8vw] min-[880px]:motion-reduce:px-[2.75vw]"
      >
        {items.map((item, i) => (
          <div
            key={item.imageSrc}
            ref={(el) => {
              cardRefs.current[i] = el;
            }}
            role="group"
            aria-label={item.name ?? item.imageAlt}
            tabIndex={0}
            onPointerEnter={(e) => {
              if (e.pointerType === "touch") return;
              pointerPick.current = i;
              pick();
            }}
            onPointerLeave={(e) => {
              if (e.pointerType === "touch") return;
              pointerPick.current = null;
              pick();
            }}
            onPointerCancel={() => {
              pointerPick.current = null;
              pick();
            }}
            onFocus={() => {
              focusPick.current = i;
              pick();
            }}
            onBlur={() => {
              focusPick.current = null;
              pick();
            }}
            className="pointer-events-auto absolute left-1/2 top-0 h-full w-[50vw] outline-none will-change-transform [transform-style:preserve-3d] focus-visible:[&>div]:outline focus-visible:[&>div]:outline-2 focus-visible:[&>div]:outline-offset-4 focus-visible:[&>div]:outline-[var(--foreground)] min-[880px]:w-[35vw] motion-reduce:relative motion-reduce:left-auto motion-reduce:aspect-[3/2] motion-reduce:h-auto motion-reduce:w-full"
          >
            <div
              ref={(el) => {
                kickRefs.current[i] = el;
              }}
              className="pointer-events-none h-full w-full rounded-[1.5vw] will-change-transform [transform-style:preserve-3d] min-[880px]:rounded-[0.6vw]"
            >
              <div
                ref={(el) => {
                  floatRefs.current[i] = el;
                }}
                className="h-full w-full will-change-transform [transform-style:preserve-3d]"
              >
                <div
                  ref={(el) => {
                    liftRefs.current[i] = el;
                  }}
                  className="relative h-full w-full overflow-hidden rounded-[1.5vw] bg-[var(--card)] shadow-[0_1vw_2.4vw_rgb(0_0_0/0.35),0_2.2vw_5.8vw_rgb(0_0_0/0.25)] ring-1 ring-white/10 min-[880px]:rounded-[0.6vw]"
                >
                  <img src={item.imageSrc} alt={item.imageAlt ?? ""} loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
                  <div
                    ref={(el) => {
                      dimRefs.current[i] = el;
                    }}
                    aria-hidden="true"
                    className="absolute inset-0 bg-black opacity-0"
                  />
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default ArcDriftCards;
