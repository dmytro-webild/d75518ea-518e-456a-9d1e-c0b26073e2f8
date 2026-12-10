"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { motion, useReducedMotion } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import GoldCardFace from "@/components/kit/GoldCardFace";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type CollectibleCard = { imageSrc: string; title: string; label?: string; caption?: string };

type CollectibleCardFieldProps = {
  items?: CollectibleCard[];
  title?: string;
  eyebrow?: string;
  ariaLabel?: string;
  className?: string;
};

const MEDIA = "https://storage.googleapis.com/webild/default/templates/photography-studio";

const DEFAULT_ITEMS: CollectibleCard[] = [
  { title: "Made by Hand", label: "No. 01", caption: "Studio series", imageSrc: `${MEDIA}/creative-person-working-pottery-workshop-1600.webp` },
  { title: "Slow Mornings", label: "No. 02", caption: "Everyday ritual", imageSrc: `${MEDIA}/girl-warm-coat-near-window-with-1600.webp` },
  { title: "Fresh Daily", label: "No. 03", caption: "From our kitchen", imageSrc: `${MEDIA}/mid-shot-chef-holding-tray-with-1600.webp` },
  { title: "In Studio", label: "No. 04", caption: "Spring edit", imageSrc: `${MEDIA}/beautiful-young-female-wearing-jumpsuit-1600.webp` },
  { title: "Quiet Hours", label: "No. 05", caption: "Limited run", imageSrc: `${MEDIA}/close-up-portrait-man-shirt-mockup-1600.webp` },
];

const Y_OFFSET = [-10, 12, -15, 8, -5];

const material = { "--accent": "#d8b56a", "--tint-3": "#d8d0c1" } as CSSProperties;

const dropShadow = "drop-shadow(0 calc(8px + 26px * var(--hover, 0)) calc(16px + 34px * var(--hover, 0)) rgb(0 0 0 / calc(0.28 + 0.32 * var(--hover, 0))))";

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

