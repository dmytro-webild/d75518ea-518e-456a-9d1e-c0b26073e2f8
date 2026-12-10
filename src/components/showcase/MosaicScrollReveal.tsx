"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type MosaicImage = { src: string; alt: string };

type MosaicScrollRevealProps = {
  images: MosaicImage[];
  lines: [string, string];
  ariaLabel?: string;
  className?: string;
};

const MosaicScrollReveal = ({ images, lines, ariaLabel = "Photo collage", className }: MosaicScrollRevealProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const cameraRef = useRef<HTMLDivElement>(null);
  const collageRef = useRef<HTMLDivElement>(null);
  const featuredRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const camera = cameraRef.current;
    const collage = collageRef.current;
    const featured = featuredRef.current;
    const headline = headlineRef.current;
    if (!root || !camera || !collage || !featured || !headline) return;
    const sweepLines = [...headline.querySelectorAll<HTMLElement>("[data-line]")];

    const context = gsap.context(() => {
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: root,
          start: "top top",
          end: () => `+=${root.clientHeight - camera.clientHeight}`,
          scrub: true,
          invalidateOnRefresh: true,
        },
      });
      timeline.fromTo(collage, { "--mosaic-scale": 1 }, { "--mosaic-scale": 0.5, duration: 0.752, ease: "none" }, 0);
      timeline.fromTo(
        sweepLines,
        {
          backgroundPosition: "100% 0%",
          filter: () => `blur(${getComputedStyle(root).getPropertyValue("--mosaic-sweep-blur").trim()})`,
        },
        { backgroundPosition: "0% 0%", filter: "blur(0px)", duration: 0.32, stagger: 0.1, ease: "none" },
        0.18,
      );
      timeline.fromTo(featured, { "--mosaic-shade": 0 }, { "--mosaic-shade": 0.3, duration: 0.26, ease: "none" }, 0.18);
    }, root);

    return () => context.revert();
  }, []);

  const [pool, loungers, bay, featuredImage, garden, bedroom, ocean] = images;

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel}
      className={cn(
        "relative m-0 h-[400svh] bg-background p-0 [--mosaic-gap:0.25rem] [--mosaic-headline-color:#f4f6ff] [--mosaic-radius:0.1875rem] [--mosaic-sweep-blur:3px] [--mosaic-sweep-color-1:#dfe6ff] [--mosaic-sweep-color-2:#bcc8ff] [--mosaic-sweep-color-3:#9eaaff] [--mosaic-sweep-color-4:#8d7bff] [--mosaic-sweep-color-5:#7a5fe0] min-[880px]:[--mosaic-gap:0.75rem]",
        className,
      )}
    >
      <div ref={cameraRef} className="sticky top-0 flex h-svh items-center justify-center overflow-clip [container-type:inline-size]">
        <div
          ref={collageRef}
          className="absolute bottom-1/2 flex w-full grow flex-col gap-[var(--mosaic-gap)] [--mosaic-scale:1] [transform:translateY(50%)_scale(calc(1_+_(1_-_var(--mosaic-scale))_*_0.4))] min-[880px]:[transform:translateY(50%)]"
        >
          <div className="flex h-[calc(25svh-var(--mosaic-gap))] items-stretch justify-center gap-[var(--mosaic-gap)]">
            <div className="relative w-full overflow-clip rounded-[var(--mosaic-radius)] bg-card">
              <img src={pool.src} alt={pool.alt} loading="lazy" decoding="async" className="absolute inset-0 block size-full max-w-full object-cover" />
            </div>
            <div className="relative w-full overflow-clip rounded-[var(--mosaic-radius)] bg-card">
              <img src={loungers.src} alt={loungers.alt} loading="lazy" decoding="async" className="absolute inset-0 block size-full max-w-full object-cover" />
            </div>
          </div>
          <div className="flex items-stretch justify-center gap-[var(--mosaic-gap)]">
            <div className="relative w-full overflow-clip rounded-[var(--mosaic-radius)] bg-card">
              <img
                src={bay.src}
                alt={bay.alt}
                loading="lazy"
                decoding="async"
                className="absolute inset-y-0 left-1/2 right-auto block h-full w-[calc((50cqw-var(--mosaic-gap)*2)*var(--mosaic-scale))] max-w-none object-cover [transform:translateX(-50%)]"
              />
            </div>
            <div
              ref={featuredRef}
              className="relative h-[calc(100svh*var(--mosaic-scale))] w-[calc(100%*var(--mosaic-scale))] flex-none overflow-clip rounded-[var(--mosaic-radius)] bg-card after:pointer-events-none after:absolute after:inset-0 after:bg-black after:opacity-[var(--mosaic-shade,0)] after:content-['']"
            >
              <img src={featuredImage.src} alt={featuredImage.alt} loading="eager" decoding="async" className="absolute inset-0 block size-full max-w-full object-cover" />
            </div>
            <div className="relative w-full overflow-clip rounded-[var(--mosaic-radius)] bg-card">
              <img
                src={garden.src}
                alt={garden.alt}
                loading="lazy"
                decoding="async"
                className="absolute inset-y-0 left-1/2 right-auto block h-full w-[calc((50cqw-var(--mosaic-gap)*2)*var(--mosaic-scale))] max-w-none object-cover [transform:translateX(-50%)]"
              />
            </div>
          </div>
          <div className="flex h-[calc(25svh-var(--mosaic-gap))] items-stretch justify-center gap-[var(--mosaic-gap)]">
            <div className="relative w-full overflow-clip rounded-[var(--mosaic-radius)] bg-card">
              <img src={bedroom.src} alt={bedroom.alt} loading="lazy" decoding="async" className="absolute inset-0 block size-full max-w-full object-cover" />
            </div>
            <div className="relative w-full overflow-clip rounded-[var(--mosaic-radius)] bg-card">
              <img src={ocean.src} alt={ocean.alt} loading="lazy" decoding="async" className="absolute inset-0 block size-full max-w-full object-cover" />
            </div>
          </div>
        </div>
        <div
          ref={headlineRef}
          role="heading"
          aria-level={2}
          className="pointer-events-none relative z-[1] m-0 w-[calc(100%-2rem)] p-0 text-center font-heading text-[clamp(2rem,4.2vw,3.5rem)] leading-[0.98] tracking-[-0.03em] text-[var(--mosaic-headline-color)]"
        >
          {lines.map((line) => (
            <p
              key={line}
              data-line
              className="m-0 mx-auto block w-fit whitespace-nowrap text-transparent [-webkit-background-clip:text] [-webkit-text-fill-color:transparent] [background-clip:text] [background-image:linear-gradient(90deg,var(--mosaic-headline-color)_0%,var(--mosaic-headline-color)_33.33%,var(--mosaic-sweep-color-1)_40%,var(--mosaic-sweep-color-2)_45%,var(--mosaic-sweep-color-3)_50%,var(--mosaic-sweep-color-4)_55%,var(--mosaic-sweep-color-5)_60%,transparent_66.67%,transparent_100%)] [background-position:100%_0%] [background-size:300%_100%] [filter:blur(var(--mosaic-sweep-blur))]"
            >
              {line}
            </p>
          ))}
        </div>
      </div>
    </section>
  );
};

export default MosaicScrollReveal;
