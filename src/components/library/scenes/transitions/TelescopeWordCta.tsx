"use client";

import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Cta = { text: string; href: string };

export type TelescopeWordCtaProps = {
  title?: string;
  copies?: number;
  primaryCta?: Cta;
  secondaryCta?: Cta;
  label?: string;
  meta?: string;
  pin?: boolean;
  secondaryReveal?: boolean;
  className?: string;
};

type Geometry = { dx: number; dy: number; lx: number; ly: number };

const query = "(max-width: 879px)";
const subscribe = (onChange: () => void) => {
  const list = window.matchMedia(query);
  list.addEventListener("change", onChange);
  return () => list.removeEventListener("change", onChange);
};
const useMobile = () => useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => false);

const clamp01 = (t: number) => Math.min(1, Math.max(0, t));
const easeOut = (t: number) => 1 - (1 - clamp01(t)) ** 2;

const Copy = ({ letters, index, count, pivot, progress, mobile, still, fade }: { letters: string[]; index: number; count: number; pivot: number; progress: MotionValue<number>; mobile: boolean; still: boolean; fade: MotionValue<number> }) => {
  const den = (mobile ? 12 : 13) * ((count - 1) / 5);
  const shift = mobile ? 10 : 2;
  const scale = useTransform(progress, (v) => 1 - (index / den) * (still ? 1 : easeOut(v)));
  const y = useTransform(progress, (v) => `${shift * index * (still ? 1 : easeOut(v))}%`);
  const front = index === count - 1;
  return (
    <motion.div aria-hidden="true" style={{ scale, y, zIndex: index + 1 }} className="absolute inset-x-0 top-0 origin-bottom">
      <div className="absolute inset-x-0 -top-[1.5%] -bottom-[6%] bg-background" />
      <div className="relative flex justify-center">
        {letters.map((letter, i) => (
          <motion.div key={i} style={front && i === pivot ? { opacity: fade } : undefined} className="inline-block whitespace-pre">
            {letter}
          </motion.div>
        ))}
      </div>
    </motion.div>
  );
};

