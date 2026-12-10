"use client";

import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, SplitText, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type PhotoRingTile = { imageSrc: string; imageAlt?: string };

export type PhotoRingQuestionProps = {
  title: string;
  tiles: PhotoRingTile[];
  className?: string;
  ariaLabel?: string;
};

const PHOTO_SIZES = [
  { width: 24, aspect: "1 / 1" },
  { width: 21, aspect: "1 / 1" },
  { width: 23, aspect: "1 / 1" },
  { width: 20, aspect: "1 / 1" },
  { width: 22, aspect: "1 / 1" },
];
const START_ANGLE = Math.PI * 0.6;

const ringAngles = (count: number) => {
  const step = (Math.PI * 2) / count;
  const seeded = (n: number) => {
    const v = Math.sin((n + 5) * 12.9898) * 43758.5453;
    return v - Math.floor(v);
  };
  const angles = Array.from({ length: count }, (_, i) => {
    const even = i * step;
    return even + (seeded(i) * Math.PI * 2 - even) * 0.05;
  }).sort((a, b) => a - b);
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < count - 1; i++) {
      const gap = angles[i + 1] - angles[i];
      if (gap < 0.2) {
        const push = (0.2 - gap) / 2;
        angles[i] -= push;
        angles[i + 1] += push;
      }
    }
  }
  return angles.map((a) => a + START_ANGLE);
};

const PhotoRingQuestion = ({ title, tiles, className, ariaLabel }: PhotoRingQuestionProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const chapterRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const count = tiles.length;

  useGSAP(
    () => {
      const root = rootRef.current;
      const chapter = chapterRef.current;
      const stage = stageRef.current;
      const ring = ringRef.current;
      if (!root || !chapter || !stage || !ring) return;

      const mm = gsap.matchMedia();
      mm.add({ reduce: "(prefers-reduced-motion: reduce)", motion: "(prefers-reduced-motion: no-preference)" }, (ctx) => {
        const { reduce } = ctx.conditions as { reduce: boolean };
        const items = gsap.utils.toArray<HTMLElement>("[data-ring-tile]", ring);
        const angles = ringAngles(items.length);
        const spin = 0.5 * items.length + 1;
        const place = (el: HTMLElement, angle: number, reach = 1) => {
          const w = ring.offsetWidth;
          const h = ring.offsetHeight;
          const r = 0.42 * Math.min(w, h) * reach;
          return { x: w / 2 + Math.cos(angle) * r - el.offsetWidth / 2, y: h / 2 + Math.sin(angle) * r - el.offsetHeight / 2 };
        };

        const ringTl = gsap.timeline({
          scrollTrigger: { trigger: chapter, start: "center center", end: "+=180%", pin: stage, scrub: 0.1, invalidateOnRefresh: true },
        });
        items.forEach((el, i) => {
          const angle = angles[i];
          const from = reduce ? angle : angle - 0.3;
          ringTl.set(el, { x: () => place(el, from).x, y: () => place(el, from).y, scale: reduce ? 1 : 0, opacity: 0, rotation: 0, zIndex: items.length - i }, 0);
          ringTl.to(el, { x: () => place(el, angle).x, y: () => place(el, angle).y, scale: 1, opacity: 1, duration: 1, ease: "none" }, 0.5 * i);
          if (!reduce) ringTl.to(el, { rotation: -180, duration: spin, ease: "power1.out" }, 0);
        });
        if (reduce) ringTl.to({}, { duration: spin }, 0);
        else ringTl.to(ring, { rotation: 180, duration: spin, ease: "none" }, 0);
        items.forEach((el, i) => {
          const reach = reduce ? 1 : 2;
          ringTl.to(
            el,
            { x: () => place(el, angles[i], reach).x, y: () => place(el, angles[i], reach).y, scale: reduce ? 1 : 1.4, opacity: 0, duration: 2, ease: "none" },
            spin,
          );
        });

        const splits: SplitText[] = [];
        const split = (sel: string, type: "lines" | "words" | "chars", mask = false) =>
          gsap.utils.toArray<HTMLElement>(sel, root).flatMap((el) => {
            const s = SplitText.create(el, mask ? { type, mask: type } : { type });
            splits.push(s);
            return (type === "lines" ? s.lines : type === "words" ? s.words : s.chars) as HTMLElement[];
          });
        const words = split("[data-heading]", "words", true);
        gsap.set(words, { opacity: 0 });

        const enterHeading = () => {
          gsap.killTweensOf(words);
          if (reduce) {
            gsap.to(words, { opacity: 1, duration: 0.6, overwrite: true });
            return;
          }
          gsap.fromTo(
            words,
            { yPercent: 100, opacity: 0, rotation: 5, transformOrigin: "0% 100%" },
            { yPercent: 0, opacity: 1, rotation: 0, stagger: 0.025, duration: 0.75, ease: "back.out" },
          );
        };
        ScrollTrigger.create({
          trigger: chapter,
          start: "top 40%",
          onEnter: enterHeading,
          onLeaveBack: () => gsap.set(words, { opacity: 0 }),
        });

        return () => {
          splits.forEach((s) => s.revert());
        };
      });
    },
    { scope: rootRef, dependencies: [count] },
  );

  if (count === 0) return null;

  return (
    <section ref={rootRef} aria-label={ariaLabel ?? "Photo ring"} className={cn("relative w-full overflow-x-clip bg-background text-foreground", className)}>
      <div ref={chapterRef}>
        <div ref={stageRef} className="relative grid min-h-svh grid-cols-[minmax(0,1fr)] place-items-center">
          <div className="col-start-1 row-start-1 w-full px-5 text-center">
            <h2 data-heading className="font-heading mx-auto max-w-[10em] text-balance text-[clamp(2.25rem,9vw,2.75rem)] leading-[1.08] tracking-[-0.03em] min-[880px]:text-[clamp(2.75rem,3.4vw,3.5rem)]">
              {title}
            </h2>
          </div>
          <div ref={ringRef} className="pointer-events-none relative col-start-1 row-start-1 aspect-square h-[min(90vh,130vw)]">
            {tiles.map((tile, i) => {
              const size = PHOTO_SIZES[i % PHOTO_SIZES.length];
              return (
                <div
                  key={`${tile.imageSrc}-${i}`}
                  data-ring-tile
                  className="absolute left-0 top-0 max-h-[34%] overflow-hidden opacity-0"
                  style={{ width: `${size.width}%`, aspectRatio: size.aspect }}
                >
                  <img src={tile.imageSrc} alt={tile.imageAlt ?? ""} loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default PhotoRingQuestion;
