"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type DoubleWipeLoaderProps = {
  onComplete?: () => void;
  className?: string;
};

const DoubleWipeLoader = ({ onComplete, className }: DoubleWipeLoaderProps) => {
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
        .timeline({ delay: 0.3, onComplete: finish })
        .fromTo("[data-wipe]", { yPercent: 100 }, { yPercent: 0, duration: 0.8, ease: "power4.in", stagger: 0.3 })
        .set("[data-cover], [data-wipe=first]", { autoAlpha: 0 })
        .to("[data-wipe=second]", { yPercent: -100, duration: 1.3, ease: "power4.out" }, "+=0.1");
    },
    { scope: ref },
  );

  if (done) return null;

  return (
    <div ref={ref} role="status" aria-label="Loading" className={cn("fixed inset-0 z-[100] overflow-clip", className)}>
      <div data-cover className="absolute inset-0 bg-background" />
      <div data-wipe="first" aria-hidden="true" className="absolute inset-0 bg-accent will-change-transform" />
      <div data-wipe="second" aria-hidden="true" className="absolute inset-0 bg-primary will-change-transform" />
    </div>
  );
};

export default DoubleWipeLoader;
