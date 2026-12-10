"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(SplitText, CustomEase);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface CrispImage {
  src: string;
  alt: string;
}

interface CrispLoaderHeroProps {
  title?: string;
  description?: string;
  brand?: string;
  images?: (CrispImage | string)[];
  className?: string;
}

const defaultImages: CrispImage[] = [1179863, 10499488, 3184465, 1640777, 2079249].map((id, i) => ({
  src: `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=1200`,
  alt: `Slide ${i + 1}`,
}));

const CrispLoaderHero = ({ title = "We just love pixels", description = "Crisp Loading Animation", brand = "Studio", images: imagesProp = defaultImages, className }: CrispLoaderHeroProps) => {
  const images = imagesProp.map((image, i) => (typeof image === "string" ? { src: image, alt: `Slide ${i + 1}` } : image));
  const ref = useRef<HTMLElement>(null);
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState(0);
  const nav = useRef({ current: 0, animating: false });
  const n = images.length;
  const center = Math.min(2, n - 1);
  const loaderOrder = images.map((_, i) => images[(i - center + n) % n]);

  const { contextSafe } = useGSAP(
    () => {
      const root = ref.current;
      const h1 = h1Ref.current;
      if (!root || !h1) return;
      CustomEase.create("slideshow-wipe", "0.625, 0.05, 0, 1");
      const slides = root.querySelectorAll("[data-slide]");
      slides.forEach((s, i) => gsap.set(s, { opacity: i === 0 ? 1 : 0, pointerEvents: i === 0 ? "auto" : "none" }));
      const mm = gsap.matchMedia();
      mm.add({ motion: "(prefers-reduced-motion: no-preference)", reduce: "(prefers-reduced-motion: reduce)" }, (ctx) => {
        const { reduce } = ctx.conditions as { reduce: boolean };
        if (reduce) {
          gsap.set(root, { visibility: "visible" });
          setLoading(false);
          return;
        }
        const html = document.documentElement;
        const prevOverflow = html.style.overflow;
        html.style.overflow = "hidden";
        const release = () => {
          html.style.overflow = prevOverflow;
        };
        const split = SplitText.create(h1, { type: "words", mask: "words" });
        gsap.set(split.masks, { margin: "-0.1em -0.05em", padding: "0.1em 0.05em" });
        gsap.set(split.words, { yPercent: 110 });
        const revealImages = root.querySelectorAll("[data-loader-group] > *");
        const scaleUp = root.querySelectorAll("[data-loader-media]");
        const scaleDown = root.querySelectorAll("[data-scale-down]");
        const radius = root.querySelector<HTMLElement>("[data-radius]");
        const small = root.querySelectorAll("[data-small]");
        const thumbs = root.querySelectorAll("[data-thumb]");
        const tl = gsap.timeline({ defaults: { ease: "expo.inOut" }, onStart: () => gsap.set(root, { visibility: "visible" }) });
        tl.fromTo(revealImages, { xPercent: 500 }, { xPercent: -500, duration: 2.5, stagger: 0.05 })
          .to(
            scaleDown,
            {
              scale: 0.5,
              duration: 2,
              stagger: { each: 0.05, from: "edges", ease: "none" },
              onComplete: () => {
                if (radius) radius.style.borderRadius = "0";
              },
            },
            "-=0.1",
          )
          .fromTo(scaleUp, { width: "10em", height: "10em" }, { width: "100vw", height: "100dvh", duration: 2 }, "< 0.5")
          .from(thumbs, { yPercent: 150, stagger: 0.05, ease: "expo.out", duration: 1 }, "-=0.9")
          .to(split.words, { yPercent: 0, stagger: 0.075, ease: "expo.out", duration: 1 }, "< 0.1")
          .from(small, { opacity: 0, ease: "power1.inOut", duration: 0.2 }, "< 0.15")
          .call(
            () => {
              release();
              setLoading(false);
            },
            undefined,
            "+=0.45",
          );
        return () => {
          release();
          split.revert();
        };
      });
      return () => mm.revert();
    },
    { scope: ref },
  );

  const go = (target: number) => contextSafe(() => {
    const root = ref.current;
    const s = nav.current;
    if (!root || target === s.current || s.animating) return;
    const direction = target > s.current ? 1 : -1;
    const slides = root.querySelectorAll<HTMLElement>("[data-slide]");
    const prev = slides[s.current];
    const next = slides[target];
    const prevInner = prev.firstElementChild;
    const nextInner = next.firstElementChild;
    const duration = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1.5;
    s.animating = true;
    s.current = target;
    setActive(target);
    gsap
      .timeline({
        defaults: { duration, ease: "slideshow-wipe" },
        onStart: () => gsap.set(next, { opacity: 1, pointerEvents: "auto" }),
        onComplete: () => {
          gsap.set(prev, { opacity: 0, pointerEvents: "none" });
          s.animating = false;
        },
      })
      .to(prev, { xPercent: -direction * 100 }, 0)
      .to(prevInner, { xPercent: direction * 75 }, 0)
      .fromTo(next, { xPercent: direction * 100 }, { xPercent: 0 }, 0)
      .fromTo(nextInner, { xPercent: -direction * 75 }, { xPercent: 0 }, 0);
  })();

  return (
    <section ref={ref} style={{ visibility: "hidden" }} className={cn("relative flex items-center justify-center overflow-hidden bg-background", className)}>
      <div className={cn("absolute flex size-full items-end justify-center rounded-[0.5em]", loading && "hidden")}>
        <div className="grid size-full grid-cols-[100%] grid-rows-[100%] place-items-center overflow-hidden">
          {images.map((img, i) => (
            <div key={i} data-slide className={cn("relative col-span-full row-span-full grid size-full place-items-center overflow-hidden will-change-transform", i === 0 ? "opacity-100" : "pointer-events-none opacity-0")}>
              <img src={img.src} alt={img.alt} draggable={false} className="absolute size-full object-cover will-change-transform" />
            </div>
          ))}
        </div>
      </div>

      <div aria-hidden="true" className={cn("absolute inset-0 flex items-center justify-center overflow-hidden text-[1vw]", !loading && "hidden")}>
        <div className="relative flex items-center justify-center">
          <div className="relative overflow-hidden">
            <div data-loader-group className="absolute flex items-center justify-center rounded-[0.5em]">
              {loaderOrder.map((img, i) => (
                <div key={i} className="relative px-[1em]">
                  <div data-loader-media className="relative flex size-[10em] items-center justify-center rounded-[0.5em]">
                    <img src={img.src} alt="" loading="eager" className="absolute size-full rounded-[inherit] object-cover" />
                  </div>
                </div>
              ))}
            </div>
            <div data-loader-group className="relative left-full flex items-center justify-center rounded-[0.5em]">
              {loaderOrder.map((img, i) => (
                <div key={i} className="relative px-[1em]">
                  <div
                    data-loader-media
                    data-radius={i === center ? "" : undefined}
                    className={cn("relative flex size-[10em] items-center justify-center rounded-[0.5em]", i === center && "will-change-transform [transition:border-radius_0.5s_cubic-bezier(1,0,0,1)]")}
                  >
                    <img src={img.src} alt="" loading="eager" data-scale-down={i === center ? undefined : ""} className={cn("absolute size-full rounded-[inherit] object-cover", i !== center && "will-change-transform")} />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="pointer-events-none absolute top-[-1px] left-[-1px] h-[calc(100%+2px)] w-[5em] bg-gradient-to-r from-background from-20% to-transparent" />
          <div className="pointer-events-none absolute top-[-1px] right-[-1px] h-[calc(100%+2px)] w-[5em] -scale-x-100 bg-gradient-to-r from-background from-20% to-transparent" />
        </div>
      </div>

      <div className="relative flex min-h-dvh w-full flex-col items-center justify-center p-[1.5em] text-background md:p-[2.5em]">
        <div data-small className="flex w-full items-center justify-between">
          <p className="m-0 w-[8em] text-[1.25em] font-medium">{brand}</p>
          <div aria-hidden="true" className="flex size-[2em] flex-col items-center justify-center gap-[0.375em]">
            <div className="h-[0.125em] w-[1.875em] bg-current" />
            <div className="h-[0.125em] w-[1.875em] bg-current" />
            <div className="h-[0.125em] w-[1.875em] bg-current" />
          </div>
        </div>
        <div className="absolute left-0 w-full p-[1.5em]">
          <h1 ref={h1Ref} className="m-0 mb-[0.125em] text-center text-[calc(5vw+5dvh)] leading-[0.95] font-normal tracking-[-0.04em]">
            {title}
          </h1>
        </div>
        <div className="mt-auto flex flex-col items-center gap-[2em]">
          <div className="group/nav relative flex gap-[0.5em] overflow-hidden p-[1em]">
            {images.map((img, i) => (
              <button
                key={i}
                type="button"
                data-thumb
                aria-label={img.alt}
                aria-current={active === i}
                onClick={() => go(i)}
                className={cn(
                  "relative size-[3.5em] cursor-pointer rounded-[0.25em] border border-transparent [transition:border-color_0.75s_cubic-bezier(0.625,0.05,0,1)]",
                  active === i && "border-background",
                )}
              >
                <img
                  src={img.src}
                  alt=""
                  loading="eager"
                  className="absolute inset-0 size-full rounded-[inherit] object-cover [transform:scale(1)_rotate(0.001deg)] [transition:transform_0.75s_cubic-bezier(0.625,0.05,0,1)] group-has-[button:hover]/nav:[transform:scale(0.825)_rotate(0.001deg)] group-has-[button:hover]/nav:hover:[transform:scale(1)_rotate(0.001deg)]"
                />
              </button>
            ))}
          </div>
          <p data-small className="m-0 text-center text-[1.125em]">
            {description}
          </p>
        </div>
      </div>
    </section>
  );
};

export default CrispLoaderHero;
