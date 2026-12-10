"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { CustomEase } from "gsap/CustomEase";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(CustomEase);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type PhotoOpenLoaderProps = {
  imageSrc: string;
  onComplete?: () => void;
  className?: string;
};

const EASE = CustomEase.create("photo-open", "0.65, 0, 0.35, 1");
const MAX_WAIT = 1500;

const PhotoOpenLoader = ({ imageSrc, onComplete, className }: PhotoOpenLoaderProps) => {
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

      let cancelled = false;
      const tl = gsap
        .timeline({ paused: true, onComplete: finish })
        .fromTo("[data-photo]", { clipPath: "inset(24% 30% 24% 30%)", scale: 1.15 }, { clipPath: "inset(0% 0% 0% 0%)", scale: 1, duration: 1.4, ease: EASE }, 0.15)
        .to(ref.current, { autoAlpha: 0, duration: 0.8, ease: "power1.inOut" });

      const image = new Image();
      image.src = imageSrc;
      const timeout = new Promise<void>((resolve) => window.setTimeout(resolve, MAX_WAIT));
      Promise.race([image.decode().catch(() => undefined), timeout]).then(() => {
        if (!cancelled) tl.play();
      });

      return () => {
        cancelled = true;
      };
    },
    { scope: ref },
  );

  if (done) return null;

  return (
    <div ref={ref} role="status" aria-label="Loading" className={cn("fixed inset-0 z-[100] overflow-clip bg-background", className)}>
      <img data-photo src={imageSrc} alt="" className="absolute inset-0 h-full w-full object-cover will-change-transform" />
    </div>
  );
};

export default PhotoOpenLoader;