const TelescopeWordCta = ({ title = "Let's talk", copies = 6, primaryCta, secondaryCta, label, meta, pin = false, secondaryReveal = false, className }: TelescopeWordCtaProps) => {
  const reduce = useReducedMotion();
  const mobile = useMobile();
  const trackRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const spacerRef = useRef<HTMLDivElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const letterRefs = useRef<(HTMLDivElement | null)[]>([]);
  const count = Math.max(2, copies);
  const letters = Array.from(title.trim());
  const stemIndex = letters.findIndex((letter) => /[Ii1]/.test(letter));
  const pivot = stemIndex >= 0 ? stemIndex : Math.floor((letters.length - 1) / 2);
  const [ratio, setRatio] = useState(letters.length * 0.68);
  const [geo, setGeo] = useState<Geometry>({ dx: 0, dy: 0, lx: 0.1, ly: 0.1 });
  const [landed, setLanded] = useState(false);
  const still = Boolean(reduce);
  const morph = Boolean(primaryCta);

  const { scrollYProgress: pinned } = useScroll({ target: trackRef, offset: ["start 0.35", "end end"] });
  const { scrollYProgress: growFree } = useScroll({ target: stackRef, offset: [[0, mobile ? 0.95 : 0.85], [0.5, 0.7]] });
  const { scrollYProgress: tipFree } = useScroll({ target: stackRef, offset: [[0.5, 0.7], [0.5, 0.5]] });
  const split = morph ? 0.6 : 1;
  const grow = useTransform(() => (pin ? clamp01(pinned.get() / split) : growFree.get()));
  const tip = useTransform(() => (pin ? clamp01((pinned.get() - split) / (1 - split)) : tipFree.get()));
  const barOpacity = useTransform(tip, (v) => (still ? 1 : Math.min(1, v / 0.08)));
  const letterOpacity = useTransform(barOpacity, (v) => (morph ? 1 - v : 1));
  const transform = useTransform(tip, (v) => {
    const t = still ? 1 : easeOut(v);
    const r = 1 - t;
    return `translate(${geo.dx * r}px, ${geo.dy * r}px) rotate(${-90 * r}deg) scale(${geo.lx + (1 - geo.lx) * t}, ${geo.ly + (1 - geo.ly) * t})`;
  });

  const secondaryOpacity = useTransform(tip, (v) => (still ? 1 : clamp01((v - 0.2) / 0.6)));
  const secondaryY = useTransform(tip, (v) => (still ? 0 : (1 - easeOut(v)) * 32));

  useMotionValueEvent(tip, "change", (v) => setLanded(v > 0.95));

  useEffect(() => {
    if (still) setLanded(true);
  }, [still]);

  useLayoutEffect(() => {
    const spacer = spacerRef.current;
    const slot = slotRef.current;
    if (!spacer) return;
    const den = (mobile ? 12 : 13) * ((count - 1) / 5);
    const shift = mobile ? 0.1 : 0.02;
    const measure = () => {
      const text = spacer.firstElementChild as HTMLElement | null;
      const size = text ? parseFloat(getComputedStyle(text).fontSize) : 0;
      if (text && size) {
        const next = text.getBoundingClientRect().width / size;
        setRatio((prev) => (Math.abs(prev - next) > 0.01 ? next : prev));
      }
      const letter = letterRefs.current[pivot];
      if (!letter || !slot) return;
      const box = spacer.getBoundingClientRect();
      const rect = letter.getBoundingClientRect();
      const target = slot.getBoundingClientRect();
      if (!target.width || !target.height) return;
      const s = 1 - (count - 1) / den;
      const cx = rect.left + rect.width / 2 - box.left;
      const cy = rect.top + rect.height / 2 - box.top;
      const px = box.width / 2 + (cx - box.width / 2) * s;
      const py = box.height + (cy - box.height) * s + shift * (count - 1) * box.height;
      const stem = rect.width * (stemIndex >= 0 ? 0.38 : 0.8) * s;
      setGeo({
        dx: box.left + px - (target.left + target.width / 2),
        dy: box.top + py - (target.top + target.height / 2),
        lx: (rect.height * s) / target.width,
        ly: stem / target.height,
      });
    };
    measure();
    document.fonts?.ready.then(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(spacer);
    if (slot) observer.observe(slot);
    return () => observer.disconnect();
  }, [title, mobile, pivot, stemIndex, count, primaryCta?.text]);

  return (
    <div ref={trackRef} className={cn("relative w-full", pin && "h-[260svh]", className)}>
      <div className={cn("@container w-full px-4 md:px-8", pin && "sticky top-0 flex h-svh flex-col justify-center")}>
        {(label || meta) && (
          <div className="flex items-baseline justify-between gap-6 border-b border-foreground/20 pb-3">
            {label && <p className="min-w-0 truncate text-base leading-tight text-foreground">{label}</p>}
            {meta && <p className="whitespace-nowrap text-base leading-tight text-foreground/60">{meta}</p>}
          </div>
        )}
        <h2 aria-label={title} className={cn("m-0", (label || meta) && "mt-[clamp(1.5rem,3vw,2.5rem)]")}>
          <div
            ref={stackRef}
            style={{ fontSize: `min(${96 / ratio}cqw, 28cqw)`, paddingBottom: `${(mobile ? 0.1 : 0.02) * (count - 1) * 0.9}em` }}
            className="relative whitespace-nowrap font-medium uppercase leading-[0.73] tracking-[-0.04em] text-foreground"
          >
            <div ref={spacerRef} aria-hidden="true" className="invisible relative flex justify-center">
              <div className="inline-flex">
                {letters.map((letter, i) => (
                  <div
                    key={i}
                    ref={(node) => {
                      letterRefs.current[i] = node;
                    }}
                    className="inline-block whitespace-pre"
                  >
                    {letter}
                  </div>
                ))}
              </div>
            </div>
            {Array.from({ length: count }, (_, index) => (
              <Copy key={index} letters={letters} index={index} count={count} pivot={pivot} progress={grow} mobile={mobile} still={still} fade={letterOpacity} />
            ))}
          </div>
        </h2>
        {primaryCta && (
          <div className="mt-[clamp(1.5rem,3vw,2.5rem)] flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center sm:gap-4">
            <div ref={slotRef} className="relative z-10">
              <p aria-hidden="true" className="btn-primary invisible pointer-events-none w-full min-w-[min(100%,12rem)] sm:min-w-[12rem]">
                {primaryCta.text}
              </p>
              <motion.div style={{ transform, opacity: barOpacity }} className="absolute inset-0 origin-center">
                <a href={primaryCta.href} aria-label={primaryCta.text} className="btn-primary h-full w-full">
                  <p className={cn("whitespace-nowrap transition-opacity duration-300", landed ? "opacity-100" : "opacity-0")}>{primaryCta.text}</p>
                </a>
              </motion.div>
            </div>
            {secondaryCta && (
              <motion.a href={secondaryCta.href} style={secondaryReveal ? { opacity: secondaryOpacity, y: secondaryY } : undefined} className="btn-secondary">
                {secondaryCta.text}
              </motion.a>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default TelescopeWordCta;
