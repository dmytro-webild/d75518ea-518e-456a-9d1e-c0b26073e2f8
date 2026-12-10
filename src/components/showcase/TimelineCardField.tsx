"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type RefObject } from "react";
import { useReducedMotion } from "motion/react";
import useEmblaCarousel from "embla-carousel-react";
import type { EmblaCarouselType } from "embla-carousel";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import PebbleTexture, { TEXTURES, textureUrl } from "@/components/kit/PebbleTexture";
import Media from "@/components/kit/Media";
import { usePreloadImages } from "@/components/kit/kitMotion";
import { useFitWidth } from "@/components/kit/useFitWidth";
import { useFullBleed } from "@/components/kit/useFullBleed";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Milestone = { title: string; description?: string; year?: string; imageSrc?: string; imageAlt?: string };
type Action = { text: string; href: string };

type TimelineCardFieldProps = {
  title?: string;
  primaryButton?: Action;
  secondaryButton?: Action;
  items?: Milestone[];
  texture?: boolean;
  bare?: boolean;
  ariaLabel?: string;
  className?: string;
};

type SlotProps = { title?: string; primaryButton?: Action; secondaryButton?: Action; items: Milestone[]; texture: boolean; bare: boolean };

const P = "https://storage.googleapis.com/webild/default/templates/seaside-hotel";

const DEFAULT_ITEMS: Milestone[] = [
  { year: "01", title: "Listen", imageSrc: `${P}/aegean-cove-drone-1600.webp`, imageAlt: "A calm cove on the Aegean seen from above" },
  { year: "02", title: "Plan", imageSrc: `${P}/window-shadow-bedroom-wall-1600.webp`, imageAlt: "Window light on a quiet bedroom wall" },
  { year: "03", title: "Make", imageSrc: `${P}/santorini-garden-1600.webp`, imageAlt: "A quiet garden by white walls" },
  { year: "04", title: "Launch", imageSrc: `${P}/luxury-villa-arches-pool-1600.webp`, imageAlt: "Villa arches beside a pool" },
];

const Y_OFFSET = [-7, 10, -11, 7, -4];
const TICKS = ["hash", "hash", "hash", "hash", "line", "hash", "hash", "hash", "hash"] as const;
const yearsFor = (items: Milestone[]) => ["", "", ...items.map((item) => item.year || " "), "", ""];
const fieldFor = (labels: string[]): ({ year: string } | "hash" | "line")[] => [...TICKS, ...labels.flatMap((year) => [{ year }, ...TICKS])];
const DESKTOP = "(min-width: 880px)";
const PAGE_MAX = 1728;

const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));

const subscribe = (change: () => void) => {
  const query = window.matchMedia(DESKTOP);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};
const useDesktop = () => useSyncExternalStore(subscribe, () => window.matchMedia(DESKTOP).matches, () => true);

const headlineFill: CSSProperties = {
  backgroundImage: "linear-gradient(to bottom, var(--rich, var(--foreground)) 49%, transparent 100%)",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
};

const texturedFill: CSSProperties = {
  backgroundImage: `${textureUrl(TEXTURES.grass)}, linear-gradient(color-mix(in srgb, var(--rich, var(--foreground)) 60%, var(--foreground)), color-mix(in srgb, var(--rich, var(--foreground)) 60%, var(--foreground)))`,
  backgroundBlendMode: "soft-light, normal",
  backgroundSize: "170px, 100% 100%",
  WebkitBackgroundClip: "text",
  backgroundClip: "text",
  color: "transparent",
};

const bareHeadline: CSSProperties = {
  ...texturedFill,
  backgroundBlendMode: "multiply, normal",
  maskImage: "linear-gradient(to bottom, black 49%, transparent 100%)",
  WebkitMaskImage: "linear-gradient(to bottom, black 49%, transparent 100%)",
};

const dropShadow = "drop-shadow(0 calc(8px + 26px * var(--hover, 0)) calc(16px + 34px * var(--hover, 0)) rgb(0 0 0 / calc(0.28 + 0.32 * var(--hover, 0))))";

const metalFrame: CSSProperties = {
  backgroundImage:
    "repeating-linear-gradient(90deg, rgb(255 255 255 / 0.06) 0 1px, rgb(0 0 0 / 0.04) 1px 2px, transparent 2px 4px), linear-gradient(140deg, #f3f4f6 0%, #b4b8be 16%, #e9ebee 32%, #868b93 50%, #d6d9dd 66%, #9da2a9 82%, #eef0f2 100%)",
  boxShadow: "inset 0 1px 0 rgb(255 255 255 / 0.95), inset 0 0 0 1px rgb(255 255 255 / 0.4), inset 0 -1px 0 rgb(0 0 0 / 0.3)",
};

