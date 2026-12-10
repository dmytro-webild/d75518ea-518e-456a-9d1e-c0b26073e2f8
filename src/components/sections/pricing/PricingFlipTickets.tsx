"use client";

import { useRef } from "react";
import { motion, useInView, useReducedMotion } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Ticket = {
  title: string;
  description?: string;
  features?: string[];
  price?: string;
  period?: string;
  code?: string;
  note?: string;
  featured?: boolean;
  cta?: { text: string; href: string };
};

type PricingFlipTicketsProps = {
  label?: string;
  items?: Ticket[];
  note?: string;
  priceLabel?: string;
  ariaLabel?: string;
  className?: string;
  variant?: "ticket" | "plans";
};

const EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

const DEFAULT_ITEMS: Ticket[] = [
  { title: "Starter", description: "A clear first step, *done properly*.", features: ["One focused deliverable", "Two rounds of changes"], price: "£900", note: "Made by hand" },
  { title: "Complete", description: "Everything you need, *start to finish*.", features: ["Full scope", "Priority support"], price: "£2,400", featured: true, cta: { text: "Book a call", href: "#contact" }, note: "Most chosen" },
  { title: "Ongoing", description: "We stay on and *keep it growing*.", features: ["Monthly care", "Seasonal reviews"], price: "£300", note: "Cancel any time" },
];

const hash = (value: string) => {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) h = Math.imul(h ^ value.charCodeAt(i), 16777619);
  return h >>> 0;
};

const rich = (text: string) =>
  text.includes("*") ? (
    <>
      <div className="sr-only">{text}</div>
      <div aria-hidden="true" className="inline">
        {text.split("*").map((part, index) =>
          index % 2 ? (
            <em key={index} className="font-serif text-[1.08em] italic">
              {part}
            </em>
          ) : (
            part
          ),
        )}
      </div>
    </>
  ) : (
    text
  );

const barcodeBars = (seed: string) => {
  const source = (seed || "ticket").toUpperCase().padEnd(12, "#");
  const bars: { x: number; w: number }[] = [];
  let x = 0;
  for (let i = 0; i < 44; i++) {
    const code = source.charCodeAt(i % source.length) + i * 7;
    const w = 1 + (code % 3);
    bars.push({ x, w });
    x += w + 1 + ((code >> 2) % 3 === 0 ? 2 : 1);
  }
  return { bars, width: x };
};

const Barcode = ({ seed }: { seed: string }) => {
  const { bars, width } = barcodeBars(seed);
  return (
    <svg aria-hidden viewBox={`0 0 ${width} 20`} preserveAspectRatio="none" className="block h-[clamp(2.5rem,3.6vw,3.25rem)] w-full text-card-foreground">
      {bars.map((bar, index) => (
        <rect key={index} x={bar.x} y={0} width={bar.w} height={20} fill="currentColor" />
      ))}
    </svg>
  );
};

const PixelMark = ({ seed }: { seed: string }) => {
  const bits = hash(seed);
  const extra = hash(`${seed}x`);
  const cells: { x: number; y: number }[] = [];
  for (let y = 0; y < 5; y++) {
    for (let x = 0; x < 8; x++) {
      const i = y * 8 + x;
      const on = i < 32 ? (bits >> i) & 1 : (extra >> (i - 32)) & 1;
      if (on || (x < 2 && y < 2)) cells.push({ x, y });
    }
  }
  return (
    <svg aria-hidden viewBox="0 0 8 5" className="h-[clamp(1.75rem,2.4vw,2.25rem)] w-auto" shapeRendering="crispEdges">
      {cells.map((cell) => (
        <rect key={`${cell.x}-${cell.y}`} x={cell.x} y={cell.y} width={1} height={1} fill="currentColor" />
      ))}
    </svg>
  );
};

const Crosshair = ({ className }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} className={className}>
    <circle cx={12} cy={12} r={7} />
    <path d="M12 2v6M12 16v6M2 12h6M16 12h6" />
  </svg>
);

const columns = (count: number) => {
  if (count <= 1) return "grid-cols-1 max-w-[24rem]";
  if (count === 2) return "grid-cols-1 sm:grid-cols-2 max-w-[48rem]";
  if (count === 3) return "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 max-w-[68rem]";
  return "grid-cols-1 sm:grid-cols-2 xl:grid-cols-4";
};

