"use client";

import { useRef, useState, type CSSProperties } from "react";
import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import "./stackingCards3d.css";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Tone = "card" | "secondary" | "muted" | "tint" | "deep";
type StackItem = { title: string; description?: string; imageSrc: string; imageAlt?: string; tone?: Tone };
type Action = { text: string; href: string };

type StackingCards3DProps = {
  items: StackItem[];
  title?: string;
  primaryButton?: Action;
  secondaryButton?: Action;
  layout?: "split" | "media";
  ariaLabel?: string;
  className?: string;
};

const TONES: Record<Tone, string> = {
  card: "bg-card text-card-foreground",
  secondary: "bg-secondary text-secondary-foreground",
  muted: "bg-muted text-foreground",
  tint: "bg-[color-mix(in_oklab,var(--primary)_16%,var(--card))] text-card-foreground",
  deep: "bg-[var(--deep,var(--foreground))] text-[var(--deep-foreground,var(--background))]",
};
const CYCLE: Tone[] = ["card", "secondary", "deep", "muted"];

const pad = (n: number) => String(n).padStart(2, "0");

type CardProps = { item: StackItem; index: number; total: number; layout: "split" | "media"; progress: MotionValue<number>; scrubbed: boolean };

const Card = ({ item, index, total, layout, progress, scrubbed }: CardProps) => {
  const last = index === total - 1;
  const span = Math.max(total - 1, 1);
  const t = useTransform(progress, [index / span, (index + 0.9) / span], [0, 1], { clamp: true });
  const transform = useTransform(t, (v) => `perspective(60em) rotateX(${25 * v}deg) scale(${1 - 0.15 * v})`);
  const filter = useTransform(t, (v) => `brightness(${1 - 0.55 * v})`);
  const counter = `${pad(index + 1)} / ${pad(total)}`;

  return (
    <motion.div
      data-stack-away={last ? undefined : ""}
      style={{ "--stack-i": index + 1, ...(scrubbed && !last ? { transform, filter } : {}) } as CSSProperties}
      className={cn(
        "sticky top-[var(--stack-top)] h-[calc(var(--stack-row)-2*var(--stack-top))] origin-bottom overflow-hidden rounded-[1.5rem] will-change-transform md:rounded-[2rem]",
        TONES[item.tone ?? CYCLE[index % CYCLE.length]],
      )}
    >
      {layout === "split" ? (
        <div className="flex h-full flex-col gap-[1.25rem] p-[1.25rem] md:grid md:grid-cols-[2fr_3fr] md:gap-[2.5rem] md:p-[2.5rem]">
          <div className="flex flex-col gap-[1rem] md:justify-between md:gap-[2rem]">
            <p className="font-label text-xs tracking-[0.04em] opacity-60">{counter}</p>
            <div className="flex flex-col gap-[0.75rem] md:gap-[1rem]">
              <h3 className="-mb-[0.12em] line-clamp-3 pb-[0.12em] text-balance text-[clamp(2.25rem,4.6vw,4rem)] leading-[1.02] tracking-[-0.02em] [overflow-wrap:anywhere]">{item.title}</h3>
              {item.description && <p className="max-w-[24em] text-pretty text-[0.95rem] leading-[1.45] opacity-70 md:text-base">{item.description}</p>}
            </div>
          </div>
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-[0.75rem] bg-black/5 md:h-full md:rounded-[1rem]">
            <img src={item.imageSrc} alt={item.imageAlt ?? ""} loading={index < 2 ? "eager" : "lazy"} decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
          </div>
        </div>
      ) : (
        <div className="relative h-full">
          <img src={item.imageSrc} alt={item.imageAlt ?? ""} loading="lazy" decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-transparent" />
          <div className="relative flex items-start justify-between gap-[1.5rem] p-[1.5rem] text-white md:p-[2.5rem]">
            <h3 className="line-clamp-2 max-w-[11em] pb-[0.12em] text-balance text-[clamp(2rem,4.5vw,4rem)] [overflow-wrap:anywhere]">{item.title}</h3>
            <p className="font-label shrink-0 rounded-full bg-black/25 px-[0.75rem] py-[0.3rem] text-xs backdrop-blur-sm">{counter}</p>
          </div>
        </div>
      )}
    </motion.div>
  );
};

const StackingCards3D = ({ items, title, primaryButton, secondaryButton, layout = "split", ariaLabel, className }: StackingCards3DProps) => {
  const stackRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const [native] = useState(() => typeof CSS !== "undefined" && CSS.supports("animation-timeline: view()"));
  const { scrollYProgress } = useScroll({ target: stackRef, offset: ["start 0.1", "end 0.9"] });
  const scrubbed = !native && !reduce;
  const hasHeader = title || primaryButton || secondaryButton;

  return (
    <section aria-label={ariaLabel ?? title ?? "Highlights"} className={cn("stacking-cards-3d relative w-full px-[1rem] py-[10svh] md:px-[2rem]", className)}>
      {hasHeader && (
        <div className={cn("mx-auto mb-[2rem] flex w-full flex-col gap-[1.25rem] md:mb-[3rem] md:flex-row md:items-end md:justify-between md:gap-[3rem]", layout === "media" ? "max-w-[76rem]" : "max-w-[60rem]")}>
          {title && <h2 className="max-w-[12em] text-balance text-[clamp(2.5rem,5.5vw,4.5rem)] [overflow-wrap:anywhere]">{title}</h2>}
          {(primaryButton || secondaryButton) && (
            <div className="flex flex-wrap gap-[0.75rem]">
              {primaryButton && (
                <a href={primaryButton.href} className="btn-primary inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] bg-primary px-[1.25rem] text-[0.85rem] font-medium text-primary-foreground">
                  {primaryButton.text}
                </a>
              )}
              {secondaryButton && (
                <a href={secondaryButton.href} className="btn-secondary inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] bg-secondary px-[1.25rem] text-[0.85rem] font-medium text-secondary-foreground">
                  {secondaryButton.text}
                </a>
              )}
            </div>
          )}
        </div>
      )}
      <div
        ref={stackRef}
        style={{ "--stack-row": "100svh", "--stack-top": "10svh", gridTemplateRows: `repeat(${Math.max(items.length - 1, 0)}, var(--stack-row)) calc(var(--stack-row) - 2 * var(--stack-top))` } as CSSProperties}
        className={cn("mx-auto grid w-full [view-timeline-name:--stacking-cards-3d]", layout === "media" ? "max-w-[76rem]" : "max-w-[60rem]")}
      >
        {items.map((item, index) => (
          <Card key={index} item={item} index={index} total={items.length} layout={layout} progress={scrollYProgress} scrubbed={scrubbed} />
        ))}
      </div>
    </section>
  );
};

export default StackingCards3D;
