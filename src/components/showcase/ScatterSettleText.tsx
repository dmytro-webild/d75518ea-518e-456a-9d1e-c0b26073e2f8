"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type ScatterSettleTextProps = {
  text: string;
  imageSrc: string;
  ariaLabel?: string;
  className?: string;
};

const ScatterSettleText = ({ text, imageSrc, ariaLabel, className }: ScatterSettleTextProps) => {
  const root = useRef<HTMLElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLDivElement>(null);
  const words = text.trim().split(/\s+/);

  useGSAP(
    () => {
      const section = root.current;
      const box = panel.current;
      const row = line.current;
      if (!section || !box || !row) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const travel = () => row.offsetWidth - document.documentElement.clientWidth;
      const PIN = 1.6;
      const total = () => window.innerHeight * (1 + PIN);

      ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: () => `+=${window.innerHeight * PIN}`,
        pin: box,
        invalidateOnRefresh: true,
      });

      const slide = gsap.to(row, {
        x: () => -travel(),
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top top",
          end: () => `+=${window.innerHeight * (PIN + 1)}`,
          scrub: true,
          invalidateOnRefresh: true,
        },
      });

      gsap.utils.toArray<HTMLElement>("[data-letter]", row).forEach((letter) => {
        gsap.from(letter, {
          yPercent: gsap.utils.random(-260, 260),
          rotation: gsap.utils.random(-40, 40),
          ease: "back.out(1.7)",
          scrollTrigger: {
            trigger: letter,
            containerAnimation: slide,
            start: "left 100%",
            end: "left 55%",
            scrub: 0.3,
          },
        });
      });

      const frame = { scale: 0.88, borderRadius: 40 };
      gsap
        .timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: () => `+=${total()}`,
            scrub: true,
            invalidateOnRefresh: true,
          },
        })
        .fromTo(box, frame, { scale: 1, borderRadius: 0, duration: 1 })
        .to(box, { ...frame, duration: 0.4 }, 1 + PIN - 0.4);

      document.fonts?.ready.then(() => ScrollTrigger.refresh());
    },
    { scope: root, dependencies: [text] },
  );

  if (!text.trim()) return null;

  return (
    <section ref={root} aria-label={ariaLabel ?? "Statement"} className={cn("relative w-full overflow-hidden bg-background", className)}>
      <h2 className="sr-only">{text}</h2>
      <div ref={panel} aria-hidden="true" className="relative flex h-svh w-full origin-center items-center overflow-hidden bg-black text-white will-change-transform motion-reduce:h-auto motion-reduce:min-h-[70svh] motion-reduce:justify-center motion-reduce:px-[6vw] motion-reduce:py-[16svh]">
        <img src={imageSrc} alt="" draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-black/55" />
        <div ref={line} className="relative flex w-[max-content] shrink-0 cursor-default whitespace-nowrap px-[102vw] font-heading text-[clamp(3.25rem,15vw,4.5rem)] font-semibold leading-none tracking-[-0.025em] lg:text-[10vw] motion-reduce:w-auto motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:gap-y-[0.1em] motion-reduce:whitespace-normal motion-reduce:px-0 motion-reduce:text-center motion-reduce:text-[clamp(2.75rem,9vw,9rem)]">
          {words.map((word, w) => (
            <div key={w} className="flex">
              {w > 0 && <div className="w-[0.26em]" />}
              {Array.from(word).map((ch, i) => (
                <div key={i} data-letter className="inline-block will-change-transform">{ch}</div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ScatterSettleText;
