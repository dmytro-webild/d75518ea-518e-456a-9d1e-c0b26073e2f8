"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { DrawSVGPlugin } from "gsap/DrawSVGPlugin";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(DrawSVGPlugin);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type DrawLoaderProps = {
  onComplete?: () => void;
  className?: string;
};

const PATH =
  "M43 259C296 11.5688 994 -3 922.994 498.259C851.988 999.517 281.229 1004.28 123 767C-35.2287 529.721 179 259 472 259C765 259 792 498.259 659 654C526 809.741 319 755 285 669.001C251 583.001 299 452 496 452C693 452 876.073 639.171 935 937.001";

const DrawLoader = ({ onComplete, className }: DrawLoaderProps) => {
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
        .timeline({ delay: 0.3, defaults: { ease: "power1.inOut" }, onComplete: finish })
        .set("[data-line]", { strokeWidth: "5%", drawSVG: "0% 0%" }, 0)
        .to("[data-line]", { drawSVG: "0% 85%", duration: 1.2 }, 0)
        .to("[data-line]", { strokeWidth: "30%", duration: 0.9 }, 0.3)
        .set("[data-line]", { drawSVG: "0% 100%" })
        .set("[data-cover]", { autoAlpha: 0 })
        .to("[data-line]", { drawSVG: "100% 100%", strokeWidth: "5%", duration: 1.25 })
        .set("[data-line]", { strokeWidth: 0 });
    },
    { scope: ref },
  );

  if (done) return null;

  return (
    <div ref={ref} role="status" aria-label="Loading" className={cn("fixed inset-0 z-[100] overflow-clip", className)}>
      <div data-cover className="absolute inset-0 bg-background" />
      <svg viewBox="0 0 1000 1000" fill="none" preserveAspectRatio="none" aria-hidden="true" className="absolute -left-[15%] -top-[15%] h-[130%] w-[130%] text-primary">
        <path data-line d={PATH} stroke="currentColor" strokeWidth="0" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
};

export default DrawLoader;