const CollectibleCardField = ({ items = DEFAULT_ITEMS, title, eyebrow, ariaLabel, className }: CollectibleCardFieldProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const section = sectionRef.current;
    const track = trackRef.current;
    if (!section || !track || reduce) return;
    const cards = Array.from(track.children) as HTMLElement[];
    let pointerX = -1;
    let pointerY = -1;
    let raf = 0;

    const frame = () => {
      raf = 0;
      const area = section.getBoundingClientRect();
      cards.forEach((card) => {
        const box = card.querySelector<HTMLElement>("[data-card-box]");
        if (!box) return;
        const b = box.getBoundingClientRect();
        let hover = 0;
        let rx = 0;
        let ry = 0;
        if (pointerX >= 0) {
          const nx = (pointerX - b.left) / b.width;
          const ny = (pointerY - b.top) / b.height;
          hover = clamp(1 - Math.hypot(nx < 0 ? -nx : nx > 1 ? nx - 1 : 0, ny < 0 ? -ny : ny > 1 ? ny - 1 : 0) / 0.6);
          card.style.setProperty("--mxf", clamp(nx).toFixed(3));
          card.style.setProperty("--myf", clamp(ny).toFixed(3));
          rx = clamp((pointerY - (b.top + b.height / 2)) / (area.height / 2), -1, 1);
          ry = clamp((pointerX - (b.left + b.width / 2)) / (area.width / 2), -1, 1);
        }
        const weight = 0.35 + 0.65 * hover;
        card.style.setProperty("--hover", hover.toFixed(3));
        card.style.setProperty("--rx", `${(-9 * rx * weight).toFixed(2)}deg`);
        card.style.setProperty("--ry-cursor", `${(13 * ry * weight).toFixed(2)}deg`);
      });
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      pointerX = event.clientX;
      pointerY = event.clientY;
      schedule();
    };
    const onLeave = () => {
      pointerX = -1;
      pointerY = -1;
      schedule();
    };
    section.addEventListener("pointermove", onMove, { passive: true });
    section.addEventListener("pointerleave", onLeave);
    return () => {
      cancelAnimationFrame(raf);
      section.removeEventListener("pointermove", onMove);
      section.removeEventListener("pointerleave", onLeave);
    };
  }, [reduce, items.length]);

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel ?? title ?? "Collection"}
      className={cn("relative flex flex-col bg-background text-foreground", className)}
      style={{ "--vu": "min(1vw, calc(1.8 * max(1svh, 7px)))" } as CSSProperties}
    >
      {(eyebrow || title) && (
        <div className="flex flex-col items-center gap-3 px-[var(--gutter,1.5rem)] pt-[clamp(2.5rem,6vw,5rem)] text-center">
          {eyebrow && <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted-foreground">{eyebrow}</p>}
          {title && <h2 className="text-balance text-[length:clamp(2.5rem,6vw,5.5rem)] leading-[0.92] tracking-[-0.04em] [font-family:var(--font-heading)] [font-weight:var(--heading-weight,500)]">{title}</h2>}
        </div>
      )}
      <div
        ref={trackRef}
        className="flex flex-1 snap-x snap-mandatory items-center gap-[6vw] overflow-x-auto px-[16vw] py-[clamp(2.5rem,6vw,4rem)] [scrollbar-width:none] lg:snap-none lg:justify-center lg:gap-[calc(3.2*var(--vu))] lg:overflow-visible lg:px-[var(--gutter,1.5rem)]"
      >
        {items.map((item, index) => {
          const v = items.length > 1 ? ((index / (items.length - 1)) * 2 - 1) * 0.75 : 0;
          const centre = 1 - Math.abs(v);
          const tags = [item.label, item.caption].filter(Boolean).join(" · ");
          return (
            <div
              key={index}
              className="flex w-[68vw] shrink-0 snap-center flex-col items-center lg:w-[calc(15*var(--vu))]"
              style={{
                ...material,
                "--ry-pos": `${(v * (20 + ((7 * index) % 3) * 6)).toFixed(2)}deg`,
                "--rz": `${(3.5 * v + 2.4 * (index % 2 === 0 ? 1 : -1) * centre).toFixed(2)}deg`,
                "--scale": (0.94 + 0.1 * centre).toFixed(4),
                "--tz-base": `${(34 * centre).toFixed(1)}px`,
              } as CSSProperties}
            >
              <div className="flex w-full flex-col items-center lg:[transform:translateY(calc(var(--y-off)*min(1svh,var(--vu)*0.625)))]" style={{ "--y-off": Y_OFFSET[index % Y_OFFSET.length] } as CSSProperties}>
                <motion.div
                  data-card-box
                  role="img"
                  aria-label={item.title}
                  className="relative aspect-[1036/1519] w-full"
                  style={{ perspective: "1500px" }}
                  animate={reduce ? undefined : { y: ["1.3%", "-1.3%", "1.3%"] }}
                  transition={{ duration: 6.4 + (index % 3) * 1.1, delay: 0.45 * index, repeat: Infinity, ease: "easeInOut" }}
                >
                  <div
                    className="absolute inset-0 rounded-[4%]"
                    style={{
                      transform: "translateZ(calc(var(--tz-base, 0px) + 46px * var(--hover, 0))) rotateX(var(--rx, 0deg)) rotateY(calc(var(--ry-pos, 0deg) + var(--ry-cursor, 0deg))) rotateZ(var(--rz, 0deg)) scale(calc(var(--scale, 1) * (1 + 0.05 * var(--hover, 0))))",
                      transformStyle: "preserve-3d",
                      transition: "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
                      willChange: "transform",
                      filter: dropShadow,
                    }}
                  >
                    <GoldCardFace src={item.imageSrc} eager={index < 5} />
                  </div>
                </motion.div>
                <div className="mt-[max(1.25rem,calc(20/14.4*var(--vu)))] w-[max(100%,226px)] text-center" style={{ transform: "translateY(calc(var(--hover, 0) * 24px))", transition: "transform 0.25s ease" }}>
                  <p className="font-mono text-[length:max(13px,calc(0.95*var(--vu)))] uppercase leading-[1.55] tracking-[0.12em] text-foreground">{item.title}</p>
                  {tags && <p className="mt-2 font-mono text-[length:max(11px,calc(0.78*var(--vu)))] uppercase leading-[1.55] tracking-[0.16em] text-muted-foreground opacity-80">{tags}</p>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default CollectibleCardField;
