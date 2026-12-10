"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type PanelImage = { imageSrc: string; imageAlt?: string; position?: string };

type CenterWidenPanelsProps = {
  left: PanelImage;
  center: PanelImage;
  right: PanelImage;
  title: string;
  description?: string;
  primaryButton?: PanelButton;
  secondaryButton?: PanelButton;
  className?: string;
  ariaLabel?: string;
};

type PanelButton = { text: string; href: string };

const DESKTOP = "(min-width: 880px) and (prefers-reduced-motion: no-preference)";
const MOBILE = "(max-width: 879px) and (prefers-reduced-motion: no-preference)";

const CenterWidenPanels = ({ left, center, right, title, description, primaryButton, secondaryButton, className, ariaLabel }: CenterWidenPanelsProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const outerRef = useRef<HTMLDivElement>(null);
  const leftRef = useRef<HTMLDivElement>(null);
  const centerRef = useRef<HTMLDivElement>(null);
  const rightRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLDivElement>(null);
  const shadeRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const outer = outerRef.current;
      const l = leftRef.current;
      const c = centerRef.current;
      const r = rightRef.current;
      const t = titleRef.current;
      const s = shadeRef.current;
      if (!outer || !l || !c || !r || !t || !s) return;

      const story = () => {
        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: { trigger: outer, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true },
        });
        tl.fromTo(t, { yPercent: 60, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.3 }, 0.3);
        tl.fromTo(s, { opacity: 0 }, { opacity: 0.5, duration: 0.3 }, 0.3);
        return tl;
      };

      const mm = gsap.matchMedia();
      mm.add(DESKTOP, () => {
        gsap.fromTo(
          [l, r],
          { y: "10rem" },
          { y: "0rem", ease: "none", scrollTrigger: { trigger: outer, start: "top bottom", end: "top top", scrub: true, invalidateOnRefresh: true } },
        );
        const tl = story();
        tl.fromTo(c, { width: "33.3333%" }, { width: "102%", duration: 0.55 }, 0);
      });
      mm.add(MOBILE, () => {
        gsap.set(l, { zIndex: 3 });
        gsap.set(r, { zIndex: 2 });
        gsap.set(c, { zIndex: 1 });
        const fade = gsap.timeline({
          scrollTrigger: { trigger: outer, start: "top bottom", end: "top top", scrub: true, invalidateOnRefresh: true },
        });
        fade.set([l, r, c], { opacity: 1 }, 0);
        fade.to(l, { opacity: 0, duration: 0.01, ease: "none" }, 0.33);
        fade.to(r, { opacity: 0, duration: 0.01, ease: "none" }, 0.66);
        fade.set({}, {}, 1);
        story();
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [] },
  );

  return (
    <section ref={rootRef} aria-label={ariaLabel ?? title} className={cn("relative w-full bg-background text-foreground", className)}>
      <div ref={outerRef} className="relative h-[200svh] motion-reduce:h-auto">
        <div className="sticky top-0 h-svh w-full overflow-hidden motion-reduce:static motion-reduce:h-auto">
          <div className="relative flex h-full w-full items-end justify-center gap-[0.625rem] px-[0.625rem] motion-reduce:flex-col motion-reduce:py-[0.625rem] lg:motion-reduce:h-svh lg:motion-reduce:flex-row lg:motion-reduce:items-stretch">
            <div ref={leftRef} className="absolute inset-0 overflow-hidden motion-reduce:relative motion-reduce:aspect-[4/5] lg:relative lg:inset-auto lg:h-[calc(100%-4rem)] lg:min-w-0 lg:flex-1 lg:motion-reduce:aspect-auto lg:motion-reduce:h-auto">
              <img src={left.imageSrc} alt={left.imageAlt ?? ""} draggable={false} decoding="async" style={{ objectPosition: left.position }} className="absolute inset-0 h-full w-full object-cover" />
            </div>
            <div ref={centerRef} className="absolute inset-0 overflow-hidden motion-reduce:relative motion-reduce:aspect-[4/5] lg:relative lg:inset-auto lg:h-full lg:w-1/3 lg:shrink-0 lg:motion-reduce:aspect-auto lg:motion-reduce:h-auto">
              <img src={center.imageSrc} alt={center.imageAlt ?? ""} draggable={false} decoding="async" style={{ objectPosition: center.position }} className="absolute left-1/2 top-0 h-full w-[100vw] max-w-none -translate-x-1/2 transform-gpu object-cover" />
              <div ref={shadeRef} aria-hidden="true" className="absolute inset-0 bg-black opacity-0 motion-reduce:hidden" />
            </div>
            <div ref={rightRef} className="absolute inset-0 overflow-hidden motion-reduce:relative motion-reduce:aspect-[4/5] lg:relative lg:inset-auto lg:h-[calc(100%-4rem)] lg:min-w-0 lg:flex-1 lg:motion-reduce:aspect-auto lg:motion-reduce:h-auto">
              <img src={right.imageSrc} alt={right.imageAlt ?? ""} draggable={false} decoding="async" style={{ objectPosition: right.position }} className="absolute inset-0 h-full w-full object-cover" />
            </div>
          </div>
          <div ref={titleRef} className="pointer-events-none invisible absolute inset-0 z-[5] flex flex-col items-center justify-center gap-[1.25rem] px-[1.25rem] text-center motion-reduce:visible motion-reduce:static motion-reduce:py-[4rem]">
            <h2 className="max-w-[16em] text-balance text-[clamp(2rem,4vw,3.75rem)] leading-[1.05] tracking-[-0.025em] text-white [text-shadow:0_0.04em_0.5em_rgba(0,0,0,0.3)] motion-reduce:text-foreground motion-reduce:[text-shadow:none]">
              {title}
            </h2>
            {description ? (
              <p className="max-w-[32rem] text-balance text-[clamp(0.9375rem,1.1vw,1.0625rem)] leading-[1.5] text-white/85 [text-shadow:0_0.05em_0.6em_rgba(0,0,0,0.35)] motion-reduce:text-foreground/75 motion-reduce:[text-shadow:none]">
                {description}
              </p>
            ) : null}
            {primaryButton || secondaryButton ? (
              <div className="pointer-events-auto mt-[0.5rem] flex flex-wrap items-center justify-center gap-[0.625rem]">
                {primaryButton ? (
                  <a href={primaryButton.href} className="btn-primary inline-flex h-10 cursor-pointer items-center justify-center rounded-[var(--radius-button,999px)] bg-primary px-5 text-[0.8125rem] font-medium text-primary-foreground">
                    {primaryButton.text}
                  </a>
                ) : null}
                {secondaryButton ? (
                  <a href={secondaryButton.href} className="btn-secondary inline-flex h-10 cursor-pointer items-center justify-center rounded-[var(--radius-button,999px)] border border-white/40 bg-white/10 px-5 text-[0.8125rem] font-medium text-white backdrop-blur-sm motion-reduce:border-border motion-reduce:bg-background motion-reduce:text-foreground">
                    {secondaryButton.text}
                  </a>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
};

export default CenterWidenPanels;
