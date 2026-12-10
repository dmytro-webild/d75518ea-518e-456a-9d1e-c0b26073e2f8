"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { useFitWidth } from "@/components/kit/useFitWidth";

gsap.registerPlugin(ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Photo = { imageSrc: string; imageAlt?: string };

type WordmarkPhotoHeroProps = {
  name: string;
  photos: [Photo, Photo, Photo];
  ariaLabel?: string;
  className?: string;
};

const TILT = [0, -8, 7];

const BOB = [
  { y: [14, 8], roll: 1.6, duration: 2.2, delay: 0 },
  { y: [22, 12], roll: -1.4, duration: 3.1, delay: 0.4 },
  { y: [18, 10], roll: 1.2, duration: 2.6, delay: 0.9 },
];

const SCROLL = [
  { x: [0, 0], y: [-18, -12], rx: -45, ry: 0 },
  { x: [-8, -4], y: [-28, -18], rx: -45, ry: 95 },
  { x: [10, 5], y: [-22, -14], rx: -35, ry: -65 },
];

const WordmarkPhotoHero = ({
  name,
  photos,
  ariaLabel,
  className,
}: WordmarkPhotoHeroProps) => {
  const root = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const row = useRef<HTMLDivElement>(null);
  useFitWidth(box, row, name, true, 1);

  useGSAP(
    () => {
      const el = root.current;
      if (!el) return;
      const q = gsap.utils.selector(el);
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const desktop = window.matchMedia("(min-width: 880px)").matches;
      const d = desktop ? 0 : 1;

      gsap.set(q("[data-cover]"), { display: "none" });

      if (reduce) return;

      const persp = desktop ? 1400 : 800;
      const flies = q("[data-fly]");
      const bobs = q("[data-bob]");
      const scrolls = q("[data-scroll]");
      gsap.set([...flies, ...bobs, ...scrolls], { transformPerspective: persp, transformOrigin: "50% 50%", force3D: true });
      flies.forEach((fly, i) => gsap.set(fly, { rotation: TILT[i] }));

      const bobTweens = bobs.map((bob, i) => {
        const b = BOB[i];
        return gsap.to(bob, {
          y: b.y[d],
          rotation: b.roll,
          duration: b.duration,
          delay: b.delay,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        });
      });

      const io = new IntersectionObserver(
        ([entry]) => {
          const on = entry.isIntersecting;
          bobTweens.forEach((t) => (on ? t.resume() : t.pause()));
        },
        { rootMargin: "200px 0px" },
      );
      io.observe(el);

      const st = { trigger: el, start: "top top", end: "bottom top" };
      gsap.to(q("[data-stage]"), { y: () => window.innerHeight * 0.3, ease: "none", scrollTrigger: { ...st, scrub: true } });
      scrolls.forEach((node, i) => {
        const s = SCROLL[i];
        gsap.to(node, {
          x: () => (window.innerWidth * s.x[d]) / 100,
          y: () => (window.innerWidth * s.y[d]) / 100,
          rotationX: s.rx,
          rotationY: s.ry,
          ease: "none",
          scrollTrigger: { ...st, scrub: 0.3 },
        });
      });

      return () => {
        io.disconnect();
        bobTweens.forEach((t) => t.kill());
      };
    },
    { scope: root },
  );

  const [center, left, right] = photos;

  return (
    <section ref={root} aria-label={ariaLabel ?? name} className={cn("relative z-10 h-svh min-h-[560px] w-full overflow-x-clip bg-background text-foreground", className)}>
      <div data-stage className="absolute inset-0">
        <h1 aria-label={name} className="absolute inset-x-[3vw] top-[26%] z-0 -translate-y-[30%] whitespace-nowrap text-center">
          <div ref={box} data-clip aria-hidden="true" className="-mx-[0.08em] -my-[0.2em] overflow-hidden px-[0.08em] py-[0.2em] text-[22vw] font-semibold leading-none tracking-[-0.015em] lg:text-[20vw]">
            <div ref={row} className="inline-block pr-[0.015em]">
              {Array.from(name).map((ch, i) => (
                <div key={i} data-char className="inline-block will-change-transform">{ch === " " ? " " : ch}</div>
              ))}
            </div>
          </div>
        </h1>

        <div className="absolute left-1/2 top-[calc(28%+18vw)] z-10 -translate-x-1/2 [perspective:1600px] lg:top-[calc(28%+10vw)]">
          <div data-scroll className="[transform-style:preserve-3d]">
            <div data-fly className="[transform-style:preserve-3d]">
              <div data-bob className="[transform-style:preserve-3d]">
                <div className="h-[48vw] w-[72vw] overflow-hidden rounded-[1vw] shadow-[0_4vw_3vw_rgba(0,0,0,0.2),0_8.8vw_7.2vw_rgba(0,0,0,0.11)] lg:h-[25vw] lg:w-[38vw] lg:rounded-[0.5vw]">
                  <img src={center.imageSrc} alt={center.imageAlt ?? ""} fetchPriority="high" draggable={false} decoding="async" className="size-full object-cover" />
                </div>
              </div>
            </div>
          </div>
          <div className="absolute -left-[15%] top-1/2 h-[15vw] w-[23vw] -translate-y-1/2 [transform-style:preserve-3d] lg:-left-1/3 lg:h-[9vw] lg:w-[14vw] lg:-translate-x-1/3">
            <div data-scroll className="size-full [transform-style:preserve-3d]">
              <div data-fly className="size-full [transform-style:preserve-3d]">
                <div data-bob className="size-full [transform-style:preserve-3d]">
                  <div className="size-full overflow-hidden rounded-[0.4vw] shadow-[0_2vw_1.75vw_rgba(0,0,0,0.2),0_4.4vw_4.2vw_rgba(0,0,0,0.11)] lg:rounded-[0.2vw]">
                    <img src={left.imageSrc} alt={left.imageAlt ?? ""} draggable={false} decoding="async" className="size-full object-cover" />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="absolute right-[-14%] top-4/5 h-[16vw] w-[24vw] -translate-y-4/5 [transform-style:preserve-3d] lg:right-[-25%] lg:h-[10vw] lg:w-[15vw] lg:translate-x-[25%]">
            <div data-scroll className="size-full [transform-style:preserve-3d]">
              <div data-fly className="size-full [transform-style:preserve-3d]">
                <div data-bob className="size-full [transform-style:preserve-3d]">
                  <div className="size-full overflow-hidden rounded-[0.4vw] shadow-[0_2vw_1.75vw_rgba(0,0,0,0.2),0_4.4vw_4.2vw_rgba(0,0,0,0.11)] lg:rounded-[0.2vw]">
                    <img src={right.imageSrc} alt={right.imageAlt ?? ""} draggable={false} decoding="async" className="size-full object-cover" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>

      <div data-cover className="absolute inset-0 z-50 bg-background" />
    </section>
  );
};

export default WordmarkPhotoHero;
