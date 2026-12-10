"use client";

import { useEffect, useRef, useState } from "react";
import { motion, useAnimationFrame, useInView, useMotionValue, useReducedMotion, useScroll, useSpring, useTransform, useVelocity, type MotionValue } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useFullBleed } from "@/components/kit/useFullBleed";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type SkewMarqueeCtaProps = {
  text?: string;
  speed?: number;
  secondSpeed?: number;
  scrollBoost?: number;
  className?: string;
  firstBand?: BandColors;
  secondBand?: BandColors;
};

type BandColors = { background?: string; text?: string };

const wrap = (v: number) => ((v % 50) + 50) % 50;

const Band = ({ text, direction, run, velocity, skew, speed, angle, tone, colors }: { text: string; direction: 1 | -1; run: boolean; velocity: MotionValue<number>; skew: MotionValue<number>; speed: number; angle: number; tone: "primary" | "ink" | "accent"; colors?: BandColors }) => {
  const base = useMotionValue(direction === 1 ? 0 : 25);
  const flip = useRef(1);
  const x = useTransform(base, (v) => `${-wrap(v)}%`);
  const skewX = useTransform(skew, (s) => s * direction);

  useAnimationFrame((_, delta) => {
    if (!run) return;
    const v = velocity.get();
    if (Math.abs(v) > 20) flip.current = v > 0 ? 1 : -1;
    const boost = 1 + Math.min(Math.abs(v) / 500, 4);
    base.set(base.get() + direction * flip.current * speed * boost * (Math.min(delta, 50) / 1000));
  });

  return (
    <div aria-hidden="true" style={{ transform: `rotate(${angle}deg)`, background: colors?.background, color: colors?.text }} className={cn("relative w-[130%] -translate-x-[11.5%] py-[clamp(8px,1.4vw,20px)]", tone === "primary" ? "bg-primary text-primary-foreground" : tone === "accent" ? "bg-accent text-accent-foreground" : "bg-foreground text-background")}>
      <motion.div style={{ x, skewX: run ? skewX : 0 }} className="flex w-max will-change-transform">
        {Array.from({ length: 2 }, (_, half) => (
          <div key={half} className="flex shrink-0">
            {Array.from({ length: Math.max(4, Math.ceil(40 / Math.max(1, text.length))) }, (_, i) => (
              <div key={i} className="flex shrink-0 items-center gap-[0.4em] whitespace-nowrap pr-[0.4em] text-[clamp(3rem,10vw,10rem)] font-semibold uppercase leading-[1.1] tracking-tight">
                {text}
                <div className="size-[0.22em] shrink-0 rotate-45 bg-current" />
              </div>
            ))}
          </div>
        ))}
      </motion.div>
    </div>
  );
};

const SkewMarqueeCta = ({ text = "Let's talk", speed = 2.4, secondSpeed = 0.85, scrollBoost = 1, className, firstBand, secondBand }: SkewMarqueeCtaProps) => {
  const reduce = useReducedMotion() ?? false;
  const bleedRef = useRef<HTMLDivElement>(null);
  useFullBleed(bleedRef);
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref);
  const [pageVisible, setPageVisible] = useState(true);
  const { scrollY } = useScroll();
  const smoothed = useSpring(useVelocity(scrollY), { damping: 40, stiffness: 260 });
  const velocity = useTransform(smoothed, (v) => v * scrollBoost);
  const skew = useTransform(velocity, [-2500, 2500], [12, -12], { clamp: true });
  const run = inView && pageVisible && !reduce;
  const firstRef = useRef<HTMLDivElement>(null);
  const secondRef = useRef<HTMLDivElement>(null);
  const [clash, setClash] = useState(false);

  useEffect(() => {
    const a = firstRef.current?.firstElementChild;
    const b = secondRef.current?.firstElementChild;
    if (!a || !b || secondBand?.background) return;
    const rgb = (el: Element) => (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
    const [x, y] = [rgb(a), rgb(b)];
    const distance = Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
    setClash(distance < 40);
  }, [firstBand?.background, secondBand?.background]);

  useEffect(() => {
    const update = () => setPageVisible(document.visibilityState === "visible");
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  return (
    <div ref={bleedRef} className="relative mx-[calc(50%-50vw+var(--sbw,0px)/2)] w-[calc(100vw-var(--sbw,0px))] max-w-none">
      <div ref={ref} className={cn("relative w-full overflow-x-clip py-[clamp(48px,10svh,120px)]", className)}>
        <p className="sr-only">{text}</p>
        <div ref={firstRef} className="relative z-10 w-full">
          <Band text={text} direction={1} run={run} velocity={velocity} skew={skew} speed={speed} angle={-4} tone="primary" colors={firstBand} />
        </div>
        <div ref={secondRef} className="relative -mt-[clamp(24px,4vw,64px)] w-full">
          <Band text={text} direction={-1} run={run} velocity={velocity} skew={skew} speed={speed * secondSpeed} angle={4} tone={clash ? "accent" : "ink"} colors={secondBand} />
        </div>
      </div>
    </div>
  );
};

export default SkewMarqueeCta;
