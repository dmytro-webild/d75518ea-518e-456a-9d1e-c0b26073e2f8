"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface VelocityCursorProps {
  hideNativeCursor?: boolean;
  hoverSelector?: string;
  maxRotation?: number;
  className?: string;
}

const VelocityCursor = ({ hideNativeCursor = true, hoverSelector = "a, button, [data-cursor]", maxRotation = 70, className }: VelocityCursorProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const regularRef = useRef<SVGSVGElement>(null);
  const pointerRef = useRef<SVGSVGElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const cursor = ref.current;
    const regular = regularRef.current;
    const pointer = pointerRef.current;
    if (!cursor || !regular || !pointer) return;
    const inner = [regular, pointer];
    let current = 0;
    let target = 0;
    let lastX = 0;
    let lastTime = performance.now();
    let raf = 0;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      cursor.style.display = "block";
      cursor.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
      const hit = e.target instanceof Element && !!e.target.closest(hoverSelector);
      regular.style.display = hit ? "none" : "block";
      pointer.style.display = hit ? "block" : "none";
      const now = performance.now();
      const dt = now - lastTime;
      if (dt > 0 && !reduce) target = Math.max(Math.min(((e.clientX - lastX) / dt) * 100, maxRotation), -maxRotation);
      lastX = e.clientX;
      lastTime = now;
    };
    const onLeave = () => {
      cursor.style.display = "none";
    };
    const animate = () => {
      current += (target - current) * 0.1;
      target += (0 - target) * 0.05;
      inner.forEach((el) => {
        el.style.transform = `rotate(${current}deg)`;
      });
      raf = requestAnimationFrame(animate);
    };

    document.addEventListener("pointermove", onMove, { passive: true });
    document.documentElement.addEventListener("mouseleave", onLeave);
    raf = requestAnimationFrame(animate);
    return () => {
      document.removeEventListener("pointermove", onMove);
      document.documentElement.removeEventListener("mouseleave", onLeave);
      cancelAnimationFrame(raf);
    };
  }, [hoverSelector, maxRotation, reduce]);

  return (
    <>
      {hideNativeCursor && <style>{"@media (hover: hover) and (pointer: fine) { html, html * { cursor: none !important; } }"}</style>}
      <div ref={ref} aria-hidden="true" className={cn("pointer-events-none fixed top-0 left-0 z-[100] hidden pointer-coarse:hidden!", className)}>
        <svg ref={regularRef} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 25 38" fill="none" className="w-[2em] origin-center">
          <path className="fill-foreground" d="M2.5 0H0.5V34H4.5V32H6.5V30H8.5V28H10.5V32H12.5V36H14.5V38H18.5V36H20.5V32H18.5V28H16.5V26H24.5V22H22.5V20H20.5V18H18.5V16H16.5V14H14.5V12H12.5V10H10.5V8H8.5V6H6.5V4H4.5V2H2.5V0Z" />
          <path className="fill-background" d="M4.5 4H2.5V32H4.5V30H6.5V28H8.5V26H10.5V28H12.5V32H14.5V36H18.5V32H16.5V28H14.5V24H22.5V22H20.5V20H18.5V18H16.5V16H14.5V14H12.5V12H10.5V10H8.5V8H6.5V6H4.5V4Z" />
        </svg>
        <svg ref={pointerRef} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 30 38" fill="none" className="hidden w-[2.5em] origin-center">
          <path className="fill-foreground" d="M12.3529 0H8.82353V1.72727L7.05882 1.72727V17.2727H5.29412L5.29412 15.5455H0V20.7273H1.76471V22.4545H3.52941V25.9091H5.29412V29.3636H7.05882V32.8182H8.82353V38H26.4706V32.8182H28.2353V27.6364H30V15.5455H28.2353V13.8182H26.4706V12.0909H22.9412L22.9412 10.3636H17.6471V8.63636H14.1176V1.72727L12.3529 1.72727V0Z" />
          <path className="fill-background" d="M8.82347 1.72729V20.7273H7.05877V19H5.29406V17.2727H1.76465V20.7273H3.52935V22.4546H5.29406V25.9091H7.05877V29.3637H8.82347V32.8182H10.5882V36.2727H24.7058V32.8182H26.4705V27.6364H28.2352V15.5455H26.4705V13.8182H24.7058V19H22.9411V12.0909H19.4117V17.2727H17.647V10.3637H14.1176V17.2727H12.3529V1.72729H8.82347Z" />
        </svg>
      </div>
    </>
  );
};

export default VelocityCursor;
