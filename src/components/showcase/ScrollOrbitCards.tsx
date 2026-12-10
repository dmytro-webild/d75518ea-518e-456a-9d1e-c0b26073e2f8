"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export type ScrollOrbitCardsItem = {
  name: string;
  imageSrc: string;
  imageAlt?: string;
};

export type ScrollOrbitCardsProps = {
  heading: string;
  mutedHeading?: string;
  items: ScrollOrbitCardsItem[];
  className?: string;
  ariaLabel?: string;
};

const DURATION = 0.5;
const STAGGER = 0.091;

const ScrollOrbitCards = ({ heading, mutedHeading, items, className = "", ariaLabel }: ScrollOrbitCardsProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const scene = root.querySelector<HTMLElement>("[data-scene]");
    const orbits = root.querySelectorAll<HTMLElement>("[data-orbit]");
    if (!scene || !orbits.length) return;
    const context = gsap.context(() => {
      gsap.set(root, { "--scroll-ratio": (DURATION + (orbits.length - 1) * STAGGER) / 0.955 });
      const phone = window.matchMedia("(max-width: 767px)");
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: scene,
          start: "top bottom",
          end: () => (phone.matches ? "bottom 40%" : "bottom top"),
          scrub: true,
        },
      });
      timeline.fromTo(orbits, { rotation: 30.15 }, { rotation: -30.15, duration: DURATION, ease: "power1.inOut", stagger: STAGGER }, 0);
      orbits.forEach((orbit, index) => {
        const name = orbit.querySelector("[data-name]");
        const center = DURATION / 2 + index * STAGGER;
        const fade = STAGGER / 2;
        timeline.fromTo(name, { opacity: 0, xPercent: 19.8 }, { opacity: 1, xPercent: 0, duration: fade, ease: "none" }, center - fade);
        timeline.to(name, { opacity: 0, xPercent: -19.8, duration: fade, ease: "none" }, center);
      });
      timeline.scrollTrigger?.refresh();
    }, root);
    return () => context.revert();
  }, [items]);

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel}
      className={`relative m-0 overflow-visible bg-background py-24 text-foreground [--camera-top:calc(50svh_-_var(--card-height)_/_2_-_0.75rem)] [--card-height:min(calc(var(--card-width)*550/396),80svh)] [--card-radius:2.4375rem] [--card-width:max(25vw,25rem)] [--scroll-distance:500svh] [--scroll-exit:100svh] [--scroll-ratio:0.8094240837696335] max-[879px]:py-14 max-[879px]:[--scroll-distance:300svh] max-[767px]:[--scroll-exit:60svh] max-[720px]:[--card-radius:1.95rem] max-[600px]:[--card-height:min(calc(var(--card-width)*550/396),78svh)] max-[600px]:[--card-width:86vw] max-[430px]:[--card-radius:1.625rem] ${className}`}
    >
      <header className="mx-auto mb-[2.0625rem] max-w-[90rem] px-14 max-[879px]:mb-[6.375rem] max-[879px]:px-8 max-[767px]:mb-[5.6875rem] max-[767px]:px-5">
        <h2 className="m-0 max-w-[17em] text-[clamp(2rem,4.2vw,3.5rem)] leading-[0.98] tracking-[-0.03em] text-balance">
          {heading}
          {mutedHeading ? <em className="ml-[0.25em] not-italic text-muted-foreground">{mutedHeading}</em> : null}
        </h2>
      </header>

      <div data-scene className="h-[calc(var(--scroll-distance)_*_var(--scroll-ratio)_-_var(--scroll-exit))]">
        <div className="sticky top-[var(--camera-top)] h-[calc(100svh_-_var(--camera-top))] w-full overflow-clip bg-background">
          {items.map((item, i) => (
            <div
              key={`${item.name}-${i}`}
              data-orbit
              className="absolute top-[calc(50svh_-_var(--camera-top))] left-[-100%] aspect-square w-[300%] [transform-origin:center] [transform:rotate(30.15deg)] will-change-transform max-[879px]:left-[-200%] max-[879px]:w-[500%] max-[575px]:left-[-250%] max-[575px]:w-[600%]"
            >
              <div className="absolute top-0 left-1/2 h-[var(--card-height)] w-[var(--card-width)] [transform:translate(-50%,-50%)]">
                <div className="size-full overflow-hidden rounded-[var(--card-radius)] bg-card p-1 [corner-shape:superellipse(2)]">
                  <img
                    src={item.imageSrc}
                    alt={item.imageAlt ?? ""}
                    loading="lazy"
                    decoding="async"
                    draggable={false}
                    className="block size-full max-w-full rounded-[calc(var(--card-radius)_-_0.25rem)] object-cover object-center [corner-shape:inherit]"
                  />
                </div>
                <p
                  data-name
                  className="absolute top-[calc(100%_+_1.5rem)] left-0 m-0 w-full p-0 text-center text-[clamp(1.375rem,1.8vw,1.625rem)] leading-[1.25] whitespace-nowrap text-foreground opacity-0 max-[720px]:top-[calc(100%_+_1.125rem)]"
                >
                  {item.name}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ScrollOrbitCards;
