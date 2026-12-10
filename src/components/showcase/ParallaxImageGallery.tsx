"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

type ParallaxImageItem = { imageSrc: string; imageAlt?: string; caption?: string };

type ParallaxImageGalleryProps = {
  items: ParallaxImageItem[];
  travel?: number;
  ariaLabel?: string;
  className?: string;
};

const ParallaxImageGallery = ({ items, travel = 19, ariaLabel = "Photo gallery", className = "" }: ParallaxImageGalleryProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const context = gsap.context(() => {
      root.querySelectorAll<HTMLElement>("[data-parallax-image]").forEach((frame) => {
        const image = frame.querySelector(":scope > img");
        if (!image) return;
        gsap.fromTo(
          image,
          { yPercent: 0, scale: 1 + travel / 100, transformOrigin: "center bottom" },
          { yPercent: travel, ease: "none", scrollTrigger: { trigger: frame, start: "top bottom", end: "bottom top", scrub: true } },
        );
      });
    }, root);
    return () => context.revert();
  }, [items, travel]);

  return (
    <section ref={rootRef} aria-label={ariaLabel} className={`w-full bg-background px-[1.25rem] py-[6rem] text-foreground min-[880px]:px-[3rem] ${className}`}>
      <div className="mx-auto grid w-full max-w-[84rem] grid-cols-12 gap-x-[1.5rem] gap-y-[5rem] min-[880px]:gap-y-[8rem]">
        {items.map((item, i) => (
          <figure
            key={`${item.imageSrc}-${i}`}
            className={`col-span-12 m-0 ${["min-[880px]:col-span-7 min-[880px]:col-start-1", "min-[880px]:col-span-4 min-[880px]:col-start-9", "min-[880px]:col-span-5 min-[880px]:col-start-3", "min-[880px]:col-span-6 min-[880px]:col-start-7", "min-[880px]:col-span-8 min-[880px]:col-start-1"][i % 5]}`}
          >
            <div
              data-parallax-image
              className={`relative w-full overflow-hidden rounded-[0.75rem] bg-card ${["aspect-[4/3]", "aspect-[3/4]", "aspect-square", "aspect-[4/3]", "aspect-[16/9]"][i % 5]}`}
            >
              <img src={item.imageSrc} alt={item.imageAlt ?? ""} loading="eager" decoding="async" className="absolute inset-0 h-full w-full max-w-none origin-bottom object-cover" />
            </div>
            {item.caption ? <figcaption className="mt-[0.9rem] text-[0.95rem] text-muted-foreground">{item.caption}</figcaption> : null}
          </figure>
        ))}
      </div>
    </section>
  );
};

export default ParallaxImageGallery;
