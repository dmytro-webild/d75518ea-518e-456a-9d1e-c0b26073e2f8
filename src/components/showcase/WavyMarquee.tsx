"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { Observer } from "gsap/Observer";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useScroll, useSpring, useVelocity } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(Observer, ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type WavyMarqueeItem = { content?: ReactNode; imageSrc?: string; alt?: string; text?: string };

type WavyMarqueeProps = {
  items: WavyMarqueeItem[];
  direction?: 1 | -1;
  speed?: number;
  itemClassName?: string;
  ariaLabel?: string;
  className?: string;
  scrollReact?: boolean;
};

const VIEWPORTS: [number, number, number][] = [
  [992, 1, 1],
  [768, 0.75, 1],
  [480, 0.6, 0.75],
  [0, 0.5, 0.75],
];
const DRAG_SPEED = 1.5;
const MAX_DRAG_SPEED = 75;
const DRAG_EASE = 0.35;
const RELEASE_EASE = 0.05;
const WAVE_Y = 0.25;
const WAVE_BOOST = 0.01;
const ITEMS_PER_WAVE = 10;
const WAVE_TRAVEL = 0.25;

const WavyMarquee = ({ items, direction = -1, speed = 100, itemClassName, ariaLabel = "Marquee", className, scrollReact = false }: WavyMarqueeProps) => {
  const { scrollY } = useScroll();
  const scrollVelocity = useSpring(useVelocity(scrollY), { damping: 40, stiffness: 260 });
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const phaseRef = useRef(0);
  const [copies, setCopies] = useState(2);
  const count = items.length;

  useEffect(() => {
    const root = rootRef.current;
    const list = listRef.current;
    if (!root || !list || !count) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let els: HTMLElement[] = [];
    let xs: number[] = [];
    let ws: number[] = [];
    let hs: number[] = [];
    let setYs: ((value: number) => void)[] = [];
    let loopWidth = 1;
    let waveLength = 1;
    let avgW = 1;
    let containerW = 0;
    let speedMul = 1;
    let travel = 0;
    let dir: number = direction;
    let current = dir;
    let target = dir;
    let dragging = false;
    gsap.set(list, { force3D: true });
    const setX = gsap.quickSetter(list, "x", "px") as (value: number) => void;

    const build = () => {
      els = Array.from(list.children) as HTMLElement[];
      if (els.length < count * 2) return false;
      loopWidth = Math.max(1, els[count].offsetLeft - els[0].offsetLeft);
      containerW = root.clientWidth;
      const need = Math.max(2, 1 + Math.ceil(containerW / loopWidth));
      if (need !== copies) {
        setCopies(need);
        return false;
      }
      const row = VIEWPORTS.find(([min]) => window.innerWidth >= min) ?? VIEWPORTS[VIEWPORTS.length - 1];
      speedMul = row[1];
      avgW = loopWidth / count;
      waveLength = Math.max(containerW, avgW * ITEMS_PER_WAVE) * row[2];
      xs = els.map((el) => el.offsetLeft);
      ws = els.map((el) => el.offsetWidth);
      hs = els.map((el) => el.offsetHeight);
      gsap.set(els, { force3D: true });
      setYs = els.map((el) => gsap.quickSetter(el, "y", "px") as (value: number) => void);
      return true;
    };

    const render = () => {
      const x = gsap.utils.wrap(-loopWidth, 0, travel);
      setX(x);
      const waveY = WAVE_Y + (Math.abs(current) - 1) * WAVE_BOOST;
      const phaseTravel = (travel / waveLength) * Math.PI * 2 * (1 - WAVE_TRAVEL);
      for (let i = 0; i < els.length; i++) {
        const left = xs[i] + x;
        if (left + ws[i] < 0 || left > containerW) continue;
        setYs[i](Math.sin(((left + ws[i] / 2) / waveLength) * Math.PI * 2 - phaseTravel) * hs[i] * waveY);
      }
    };

    if (!build()) return;
    travel = phaseRef.current * loopWidth;
    render();
    if (reduce) return;

    const maxH = Math.max(...hs, 0);
    const st = ScrollTrigger.create({
      trigger: root,
      start: `top bottom+=${maxH * (WAVE_Y + 1)}`,
      end: `bottom top-=${maxH * (WAVE_Y + 1)}`,
    });

    const tick = (_time: number, deltaTime: number) => {
      if (!st.isActive) return;
      const dt = Math.min(deltaTime, 100) / 1000;
      current += (target - current) * DRAG_EASE;
      let boost = 1;
      if (scrollReact && !dragging) {
        const v = scrollVelocity.get();
        if (Math.abs(v) > 20) dir = v > 0 ? direction : -direction;
        boost = 1 + Math.min(Math.abs(v) / 500, 4);
      }
      if (!dragging) target += (dir - target) * RELEASE_EASE;
      travel += speed * speedMul * current * boost * dt;
      render();
    };
    gsap.ticker.add(tick);

    const observer = Observer.create({
      target: root,
      type: "touch,pointer",
      lockAxis: true,
      onPress: () => {
        dragging = true;
        root.style.cursor = "grabbing";
      },
      onRelease: () => {
        dragging = false;
        root.style.cursor = "";
      },
      onDrag: (self) => {
        const dx = self.deltaX;
        if (!dx) return;
        if (Math.abs(dx) < 2) return;
        dir = dx > 0 ? 1 : -1;
        target = dir * Math.min(1 + (Math.abs(dx) / avgW) * 100 * DRAG_SPEED, MAX_DRAG_SPEED);
      },
    });

    let timeout = 0;
    let lastW = root.clientWidth;
    const ro = new ResizeObserver(() => {
      if (root.clientWidth === lastW) return;
      lastW = root.clientWidth;
      const phase = travel / loopWidth;
      if (!build()) return;
      travel = phase * loopWidth;
      render();
      window.clearTimeout(timeout);
      timeout = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    });
    ro.observe(root);

    return () => {
      phaseRef.current = travel / loopWidth;
      window.clearTimeout(timeout);
      ro.disconnect();
      observer.kill();
      gsap.ticker.remove(tick);
      st.kill();
      gsap.set([list, ...els], { clearProps: "transform" });
    };
  }, [count, copies, direction, speed, scrollReact, scrollVelocity]);

  return (
    <div ref={rootRef} role="region" aria-label={ariaLabel} className={cn("relative w-full cursor-grab touch-pan-y select-none overflow-x-clip", className)}>
      <ul className="sr-only">
        {items.map((item, i) => (item.text || item.alt ? <li key={i}>{item.text ?? item.alt}</li> : null))}
      </ul>
      <div ref={listRef} aria-hidden className="relative flex w-max gap-[clamp(0.75em,1.125vw,2.25em)] will-change-transform">
        {Array.from({ length: copies }, (_, c) =>
          items.map((item, i) => (
            <div key={`${c}-${i}`} className={cn("@container flex aspect-square w-[clamp(7.5em,10vw,20em)] shrink-0 will-change-transform items-center justify-center rounded-full bg-card text-card-foreground", itemClassName)}>
              {item.content ??
                (item.imageSrc ? (
                  <div className="flex h-[30%] w-[65%] items-center justify-center">
                    <img src={item.imageSrc} alt="" draggable={false} className="max-h-full max-w-full object-contain" />
                  </div>
                ) : (
                  <p className="font-heading -mb-[0.12em] max-w-[80%] truncate pb-[0.12em] text-center text-[13cqw] leading-[1.05] tracking-[-0.02em]">{item.text}</p>
                ))}
            </div>
          )),
        )}
      </div>
    </div>
  );
};

export default WavyMarquee;
