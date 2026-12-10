"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type FocusWordRollProps = {
  label: string;
  items: { word: string; imageSrc: string; imageAlt?: string }[];
  ariaLabel?: string;
  className?: string;
};

const BEND = [258, 228, 201, 141, 81, 41, 0];
const PIN_FOR = 0.1;
const PACE = 1.6;
const LIT_SCALE = 1.08;
const DIM = 0.11;

const bend = (distance: number) => {
  const d = Math.abs(distance);
  const last = BEND.length - 1;
  if (d >= last) return 0;
  const i = Math.floor(d);
  return BEND[i] + (BEND[i + 1] - BEND[i]) * (d - i);
};

const FocusWordRoll = ({ label, items, ariaLabel = "Who it is for", className }: FocusWordRollProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const rowRefs = useRef<(HTMLLIElement | null)[]>([]);
  const jumpRef = useRef<((i: number) => void) | null>(null);
  const imageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [inView, setInView] = useState(false);
  const wordKey = items.map((item) => item.word).join("\n");

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const view = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting && entry.boundingClientRect.bottom >= 0) return;
        setInView(true);
        view.disconnect();
      },
      { rootMargin: "0px 0px 50% 0px" },
    );
    view.observe(section);
    return () => view.disconnect();
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const pin = pinRef.current;
    const rows = rowRefs.current.filter((row): row is HTMLLIElement => !!row);
    if (!section || !pin || !rows.length) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const phone = window.matchMedia("(max-width: 879px)");
    let focus = calm ? rows.length - 1 : 0;

    const place = () => {
      const row = rows[0].offsetHeight;
      const k = (row / 61) * (phone.matches ? 0.55 : 1);
      rows.forEach((li, i) => {
        const d = i - focus;
        const lit = Math.max(0, 1 - Math.abs(d));
        li.style.transform = `translate3d(${bend(d) * k}px, ${d * row}px, 0) scale(${1 + (LIT_SCALE - 1) * lit})`;
        li.style.opacity = String(DIM + (1 - DIM) * lit);
        const image = imageRefs.current[i];
        if (image) {
          image.style.opacity = String(lit);
          image.style.transform = `scale(${1.08 - 0.08 * lit})`;
        }
      });
    };
    place();

    if (calm) {
      window.addEventListener("resize", place);
      return () => window.removeEventListener("resize", place);
    }

    gsap.registerPlugin(ScrollTrigger);
    const ctx = gsap.context(() => {
      const hold = () => Math.max(window.innerHeight * PIN_FOR, (rows.length - 1) * rows[0].offsetHeight * PACE - window.innerHeight * 0.3);
      ScrollTrigger.create({ trigger: pin, start: "center center", end: () => `+=${hold()}`, pin: true, invalidateOnRefresh: true });
      const roll = (self: ScrollTrigger) => {
        focus = self.progress * (rows.length - 1);
        place();
      };
      const st = ScrollTrigger.create({
        trigger: pin,
        start: "center 80%",
        end: () => `+=${window.innerHeight * 0.3 + hold()}`,
        refreshPriority: -1,
        onUpdate: roll,
        onRefresh: roll,
      });
      roll(st);
      jumpRef.current = (i: number) => {
        const top = st.start + (i / Math.max(1, rows.length - 1)) * (st.end - st.start);
        window.scrollTo({ top, behavior: "smooth" });
      };
    }, section);

    return () => ctx.revert();
  }, [wordKey]);

  if (!items.length) return null;

  return (
    <section ref={sectionRef} aria-label={ariaLabel} className={cn("relative w-full overflow-x-clip bg-background py-[5rem] text-foreground lg:py-[7.5vw]", className)}>
      <div ref={pinRef} className="relative px-5 lg:px-[8.4vw]">
        <div className="relative -mb-[calc(min(68svh,130vw)*0.3)] h-[min(68svh,130vw)] lg:-mb-[11.875vw] lg:h-[34.3125vw]">
          <div className="relative z-[2] lg:absolute lg:top-[45%] lg:left-0 lg:-translate-y-1/2">
            <h2
              className={cn(
                "text-balance text-[15px] leading-snug font-medium tracking-[-0.01em] transition-[opacity,transform] duration-[450ms] motion-reduce:transition-none lg:text-[max(20px,1.8vw)]",
                inView ? "translate-y-0 opacity-100" : "translate-y-[1.25vw] opacity-0",
              )}
            >
              {label}
            </h2>
          </div>
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute top-[calc(8.621vw+(100%-8.621vw)*0.45)] right-0 aspect-[4/5] w-[34vw] -translate-y-1/2 overflow-hidden rounded-[var(--radius-image)] transition-opacity duration-500 motion-reduce:transition-none lg:top-[45%] lg:right-0 lg:w-[24vw]",
              inView ? "opacity-100" : "opacity-0",
            )}
          >
            {items.map(({ imageSrc, imageAlt }, i) => (
              <div
                key={imageSrc}
                ref={(el) => {
                  imageRefs.current[i] = el;
                }}
                className="absolute inset-0 opacity-0 will-change-transform"
              >
                <img src={imageSrc} alt={imageAlt ?? ""} loading="lazy" decoding="async" draggable={false} className="size-full object-cover" />
              </div>
            ))}
          </div>
          <ul
            className={cn(
              "absolute inset-x-0 top-[8.621vw] bottom-0 m-0 list-none p-0 transition-opacity duration-500 [mask-image:linear-gradient(transparent,#000_12%,#000_88%,transparent)] motion-reduce:transition-none lg:top-0",
              inView ? "opacity-100" : "opacity-0",
            )}
          >
            {items.map(({ word }, i) => (
              <li
                key={`${word}-${i}`}
                ref={(el) => {
                  rowRefs.current[i] = el;
                }}
                className="absolute top-[45%] left-0 -mt-[3.784vw] h-[7.568vw] origin-[0_50%] text-[5.517vw] leading-[7.568vw] tracking-[-0.01em] whitespace-nowrap will-change-transform lg:-mt-[1.90625vw] lg:h-[3.8125vw] lg:text-[3vw] lg:leading-[3.8125vw]"
              >
                <button type="button" onClick={() => jumpRef.current?.(i)} className="inline-block cursor-pointer">
                  {word}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
};

export default FocusWordRoll;