const metalSheen: CSSProperties = {
  background: "linear-gradient(115deg, transparent 32%, rgb(255 255 255 / 0.55) 50%, transparent 68%)",
  backgroundSize: "300% 100%",
  backgroundPositionX: "calc((1 - var(--mxf, 0.5)) * 100%)",
  mixBlendMode: "overlay",
  opacity: "calc(0.35 + 0.65 * var(--hover, 0))",
  transition: "opacity 0.25s ease",
};

const MetalCard = ({ item, eager, sizes = "(min-width: 880px) 20vw, 75vw", style }: { item: Milestone; eager?: boolean; sizes?: string; style?: CSSProperties }) => (
  <div className="absolute inset-0 overflow-hidden rounded-[6%/4.1%]" style={{ ...metalFrame, ...style }}>
    <div className="absolute inset-x-[4.5%] inset-y-[3.07%] overflow-hidden rounded-[1.7%/1.15%] bg-black shadow-[0_0_0_1px_rgb(0_0_0/0.35),0_1px_0_1px_rgb(255_255_255/0.5)]">
      <Media src={item.imageSrc ?? ""} alt={item.imageAlt ?? ""} aria-hidden={item.imageAlt ? undefined : true} loading={eager ? "eager" : "lazy"} decoding="async" sizes={sizes} draggable={false} className="size-full object-cover" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 h-[50%] bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
      <h3 className="absolute bottom-[7%] left-[7%] right-[10%] -mb-[0.12em] line-clamp-2 pb-[0.12em] text-balance break-words text-left text-[1.6em] leading-[1.05] tracking-[-0.02em] text-white [font-family:var(--font-heading)] [font-weight:var(--heading-weight,400)]">{item.title}</h3>
    </div>
    <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={metalSheen} />
  </div>
);

const Buttons = ({ primaryButton, secondaryButton, className }: { primaryButton?: Action; secondaryButton?: Action; className?: string }) =>
  primaryButton || secondaryButton ? (
    <div className={cn("flex shrink-0 flex-wrap gap-3", className)}>
      {primaryButton && (
        <a href={primaryButton.href} className="btn-primary inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] bg-primary px-5 text-[0.85rem] font-medium text-primary-foreground">
          {primaryButton.text}
        </a>
      )}
      {secondaryButton && (
        <a href={secondaryButton.href} className="btn-secondary inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] bg-secondary px-5 text-[0.85rem] font-medium text-secondary-foreground">
          {secondaryButton.text}
        </a>
      )}
    </div>
  ) : null;

const Headline = ({ title, className, style }: { title: string; className?: string; style?: CSSProperties }) => {
  const titleRef = useRef<HTMLHeadingElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  useFitWidth(titleRef, rowRef, title);
  return (
    <h2
      ref={titleRef}
      style={{ ...headlineFill, ...style }}
      className={cn("relative w-full px-[1.5vw] text-center text-[length:clamp(3rem,15vw,20rem)] uppercase leading-[1.05] tracking-[-0.02em] [font-family:var(--font-heading)] [font-weight:var(--heading-weight)]", className)}
    >
      <div ref={rowRef} className="inline-block whitespace-nowrap">{title}</div>
    </h2>
  );
};

const YearLines = ({ count, lineRef, labels }: { count: number; lineRef: RefObject<HTMLDivElement | null>; labels: string[] }) => (
  <div
    ref={lineRef}
    aria-hidden="true"
    className="pointer-events-none absolute left-0 top-0 z-[15] flex h-full items-center justify-between px-[2vw] will-change-transform"
    style={{ width: `calc(76vw * ${count})`, maskImage: "linear-gradient(to bottom, transparent 0%, rgb(0 0 0 / 0.4) 50%, black 100%)", WebkitMaskImage: "linear-gradient(to bottom, transparent 0%, rgb(0 0 0 / 0.4) 50%, black 100%)" }}
  >
    {fieldFor(labels).map((mark, index) =>
      mark === "hash" ? (
        <div key={index} className="flex h-full w-0 shrink-0 flex-col items-center justify-between">
          <div className="h-[2.5svh] w-px bg-foreground opacity-[0.18]" />
          <div className="h-[2.5svh] w-px bg-foreground opacity-[0.18]" />
          <div className="h-[2.5svh] w-px bg-foreground opacity-[0.18]" />
        </div>
      ) : mark === "line" ? (
        <div key={index} className="h-full w-px shrink-0 bg-foreground opacity-10" />
      ) : (
        <div key={index} data-year={mark.year === "" ? undefined : ""} className="relative h-full w-0 shrink-0">
          <div className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-foreground opacity-[0.14]" />
          <p className="absolute bottom-[2svh] left-1/2 -translate-x-1/2 whitespace-nowrap text-[length:clamp(48px,min(calc(9*var(--vu)),12svh),131px)] font-normal leading-none tracking-[0.07em] text-foreground opacity-[0.12] [font-family:var(--font-heading)]">
            {mark.year}
          </p>
        </div>
      ),
    )}
  </div>
);

