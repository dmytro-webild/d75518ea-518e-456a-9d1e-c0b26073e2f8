"use client";

import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { modelChapter, type ModelChapter } from "@/components/kit/modelPose";
import { MotionMedia } from "@/components/kit/Media";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Button = { text: string; href: string };
type Fact = { label: string; value: string };

type HeroJewelDialProps = {
  script?: string;
  title?: string;
  ghost?: string;
  description?: string;
  primaryButton?: Button | null;
  items?: Fact[];
  introDelay?: number;
  model?: ModelChapter;
  media?: "model" | "image";
  productImageSrc?: string;
  productImageAlt?: string;
  ariaLabel?: string;
  className?: string;
};

const EXPO = [0.19, 1, 0.22, 1] as const;
const SPARKS = [
  { x: 18, y: 22, s: 0.9, d: 0 },
  { x: 80, y: 16, s: 0.6, d: 1.4 },
  { x: 90, y: 44, s: 0.8, d: 2.6 },
  { x: 10, y: 52, s: 0.55, d: 0.8 },
  { x: 72, y: 70, s: 0.7, d: 3.2 },
  { x: 24, y: 78, s: 0.6, d: 2 },
  { x: 54, y: 9, s: 0.5, d: 3.8 },
  { x: 38, y: 40, s: 0.45, d: 1.1 },
];

