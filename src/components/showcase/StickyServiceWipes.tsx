"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type StickyServiceWipesButton = {
  text: string;
  href: string;
};

type StickyServiceWipesItem = {
  title: string;
  text: string;
  imageSrc: string;
  imageAlt?: string;
  imagePosition?: string;
  points?: string[];
  primaryButton?: StickyServiceWipesButton;
  secondaryButton?: StickyServiceWipesButton;
};

type StickyServiceWipesProps = {
  items: StickyServiceWipesItem[];
  className?: string;
  ariaLabel?: string;
};

const StickyServiceWipes = ({ items, className, ariaLabel = "Services" }: StickyServiceWipesProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root || items.length === 0) return;

      const mm = gsap.matchMedia();
      mm.add(
        { desktop: "(min-width: 880px)", reduce: "(prefers-reduced-motion: reduce)" },
        (ctx) => {
          const { desktop, reduce } = ctx.conditions as { desktop: boolean; reduce: boolean };
          const q = (sel: string) => gsap.utils.toArray<HTMLElement>(sel, root);
          const copies = q("[data-copy]");
          const inners = q("[data-copy-inner]");
          const pics = q("[data-pic]");
          const images = q("[data-pic-image]");
          const mobileImages = q("[data-mobile-image]");

          if (!desktop) {
            if (reduce) return;
            mobileImages.forEach((img) => {
              gsap.fromTo(
                img,
                { scale: 1.2, yPercent: -7 },
                { yPercent: 7, ease: "none", scrollTrigger: { trigger: img.parentElement, start: "top bottom", end: "bottom top", scrub: 0.2 } }
              );
            });
            return;
          }

          if (reduce) {
            gsap.set(pics, { opacity: (i) => (i === 0 ? 1 : 0) });
            copies.forEach((copy, i) => {
              ScrollTrigger.create({
                trigger: copy,
                start: "top 60%",
                end: "bottom 60%",
                onToggle: (self) => {
                  if (self.isActive) gsap.set(pics, { opacity: (n) => (n === i ? 1 : 0) });
                },
              });
            });
            return;
          }

          pics.forEach((pic, i) => {
            if (i === 0) return;
            gsap.fromTo(
              pic,
              { clipPath: "inset(100% 0% 0% 0%)" },
              { clipPath: "inset(0% 0% 0% 0%)", ease: "none", scrollTrigger: { trigger: copies[i], start: "top bottom", end: "top top", scrub: 0.2 } }
            );
          });

          images.forEach((img, i) => {
            gsap.fromTo(
              img,
              { scale: 1.2 },
              { scale: 1, ease: "none", scrollTrigger: { trigger: copies[i], start: "top bottom", end: "bottom top", scrub: 0.2 } }
            );
          });

          inners.forEach((inner, i) => {
            if (i === inners.length - 1) return;
            gsap.fromTo(
              inner,
              { autoAlpha: 1 },
              { autoAlpha: 0, ease: "none", scrollTrigger: { trigger: copies[i], start: "center 30%", end: "bottom top", scrub: 0.2 } }
            );
          });

          inners.forEach((inner, i) => {
            gsap.from(inner.children, {
              y: 40,
              autoAlpha: 0,
              duration: 0.9,
              ease: "power3.out",
              stagger: 0.08,
              scrollTrigger: { trigger: copies[i], start: "top 65%", toggleActions: "play none none reverse" },
            });
          });
        }
      );

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [items.length] }
  );

  return (
    <section ref={rootRef} aria-label={ariaLabel} className={cn("relative w-full min-[880px]:grid min-[880px]:grid-cols-2", className)}>
      <div className="flex flex-col gap-16 px-5 py-16 min-[880px]:gap-0 min-[880px]:p-0">
        {items.map((item, i) => (
          <div key={i} data-copy className="relative flex flex-col gap-8 min-[880px]:h-svh min-[880px]:justify-center min-[880px]:px-[clamp(2.5rem,7vw,7rem)]">
            <div className="relative aspect-[4/5] w-full overflow-hidden rounded-[var(--radius-card,1rem)] bg-muted min-[880px]:hidden">
              <img data-mobile-image src={item.imageSrc} alt={item.imageAlt ?? item.title} loading="lazy" style={{ objectPosition: item.imagePosition }} className="h-full w-full object-cover" />
            </div>
            <div data-copy-inner className="flex max-w-[32rem] flex-col items-start">
              <h2 className="text-balance text-[clamp(2.125rem,3.6vw,3.5rem)] font-medium leading-[1.04] tracking-[-0.025em] text-foreground">{item.title}</h2>
              <p className="mt-5 max-w-[28rem] text-pretty text-base leading-relaxed text-foreground/70 min-[880px]:text-[1.0625rem]">{item.text}</p>
              {item.points && item.points.length > 0 && (
                <ul className="mt-8 grid w-full grid-cols-2 gap-x-6 gap-y-3 border-t border-border pt-6">
                  {item.points.map((point) => (
                    <li key={point} className="flex items-center gap-3">
                      <div aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      <p className="text-sm leading-snug text-foreground/80">{point}</p>
                    </li>
                  ))}
                </ul>
              )}
              {(item.primaryButton || item.secondaryButton) && (
                <div className="mt-9 flex flex-wrap gap-2">
                  {item.primaryButton && (
                    <a href={item.primaryButton.href} className="btn-primary cursor-pointer inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] bg-primary px-5 text-[0.8125rem] font-medium text-primary-foreground">
                      {item.primaryButton.text}
                    </a>
                  )}
                  {item.secondaryButton && (
                    <a href={item.secondaryButton.href} className="btn-secondary cursor-pointer inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] border border-border bg-background/40 px-5 text-[0.8125rem] font-medium text-foreground backdrop-blur-sm">
                      {item.secondaryButton.text}
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="hidden min-[880px]:block">
        <div className="sticky top-0 h-svh overflow-hidden bg-muted">
          {items.map((item, i) => (
            <div key={i} data-pic className="absolute inset-0 overflow-hidden">
              <img data-pic-image src={item.imageSrc} alt={item.imageAlt ?? item.title} loading="lazy" style={{ objectPosition: item.imagePosition }} className="h-full w-full object-cover" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default StickyServiceWipes;
