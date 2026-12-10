"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type SplitApartStatementProps = {
  title?: string;
  imageSrc?: string;
  imageAlt?: string;
  videoSrc?: string;
  videoAriaLabel?: string;
  className?: string;
};

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const SplitApartStatement = ({
  title = "Open the doors",
  imageSrc = "https://images.pexels.com/photos/1571460/pexels-photo-1571460.jpeg?auto=compress&cs=tinysrgb&w=1200",
  imageAlt = "",
  videoSrc,
  videoAriaLabel,
  className,
}: SplitApartStatementProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const words = title.split(/\s+/).filter(Boolean);
  const cut = Math.max(1, Math.ceil(words.length / 2));
  const left = words.slice(0, cut).join(" ");
  const right = words.slice(cut).join(" ");

  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 28, mass: 0.5, restDelta: 0.0001 });
  const open = useTransform(p, (v) => easeInOut(Math.min(1, Math.max(0, (v - 0.05) / 0.8))));
  const leftX = useTransform(open, (t) => `${-60 * t}vw`);
  const rightX = useTransform(open, (t) => `${60 * t}vw`);
  const clipPath = useTransform(open, (t) => `inset(${46 - 46 * t}% ${50 - 50 * t}% ${46 - 46 * t}% ${50 - 50 * t}% round ${24 * (1 - t)}px)`);
  const mediaScale = useTransform(open, [0, 1], [1.4, 1]);

  const media = videoSrc ? (
    <motion.video src={videoSrc} poster={imageSrc} aria-label={videoAriaLabel || undefined} style={reduce ? undefined : { scale: mediaScale }} className="h-full w-full object-cover" autoPlay={!reduce} loop muted playsInline />
  ) : (
    <motion.img src={imageSrc} alt={imageAlt} decoding="async" style={reduce ? undefined : { scale: mediaScale }} className="h-full w-full object-cover" />
  );

  if (reduce) {
    return (
      <div className={cn("relative isolate flex h-svh w-full items-center justify-center overflow-hidden text-background", className)}>
        <div className="absolute inset-0 -z-10">{media}</div>
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-foreground/40" />
        <h2 className="px-4 text-center text-[clamp(2.25rem,9vw,10rem)] font-semibold uppercase leading-[1] tracking-[-0.04em]">{title}</h2>
      </div>
    );
  }

  return (
    <div ref={ref} className={cn("relative h-[240svh] w-full text-foreground", className)}>
      <div className="sticky top-0 flex h-svh items-center justify-center overflow-hidden">
        <motion.div style={{ clipPath }} className="absolute inset-0 will-change-[clip-path]">
          {media}
        </motion.div>
        <h2 aria-label={title} className="pointer-events-none relative flex items-center gap-[0.25em] whitespace-nowrap text-[clamp(2.25rem,9vw,10rem)] font-semibold uppercase leading-[1] tracking-[-0.04em]">
          <motion.div aria-hidden="true" style={{ x: leftX }}>
            {left}
          </motion.div>
          {right && (
            <motion.div aria-hidden="true" style={{ x: rightX }}>
              {right}
            </motion.div>
          )}
        </h2>
      </div>
    </div>
  );
};

export default SplitApartStatement;
