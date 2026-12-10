"use client";

import { useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type PeelingCardItem = {
  title: string;
  imageSrc: string;
  imageAlt?: string;
  href?: string;
};

export type PeelingCardStackProps = {
  items: PeelingCardItem[];
  title?: string;
  description?: string;
  primaryButton?: { text: string; href: string };
  ariaLabel?: string;
  className?: string;
};

const GAP = 30;

const PeelingCardStack = ({ items, title = "Our services", description, primaryButton, ariaLabel, className }: PeelingCardStackProps) => {
  const ref = useRef<HTMLElement>(null);
  const total = items.length;
  const stacked = [...items].reverse();

  useGSAP(
    () => {
      const section = ref.current;
      const track = section?.querySelector<HTMLElement>("[data-track]");
      if (!section || !track || total < 2) return;
      const cards = gsap.utils.toArray<HTMLElement>("[data-card]", section);
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(cards, { autoAlpha: 0, zIndex: 0 });
        let shown = -1;
        ScrollTrigger.create({
          trigger: track,
          start: "top top",
          end: "bottom bottom",
          onUpdate: (self) => {
            const visible = Math.min(total - 1, Math.floor(self.progress * total));
            if (visible === shown) return;
            shown = visible;
            cards.forEach((card, g) => gsap.set(card, { autoAlpha: g === total - 1 - visible ? 1 : 0, zIndex: g === total - 1 - visible ? 1 : 0 }));
          },
        });
      });
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const offset = GAP * (total - 1);
        gsap.set(cards, { y: offset, z: -offset });
        const unit = () => (track.clientHeight - window.innerHeight) / total;
        const peel = () => window.innerHeight * 0.9;
        cards.forEach((card, g) => {
          const tl = gsap.timeline({
            scrollTrigger: {
              trigger: track,
              start: () => `top top+=${unit() * g}`,
              end: () => `+=${unit() * (total - 1) + peel()}`,
              scrub: 0.3,
              invalidateOnRefresh: true,
            },
          });
          for (let s = 0; s < total - 1; s++) tl.to(card, { y: `-=${GAP}`, z: `+=${GAP}`, ease: "back.inOut(3)", duration: unit() });
          if (g !== 0) tl.to(card, { yPercent: -100, y: "-56vh", scale: 1.2, rotation: (((g * 37) % 11) / 11 - 0.5) * 50, ease: "none", duration: peel() });
        });
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [total] },
  );

  if (!total) return null;

  return (
    <section ref={ref} aria-label={ariaLabel ?? title} style={{ "--count": total } as CSSProperties} className={cn("relative w-full", className)}>
      <div data-track className="relative h-[calc(100svh+var(--count)*38svh)]">
        <div className="sticky top-0 flex h-svh w-full flex-col items-center justify-center gap-[2rem] overflow-hidden px-[1.5rem] min-[880px]:flex-row min-[880px]:gap-0 min-[880px]:px-0">
          <div className="relative flex w-full flex-col items-center justify-center min-[880px]:w-1/2 min-[880px]:order-2">
            <div
              style={{ perspective: "25vw", width: "min(30rem, 100%, calc((100svh - 22rem) * 0.8))" }}
              className="relative z-[1] aspect-[4/5] min-[880px]:!w-[min(30rem,60%,calc((100svh-8rem)*0.8))]"
            >
              {stacked.map((item, g) => (
                <a
                  key={g}
                  data-card
                  href={item.href ?? "#"}
                  aria-label={item.title}
                  className="group absolute inset-0 block cursor-pointer overflow-hidden rounded-[1rem] bg-[var(--deep,#0b0b0b)] will-change-transform"
                >
                  <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/0 to-black/0" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between p-[1.25rem] transition-transform duration-500 ease-[cubic-bezier(0.35,1.75,0.6,1)] motion-safe:group-hover:rotate-[-0.5deg] motion-safe:group-hover:scale-[1.03] min-[880px]:p-[1.5rem]">
                    <h3 className="text-[clamp(1.25rem,1.8vw,1.75rem)] font-bold! uppercase leading-[1]! text-white">{item.title}</h3>
                    <svg viewBox="0 0 24 12" aria-hidden="true" className="h-[0.8rem] w-[1.6rem] shrink-0 text-[var(--accent,#ffffff)]">
                      <path d="M0 6h22M17 1l5 5-5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    </svg>
                  </div>
                </a>
              ))}
            </div>
          </div>
          <div className="flex w-full flex-col items-center justify-center gap-[1.25rem] text-center min-[880px]:order-1 min-[880px]:w-1/2 min-[880px]:px-[4rem]">
            <h2 className="text-balance text-[clamp(2.5rem,4.6vw,4.5rem)] font-medium leading-[1.02] tracking-[-0.03em]">{title}</h2>
            {description && <p className="max-w-[24rem] text-balance text-[0.95rem] leading-[1.45] opacity-70">{description}</p>}
            {primaryButton && (
              <a href={primaryButton.href} className="cursor-pointer rounded-[0.75rem] bg-[var(--accent,#ffffff)] px-[1.25rem] py-[0.7rem] text-[0.9rem] font-medium leading-none text-[var(--accent-foreground,#000000)] transition-transform duration-300 hover:scale-[1.04]">
                {primaryButton.text}
              </a>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};

export default PeelingCardStack;
