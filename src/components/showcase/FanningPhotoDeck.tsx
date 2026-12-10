"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type FanningPhotoDeckItem = {
  imageSrc: string;
  imageAlt?: string;
};

export type FanningPhotoDeckProps = {
  title: string;
  items: FanningPhotoDeckItem[];
  primaryButton: { text: string; href: string };
  secondaryButton: { text: string; href: string };
  className?: string;
  ariaLabel?: string;
};

const TILTS = [-12, 10, -5, 5, 2, -2];

const fanOffset = (index: number, count: number, progress: number, vw: number, vh: number) => {
  const share = 1 / count;
  const start = index * share;
  const entry = Math.min(Math.max((progress - start) / share, 0), 1);
  if (entry < 1 || index === count - 1) return { x: 0, y: vh * (1 - entry) };
  const landed = start + share;
  const spread = landed >= 1 ? 0 : Math.max(0, (progress - landed) / (1 - landed));
  const weight = Math.max(0.2, 1 - 0.18 * Math.floor(index / 2));
  const side = index % 2 === 0 ? -1 : 1;
  return { x: 0.28 * vw * weight * spread * side, y: -0.25 * vh * weight * spread };
};

const FanningPhotoDeck = ({ title, items, primaryButton, secondaryButton, className, ariaLabel }: FanningPhotoDeckProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const cards = gsap.utils.toArray<HTMLElement>("[data-deck-card]", root);
      if (!cards.length) return;
      const count = cards.length;

      const place = (progress: number) => {
        const vw = root.clientWidth;
        const vh = root.clientHeight;
        cards.forEach((card, index) => {
          const { x, y } = fanOffset(index, count, progress, vw, vh);
          gsap.set(card, { x, y });
        });
      };

      cards.forEach((card, index) => {
        gsap.set(card, { xPercent: -50, yPercent: -50, rotate: TILTS[index % TILTS.length] });
      });

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: reduce)", () => {
        place(1);
      });
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        place(0);
        ScrollTrigger.create({
          trigger: root,
          start: "top top",
          end: () => `+=${window.innerHeight * 0.6 * count}`,
          pin: true,
          pinSpacing: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => place(self.progress),
          onRefresh: (self) => place(self.progress),
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [items.length] }
  );

  if (items.length === 0) return null;

  return (
    <section ref={rootRef} aria-label={ariaLabel ?? "Photo deck"} className={cn("relative h-svh w-full overflow-hidden bg-background text-foreground", className)}>
      <div className="absolute left-1/2 top-1/2 z-[1] w-[90%] -translate-x-1/2 -translate-y-1/2">
        <h2 className="m-0 text-balance text-center text-[clamp(2.25rem,7.2vw,6.5rem)] leading-[0.95]">{title}</h2>
        <div className="absolute left-1/2 top-full mt-8 flex -translate-x-1/2 flex-wrap items-center justify-center gap-3">
          <a href={primaryButton.href} className="cursor-pointer whitespace-nowrap rounded-full bg-[var(--primary)] px-7 py-3.5 text-base font-medium text-[var(--primary-foreground)] no-underline">{primaryButton.text}</a>
          <a href={secondaryButton.href} className="cursor-pointer whitespace-nowrap rounded-full border border-border bg-[var(--secondary)] px-7 py-3.5 text-base font-medium text-[var(--secondary-foreground)] no-underline">{secondaryButton.text}</a>
        </div>
      </div>
      {items.map((item, index) => (
        <div
          key={`${item.imageSrc}-${index}`}
          data-deck-card
          className="absolute left-1/2 top-1/2 z-[2] aspect-square w-[min(70%,40svh)] overflow-hidden rounded-[var(--radius-card,var(--radius,1rem))] bg-muted shadow-[0_24px_60px_-24px_rgba(0,0,0,0.45)] will-change-transform min-[720px]:w-[min(56%,44svh)] lg:w-[min(24%,46svh)]"
        >
          <img src={item.imageSrc} alt={item.imageAlt ?? ""} loading="lazy" decoding="async" draggable={false} className="block h-full w-full object-cover" />
        </div>
      ))}
    </section>
  );
};

export default FanningPhotoDeck;
