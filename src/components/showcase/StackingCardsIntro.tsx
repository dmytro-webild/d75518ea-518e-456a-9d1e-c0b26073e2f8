"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Tone = "card" | "secondary" | "accent" | "deep";
type IntroItem = { title: string; number?: string; tone?: Tone };

type StackingCardsIntroProps = {
  items: IntroItem[];
  title?: string;
  ariaLabel?: string;
  className?: string;
};

const TONES: Record<Tone, string> = {
  card: "bg-card text-card-foreground",
  secondary: "bg-secondary text-secondary-foreground",
  accent: "bg-accent text-accent-foreground",
  deep: "bg-[var(--deep,var(--foreground))] text-[var(--deep-foreground,var(--background))]",
};
const CYCLE: Tone[] = ["card", "secondary", "deep"];
const WIDE = { rotate: [-5, 2, 6, -3, 4], y: [2.125, 0, 4.5, 1, 3] };
const WIDE4 = { rotate: [-6, -2, 2, 6], y: [2.5, 0.5, 0.5, 2.5] };
const NARROW = [0, 4, -4, 2];

const spreadX = (i: number, n: number) => {
  if (n === 3) return [-13.75, 0, 13][i];
  if (n === 4) return [-29, -9.75, 9.75, 29][i];
  return n > 1 ? (i - (n - 1) / 2) * (27 / (n - 1)) : 0;
};

const StackingCardsIntro = ({ items, title, ariaLabel, className }: StackingCardsIntroProps) => {
  const ref = useRef<HTMLElement>(null);
  const total = items.length;

  useGSAP(
    () => {
      const section = ref.current;
      if (!section) return;
      const rows = gsap.utils.toArray<HTMLElement>("[data-intro-item]", section);
      const mm = gsap.matchMedia();
      mm.add({ base: "all", wide: "(min-width: 768px)", reduce: "(prefers-reduced-motion: reduce)" }, (ctx) => {
        const { wide, reduce } = ctx.conditions ?? {};
        rows.forEach((row, i) => {
          const card = row.firstElementChild as HTMLElement | null;
          if (!card) return;
          const em = parseFloat(getComputedStyle(row).fontSize);
          const top = parseFloat(getComputedStyle(row).top) || 0;
          const fan = total === 4 ? WIDE4 : WIDE;
          const end = { rotate: wide ? fan.rotate[i % fan.rotate.length] : NARROW[i % NARROW.length], x: wide ? spreadX(i, total) * em : 0, y: wide ? fan.y[i % fan.y.length] * em : 0 };
          if (reduce) {
            gsap.set(card, end);
            return;
          }
          gsap.set(card, { rotate: 0, x: 0, y: 0, scale: 1 });
          gsap.to(card, { ...end, ease: "power1.in", scrollTrigger: { trigger: row, scrub: true, start: "top 75%", end: `top-=${top} top` } });
          ScrollTrigger.create({
            trigger: row,
            start: `top-=${top} top`,
            onEnter: () => {
              const w = card.offsetWidth;
              const h = card.offsetHeight;
              gsap
                .timeline()
                .to(card, { scaleX: (w + em * 1.5) / w, scaleY: (h - em * 0.5) / h, duration: 0.1, ease: "power1.out" })
                .to(card, { scaleX: 1, scaleY: 1, duration: 1, ease: "elastic.out(1, 0.3)" });
            },
          });
        });
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [total] },
  );

  return (
    <section ref={ref} aria-label={ariaLabel ?? title ?? "Steps"} className={cn("relative w-full overflow-x-clip px-[1rem] py-[15svh] text-[min(0.8rem,1.9svh)] md:px-[2rem] md:text-[min(1rem,2.05svh)]", className)}>
      {title && <h2 className="mx-auto mb-[3em] max-w-[14em] text-balance text-center text-[clamp(2.5rem,5.5vw,4.5rem)] [overflow-wrap:anywhere]">{title}</h2>}
      <div className="mx-auto flex w-full max-w-[90em] flex-col items-center gap-[5em]">
        {items.map((item, i) => (
          <div key={i} data-intro-item className="sticky top-[calc(50svh-13.333em)] w-full max-w-[20em]">
            <div className={cn("flex aspect-[3/4] w-full flex-col justify-between overflow-hidden rounded-[1.75em] p-[2em] will-change-transform", TONES[item.tone ?? CYCLE[i % CYCLE.length]])}>
              <p className="font-heading text-[5.5em] leading-none tracking-[-0.02em]">{item.number ?? `${i + 1}.`}</p>
              <h3 className="line-clamp-3 pb-[0.12em] text-balance text-[2.75em] [overflow-wrap:anywhere]">{item.title}</h3>
            </div>
          </div>
        ))}
        <div aria-hidden="true" className="h-[35svh] w-full" />
      </div>
    </section>
  );
};

export default StackingCardsIntro;
