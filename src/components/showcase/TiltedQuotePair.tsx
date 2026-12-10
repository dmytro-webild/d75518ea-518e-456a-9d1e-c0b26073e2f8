"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type TiltedQuotePairItem = {
  imageSrc: string;
  imageAlt?: string;
  title: string;
  text: string;
  meta?: string;
};

type TiltedQuotePairProps = {
  title?: string;
  items: TiltedQuotePairItem[];
  autoplay?: number;
  ariaLabel?: string;
  className?: string;
};

const LEAVE_MS = 400;
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

const TiltedQuotePair = ({ title, items, autoplay = 5, ariaLabel, className }: TiltedQuotePairProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [leaving, setLeaving] = useState<number[]>([]);
  const [auto, setAuto] = useState(true);
  const [inView, setInView] = useState(false);
  const [shown, setShown] = useState(false);
  const [reduced, setReduced] = useState(false);
  const count = items.length;

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduced(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    const root = rootRef.current;
    if (!root) return () => mq.removeEventListener("change", sync);
    const io = new IntersectionObserver(
      ([entry]) => {
        setInView(entry.isIntersecting);
        if (entry.isIntersecting) setShown(true);
      },
      { threshold: 0.3 }
    );
    io.observe(root);
    return () => {
      io.disconnect();
      mq.removeEventListener("change", sync);
    };
  }, []);

  useEffect(() => {
    if (!leaving.length) return;
    const id = window.setTimeout(() => setLeaving([]), LEAVE_MS);
    return () => window.clearTimeout(id);
  }, [leaving]);

  const go = useCallback(
    (index: number) => {
      if (index === active) return;
      setLeaving((list) => [...list.filter((i) => i !== index && i !== active), active]);
      setActive(index);
    },
    [active]
  );

  useEffect(() => {
    if (!auto || !inView || reduced || count < 2) return;
    const id = window.setTimeout(() => go((active + 1) % count), autoplay * 1000);
    return () => window.clearTimeout(id);
  }, [active, auto, inView, reduced, autoplay, count, go]);

  const cardStyle = (index: number, delay: number) => {
    const status = index === active ? "active" : leaving.includes(index) ? "out" : "hidden";
    if (reduced) {
      return { opacity: status === "active" ? 1 : 0, zIndex: status === "active" ? 2 : 0, transition: "opacity 300ms ease-out" };
    }
    if (status === "active") {
      return {
        zIndex: 2,
        opacity: 1,
        transform: "none",
        transition: `transform 650ms ${EASE} ${delay}ms, opacity 450ms ${EASE} ${delay}ms`,
      };
    }
    if (status === "out") {
      return { zIndex: 1, opacity: 0, transform: "scale(0.8)", transition: `transform 300ms ${EASE}, opacity 300ms ease-out` };
    }
    return { zIndex: 0, opacity: 0, transform: `translateY(50%) scale(0.75) rotate(${index % 2 ? -5 : 5}deg)`, transition: "none" };
  };

  const revealStyle = (order: number) => ({
    opacity: shown || reduced ? 1 : 0,
    transform: shown || reduced ? "none" : "translateY(4em)",
    transition: reduced ? "none" : `transform 1200ms cubic-bezier(0.16, 1, 0.3, 1) ${order * 125}ms, opacity 1200ms cubic-bezier(0.16, 1, 0.3, 1) ${order * 125}ms`,
  });

  const step = (offset: number) => {
    setAuto(false);
    go((active + offset + count) % count);
  };

  return (
    <section ref={rootRef} aria-label={ariaLabel ?? title ?? "Highlights"} className={cn("relative flex w-full flex-col items-center text-[13px] sm:text-[15px] lg:text-[clamp(14px,1.2vw,18px)]", className)}>
      {title && (
        <h2 style={revealStyle(0)} className="mb-[2.5em] max-w-[34em] text-balance text-center font-heading text-[2.6em] font-semibold leading-[1.02] tracking-[-0.03em] lg:mb-[2.2em] lg:text-[3.4em]">
          {title}
        </h2>
      )}
      <div className="relative flex min-h-[29em] w-[21em] items-start justify-center lg:min-h-[27em] lg:w-auto lg:items-center">
        <div style={revealStyle(2)} className="pointer-events-none absolute left-0 top-0 h-[16.5em] w-[17em] rotate-[5deg] lg:relative lg:h-[24.5em] lg:w-[21em] lg:-rotate-[4deg]">
          {items.map((item, index) => (
            <div key={index} aria-hidden={index !== active} style={cardStyle(index, 0)} className="absolute inset-0 overflow-hidden rounded-[2em] bg-muted">
              <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="h-full w-full object-cover" />
            </div>
          ))}
        </div>
        <div style={revealStyle(3)} className="pointer-events-none absolute bottom-0 right-0 grid min-h-[14.5em] w-[19em] -rotate-[1deg] lg:relative lg:bottom-auto lg:right-auto lg:-ml-[5em] lg:mt-[2em] lg:min-h-[24.5em] lg:w-[21em] lg:rotate-[1.8deg]">
          {items.map((item, index) => (
            <div key={index} aria-hidden={index !== active} style={cardStyle(index, 60)} className="relative flex flex-col items-center justify-center gap-[1.2em] rounded-[2em] bg-card px-[1.6em] py-[1.6em] text-center text-card-foreground [grid-area:1/1]">
              <h3 className="font-heading text-[1.35em] font-semibold leading-[1.12] tracking-[-0.02em] lg:text-[1.45em]">{item.title}</h3>
              <p className={cn("text-[0.95em] leading-[1.4] opacity-80", item.text.length > 220 && "text-[0.85em] leading-[1.35]")}>{item.text}</p>
              {item.meta && <p className="text-[0.85em] font-medium leading-[1.1] opacity-60">{item.meta}</p>}
            </div>
          ))}
        </div>
      </div>
      <div style={revealStyle(4)} className="relative z-10 mt-[1.5em] flex items-center justify-center gap-[0.75em]">
        <button
          type="button"
          aria-label="Previous"
          onClick={() => step(-1)}
          className="flex size-[3em] cursor-pointer items-center justify-center rounded-full border border-foreground/30 text-foreground transition-colors duration-300 hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.2em] fill-none stroke-current" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="Next"
          onClick={() => step(1)}
          className="flex size-[3em] cursor-pointer items-center justify-center rounded-full border border-foreground/30 text-foreground transition-colors duration-300 hover:bg-foreground hover:text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-[1.2em] fill-none stroke-current" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </section>
  );
};

export default TiltedQuotePair;
