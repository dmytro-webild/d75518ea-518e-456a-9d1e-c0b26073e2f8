"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type AsymmetricQuoteDuoItem = {
  quote: string;
  name: string;
  role?: string;
  company?: string;
};

type AsymmetricQuoteDuoProps = {
  items: AsymmetricQuoteDuoItem[];
  wideBackground?: string;
  narrowBackground?: string;
  cardTextColor?: string;
  summary?: string;
  summaryHighlight?: string;
  linkLabel?: string;
  linkHref?: string;
  ariaLabel?: string;
  className?: string;
};

const TONES = ["bg-card text-card-foreground", "bg-primary text-primary-foreground"];
const EXPO = [0.16, 1, 0.3, 1] as const;
const QUART = [0.25, 1, 0.5, 1] as const;

const arrowClass =
  "flex h-[2.75rem] w-[2.75rem] cursor-pointer items-center justify-center rounded-full border border-foreground bg-background text-foreground transition-[background-color,color,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:bg-foreground hover:text-background active:scale-95";

const AsymmetricQuoteDuo = ({
  items,
  wideBackground,
  narrowBackground,
  cardTextColor,
  summary,
  summaryHighlight,
  linkLabel,
  linkHref = "#",
  ariaLabel = "Customer quotes",
  className,
}: AsymmetricQuoteDuoProps) => {
  const ref = useRef<HTMLElement>(null);
  const startX = useRef<number | null>(null);
  const [shown, setShown] = useState(false);
  const [state, setState] = useState({ index: 0, dir: 1 });
  const reduce = useReducedMotion();
  const count = items.length;

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(true);
      return;
    }
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true);
          io.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  if (!count) return null;

  const step = (dir: number) =>
    setState((s) => ({ index: (s.index + dir + count) % count, dir }));

  const pair = count > 1 ? [items[state.index], items[(state.index + 1) % count]] : [items[0]];
  const backgrounds = [wideBackground, narrowBackground];

  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as Element).closest("button")) return;
    startX.current = e.clientX;
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (startX.current === null) return;
    const dx = e.clientX - startX.current;
    startX.current = null;
    if (Math.abs(dx) > 50) step(dx < 0 ? 1 : -1);
  };

  const reveal = (delay: number) => ({
    className: cn(
      "transition-[opacity,transform] duration-[900ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
      shown ? "translate-y-0 opacity-100" : "translate-y-8 opacity-0",
    ),
    style: { transitionDelay: `${delay}ms` },
  });

  const hasSummary = Boolean(summary || summaryHighlight || linkLabel);

  return (
    <section
      ref={ref}
      aria-label={ariaLabel}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") step(-1);
        if (e.key === "ArrowRight") step(1);
      }}
      className={cn("w-full outline-none", className)}
    >
      <div className="mx-auto w-full max-w-[1280px] px-5 min-[880px]:px-8">
        <div
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerCancel={() => (startX.current = null)}
          className="touch-pan-y overflow-hidden min-[880px]:rounded-[20px] min-[880px]:border min-[880px]:border-border min-[880px]:p-3"
        >
          <div className="flex gap-2">
            {pair.map((item, i) => {
              const anim = reveal(i * 120);
              const background = backgrounds[i];
              const lag = i * 0.1;
              return (
                <div
                  key={i}
                  style={{ ...anim.style, ...(background ? { background } : {}) }}
                  className={cn(
                    "grid w-full overflow-hidden rounded-xl",
                    !background && TONES[i % 2],
                    i === 0 ? "min-[880px]:w-auto min-[880px]:flex-1" : "hidden min-[880px]:grid min-[880px]:w-[432px] min-[880px]:flex-none",
                    anim.className,
                  )}
                >
                  <AnimatePresence initial={false} custom={state.dir}>
                    <motion.figure
                      key={(state.index + i) % count}
                      aria-live="off"
                      custom={state.dir}
                      variants={
                        reduce
                          ? { enter: { opacity: 0 }, center: { opacity: 1, zIndex: 1 }, exit: { opacity: 0, zIndex: 0 } }
                          : {
                              enter: (d: number) => ({ opacity: 0, x: d * 96, scale: 0.97, zIndex: 1 }),
                              center: { opacity: 1, x: 0, scale: 1, zIndex: 1 },
                              exit: (d: number) => ({
                                opacity: 0,
                                x: d * -72,
                                scale: 0.94,
                                zIndex: 0,
                                transition: {
                                  duration: 0.55,
                                  ease: EXPO,
                                  delay: lag * 0.5,
                                  opacity: { duration: 0.28, ease: QUART, delay: lag * 0.5 },
                                  zIndex: { duration: 0 },
                                },
                              }),
                            }
                      }
                      initial="enter"
                      animate="center"
                      exit="exit"
                      transition={
                        reduce
                          ? { duration: 0.3, zIndex: { duration: 0 } }
                          : {
                              default: { duration: 0.75, ease: EXPO, delay: 0.04 + lag * 0.8 },
                              opacity: { duration: 0.45, ease: QUART, delay: 0.04 + lag * 0.8 },
                              zIndex: { duration: 0 },
                            }
                      }
                      style={background ? { background, color: cardTextColor ?? "#0b0d12" } : undefined}
                      className={cn(
                        "relative flex min-h-[360px] w-full origin-center flex-col gap-8 overflow-hidden rounded-xl px-6 py-6 [grid-area:1/1] min-[880px]:min-h-[480px] min-[880px]:px-8",
                        !background && TONES[i % 2],
                      )}
                    >
                      {i === 0 && (
                        <motion.svg
                          aria-hidden="true"
                          viewBox="0 0 100 100"
                          variants={reduce ? undefined : {
                            enter: (d: number) => ({ x: d * 56, scale: 0.86, rotate: d * 24 }),
                            center: { x: 0, scale: 1, rotate: 0, transition: { duration: 0.85, ease: EXPO, delay: 0.02 } },
                          }}
                          className="pointer-events-none absolute right-0 top-1/2 hidden h-[130%] translate-x-[30%] -translate-y-1/2 text-white opacity-30 min-[880px]:block"
                        >
                          <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="9" />
                          <circle cx="50" cy="50" r="22" fill="none" stroke="currentColor" strokeWidth="9" />
                        </motion.svg>
                      )}
                      <blockquote className={cn("relative m-0 max-w-[28ch] overflow-hidden pb-[0.12em] text-balance text-[24px] leading-[1.15] tracking-[-0.02em] min-[880px]:text-[38px]", item.quote.length > 150 && "max-w-[34ch] text-[20px] min-[880px]:text-[28px]", item.quote.length > 300 && "max-w-[42ch] text-[18px] min-[880px]:text-[22px]")}>
                        <motion.p
                          variants={reduce ? undefined : {
                            enter: { y: "105%" },
                            center: { y: "0%", transition: { duration: 0.7, ease: EXPO, delay: 0.12 + lag * 0.8 } },
                          }}
                          className="m-0 text-pretty -indent-[0.45em] pl-[0.45em]"
                        >
                          {`“${item.quote}”`}
                        </motion.p>
                      </blockquote>
                      <motion.figcaption
                        variants={reduce ? undefined : {
                          enter: { y: 14, opacity: 0 },
                          center: { y: 0, opacity: 1, transition: { duration: 0.6, ease: QUART, delay: 0.2 + lag * 0.8 } },
                        }}
                        className="relative mt-auto flex items-center gap-4"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black/90 text-white">
                          <p className="m-0 text-[15px] font-medium">{(item.company ?? item.name).charAt(0)}</p>
                        </div>
                        <div className="h-10 w-px bg-current opacity-15" />
                        <div>
                          <p className="m-0 text-[15px] font-medium leading-tight">{item.name}</p>
                          {(item.role || item.company) && (
                            <p className="m-0 text-[15px] leading-tight opacity-60">{[item.role, item.company].filter(Boolean).join(", ")}</p>
                          )}
                        </div>
                      </motion.figcaption>
                    </motion.figure>
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
        {(hasSummary || count > 1) && (
          <div
            style={reveal(240).style}
            className={cn(
              "mt-8 flex flex-col items-center gap-5 text-[16px] text-muted-foreground min-[880px]:mt-12 min-[880px]:flex-row min-[880px]:justify-between",
              !hasSummary && "min-[880px]:justify-end",
              reveal(240).className,
            )}
          >
            {hasSummary && (
              <div className="flex flex-col items-center gap-3 min-[880px]:flex-row min-[880px]:gap-8">
                {(summary || summaryHighlight) && (
                  <p className="m-0">
                    {summary}
                    {summaryHighlight && <strong className="font-normal text-foreground">{` ${summaryHighlight}`}</strong>}
                  </p>
                )}
                {linkLabel && (
                  <a href={linkHref} className="cursor-pointer text-muted-foreground transition-colors hover:text-foreground">
                    {`${linkLabel} →`}
                  </a>
                )}
              </div>
            )}
            {count > 1 && (
              <div className="flex gap-3">
                <button type="button" aria-label="Previous quote" onClick={() => step(-1)} className={arrowClass}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M19 12H5M11 6l-6 6 6 6" />
                  </svg>
                </button>
                <button type="button" aria-label="Next quote" onClick={() => step(1)} className={arrowClass}>
                  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};

export default AsymmetricQuoteDuo;
