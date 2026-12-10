"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { gsap } from "gsap";
import { useLenis } from "lenis/react";

export type ScrollWheelListItem = {
  name: string;
  imageSrc: string;
  imageAlt?: string;
  href?: string;
};

export type ScrollWheelListProps = {
  heading: string;
  mutedHeading?: string;
  items: ScrollWheelListItem[];
  className?: string;
  ariaLabel?: string;
};

const STEP = 32;

const ScrollWheelList = ({ heading, mutedHeading, items, className = "", ariaLabel }: ScrollWheelListProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const lenis = useLenis();
  const lenisRef = useRef(lenis);
  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const track = root.querySelector<HTMLElement>("[data-track]");
    const stage = root.querySelector<HTMLElement>("[data-stage]");
    const list = root.querySelector<HTMLElement>("[data-list]");
    const marker = root.querySelector<HTMLElement>("[data-marker]");
    const scene = root.querySelector<HTMLElement>("[data-scene]");
    const rim = root.querySelector<HTMLElement>("[data-rim]");
    const rows = [...root.querySelectorAll<HTMLElement>("[data-row]")];
    const cards = [...root.querySelectorAll<HTMLElement>("[data-card]")];
    if (!track || !stage || !list || !marker || !scene || !rim || rows.length < 2 || rows.length !== cards.length) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const last = rows.length - 1;
    const listeners = new AbortController();
    let radius = 0;
    let turn = "rotateX";
    let sign = 1;
    let current = -1;
    let shown = -1;
    let smooth = 0;
    let frameId = 0;

    const placeMarker = (index: number, instant: boolean) => {
      const row = rows[index];
      const y = row.offsetTop + row.offsetHeight / 2;
      if (instant || reduced) gsap.set(marker, { y });
      else gsap.to(marker, { y, duration: 0.6, ease: "expo.out", overwrite: true });
    };

    const select = (index: number) => {
      const first = current < 0;
      current = index;
      rows.forEach((row, i) => row.toggleAttribute("data-active", i === index));
      placeMarker(index, first);
    };

    const render = (position: number) => {
      rim.style.transform = `translateZ(${-radius}px) ${turn}(${sign * position * STEP}deg)`;
      cards.forEach((card, i) => {
        card.style.opacity = Math.max(0, 1 - Math.abs(i - position) * 0.45).toFixed(3);
      });
      const index = Math.round(position);
      if (index !== current) select(index);
    };

    const measureEmptySpace = () => {
      const cardTop = scene.offsetTop + cards[0].offsetTop;
      const cardBottom = cardTop + cards[0].offsetHeight;
      const listBottom = list.offsetTop + list.offsetHeight;
      root.style.setProperty("--space-above", `${Math.min(list.offsetTop, cardTop)}px`);
      root.style.setProperty("--space-below", `${stage.offsetHeight - Math.max(listBottom, cardBottom)}px`);
    };

    const layout = () => {
      const sideways = getComputedStyle(scene).getPropertyValue("--axis").trim() === "y";
      turn = sideways ? "rotateY" : "rotateX";
      sign = sideways ? -1 : 1;
      const extent = sideways ? cards[0].offsetWidth : cards[0].offsetHeight;
      radius = extent * 1.94;
      scene.style.perspective = `${extent * 4.69}px`;
      cards.forEach((card, i) => {
        card.style.transform = `${turn}(${-sign * i * STEP}deg) translateZ(${radius}px)`;
      });
      measureEmptySpace();
      shown = -1;
      if (current >= 0) placeMarker(current, true);
    };

    const frame = () => {
      const box = track.getBoundingClientRect();
      const range = box.height - window.innerHeight;
      const target = (range > 0 ? Math.min(1, Math.max(0, -box.top / range)) : 0) * last;
      smooth = reduced ? target : smooth + (target - smooth) * 0.1;
      if (Math.abs(target - smooth) < 0.0005) smooth = target;
      if (smooth !== shown) {
        shown = smooth;
        render(shown);
      }
      frameId = requestAnimationFrame(frame);
    };

    rows.forEach((row, i) => {
      row.addEventListener(
        "click",
        (event) => {
          if (items[i]?.href) return;
          event.preventDefault();
          const box = track.getBoundingClientRect();
          const range = box.height - window.innerHeight;
          const top = window.scrollY + box.top + (range * i) / last;
          if (lenisRef.current) lenisRef.current.scrollTo(top);
          else window.scrollTo({ top, behavior: "smooth" });
        },
        { signal: listeners.signal },
      );
    });

    layout();
    window.addEventListener("resize", layout, { signal: listeners.signal });
    document.fonts?.ready.then(() => {
      if (!listeners.signal.aborted) layout();
    });
    frameId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(frameId);
      listeners.abort();
      gsap.killTweensOf(marker);
      gsap.set([marker, ...cards], { clearProps: "all" });
      scene.style.perspective = "";
      rim.style.transform = "";
      rows.forEach((row) => row.removeAttribute("data-active"));
      root.style.removeProperty("--space-above");
      root.style.removeProperty("--space-below");
    };
  }, [items]);

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel}
      style={{ "--count": items.length } as CSSProperties}
      className={`relative bg-background py-24 text-foreground [--gutter:8vw] max-[879px]:py-14 max-[767px]:portrait:[--gutter:1.25rem] ${className}`}
    >
      <header className="mb-[11.375rem] px-[var(--gutter)] max-[879px]:mb-6 max-[767px]:mb-[4.8125rem]">
        <h2 className="m-0 max-w-[17em] text-[clamp(2rem,4.2vw,3.5rem)] leading-[0.98] tracking-[-0.03em] text-balance">
          {heading}
          {mutedHeading ? <em className="ml-[0.25em] not-italic text-muted-foreground">{mutedHeading}</em> : null}
        </h2>
      </header>

      <div
        data-track
        className="mt-[calc(-1*var(--space-above,0px))] mb-[calc(-1*var(--space-below,0px))] h-[calc(100vh_+_(var(--count)_-_1)_*_57vh)]"
      >
        <div
          data-stage
          className="sticky top-0 flex h-dvh items-center overflow-hidden max-[767px]:portrait:flex-col max-[767px]:portrait:items-stretch max-[767px]:portrait:pt-[8vh]"
        >
          <ul
            data-list
            className="relative m-0 flex-none list-none p-0 pl-[calc(var(--gutter)_+_3vw)] text-[length:min(3.2vw,5.6vh,3.125rem)] leading-[1.12] max-[767px]:portrait:pl-[calc(var(--gutter)_+_8vw)] max-[767px]:portrait:text-[length:min(6.4vw,4.4vh)] max-[767px]:portrait:leading-[1.3]"
          >
            <li
              data-marker
              aria-hidden="true"
              className="absolute top-0 left-[var(--gutter)] -mt-[1vw] size-[2vw] will-change-transform max-[767px]:portrait:-mt-[0.4375em] max-[767px]:portrait:size-[0.875em]"
            >
              <svg viewBox="0 0 24 24" className="block size-full fill-none stroke-current stroke-2">
                <path d="M3 12h17M13 5l7 7-7 7" />
              </svg>
            </li>
            {items.map((item, i) => (
              <li key={`${item.name}-${i}`} data-row className="group">
                <a
                  href={item.href ?? "#"}
                  className="inline-block whitespace-nowrap text-inherit no-underline opacity-30 transition-opacity duration-[600ms] ease-[cubic-bezier(0.19,1,0.22,1)] group-data-[active]:opacity-100"
                >
                  {item.name}
                </a>
              </li>
            ))}
          </ul>

          <div
            data-scene
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-[var(--gutter)] bottom-0 w-[30vw] [--axis:x] [container-type:size] max-[767px]:portrait:relative max-[767px]:portrait:inset-auto max-[767px]:portrait:mt-[4vh] max-[767px]:portrait:min-h-0 max-[767px]:portrait:w-auto max-[767px]:portrait:flex-1 max-[767px]:portrait:[--axis:y]"
          >
            <div data-rim className="absolute inset-0 [transform-style:preserve-3d] will-change-transform">
              {items.map((item, i) => (
                <figure
                  key={`${item.imageSrc}-${i}`}
                  data-card
                  className="absolute inset-0 m-auto h-[32cqh] w-[min(100%,64cqh)] overflow-hidden [backface-visibility:hidden] will-change-[transform,opacity] max-[767px]:portrait:h-[min(58.67cqw,86cqh)] max-[767px]:portrait:w-[min(44cqw,64.5cqh)]"
                >
                  <img src={item.imageSrc} alt="" loading="lazy" decoding="async" className="block size-full object-cover" />
                </figure>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScrollWheelList;