const HeroJewelDial = ({
  script = "since 1987",
  title = "Maison Arden",
  ghost = "lumière",
  description = "Each piece is drawn, cast and set by hand in our Paris atelier, then finished to be worn for a lifetime.",
  primaryButton = { text: "Book a visit", href: "#contact" },
  items = [
    { label: "Metal", value: "Recycled 18k gold" },
    { label: "Atelier", value: "Paris" },
  ],
  introDelay = 0,
  model = { rx: 24, ry: -30, rz: 12, scale: 0.72, sm: { scale: 0.8 } },
  media = "model",
  productImageSrc = "https://images.pexels.com/photos/8327806/pexels-photo-8327806.jpeg?auto=compress&w=1200",
  productImageAlt = "Hands working at the jeweller's bench",
  ariaLabel,
  className,
}: HeroJewelDialProps) => {
  const reduce = useReducedMotion();
  const [go, setGo] = useState(introDelay <= 0);
  const [left, ...rest] = title.trim().split(/\s+/);
  const right = rest.join(" ");
  const words = right ? [left, right] : [left];
  const show = <T,>(value: T) => (go ? value : undefined);

  useEffect(() => {
    if (go) return;
    const start = () => setGo(true);
    const fallback = window.setTimeout(start, (introDelay + 12) * 1000);
    window.addEventListener("kit:intro", start);
    return () => {
      window.clearTimeout(fallback);
      window.removeEventListener("kit:intro", start);
    };
  }, [go, introDelay]);

  return (
    <section
      {...modelChapter(media === "model" ? model : undefined)}
      aria-label={ariaLabel ?? title}
      className={cn(
        "relative h-svh min-h-[40rem] overflow-hidden text-foreground [--dial:max(22rem,min(92vw,62svh))] lg:[--dial:max(31.25rem,min(78vw,78svh))]",
        className,
      )}
    >
      {ghost && (
        <motion.p
          aria-hidden="true"
          initial={reduce ? false : { opacity: 0 }}
          animate={show({ opacity: 1 })}
          transition={{ duration: 2, ease: EXPO, delay: 0.3 }}
          className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[length:calc(var(--text-display)*2.2)] leading-none text-accent/15 [font-family:var(--font-accent)]"
        >
          {ghost}
        </motion.p>
      )}

      <motion.div
        aria-hidden="true"
        initial={reduce ? false : { opacity: 0 }}
        animate={show({ opacity: 1 })}
        transition={{ duration: 2.2, ease: EXPO, delay: 0.3 }}
        className="pointer-events-none absolute left-1/2 top-[calc(50%+var(--dial)*0.36)] z-0 h-[calc(var(--dial)*0.16)] w-[calc(var(--dial)*0.9)] -translate-x-1/2 -translate-y-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(var(--backdrop-glow)/0.7),rgb(var(--backdrop-glow)/0.25)_55%,transparent)]"
      />

      <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-1/2 z-0 aspect-[100/150] h-[calc(var(--dial)*0.84)] -translate-x-1/2 -translate-y-[54%]">
        <svg viewBox="0 0 100 150" fill="none" className="absolute inset-0 size-full overflow-visible">
          <motion.path
            d="M1 150 V50 A49 49 0 0 1 99 50 V150"
            stroke="currentColor"
            strokeOpacity="0.28"
            strokeWidth="0.3"
            initial={reduce ? false : { pathLength: 0 }}
            animate={show({ pathLength: 1 })}
            transition={{ duration: 2.4, ease: EXPO, delay: 0.2 }}
          />
          <motion.path
            d="M6 150 V52 A44 44 0 0 1 94 52 V150"
            stroke="currentColor"
            strokeOpacity="0.14"
            strokeWidth="0.25"
            initial={reduce ? false : { pathLength: 0 }}
            animate={show({ pathLength: 1 })}
            transition={{ duration: 2.4, ease: EXPO, delay: 0.4 }}
          />
        </svg>
        {SPARKS.map((spark, i) => (
          <div key={i} style={{ left: `${spark.x}%`, top: `${spark.y}%`, width: `${spark.s}rem`, height: `${spark.s}rem` }} className="absolute -translate-x-1/2 -translate-y-1/2">
            <svg viewBox="0 0 20 20" style={{ animationDelay: `${spark.d}s` }} className="size-full animate-[lustre-twinkle_4.8s_ease-in-out_infinite] text-accent opacity-0 motion-reduce:animate-none motion-reduce:opacity-60">
              <path d="M10 0 C10.8 7 13 9.2 20 10 C13 10.8 10.8 13 10 20 C9.2 13 7 10.8 0 10 C7 9.2 9.2 7 10 0Z" fill="currentColor" />
            </svg>
          </div>
        ))}
      </div>

      {script && (
        <div className="absolute inset-x-0 top-[clamp(5.5rem,13svh,7.5rem)] z-10 flex justify-center lg:top-[calc(50%-var(--dial)*0.43)]">
          <div className="-mb-[0.15em] overflow-hidden pb-[0.15em]">
            <motion.p
              initial={reduce ? false : { y: "110%" }}
              animate={show({ y: "0%" })}
              transition={{ duration: 1.2, ease: EXPO, delay: 0.1 }}
              className="text-[length:var(--text-script)] leading-[1.25] text-accent [font-family:var(--font-accent)]"
            >
              {script}
            </motion.p>
          </div>
        </div>
      )}

      <h1 className="pointer-events-none absolute inset-x-0 top-[calc(50%-var(--dial)*0.5-1rem)] bottom-[calc(50%-var(--dial)*0.5-1rem)] z-10 mx-auto flex w-[var(--container)] flex-col items-center justify-between whitespace-nowrap text-[length:clamp(3.25rem,15vw,5rem)] leading-[0.85] lg:inset-y-auto lg:top-1/2 lg:w-full lg:-translate-y-1/2 lg:flex-row lg:px-[2.5vw] lg:text-[length:min(9.5vw,10rem)]">
        <div className="sr-only">{title}</div>
        {words.map((word, w) => (
          <div key={w} aria-hidden="true" className="pointer-events-auto -mb-[0.12em] -mt-[0.14em] overflow-hidden pb-[0.12em] pt-[0.14em]">
            <motion.div
              initial={reduce ? false : { y: "105%" }}
              animate={show({ y: "0%" })}
              transition={{ duration: 1.3, ease: EXPO, delay: 0.2 + w * 0.12 }}
              className={cn(w > 0 && "text-foreground/80")}
            >
              {word}
            </motion.div>
          </div>
        ))}
      </h1>

      <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 aspect-[5/8] h-[calc(var(--dial)*0.56)] -translate-x-1/2 -translate-y-1/2 lg:h-[calc(var(--dial)*0.66)]">
        {media === "model" ? (
          <div data-model-anchor aria-hidden="true" className="absolute inset-0" />
        ) : (
          <motion.div
            initial={reduce ? false : { clipPath: "ellipse(0% 0% at 50% 50%)" }}
            animate={show({ clipPath: "ellipse(75% 75% at 50% 50%)" })}
            transition={{ duration: 1.6, ease: EXPO, delay: 0.2 }}
            className="absolute inset-0 overflow-hidden rounded-[50%]"
          >
            <MotionMedia
              src={productImageSrc}
              alt={productImageAlt}
              loading="eager"
              decoding="async"
              initial={reduce ? false : { scale: 1.12 }}
              animate={show({ scale: 1 })}
              transition={{ duration: 2, ease: EXPO, delay: 0.2 }}
              className="size-full object-cover"
            />
          </motion.div>
        )}
      </div>

      <motion.div
        initial={reduce ? false : { opacity: 0 }}
        animate={show({ opacity: 1 })}
        transition={{ duration: 1, ease: "linear", delay: 0.8 }}
        className="absolute inset-x-0 bottom-[1.25rem] z-30 mx-auto flex w-[var(--container)] items-end justify-between gap-[var(--gap)] lg:bottom-[2rem]"
      >
        {items.length > 0 && (
          <div className="hidden gap-[clamp(2rem,5vw,5rem)] lg:flex">
            {items.map((item, i) => (
              <div key={i} className="flex flex-col gap-[0.375rem]">
                <p className="kit-label text-foreground/50">{item.label}</p>
                <p className="text-[length:var(--text-h3)] leading-[1.1] [font-family:var(--font-heading)]">{item.value}</p>
              </div>
            ))}
          </div>
        )}
        <div className="flex w-full flex-col items-center gap-[1rem] text-center lg:w-auto lg:max-w-[22rem] lg:items-end lg:text-right">
          {description && <p className="hidden text-balance text-[length:var(--text-body)] leading-[1.6] text-foreground/75 lg:block">{description}</p>}
          {primaryButton && (
            <a href={primaryButton.href} className="btn-primary">
              <p className="btn-label">{primaryButton.text}</p>
            </a>
          )}
        </div>
      </motion.div>
    </section>
  );
};

export default HeroJewelDial;
