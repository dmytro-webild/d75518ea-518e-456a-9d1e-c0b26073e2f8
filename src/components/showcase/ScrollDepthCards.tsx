"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export type ScrollDepthCardsItem = {
  title: string;
  meta: string;
  imageSrc: string;
  imageAlt?: string;
};

export type ScrollDepthCardsProps = {
  heading: string;
  mutedHeading?: string;
  items: ScrollDepthCardsItem[];
  className?: string;
  ariaLabel?: string;
};

const EDGE_DEPTH = 360;
const EDGE_ANGLE = 30;

const ScrollDepthCards = ({ heading, mutedHeading, items, className = "", ariaLabel }: ScrollDepthCardsProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const context = gsap.context(() => {
      const frame = root.querySelector<HTMLElement>("[data-frame]");
      const camera = root.querySelector<HTMLElement>("[data-camera]");
      const cards = [...root.querySelectorAll<HTMLElement>("[data-card]")];
      if (!frame || !camera || !cards.length) return;
      let width = 0;
      let step = 0;
      let entryX = 0;
      let travel = 0;
      let frameHeight = 0;
      gsap.set(cards, { xPercent: -50, yPercent: -50 });

      const measure = () => {
        width = camera.clientWidth;
        const cardWidth = cards[0].offsetWidth;
        step = cardWidth * 1.22;
        const angle = (EDGE_ANGLE * Math.PI) / 180;
        const halfCard = cardWidth / 2;
        const perspective = parseFloat(getComputedStyle(camera).perspective);
        const farDepth = EDGE_DEPTH + halfCard * Math.sin(angle);
        entryX = (width / 2) * (1 + farDepth / perspective) + halfCard * Math.cos(angle);
        const exitDistance = (width - cardWidth) / 2;
        travel = entryX + (cards.length - 1) * step + exitDistance;
        frameHeight = frame.offsetHeight;
      };

      const render = (trigger: ScrollTrigger) => {
        const scrollRange = trigger.end - trigger.start;
        const distanceToRelease = scrollRange - frameHeight;
        const offset = distanceToRelease > 0 ? (travel * trigger.progress * scrollRange) / distanceToRelease : 0;
        cards.forEach((card, index) => {
          const x = entryX + index * step - offset;
          const side = Math.max(-1, Math.min(1, x / (width * 0.66)));
          const distance = Math.abs(side);
          gsap.set(card, { x, z: -EDGE_DEPTH * distance * distance, rotationY: -EDGE_ANGLE * side });
        });
      };

      measure();
      const trigger = ScrollTrigger.create({
        trigger: root,
        start: "top 18%",
        end: "bottom top",
        onUpdate: render,
        onRefresh: (self) => {
          measure();
          render(self);
        },
      });
      render(trigger);
    }, root);
    return () => context.revert();
  }, [items]);

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel}
      style={{ "--count": items.length } as CSSProperties}
      className={`relative m-0 h-[400svh] overflow-visible bg-background text-foreground [--card-height:min(calc(var(--card-width)*1.35),70svh)] [--card-radius:1.5rem] [--card-width:min(30vw,38svh)] max-[879px]:h-[300svh] max-[600px]:[--card-height:min(110vw,67svh)] max-[600px]:[--card-width:84vw] ${className}`}
    >
      <div data-frame className="sticky top-0 flex h-svh flex-col pt-[9svh] pb-8 max-[879px]:pt-[15svh] max-[879px]:pb-6">
        <header className="mx-auto mb-8 w-full max-w-[90rem] px-14 max-[879px]:mb-6 max-[879px]:px-8 max-[767px]:px-5">
          <h2 className="m-0 max-w-[17em] text-[clamp(2rem,4.2vw,3.5rem)] leading-[0.98] tracking-[-0.03em] text-balance">
            {heading}
            {mutedHeading ? <em className="ml-[0.25em] not-italic text-muted-foreground">{mutedHeading}</em> : null}
          </h2>
        </header>

        <div data-camera className="pointer-events-none relative w-full flex-1 [perspective:1000px] overflow-x-clip">
          <div className="absolute inset-0 [transform-style:preserve-3d]">
            {items.map((item, i) => (
              <div
                key={`${item.title}-${i}`}
                data-card
                className="pointer-events-auto absolute top-1/2 left-1/2 h-[var(--card-height)] w-[var(--card-width)] flex-none will-change-transform [backface-visibility:hidden]"
              >
                <article className="relative flex size-full cursor-pointer flex-col justify-between overflow-clip rounded-[var(--card-radius)] bg-card p-7 text-card-foreground transition-colors duration-[180ms] ease-in-out [container-type:inline-size] hover:bg-[color-mix(in_srgb,var(--card)_94%,var(--foreground)_6%)] max-[600px]:p-[1.625rem]">
                  <h3 className="m-0 flex-none text-[max(1.1875rem,min(1.55vw,1.4375rem))] leading-[1.2]">{item.title}</h3>
                  <div className="grid min-h-0 min-w-0 flex-1 place-items-center overflow-clip [container-type:size]">
                    <img
                      src={item.imageSrc}
                      alt={item.imageAlt ?? ""}
                      loading="lazy"
                      draggable={false}
                      className="pointer-events-none block h-[min(90cqw,90cqh,17.5rem)] w-[min(90cqw,90cqh,17.5rem)] max-w-none rounded-xl object-cover"
                    />
                  </div>
                  <footer className="flex flex-none items-center justify-between gap-4">
                    <p className="m-0 text-base leading-[1.2] text-muted-foreground">{item.meta}</p>
                    <div aria-hidden="true" className="relative size-5 flex-none">
                      <div className="absolute top-1/2 left-1/2 h-0.5 w-5 -translate-x-1/2 -translate-y-1/2 bg-current" />
                      <div className="absolute top-1/2 left-1/2 h-0.5 w-5 -translate-x-1/2 -translate-y-1/2 rotate-90 bg-current" />
                    </div>
                  </footer>
                </article>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScrollDepthCards;
