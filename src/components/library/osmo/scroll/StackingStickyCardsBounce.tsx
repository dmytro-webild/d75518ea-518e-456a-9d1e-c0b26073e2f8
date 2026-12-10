"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type BounceImage = string | { imageSrc: string; imageAlt?: string };

interface StackingStickyCardsBounceProps {
  images?: BounceImage[];
  rotate?: number[];
  x?: string[];
  y?: string[];
  className?: string;
  cardClassName?: string;
  captions?: { title: string; description?: string; tag?: string }[];
}

const DEFAULT_IMAGES = [3184465, 1640777, 2079249].map(
  (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1200`,
);

const DEFAULT_ROTATE = [-5, 2, 6];
const DEFAULT_X = ["-13.75em", "0em", "13em"];
const DEFAULT_Y = ["2.125em", "0em", "4.5em"];
const COMPACT_ROTATE = [-3, 4, -4];
const ZERO = ["0em"];

const StackingStickyCardsBounce = ({ images = DEFAULT_IMAGES, rotate = DEFAULT_ROTATE, x = DEFAULT_X, y = DEFAULT_Y, className, cardClassName, captions }: StackingStickyCardsBounceProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const list = images.map((image) => (typeof image === "string" ? { imageSrc: image } : image));

  useGSAP(
    () => {
      const stack = listRef.current;
      if (!stack) return;
      const mm = gsap.matchMedia();
      mm.add({ wide: "(min-width: 992px)", reduce: "(prefers-reduced-motion: reduce)" }, (ctx) => {
        const c = ctx.conditions ?? {};
        if (c.reduce) return;
        const cards = Array.from(stack.children) as HTMLElement[];
        if (!cards.length) return;
        const stickyTop = parseFloat(getComputedStyle(cards[0]).top) || 0;
        const angles = c.wide && rotate.length ? rotate : COMPACT_ROTATE;
        const xs = c.wide && x.length ? x : ZERO;
        const ys = c.wide && y.length ? y : ZERO;

        const pulse = (target: HTMLElement) => {
          const width = target.offsetWidth;
          const height = target.offsetHeight;
          const stretch = 1.5 * parseFloat(getComputedStyle(target).fontSize);
          gsap
            .timeline({ overwrite: false })
            .to(target, { scaleX: (width + stretch) / width, scaleY: (height - stretch * 0.33) / height, duration: 0.12, ease: "power2.out" })
            .to(target, { scaleX: 1, scaleY: 1, duration: 1.1, ease: "elastic.out(1, 0.35)" });
        };

        cards.forEach((card, i) => {
          const target = card.firstElementChild as HTMLElement | null;
          if (!target) return;
          gsap.set(target, { rotate: 0, x: 0, y: 0, scale: 1, zIndex: cards.length - i });
          gsap.to(target, {
            rotate: angles[i % angles.length],
            x: xs[i % xs.length],
            y: ys[i % ys.length],
            ease: "power1.in",
            scrollTrigger: { trigger: card, start: "top 75%", end: `top-=${stickyTop} top`, scrub: 0.4 },
          });
          ScrollTrigger.create({ trigger: card, start: `top-=${stickyTop} top`, onEnter: () => pulse(target) });
        });
        ScrollTrigger.refresh();
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [list.length, rotate, x, y] },
  );

  return (
    <div ref={ref} className={cn("w-full px-4 py-[15svh] md:px-8", className)}>
      <div ref={listRef} className="flex w-full flex-col items-center justify-center gap-[5em]">
        {list.map((image, i) => (
          <div key={i} className="sticky top-[5em] w-full max-w-[22em] flex-none">
            <div className={cn("relative aspect-[2/3] w-full overflow-hidden rounded-[2em] bg-card will-change-transform", cardClassName)}>
              <img src={image.imageSrc} alt={image.imageAlt ?? ""} loading="lazy" decoding="async" draggable={false} className="h-full w-full object-cover" />
              {captions?.[i] && (
                <div className="card absolute inset-x-3 bottom-3 flex flex-col gap-1.5 rounded p-4">
                  {captions[i].tag && <p className="text-sm text-foreground/60">{captions[i].tag}</p>}
                  <h3 className="text-xl font-semibold leading-tight">{captions[i].title}</h3>
                  {captions[i].description && <p className="text-sm leading-snug text-foreground/75">{captions[i].description}</p>}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default StackingStickyCardsBounce;
