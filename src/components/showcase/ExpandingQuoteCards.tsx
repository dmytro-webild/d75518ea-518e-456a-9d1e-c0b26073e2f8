"use client";

import { useState, type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Plus } from "lucide-react";

type ExpandingCard = {
  tag: string;
  title: string;
  description?: string;
};

type ExpandingQuoteCardsProps = {
  items: ExpandingCard[];
  initialIndex?: number;
  className?: string;
  ariaLabel?: string;
};

const ExpandingQuoteCards = ({ items, initialIndex = 0, className = "", ariaLabel = "Highlights" }: ExpandingQuoteCardsProps) => {
  const [active, setActive] = useState(initialIndex);
  const reduce = useReducedMotion();
  const transition = reduce ? { duration: 0 } : { type: "spring" as const, duration: 0.4, bounce: 0 };
  const n = items.length;

  if (n === 0) return null;

  return (
    <section aria-label={ariaLabel} className={`w-full px-5 lg:px-[var(--gutter)] ${className}`}>
      <div
        style={
          {
            "--open-w": `calc((100cqw - ${n - 1} * 0.75rem - ${n} * 3.5rem) * ${66 / (66 + 17 * (n - 1))})`,
            "--closed-w": `calc((100cqw - ${n - 1} * 0.75rem - ${n} * 3.5rem) * ${17 / (66 + 17 * (n - 1))})`,
          } as CSSProperties
        }
        className="@container mx-auto flex w-full max-w-[1200px] flex-col gap-4 lg:h-[560px] lg:flex-row lg:gap-3"
      >
        {items.map((item, i) => {
          const open = i === active;
          return (
            <motion.div
              key={`${item.tag}-${i}`}
              role="button"
              tabIndex={0}
              aria-expanded={open}
              onClick={() => setActive(i)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setActive(i);
                }
              }}
              initial={false}
              animate={{ flexGrow: open ? 66 : 17 }}
              transition={transition}
              className="relative flex min-w-0 basis-auto cursor-pointer flex-col overflow-hidden rounded-[var(--radius-card)] bg-[var(--card)] p-6 text-[var(--card-foreground)] lg:basis-0 lg:p-7"
            >
              <p className="text-balance font-heading text-xl tracking-tight opacity-60 lg:w-[var(--closed-w)]">{item.tag}</p>
              <motion.div
                initial={false}
                animate={{ height: open ? "auto" : 0, opacity: open ? 1 : 0 }}
                transition={transition}
                className="overflow-hidden lg:mt-16"
              >
                <div className="pt-8 lg:w-[var(--open-w)] lg:pt-0">
                  <h3 className="font-heading text-balance text-2xl leading-[1.15] tracking-tight lg:text-[36px]">{item.title}</h3>
                </div>
              </motion.div>
              <div className="flex-1" />
              <motion.div
                initial={false}
                animate={{ opacity: open ? 0 : 1 }}
                transition={transition}
                aria-hidden="true"
                className="absolute right-5 top-5 flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--foreground)]/10 lg:bottom-28 lg:left-7 lg:right-auto lg:top-auto"
              >
                <Plus className="h-4 w-4" />
              </motion.div>
              {item.description && <p className="mt-8 text-balance text-sm opacity-60 lg:mt-0 lg:w-[var(--closed-w)]">{item.description}</p>}
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};

export default ExpandingQuoteCards;
