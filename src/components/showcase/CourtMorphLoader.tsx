"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type CourtMorphLoaderProps = {
  imageSrc: string;
  imageAlt?: string;
  ariaLabel?: string;
  onComplete?: () => void;
  className?: string;
};

const CourtMorphLoader = ({ imageSrc, imageAlt = "", ariaLabel = "Loading", onComplete, className }: CourtMorphLoaderProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const [done, setDone] = useState(false);
  const doneRef = useRef(onComplete);
  useEffect(() => {
    doneRef.current = onComplete;
  });

  useGSAP(
    () => {
      const root = ref.current;
      const photo = root?.querySelector<HTMLElement>("[data-photo]");
      if (!root || !photo) return;
      const finish = () => {
        setDone(true);
        doneRef.current?.();
      };
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        finish();
        return;
      }

      gsap.set(photo, { rotateX: 84, scale: 0.8, transformPerspective: 1400 });

      const tl = gsap
        .timeline({ onComplete: finish })
        .to(photo, { rotateX: 0, scale: 1, duration: 2.2, ease: "power4.inOut" }, 0.2)
        .to(photo, { width: () => root.clientWidth, height: () => root.clientHeight, borderRadius: 0, duration: 1.3, ease: "expo.inOut" }, 2.2)
        .to(root, { autoAlpha: 0, duration: 0.4, ease: "power1.out" }, 3.6);

      return () => {
        tl.kill();
      };
    },
    { scope: ref },
  );

  if (done) return null;

  return (
    <div ref={ref} role="status" aria-label={ariaLabel} className={cn("fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-background", className)}>
      <div data-photo aria-hidden="true" className="relative h-[112vw] w-[72vw] shrink-0 overflow-hidden rounded-[0.4rem] will-change-transform lg:h-[34.8vw] lg:w-[62vw]">
        <img src={imageSrc} alt={imageAlt} className="absolute inset-0 h-full w-full object-cover" />
      </div>
    </div>
  );
};

export default CourtMorphLoader;
