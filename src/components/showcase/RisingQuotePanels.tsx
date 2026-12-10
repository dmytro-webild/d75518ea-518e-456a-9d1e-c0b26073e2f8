"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type RisingQuotePanelsItem = {
  imageSrc: string;
  imageAlt?: string;
  quote: string;
  name: string;
  role: string;
};

type RisingQuotePanelsProps = {
  items: RisingQuotePanelsItem[];
  className?: string;
  ariaLabel?: string;
};

const FIRST = 0.7;
const SWAP = 0.75;
const HOLD = 0.2;

const RisingQuotePanels = ({ items, className, ariaLabel }: RisingQuotePanelsProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const [ready, setReady] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let alive = true;
    items.forEach((item) => {
      const img = new Image();
      img.decoding = "async";
      img.src = item.imageSrc;
      img
        .decode()
        .catch(() => undefined)
        .then(() => {
          if (alive) setReady((r) => (r[item.imageSrc] ? r : { ...r, [item.imageSrc]: true }));
        });
    });
    return () => {
      alive = false;
    };
  }, [items]);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const masks = gsap.utils.toArray<HTMLElement>("[data-panel-mask]", root);
        const cards = gsap.utils.toArray<HTMLElement>("[data-panel-card]", root);
        const last = cards.length - 1;
        if (last < 0) return;

        const tl = gsap.timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: root,
            start: "top top",
            end: "bottom bottom",
            scrub: 0.3,
            invalidateOnRefresh: true,
          },
        });

        gsap.set(cards, { y: (i: number) => (i === 0 ? "70vh" : "80vh") });

        tl.to(cards[0], { y: 0, duration: FIRST }, 0);

        cards.forEach((card, i) => {
          if (i === last) return;
          const at = FIRST + SWAP * i;
          tl.to(card, { y: "-96vh", duration: SWAP }, at);
          tl.to(cards[i + 1], { y: 0, duration: SWAP }, at);
          tl.fromTo(masks[i], { clipPath: "inset(0% 0% 0% 0% round 28px)" }, { clipPath: "inset(0% 0% 103% 0% round 28px)", duration: SWAP, immediateRender: false }, at);
          tl.fromTo(masks[i + 1], { clipPath: "inset(103% 0% 0% 0% round 28px)" }, { clipPath: "inset(0% 0% 0% 0% round 28px)", duration: SWAP }, at);
        });

        tl.set({}, {}, FIRST + SWAP * last + HOLD);
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [items.length] },
  );

  if (!items.length) return null;

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel ?? "Testimonials"}
      className={cn("relative h-[340svh] w-full bg-background text-foreground motion-reduce:h-auto", className)}
    >
      <div className="sticky top-0 h-svh w-full overflow-hidden motion-reduce:static motion-reduce:flex motion-reduce:h-auto motion-reduce:flex-col motion-reduce:gap-4 motion-reduce:overflow-visible">
        {items.map((item, i) => (
          <div key={item.name} className="absolute inset-0 motion-reduce:relative motion-reduce:h-svh">
            <div
              data-panel-mask
              style={{ clipPath: i === 0 ? "inset(0% 0% 0% 0% round 28px)" : "inset(103% 0% 0% 0% round 28px)" }}
              className="absolute inset-3.5 z-0 rounded-[28px] bg-foreground/15 motion-reduce:![clip-path:none]"
            >
              <img
                src={item.imageSrc}
                alt={item.imageAlt ?? ""}
                draggable={false}
                loading="eager"
                decoding="async"
                fetchPriority={i === 0 ? "high" : "auto"}
                onLoad={(e) => {
                  const src = item.imageSrc;
                  e.currentTarget
                    .decode()
                    .catch(() => undefined)
                    .then(() => setReady((r) => (r[src] ? r : { ...r, [src]: true })));
                }}
                className={cn("h-full w-full rounded-[28px] object-cover transition-opacity duration-500", ready[item.imageSrc] ? "opacity-100" : "opacity-0")}
              />
              <div aria-hidden="true" className="absolute inset-0 rounded-[28px] bg-black/10" />
            </div>
            <div className="absolute inset-0 z-10 flex items-center justify-center">
              <figure
                data-panel-card
                className="flex aspect-square w-[min(25rem,calc(100%-3rem))] flex-col overflow-hidden rounded-[28px] bg-foreground text-background"
              >
                <div className="flex flex-1 flex-col justify-between p-5">
                  <blockquote className="text-pretty text-[1.125rem] leading-[1.25] tracking-[-0.02em] min-[880px]:text-[1.375rem]">
                    <p>{item.quote}</p>
                  </blockquote>
                  <figcaption>
                    <p className="text-[1.25rem] leading-[1.1] tracking-[-0.02em] text-background min-[880px]:text-[1.5rem]">{item.name}</p>
                    <p className="mt-1 text-[0.875rem] leading-[1.2] text-background/60">{item.role}</p>
                  </figcaption>
                </div>
              </figure>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
};

export default RisingQuotePanels;
