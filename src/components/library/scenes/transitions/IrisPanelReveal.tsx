"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type IrisPanelRevealProps = {
  imageSrc?: string;
  imageAlt?: string;
  className?: string;
  pinLength?: number;
};

const easeOut = (t: number) => 1 - (1 - t) * (1 - t);

const IrisPanelReveal = ({
  imageSrc = "https://images.pexels.com/photos/1179863/pexels-photo-1179863.jpeg?auto=compress&cs=tinysrgb&w=1200",
  imageAlt = "",
  className,
  pinLength,
}: IrisPanelRevealProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress: p } = useScroll({ target: ref, offset: pinLength ? ["start start", "end end"] : ["start end", "end start"] });
  const open = useTransform(p, (v) => easeOut(Math.min(1, Math.max(0, v / (pinLength ? 0.8 : 0.5)))));
  const clipPath = useTransform(open, (t) => {
    const x = 34 * (1 - t);
    const y = 26 * (1 - t);
    return `inset(${y}% ${x}% ${y}% ${x}% round ${32 * (1 - t)}px)`;
  });
  const scale = useTransform(open, [0, 1], [1.3, 1]);
  const y = useTransform(p, [0, 1], ["-6%", "6%"]);

  if (reduce) {
    return (
      <div className={cn("relative h-svh w-full overflow-hidden", className)}>
        <img src={imageSrc} alt={imageAlt} aria-hidden={!imageAlt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      </div>
    );
  }

  const iris = (
    <motion.div style={{ clipPath }} className="relative h-full w-full overflow-hidden will-change-[clip-path]">
      <motion.div style={{ scale, y }} className="absolute inset-x-0 -top-[8%] h-[116%] will-change-transform">
        <img src={imageSrc} alt={imageAlt} aria-hidden={!imageAlt} decoding="async" className="h-full w-full object-cover" />
      </motion.div>
    </motion.div>
  );

  if (pinLength) {
    return (
      <div ref={ref} style={{ height: `${pinLength * 100}svh` }} className={cn("relative w-full", className)}>
        <div className="sticky top-0 h-svh w-full overflow-hidden">{iris}</div>
      </div>
    );
  }

  return (
    <div ref={ref} className={cn("relative h-svh w-full overflow-hidden", className)}>
      {iris}
    </div>
  );
};

export default IrisPanelReveal;
