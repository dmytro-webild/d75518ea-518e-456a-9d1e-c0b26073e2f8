"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type ClippedRowStackItem = {
  label: string;
  title: string;
  text: string;
};

type ClippedRowStackProps = {
  items: ClippedRowStackItem[];
  topOffset?: number;
  className?: string;
  ariaLabel?: string;
};

const ClippedRowStack = ({ items, topOffset = 88, className, ariaLabel }: ClippedRowStackProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root || items.length < 2) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
      const cards = Array.from(root.querySelectorAll<HTMLElement>("[data-card]"));
      const holders = Array.from(root.querySelectorAll<HTMLElement>("[data-holder]"));
      const n = cards.length;
      let tl: gsap.core.Timeline | null = null;

      const build = () => {
        tl?.scrollTrigger?.kill();
        tl?.kill();
        const p = topOffset;
        const h = cards[0].getBoundingClientRect().height;
        const a = (60 * p) / 82;
        const o = Math.min(a / (n / (n - 1)), (window.innerHeight - p - h) / n);
        const s = (n * h - (h + n * o)) / (n - 1);
        tl = gsap.timeline({
          scrollTrigger: {
            trigger: root,
            start: `top ${p + s}px`,
            end: `bottom ${p + h + n * o}px`,
            scrub: true,
          },
        });
        cards.forEach((card, i) => {
          tl!.fromTo(card.querySelector("[data-bar]"), { scaleX: 0 }, { scaleX: 1, ease: "none", duration: 1 }, i);
          holders[i].style.top = `${p + a * i}px`;
          holders[i].style.paddingBottom = `${a * (n - i - 1)}px`;
          if (i < n - 1) {
            tl!.fromTo(
              card,
              { clipPath: "inset(0% 0% 0% 0%)" },
              { clipPath: `inset(0% 0% ${100 * ((h - a) / h)}% 0%)`, ease: "none", duration: 1 },
              i + 1,
            );
          }
        });
      };

      build();
      const ro = new ResizeObserver(() => {
        build();
        ScrollTrigger.refresh();
      });
      ro.observe(root);
      return () => {
        ro.disconnect();
        tl?.scrollTrigger?.kill();
        tl?.kill();
      };
    },
    { scope: rootRef, dependencies: [items.length, topOffset] },
  );

  return (
    <section ref={rootRef} aria-label={ariaLabel ?? "Principles"} className={cn("w-full bg-background px-5 text-foreground min-[880px]:px-10", className)}>
      {items.map((item) => (
        <div key={item.title} data-holder className="sticky top-0 w-full">
          <div data-card className="relative flex h-[26rem] w-full flex-col justify-between gap-8 bg-background pb-10 pt-0 min-[880px]:h-[22rem] min-[880px]:flex-row min-[880px]:gap-0">
            <div className="absolute inset-x-0 top-0 h-px bg-border" />
            <div data-bar className="absolute inset-x-0 top-0 h-px origin-left bg-foreground" />
            <div className="flex flex-col gap-6 pt-6 min-[880px]:w-5/12 min-[880px]:gap-10 min-[880px]:pt-8">
              <p className="text-xs uppercase text-muted-foreground">{item.label}</p>
              <h3 className="text-balance text-[clamp(2.25rem,5.5vw,5rem)] font-bold! uppercase leading-[0.95]! tracking-tight!">{item.title}</h3>
            </div>
            <p className="text-pretty pt-0 text-base leading-snug min-[880px]:w-3/12 min-[880px]:pt-[4.5rem] min-[880px]:text-lg">{item.text}</p>
          </div>
        </div>
      ))}
    </section>
  );
};

export default ClippedRowStack;
