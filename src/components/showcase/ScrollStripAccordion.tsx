"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { gsap } from "gsap";
import { SplitText } from "gsap/SplitText";
import { useLenis } from "lenis/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(SplitText);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type StripItem = { title: string; role: string; text: string; imageSrc: string; buttonLabel?: string; href?: string };

type ScrollStripAccordionProps = {
  items: StripItem[];
  label?: string;
  ariaLabel?: string;
  className?: string;
};

const ScrollStripAccordion = ({ items, label = "What we do", ariaLabel, className }: ScrollStripAccordionProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const barRef = useRef<SVGCircleElement>(null);
  const lenis = useLenis();
  const lenisRef = useRef(lenis);

  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    const root = rootRef.current;
    const bar = barRef.current;
    if (!root || !bar) return;

    const titles = [...root.querySelectorAll<HTMLElement>("[data-title]")];
    const texts = [...root.querySelectorAll<HTMLElement>("[data-text]")];
    const strips = [...root.querySelectorAll<HTMLElement>("[data-strip]")];
    const entries = titles.map((title, i) => [title, texts[i]]);
    const last = strips.length - 1;
    if (last < 1) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const lineMotion = { duration: reduce ? 0.01 : 1, ease: "expo.out", overwrite: true };
    const lineStagger = reduce ? 0 : 0.06;
    const controller = new AbortController();
    const { signal } = controller;
    const splits: SplitText[] = [];
    const measure = document.createElement("canvas").getContext("2d");
    let current = 0;
    let frame = 0;

    const fitMasks = (split: SplitText, element: HTMLElement) => {
      if (!measure) return;
      const style = getComputedStyle(element);
      measure.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
      measure.textBaseline = "alphabetic";
      const lines = split.lines as HTMLElement[];
      const masks = split.masks as HTMLElement[];
      const markers = lines.map((line) => {
        const marker = document.createElement("span");
        marker.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
        marker.setAttribute("aria-hidden", "true");
        line.append(marker);
        return marker;
      });
      const bounds = lines.map((line, i) => {
        const box = masks[i].getBoundingClientRect();
        const baseline = markers[i].getBoundingClientRect().top - box.top;
        const ink = measure.measureText(line.textContent ?? "");
        return {
          top: baseline - ink.actualBoundingBoxAscent - 1,
          bottom: box.height - baseline - ink.actualBoundingBoxDescent - 1,
        };
      });
      markers.forEach((marker) => marker.remove());
      masks.forEach((mask, i) => {
        mask.style.overflow = "visible";
        mask.style.clipPath = `inset(${bounds[i].top}px -0.1em ${bounds[i].bottom}px)`;
      });
    };

    entries.forEach((blocks, i) => {
      blocks.forEach((block) => {
        const elements = block.matches("[data-split]") ? [block] : [...block.querySelectorAll<HTMLElement>("[data-split]")];
        elements.forEach((element) => {
          splits.push(
            SplitText.create(element, {
              type: "lines",
              mask: "lines",
              linesClass: "line",
              autoSplit: true,
              onSplit: (split: SplitText) => {
                fitMasks(split, element);
                return gsap.set(split.lines, { yPercent: i === current ? 0 : 110 });
              },
            }),
          );
        });
      });
    });
    gsap.set([...titles, ...texts], { visibility: "visible" });

    const entry = (line: Element, leaving: number | undefined, direction: number) => {
      const offset = Number(gsap.getProperty(line, "yPercent")) * direction;
      const from = offset > 0 && offset < 110 ? offset : 110;
      const behind = leaving === undefined ? from : leaving * direction + 100;
      return Math.max(from, behind) * direction;
    };

    const show = (index: number) => {
      if (index === current) return;
      const direction = index > current ? 1 : -1;

      entries[current].forEach((block, part) => {
        const next = entries[index][part];
        const outgoing = [...block.querySelectorAll(".line")];
        const incoming = [...next.querySelectorAll(".line")];
        const count = Math.max(outgoing.length, incoming.length);
        const rowOf = (lines: Element[], k: number) => (block.matches("[data-text]") ? count - lines.length + k : k);
        const delayOf = (row: number) => (direction > 0 ? row : count - 1 - row) * lineStagger;
        const leaving = new Map<number, number>();

        block.inert = true;
        next.inert = false;
        outgoing.forEach((line, k) => {
          const row = rowOf(outgoing, k);
          leaving.set(row, Number(gsap.getProperty(line, "yPercent")));
          gsap.to(line, { ...lineMotion, yPercent: -110 * direction, delay: delayOf(row) });
        });
        incoming.forEach((line, k) => {
          const row = rowOf(incoming, k);
          gsap.fromTo(line, { yPercent: entry(line, leaving.get(row), direction) }, { ...lineMotion, yPercent: 0, delay: delayOf(row) });
        });
      });

      current = index;
    };

    const settle = (position: number) => {
      const step = Math.min(Math.floor(position), last - 1);
      const t = Math.min(1, Math.max(0, (position - step - 0.06) / 0.88));
      const eased = t * t * (3 - 2 * t);
      return step + eased;
    };

    const progress = () => {
      const rect = root.getBoundingClientRect();
      const distance = Math.max(1, rect.height - window.innerHeight);
      return Math.min(1, Math.max(0, -rect.top / distance)) * last;
    };

    const update = () => {
      frame = 0;
      const scrolled = progress();
      const position = settle(scrolled);

      strips.forEach((strip, i) => {
        const open = Math.max(0, 1 - Math.abs(position - i));
        strip.style.flexGrow = (0.1 + open).toFixed(4);
        strip.style.setProperty("--image-opacity", (0.6 + open * 0.4).toFixed(4));
      });
      const fill = scrolled / last;
      bar.style.strokeDashoffset = (1 - fill).toFixed(4);
      bar.style.opacity = fill > 0 ? "1" : "0";

      show(Math.round(position));
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    const jump = (index: number) => {
      const rect = root.getBoundingClientRect();
      const distance = rect.height - window.innerHeight;
      const target = window.scrollY + rect.top + (distance * index) / last;
      const instance = lenisRef.current;
      if (instance) instance.scrollTo(target);
      else window.scrollTo({ top: target, behavior: reduce ? "auto" : "smooth" });
    };

    strips.forEach((strip, i) => strip.addEventListener("click", () => jump(i), { signal }));
    window.addEventListener("scroll", schedule, { passive: true, signal });
    window.addEventListener("resize", schedule, { signal });
    update();

    return () => {
      controller.abort();
      cancelAnimationFrame(frame);
      gsap.killTweensOf(root.querySelectorAll(".line"));
      splits.forEach((split) => split.revert());
    };
  }, [items.length]);

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel ?? label}
      style={{ "--count": items.length } as CSSProperties}
      className={cn("h-[calc(var(--count)*100svh)] bg-background text-foreground", className)}
    >
      <div className="sticky top-0 grid h-svh grid-cols-2 gap-4 p-4 max-[879px]:flex max-[879px]:flex-col max-[879px]:gap-2">
        <div className="flex flex-col justify-between rounded-xl bg-card p-4 text-pretty text-card-foreground max-[879px]:order-1 max-[879px]:flex-none max-[879px]:gap-6">
          <div className="flex items-start justify-between gap-4 max-[879px]:items-center">
            <p className="m-0 text-base leading-[1.5]">{label}</p>
            <svg viewBox="0 0 32 32" aria-hidden="true" className="block size-8 flex-none [transform:rotate(-90deg)]">
              <circle cx="16" cy="16" r="13" className="fill-none stroke-border stroke-[3]" />
              <circle
                ref={barRef}
                cx="16"
                cy="16"
                r="13"
                pathLength="1"
                className="fill-none stroke-foreground stroke-[3] [stroke-dasharray:1] [stroke-linecap:round]"
                style={{ strokeDashoffset: 1, opacity: 0 }}
              />
            </svg>
          </div>
          <div className="grid px-8 text-center max-[767px]:px-0 [&>:not(:first-child)]:invisible [&>*]:self-start [&>*]:[grid-area:1/1] [&>[inert]_button]:invisible">
            {items.map((item, i) => (
              <div key={item.title} data-title inert={i !== 0}>
                <h3 data-split className="m-0 text-[clamp(2rem,3.4vw,3rem)] leading-[1.05] tracking-[-0.03em]">
                  {item.title}
                </h3>
                <p data-split className="m-0 mt-3 text-[1.0625rem] leading-[1.35] text-muted-foreground max-[879px]:mt-2">
                  {item.role}
                </p>
                <button
                  type="button"
                  aria-label={`${item.buttonLabel ?? "Learn more"} about ${item.title}`}
                  className="group/btn relative m-0 mx-auto mt-6 block w-fit cursor-pointer border-0 bg-transparent px-6 py-3 font-[inherit] text-base text-background transition-colors duration-[720ms] ease-[cubic-bezier(0.2,1,0.22,1)] after:absolute after:inset-0 after:rounded-full after:bg-foreground after:content-[''] after:[transition:scale_720ms_cubic-bezier(0.2,1,0.22,1),background-color_720ms_cubic-bezier(0.2,1,0.22,1)] hover:text-accent-foreground hover:after:scale-[1.09] hover:after:bg-accent active:after:scale-[0.96] focus-visible:rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent max-[879px]:mt-4"
                >
                  <div className="relative z-[1] block overflow-hidden">
                    <p
                      data-label={item.buttonLabel ?? "Learn more"}
                      className="relative m-0 block transition-transform duration-[720ms] ease-[cubic-bezier(0.2,1,0.22,1)] after:absolute after:left-0 after:top-full after:content-[attr(data-label)] group-hover/btn:-translate-y-full"
                    >
                      {item.buttonLabel ?? "Learn more"}
                    </p>
                  </div>
                </button>
              </div>
            ))}
          </div>
          <div className="grid px-8 pb-8 text-center max-[879px]:pb-2 max-[767px]:px-0 [&>:not(:first-child)]:invisible [&>*]:self-end [&>*]:[grid-area:1/1]">
            {items.map((item, i) => (
              <p key={item.title} data-text data-split inert={i !== 0} className="m-0 mx-auto max-w-[36ch] text-base leading-[1.5]">
                {item.text}
              </p>
            ))}
          </div>
        </div>
        <div className="flex min-h-0 flex-col gap-2 [container-type:size] max-[879px]:flex-1 max-[879px]:gap-1">
          {items.map((item, i) => (
            <button
              key={item.title}
              type="button"
              data-strip
              aria-label={`Show ${item.title}`}
              style={{ flexGrow: i === 0 ? 1.1 : 0.1, "--image-opacity": i === 0 ? 1 : 0.6 } as CSSProperties}
              className="relative m-0 min-h-0 flex-[0.1_1_0] cursor-pointer overflow-hidden rounded-xl border-0 bg-card p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent max-[879px]:rounded-lg"
            >
              <img
                src={item.imageSrc}
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute left-0 top-1/2 block h-[100cqh] w-full max-w-none object-cover opacity-[var(--image-opacity)] [transform:translateY(-50%)]"
              />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default ScrollStripAccordion;
