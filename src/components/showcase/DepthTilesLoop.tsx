"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(CustomEase);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type DepthTile = { imageSrc: string; imageAlt?: string; label?: string };

export type DepthTilesLoopProps = {
  items: DepthTile[];
  spread?: number;
  backScale?: number;
  stepDuration?: number;
  autoplay?: number;
  prevLabel?: string;
  nextLabel?: string;
  ariaLabel?: string;
  className?: string;
};

const EASE = CustomEase.create("depth-tiles", "M0,0 C0.6,0 0,1 1,1");

const DepthTilesLoop = ({ items, spread = 0.65, backScale = 0.5, stepDuration = 1.5, autoplay = 0, prevLabel = "Prev", nextLabel = "Next", ariaLabel = "Gallery", className }: DepthTilesLoopProps) => {
  const listRef = useRef<HTMLDivElement>(null);
  const tileRefs = useRef<(HTMLDivElement | null)[]>([]);
  const goRef = useRef<(delta: number) => void>(() => {});
  const goToRef = useRef<(index: number) => void>(() => {});
  const [active, setActive] = useState(0);
  const total = items.length;

  useEffect(() => {
    const list = listRef.current;
    const els = tileRefs.current.slice(0, total).filter((el): el is HTMLDivElement => !!el);
    if (!list || !els.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const state = { progress: 0 };
    let width = els[0].offsetWidth;
    let target = 0;
    let visible = false;
    let tween: gsap.core.Tween | null = null;
    let timer: gsap.core.Tween | null = null;

    const render = () => {
      els.forEach((el, i) => {
        let relative = (((i - state.progress) % total) + total) % total;
        if (relative > total / 2) relative -= total;
        const offset = Math.max(-2, Math.min(2, relative));
        const angle = (offset / 2) * Math.PI;
        const depth = (Math.cos(angle) + 1) / 2;
        const x = Math.abs(offset) >= 2 ? 0 : Math.sin(angle) * width * spread;
        el.style.transform = `translate3d(${x.toFixed(2)}px, 0, 0) rotateY(${(-Math.sin(angle) * 5).toFixed(3)}deg) scale(${(backScale + (1 - backScale) * depth).toFixed(4)})`;
        el.style.zIndex = String(1 + Math.round(depth * 999));
        el.dataset.active = Math.abs(relative) < 0.5 ? "true" : "false";
      });
    };

    const schedule = () => {
      timer?.kill();
      timer = autoplay > 0 && visible && !reduce && total > 1 ? gsap.delayedCall(autoplay, () => step(target + 1)) : null;
    };
    const step = (to: number) => {
      target = to;
      setActive(((to % total) + total) % total);
      timer?.kill();
      tween?.kill();
      tween = gsap.to(state, { progress: to, duration: reduce ? 0 : stepDuration, ease: EASE, onUpdate: render, onComplete: schedule });
    };
    goRef.current = (delta) => step(target + delta);
    goToRef.current = (index) => {
      let delta = (((index - target) % total) + total) % total;
      if (delta > total / 2) delta -= total;
      if (delta) step(target + delta);
    };

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) {
        timer?.kill();
        tween?.pause();
      } else if (tween && tween.progress() < 1) tween.resume();
      else schedule();
    });
    const resize = new ResizeObserver(() => {
      width = els[0].offsetWidth;
      render();
    });

    render();
    observer.observe(list);
    resize.observe(els[0]);

    return () => {
      timer?.kill();
      tween?.kill();
      observer.disconnect();
      resize.disconnect();
      goRef.current = () => {};
      goToRef.current = () => {};
    };
  }, [total, spread, backScale, stepDuration, autoplay]);

  return (
    <div className={cn("flex w-full flex-col items-center gap-[2.5rem]", className)}>
      <div ref={listRef} data-demo-stage role="list" aria-label={ariaLabel} className="grid w-full place-items-center [perspective:75em]">
        {items.map((item, i) => (
          <div
            key={i}
            role="listitem"
            ref={(el) => {
              tileRefs.current[i] = el;
            }}
            data-active="false"
            className="group/tile relative aspect-square w-[var(--tile-w,clamp(15rem,25vw,32rem))] will-change-transform [grid-area:1/1] [transform-style:preserve-3d]"
          >
            <div className="relative h-full w-full overflow-hidden rounded-[1.5rem] bg-muted transition-transform duration-500 ease-[cubic-bezier(0.625,0.05,0,1)] group-hover/tile:scale-95">
              <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              {item.label && (
                <div className="absolute bottom-[1.25rem] left-[1.25rem] flex items-center gap-[0.5rem] rounded-full bg-background/80 px-[0.875rem] py-[0.5rem] text-foreground backdrop-blur-sm">
                  <div aria-hidden="true" className="size-[0.4375rem] rounded-full bg-foreground" />
                  <p className="font-label text-[0.9375rem] leading-none">{item.label}</p>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      {total > 1 && (
        <div className="relative z-[1001] flex items-center gap-[1.25rem]">
          <button type="button" onClick={() => goRef.current(-1)} className="btn-secondary inline-flex h-10 cursor-pointer items-center justify-center rounded-[var(--radius-button,999px)] bg-secondary px-[1.25rem] text-[0.85rem] font-medium text-secondary-foreground">
            {prevLabel}
          </button>
          <div className="flex items-center gap-[0.375rem]">
            {items.map((item, i) => (
              <button
                key={i}
                type="button"
                aria-label={item.label ?? `Slide ${i + 1}`}
                aria-current={i === active ? true : undefined}
                onClick={() => goToRef.current(i)}
                className={cn("size-[0.4rem] cursor-pointer rounded-full transition-colors duration-300", i === active ? "bg-foreground" : "bg-foreground/25")}
              />
            ))}
          </div>
          <button type="button" onClick={() => goRef.current(1)} className="btn-primary inline-flex h-10 cursor-pointer items-center justify-center rounded-[var(--radius-button,999px)] bg-primary px-[1.25rem] text-[0.85rem] font-medium text-primary-foreground">
            {nextLabel}
          </button>
        </div>
      )}
    </div>
  );
};

export default DepthTilesLoop;