const Stage = ({ title, primaryButton, secondaryButton, items, texture, bare }: SlotProps) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const paneRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const yearRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();

  useEffect(() => {
    const section = sectionRef.current;
    const pane = paneRef.current;
    const track = trackRef.current;
    const yard = yearRef.current;
    if (!section || !pane || !track || !yard) return;
    const cards = Array.from(track.children) as HTMLElement[];
    const floats = reduce
      ? []
      : cards.map((card, index) =>
          card.querySelector<HTMLElement>("[data-card-box]")?.animate([{ transform: "translateY(1.3%)" }, { transform: "translateY(-1.3%)" }, { transform: "translateY(1.3%)" }], {
            duration: 6400 + (index % 3) * 1100,
            delay: -1270 * index,
            easing: "ease-in-out",
            iterations: Infinity,
          }),
        );
    let pointerX = -1;
    let pointerY = -1;
    let raf = 0;
    let boxes: { left: number; top: number; width: number; height: number }[] = [];
    let paneH = 0;
    let sectionH = 0;
    let c0 = 0;
    let cN = 0;
    let l0 = 0;
    const written = new Map<string, string>();
    const put = (key: string, apply: (value: string) => void, value: string) => {
      if (written.get(key) === value) return;
      written.set(key, value);
      apply(value);
    };
    const css = (el: HTMLElement, key: string, name: string, value: string) => put(key, (v) => el.style.setProperty(name, v), value);

    const measure = () => {
      track.style.transform = "none";
      written.delete("track");
      const trackRect = track.getBoundingClientRect();
      const paneTop = pane.getBoundingClientRect().top;
      boxes = cards.map((card) => {
        const box = card.querySelector<HTMLElement>("[data-card-box]");
        const rect = box ? box.getBoundingClientRect() : trackRect;
        return { left: rect.left - trackRect.left, top: rect.top - paneTop, width: rect.width, height: rect.height };
      });
      paneH = pane.offsetHeight || window.innerHeight;
      sectionH = section.offsetHeight;
      const first = boxes[0];
      const last = boxes[boxes.length - 1];
      c0 = first ? first.left + first.width / 2 : 0;
      cN = last ? last.left + last.width / 2 : 0;
      const step = boxes.length > 1 ? (cN - c0) / (boxes.length - 1) : 0.32 * window.innerWidth;
      yard.style.width = `${(step * (yard.children.length - 1)) / (TICKS.length + 1) + 0.04 * window.innerWidth}px`;
      l0 = yard.querySelector<HTMLElement>("[data-year]")?.offsetLeft ?? 0;
    };

    const frame = () => {
      raf = 0;
      const width = window.innerWidth;
      const sectionTop = section.getBoundingClientRect().top;
      const travel = Math.max(1, sectionH - paneH);
      const p = clamp(-sectionTop / travel);
      const paneTop = sectionTop > 0 ? sectionTop : sectionTop < -travel ? sectionTop + travel : 0;
      const pageWidth = Math.min(width, PAGE_MAX);
      const pageX = (width - pageWidth) / 2;
      const from = pageX + 0.25 * pageWidth - c0;
      const to = Math.min(from, pageX + 0.75 * pageWidth - cN);
      const trackX = from + (to - from) * p;

      put("track", (v) => (track.style.transform = v), `translate3d(${trackX.toFixed(1)}px,0,0)`);
      put("yard", (v) => (yard.style.transform = v), `translate3d(${(trackX + c0 - l0).toFixed(1)}px,0,0)`);

      if (reduce) return;
      cards.forEach((card, index) => {
        const b = boxes[index];
        if (!b) return;
        const left = trackX + b.left;
        if (left + b.width < -80 || left > width + 80) return;
        const topV = paneTop + b.top;
        const cx = left + b.width / 2;
        const cy = topV + b.height / 2;
        const v = clamp(((cx - pageX) / pageWidth - 0.5) * 2, -1, 1);
        const centre = 1 - Math.abs(v);
        let hover = 0;
        let rx = 0;
        let ry = 0;
        if (pointerX >= 0) {
          const nx = (pointerX - left) / b.width;
          const ny = (pointerY - topV) / b.height;
          hover = clamp(1 - Math.hypot(nx < 0 ? -nx : nx > 1 ? nx - 1 : 0, ny < 0 ? -ny : ny > 1 ? ny - 1 : 0) / 0.6);
          css(card, `${index}mxf`, "--mxf", clamp(nx).toFixed(3));
          css(card, `${index}myf`, "--myf", clamp(ny).toFixed(3));
          rx = clamp((pointerY - cy) / (paneH / 2), -1, 1);
          ry = clamp((pointerX - cx) / (width / 2), -1, 1);
        }
        const weight = 0.35 + 0.65 * hover;
        css(card, `${index}ry`, "--ry-pos", `${(v * (20 + ((7 * index) % 3) * 6)).toFixed(2)}deg`);
        css(card, `${index}rz`, "--rz", `${(3.5 * v + 2.4 * (index % 2 === 0 ? 1 : -1) * centre).toFixed(2)}deg`);
        css(card, `${index}hover`, "--hover", hover.toFixed(3));
        css(card, `${index}ryc`, "--ry-cursor", `${(13 * ry * weight).toFixed(2)}deg`);
        css(card, `${index}rx`, "--rx", `${(-9 * rx * weight).toFixed(2)}deg`);
        css(card, `${index}scale`, "--scale", ((0.94 + 0.1 * centre) * (1 + 0.05 * hover)).toFixed(4));
        css(card, `${index}tz`, "--tz", `${(34 * centre + 46 * hover).toFixed(1)}px`);
      });
    };

    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(frame);
    };
    const remeasure = () => {
      measure();
      schedule();
    };
    const onPointer = (event: PointerEvent) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      const rect = section.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) schedule();
    };
    measure();
    frame();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure);
    window.addEventListener("pointermove", onPointer, { passive: true });
    const observer = new ResizeObserver(remeasure);
    observer.observe(track);
    document.fonts?.ready.then(remeasure);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
      window.removeEventListener("pointermove", onPointer);
      observer.disconnect();
      floats.forEach((animation) => animation?.cancel());
    };
  }, [reduce, items.length]);

  return (
    <div
      ref={sectionRef}
      className="relative"
      style={{ height: `calc(100svh + ${Math.max(0, items.length - 1) * 45}svh)`, "--vu": "min(1vw, calc(1.8 * max(1svh, 7px)))", "--sig-drop": "max(0px, calc((100svh - 62.5 * var(--vu)) / 4))" } as CSSProperties}
    >
      <div ref={paneRef} className="pointer-events-none sticky top-0 h-svh w-full overflow-clip">
        <div className={cn("pointer-events-auto absolute inset-0 overflow-hidden", !bare && "bg-background")} style={{ isolation: "isolate" }}>
          {title && (
            <div className="pointer-events-none absolute inset-x-0 top-0 z-[5] overflow-hidden pt-[1.5svh]">
              <Headline title={title} className="pb-[0.12em]" style={bare && texture ? bareHeadline : undefined} />
            </div>
          )}
          {texture && !bare && <PebbleTexture src={TEXTURES.grass} tile="170px" className="z-[8]" />}
          <YearLines count={Math.max(5, items.length)} lineRef={yearRef} labels={yearsFor(items)} />
          {texture && !bare && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-[25] opacity-40 mix-blend-soft-light"
              style={{ backgroundImage: textureUrl(TEXTURES.light03), backgroundSize: "cover", backgroundPosition: "center", backgroundRepeat: "no-repeat" }}
            />
          )}
          <div
            ref={trackRef}
            className={cn("absolute inset-y-0 left-0 z-30 flex select-none items-center gap-[calc(16*min(100vw,1728px)/100)] will-change-transform", title && "pt-[calc(2*var(--sig-drop))]")}
            style={{ perspective: "1200px" }}
          >
            {items.map((item, index) => (
              <div key={index} className="flex w-[min(calc(24*min(1vw,1.6svh)),28svh)] shrink-0 flex-col items-center xl:w-[calc(16*var(--vu))]">
                <div className="flex w-full flex-col items-center" style={{ transform: `translateY(calc(${Y_OFFSET[index % Y_OFFSET.length]} * min(1svh, var(--vu) * 0.625)))` }}>
                  <div data-card-box className="relative aspect-[1036/1519] w-full text-[length:max(13px,calc(1.05*var(--vu)))]" style={{ perspective: "1500px" }}>
                    <MetalCard
                      item={item}
                      eager={index < 4}
                      style={{
                        transform: "translateZ(var(--tz, 0px)) rotateX(var(--rx, 0deg)) rotateY(calc(var(--ry-pos, 0deg) + var(--ry-cursor, 0deg))) rotateZ(var(--rz, 0deg)) scale(var(--scale, 1))",
                        transformStyle: "preserve-3d",
                        transition: "transform 0.2s cubic-bezier(0.22, 1, 0.36, 1)",
                        willChange: "transform",
                        filter: dropShadow,
                      }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
          {(primaryButton || secondaryButton) && (
            <div className="absolute inset-x-0 bottom-[3svh] z-[35] mx-auto flex w-full max-w-[1728px] items-end justify-center gap-8 px-[var(--gutter,2rem)]">
              <Buttons primaryButton={primaryButton} secondaryButton={secondaryButton} className="flex-nowrap" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const MobileCarousel = ({ title, primaryButton, secondaryButton, items, texture, bare }: SlotProps) => {
  const [emblaRef, emblaApi] = useEmblaCarousel({ align: "center", containScroll: false });
  const [active, setActive] = useState(0);
  const onSelect = useCallback((api: EmblaCarouselType) => setActive(api.selectedScrollSnap()), []);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect(emblaApi);
    emblaApi.on("select", onSelect).on("reInit", onSelect);
    return () => {
      emblaApi.off("select", onSelect).off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  return (
    <div className={cn("relative overflow-hidden py-16", !bare && "bg-background")} style={{ "--vu": "min(1vw, 6.3px)" } as CSSProperties}>
      {texture && !bare && <PebbleTexture src={TEXTURES.grass} tile="170px" base="var(--background)" />}
      {title && (
        <div className="relative -mb-[0.12em] overflow-hidden">
          <Headline title={title} className="pb-[0.12em]" style={texture ? (bare ? bareHeadline : texturedFill) : undefined} />
        </div>
      )}
      {(primaryButton || secondaryButton) && (
        <div className="relative mt-5 flex flex-col items-center gap-5 px-[var(--gutter,1.25rem)] text-center">
          <Buttons primaryButton={primaryButton} secondaryButton={secondaryButton} className="justify-center" />
        </div>
      )}
      <div ref={emblaRef} className="relative mx-auto mt-[clamp(2rem,9vw,3rem)] w-full cursor-grab overflow-hidden active:cursor-grabbing">
        <div className="flex">
          {items.map((item, index) => (
            <div key={index} className={cn("min-w-0 shrink-0 basis-[68%] px-[2%] transition-transform duration-300", index !== active && "scale-90")}>
              <div className="relative aspect-[1036/1519] w-full text-[0.95rem]">
                <MetalCard item={item} eager={index < 2} sizes="75vw" style={{ filter: dropShadow }} />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="relative mt-[clamp(1.75rem,8vw,2.5rem)] flex items-center justify-center gap-[0.9rem]">
        {items.map((item, index) => (
          <button
            key={index}
            type="button"
            aria-label={item.title}
            aria-current={index === active}
            onClick={() => emblaApi?.scrollTo(index)}
            className={cn("h-[0.3rem] rounded-full transition-[width,background-color] duration-300", index === active ? "w-[1.1rem] bg-foreground" : "w-[0.3rem] bg-foreground/35")}
          />
        ))}
      </div>
    </div>
  );
};

const TimelineCardField = ({
  title,
  primaryButton,
  secondaryButton,
  items = DEFAULT_ITEMS,
  texture = false,
  bare = false,
  ariaLabel,
  className,
}: TimelineCardFieldProps) => {
  const bleedRef = useRef<HTMLDivElement>(null);
  useFullBleed(bleedRef);
  const ref = useRef<HTMLElement>(null);
  const desktop = useDesktop();
  usePreloadImages(ref, "200%");
  const props = { title, primaryButton, secondaryButton, items, texture, bare };

  return (
    <div ref={bleedRef} className="relative mx-[calc(50%-50vw+var(--sbw,0px)/2)] w-[calc(100vw-var(--sbw,0px))] max-w-none">
      <section ref={ref} aria-label={ariaLabel ?? title ?? "Timeline"} className={cn("relative text-foreground", className)}>
        {desktop ? <Stage {...props} /> : <MobileCarousel {...props} />}
      </section>
    </div>
  );
};

export default TimelineCardField;
