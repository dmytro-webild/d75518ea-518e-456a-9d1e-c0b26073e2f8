"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type PixelLoaderProps = {
  columns?: number;
  onComplete?: () => void;
  className?: string;
};

const PixelLoader = ({ columns = 14, onComplete, className }: PixelLoaderProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [grid, setGrid] = useState({ cols: 0, rows: 0 });
  const [done, setDone] = useState(false);
  const doneRef = useRef(onComplete);
  useEffect(() => {
    doneRef.current = onComplete;
  });

  useLayoutEffect(() => {
    const cols = window.innerWidth < 768 ? Math.ceil(columns / 2) : columns;
    setGrid({ cols, rows: Math.max(1, Math.round((window.innerHeight / window.innerWidth) * cols)) });
  }, [columns]);

  useGSAP(
    () => {
      if (!grid.cols) return;
      const finish = () => {
        setDone(true);
        doneRef.current?.();
      };
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finish();
        return;
      }
      gsap
        .timeline({ delay: 0.3, defaults: { duration: 0.05, ease: "none", stagger: { amount: 0.9, from: "random" } }, onComplete: finish })
        .fromTo("[data-pixel]", { opacity: 0 }, { opacity: 1 })
        .set("[data-cover]", { autoAlpha: 0, stagger: 0 })
        .to("[data-pixel]", { opacity: 0 }, "+=0.25");
    },
    { scope: ref, dependencies: [grid.cols, grid.rows] },
  );

  if (done) return null;

  return (
    <div ref={ref} role="status" aria-label="Loading" className={cn("fixed inset-0 z-[100] overflow-clip", className)}>
      <div data-cover className="absolute inset-0 bg-background" />
      <div aria-hidden="true" style={{ gridTemplateColumns: `repeat(${grid.cols}, 1fr)`, gridTemplateRows: `repeat(${grid.rows}, 1fr)` }} className="absolute inset-0 grid">
        {Array.from({ length: grid.cols * grid.rows }, (_, i) => (
          <div key={i} data-pixel className="-m-px bg-primary opacity-0" />
        ))}
      </div>
    </div>
  );
};

export default PixelLoader;