const PricingFlipTickets = ({
  label = "Our packages",
  items = DEFAULT_ITEMS,
  note,
  priceLabel = "Price starts at:",
  ariaLabel,
  className,
  variant = "ticket",
}: PricingFlipTicketsProps) => {
  const plans = variant === "plans";
  const listRef = useRef<HTMLUListElement>(null);
  const reduce = useReducedMotion();
  const inView = useInView(listRef, { once: true, amount: 0.15 });
  const play = inView || !!reduce;

  return (
    <section aria-label={ariaLabel ?? label ?? "Pricing"} className={cn("relative isolate overflow-hidden bg-accent py-[var(--section-space,5rem)] text-accent-foreground", className)}>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 shadow-[inset_0_0_clamp(3rem,9vw,9rem)_clamp(1.5rem,4vw,4rem)_color-mix(in_srgb,var(--background)_75%,transparent)]" />
      <div className="mx-auto flex w-[var(--container,min(100%_-_3rem,80rem))] flex-col items-center">
        {label && (
          <motion.p
            initial={reduce ? false : { opacity: 0, filter: "blur(12px)" }}
            whileInView={{ opacity: 1, filter: "blur(0px)" }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.9, ease: [0.455, 0.03, 0.515, 0.955] }}
            className="mb-[clamp(3rem,7vw,6rem)] whitespace-nowrap rounded-[50%] px-[clamp(1.75rem,3vw,2.5rem)] py-[clamp(0.6rem,1vw,0.9rem)] font-serif text-[length:var(--text-h3,1.75rem)] italic leading-none shadow-[inset_0_0_0_1px_currentColor]"
          >
            {label}
          </motion.p>
        )}
        <ul ref={listRef} className={cn("mx-auto grid w-full gap-x-[clamp(0.75rem,1.4vw,1.25rem)] gap-y-[clamp(2rem,4vw,3rem)]", columns(items.length))}>
          {items.map((item, index) => {
            const delay = index * 0.25;
            const code = (item.code || item.title.replace(/[^A-Za-z]/g, "").slice(0, 3) || "PKG").toUpperCase();
            const serial = `PKG.${String(index + 1).padStart(2, "0")}-E${(hash(item.title) % 9) + 1}`;
            return (
              <li key={index} className="min-w-0 [perspective:1400px]">
                <motion.div
                  initial={reduce ? false : { y: 160, rotateY: 180, rotateZ: index % 2 ? -4 : 5, opacity: 0 }}
                  animate={play ? { y: 0, rotateY: 0, rotateZ: 0, opacity: 1 } : undefined}
                  transition={{
                    duration: 1.5,
                    ease: EASE,
                    delay,
                    opacity: { duration: 0.4, delay },
                  }}
                  className="relative h-full [transform-style:preserve-3d]"
                >
                  <div className="flex h-full flex-col [backface-visibility:hidden]">
                    <div className={cn("kit-card flex min-h-[clamp(17rem,24vw,19.5rem)] flex-1 flex-col justify-between gap-8 p-[clamp(1.1rem,1.5vw,1.35rem)] pb-[clamp(1.25rem,1.8vw,1.6rem)]", plans && "rounded-[var(--radius-card,1rem)]", plans && (item.featured ? "bg-primary text-primary-foreground" : "bg-card text-card-foreground"))}>
                      <div className="flex flex-col gap-3">
                        <h3 className={cn("font-serif text-[length:calc(var(--text-h3,1.75rem)*1.15)] italic leading-[1] [overflow-wrap:anywhere]", plans && "font-(family-name:--font-heading) not-italic leading-[1.05] tracking-[-0.02em]")}>{item.title}</h3>
                        {item.description && <p className="text-pretty text-[length:var(--text-body,1rem)] leading-[1.3]">{rich(item.description)}</p>}
                      </div>
                      {item.features && item.features.length > 0 && (
                        <ul className="flex flex-col gap-1">
                          {item.features.map((feature, featureIndex) => (
                            <li key={featureIndex} className="flex items-baseline gap-2">
                              <span aria-hidden className={cn("size-[0.4rem] shrink-0 -translate-y-[0.1em] bg-current", featureIndex === 0 ? "rotate-45" : "rounded-full")} />
                              <p className="text-[length:var(--text-body,1rem)] leading-[1.3] [overflow-wrap:anywhere]">{rich(feature)}</p>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <div aria-hidden className={cn("relative z-10 mx-[calc(var(--radius-card,1rem)*0.6)] -my-px border-t-2 border-dashed", plans ? "border-background" : "border-accent")} />
                    <motion.div
                      initial={false}
                      animate={item.featured ? { rotate: play ? 3 : 0 } : undefined}
                      transition={{ duration: 0.8, ease: EASE, delay: reduce ? 0 : delay + 1.3 }}
                      className={cn("kit-card flex origin-top-left flex-col gap-[clamp(0.9rem,1.4vw,1.25rem)] p-[clamp(1.1rem,1.5vw,1.35rem)]", plans && "rounded-[var(--radius-card,1rem)]", plans && (item.featured ? "bg-primary text-primary-foreground" : "bg-card text-card-foreground"))}
                    >
                      {item.price && !plans && (
                        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 font-mono">
                          <p className="text-[length:var(--text-label,0.75rem)] uppercase tracking-[0.04em]">{priceLabel}</p>
                          <p className="whitespace-nowrap text-[length:var(--text-body,1rem)] tracking-[0.02em]">{item.price}</p>
                        </div>
                      )}
                      {item.price && plans && (
                        <div className="flex flex-col gap-2">
                          {priceLabel && <p className="text-[length:var(--text-label,0.75rem)] uppercase tracking-[0.08em] opacity-70 [font-family:var(--font-label,var(--font-mono))]">{priceLabel}</p>}
                          <div className="flex flex-wrap items-baseline gap-x-1.5">
                            <p className="whitespace-nowrap text-[clamp(2.25rem,3.4vw,3rem)] leading-[1.05] tracking-[-0.02em] [font-family:var(--font-heading,var(--font-serif))]">{item.price}</p>
                            {item.period && <p className="text-[length:var(--text-body,1rem)] opacity-70">{item.period}</p>}
                          </div>
                        </div>
                      )}
                      {item.cta && (plans || item.featured) ? (
                        <div data-button="block" className="flex">
                          <a
                            href={item.cta.href}
                            className={cn(
                              "btn-primary w-full",
                              plans && "flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] px-5 text-[0.8125rem] font-medium",
                              plans && (item.featured ? "bg-primary-foreground text-primary" : "bg-primary text-primary-foreground"),
                            )}
                          >
                            {item.cta.text}
                          </a>
                        </div>
                      ) : (
                        <Barcode seed={item.title} />
                      )}
                      {item.note && <p className="font-mono text-[length:var(--text-label,0.75rem)] uppercase tracking-[0.04em] [overflow-wrap:anywhere]">{item.note}</p>}
                    </motion.div>
                  </div>
                  <motion.div
                    aria-hidden
                    initial={false}
                    animate={{ opacity: play ? 0 : 1 }}
                    transition={{ duration: 0, delay: reduce ? 0 : delay + 1 }}
                    className="absolute inset-0 flex flex-col justify-between rounded-[var(--radius-card,1rem)] bg-primary p-[clamp(1.1rem,1.5vw,1.35rem)] text-primary-foreground [backface-visibility:hidden] [transform:rotateY(180deg)]"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex flex-col gap-3">
                        <PixelMark seed={code + serial} />
                        <p className="font-mono text-[length:var(--text-label,0.75rem)] tracking-[0.02em]">{serial}</p>
                      </div>
                      <Crosshair className="size-5 shrink-0" />
                    </div>
                    <div className="flex items-end justify-between gap-4">
                      <p className={cn("font-serif text-[length:var(--text-h2,3rem)] italic leading-[0.9]", plans && "font-(family-name:--font-heading) not-italic leading-[1.05] tracking-[-0.02em]")}>{code}</p>
                      <Crosshair className="size-7 shrink-0 opacity-70" />
                    </div>
                  </motion.div>
                </motion.div>
              </li>
            );
          })}
        </ul>
        {note && (
          <motion.p
            initial={reduce ? false : { opacity: 0, filter: "blur(12px)" }}
            whileInView={{ opacity: 1, filter: "blur(0px)" }}
            viewport={{ once: true, amount: 0.6 }}
            transition={{ duration: 0.9, ease: [0.455, 0.03, 0.515, 0.955] }}
            className="mt-[clamp(3rem,6vw,5rem)] max-w-[30rem] text-balance text-center text-[length:var(--text-body,1rem)] leading-[1.3]"
          >
            {rich(note)}
          </motion.p>
        )}
      </div>
    </section>
  );
};

export default PricingFlipTickets;
