"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export type ScrollCircleGalleryProps = {
  images: string[];
  title: string;
  accent?: string;
  className?: string;
  ariaLabel?: string;
};

const TILT = 5.9;
const TRAVEL_ADJUSTMENT = 0.15;

const ScrollCircleGallery = ({ images, title, accent, className = "", ariaLabel = "Circular image gallery" }: ScrollCircleGalleryProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const step = 360 / images.length;

  useEffect(() => {
    const root = rootRef.current;
    const orbit = root?.querySelector<HTMLElement>("[data-orbit]");
    const cards = root ? [...root.querySelectorAll<HTMLElement>("[data-card]")] : [];
    if (!root || !orbit || !cards.length) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const responsive = gsap.matchMedia();

    const placeCards = () => {
      const radius = (orbit.offsetWidth + cards[0].offsetWidth) / 2;
      cards.forEach((card, index) => {
        card.style.transform = `rotate(${index * step - 90 - TILT}deg) translate(${radius}px) rotate(${90 + TILT}deg)`;
      });
    };

    responsive.add(
      { desktop: "(min-width: 1101px)", mobile: "(max-width: 1100px)" },
      (ctx) => {
        placeCards();
        const travel = -360 + step + TRAVEL_ADJUSTMENT;
        const progress = ctx.conditions?.mobile ? 0.22 : 0.55;
        gsap.fromTo(
          orbit,
          { rotation: 0 },
          {
            rotation: travel * progress,
            ease: "none",
            scrollTrigger: {
              trigger: root,
              start: "top bottom",
              end: "bottom top",
              scrub: reduced ? true : 0.8,
              onRefreshInit: placeCards,
            },
          },
        );
      },
      root,
    );

    return () => {
      responsive.revert();
      cards.forEach((card) => {
        card.style.transform = "";
      });
    };
  }, [images, step]);

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel}
      className={`relative isolate h-[calc(39.583vw_+_7.375rem)] w-full overflow-hidden bg-background pt-[12.5vw] [--card-size:10vw] [--orbit-size:90vw] [--radius:calc((var(--orbit-size)_+_var(--card-size))_/_2)] after:pointer-events-none after:absolute after:bottom-[calc(-20.417vw_+_7.375rem)] after:left-0 after:z-[1] after:h-[49.167vw] after:w-full after:bg-[linear-gradient(to_bottom,transparent_29.56%,var(--background)_58.5%)] after:content-[''] max-[1100px]:h-[calc(min(100vw,24.8063rem)_+_5.875rem)] max-[1100px]:pt-[min(30vw,7.4419rem)] max-[1100px]:[--card-size:min(25vw,6.2016rem)] max-[1100px]:[--orbit-size:min(194.444vw,48.2344rem)] max-[1100px]:after:bottom-[calc(min(25vw,6.2016rem)_+_5.875rem)] max-[1100px]:after:h-[min(27.778vw,6.8906rem)] ${className}`}
    >
      <div
        aria-hidden="true"
        data-orbit
        className="relative mx-auto size-[var(--orbit-size)] will-change-transform max-[1100px]:left-1/2 max-[1100px]:m-0 max-[1100px]:[transform:translateX(-50%)]"
      >
        {images.map((src, i) => (
          <div
            key={`${src}-${i}`}
            data-card
            style={{ "--angle": `${i * step - 90 - TILT}deg` } as CSSProperties}
            className="absolute top-1/2 left-1/2 aspect-square w-[var(--card-size)] overflow-hidden rounded-[0.375rem] bg-card [transform-origin:0_0] [transform:rotate(var(--angle))_translate(var(--radius))_rotate(95.9deg)]"
          >
            <img src={src} alt="" loading="lazy" decoding="async" className="block size-full max-w-full object-cover" />
          </div>
        ))}
      </div>
      <h2 className="absolute top-[calc(26.5vw_+_6.375rem)] left-1/2 z-[2] m-0 w-[45%] -translate-x-1/2 text-center text-[clamp(2rem,4.2vw,3.5rem)] leading-[0.98] tracking-[-0.03em] text-balance max-[1100px]:top-[calc(min(64vw,15.875rem)_+_5.875rem)] max-[1100px]:w-[90%]">
        {title}
        {accent ? (
          <>
            <br />
            <em className="not-italic text-muted-foreground">{accent}</em>
          </>
        ) : null}
      </h2>
    </section>
  );
};

export default ScrollCircleGallery;
