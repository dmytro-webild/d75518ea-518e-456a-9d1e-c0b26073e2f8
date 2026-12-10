"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CustomEase } from "gsap/CustomEase";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(CustomEase);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type ColumnWipeLoaderProps = {
  columns?: number;
  onComplete?: () => void;
  className?: string;
};

const EASE = CustomEase.create("column-wipe", "0.625, 0.05, 0, 1");

const ColumnWipeLoader = ({ columns = 5, onComplete, className }: ColumnWipeLoaderProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  const doneRef = useRef(onComplete);
  useEffect(() => {
    doneRef.current = onComplete;
  });

  useGSAP(
    () => {
      const finish = () => {
        setDone(true);
        doneRef.current?.();
      };
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finish();
        return;
      }
      gsap
        .timeline({ delay: 0.3, defaults: { ease: EASE, duration: 0.8 }, onComplete: finish })
        .fromTo("[data-column]", { yPercent: -100 }, { yPercent: 0, stagger: { each: 0.08, from: "end" } })
        .set("[data-cover]", { autoAlpha: 0 })
        .to("[data-column]", { yPercent: 100, stagger: 0.08 }, "+=0.25");
    },
    { scope: ref },
  );

  if (done) return null;

  return (
    <div ref={ref} role="status" aria-label="Loading" className={cn("fixed inset-0 z-[100] overflow-clip", className)}>
      <div data-cover className="absolute inset-0 bg-background" />
      <div aria-hidden="true" className="absolute inset-0 flex">
        {Array.from({ length: columns }, (_, i) => (
          <div key={i} data-column className="-mr-px h-full flex-1 bg-primary will-change-transform last:mr-0" />
        ))}
      </div>
    </div>
  );
};

export default ColumnWipeLoader;
