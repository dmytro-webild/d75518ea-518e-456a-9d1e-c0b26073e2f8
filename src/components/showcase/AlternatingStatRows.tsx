"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type AlternatingStatRowsItem = {
  imageSrc: string;
  imageAlt?: string;
  heading: string;
};

type AlternatingStatRowsProps = {
  items: AlternatingStatRowsItem[];
  className?: string;
  ariaLabel?: string;
};

const AlternatingStatRows = ({ items, className, ariaLabel }: AlternatingStatRowsProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const splits: SplitText[] = [];

        gsap.utils.toArray<HTMLElement>("[data-rows-text]", root).forEach((el) => {
          const split = SplitText.create(el, { type: "words", mask: "words", autoSplit: true, aria: "none" });
          splits.push(split);
          gsap.set(el, { opacity: 1 });
          gsap.fromTo(
            split.words,
            { yPercent: 110, opacity: 0, filter: "blur(6px)" },
            {
              yPercent: 0,
              opacity: 1,
              filter: "blur(0px)",
              ease: "power3.out",
              stagger: 0.08,
              duration: 0.9,
              scrollTrigger: { trigger: el, start: "top 85%", once: true },
            },
          );
        });

        gsap.utils.toArray<HTMLElement>("[data-rows-figure]", root).forEach((figure) => {
          const img = figure.querySelector("img");
          if (!img) return;
          gsap.fromTo(
            img,
            { yPercent: -8, scale: 1.12 },
            {
              yPercent: 8,
              scale: 1.12,
              ease: "none",
              scrollTrigger: { trigger: figure, start: "top bottom", end: "bottom top", scrub: 0.3 },
            },
          );
        });

        return () => splits.forEach((s) => s.revert());
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  if (!items.length) return null;

  return (
    <section ref={rootRef} aria-label={ariaLabel ?? "Key figures"} className={cn("relative w-full bg-background text-foreground", className)}>
      <div className="mx-auto flex w-full max-w-[1100px] flex-col gap-24 px-5 py-24 lg:gap-40 lg:px-10 lg:py-40">
        {items.map((item, i) => {
          const reverse = i % 2 === 1;
          return (
            <div key={item.heading} className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-x-0">
              <div
                data-rows-figure
                className={cn(
                  "relative aspect-[4/5] w-full overflow-hidden lg:col-span-4 lg:aspect-[3/4]",
                  reverse ? "lg:col-start-9 lg:row-start-1" : "lg:col-start-1 lg:row-start-1",
                )}
              >
                <img src={item.imageSrc} alt={item.imageAlt ?? ""} loading="lazy" draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover will-change-transform" />
              </div>
              <div className="flex flex-col justify-end gap-8 lg:col-span-4 lg:col-start-5 lg:row-start-1 lg:justify-between lg:gap-10 lg:px-6 lg:py-[clamp(1rem,3vw,3rem)]">
                <h3 data-rows-text className="text-[clamp(2.5rem,3.5vw,3.25rem)] leading-[0.95] tracking-tight text-balance">
                  {item.heading}
                </h3>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default AlternatingStatRows;
