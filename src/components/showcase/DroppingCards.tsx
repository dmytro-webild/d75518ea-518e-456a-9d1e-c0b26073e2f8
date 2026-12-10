"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Draggable } from "gsap/Draggable";
import { CustomEase } from "gsap/CustomEase";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(Draggable, CustomEase);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type DroppingCard = { title: string; description: string; imageSrc: string; imageAlt?: string };

export type DroppingCardsProps = {
  items: DroppingCard[];
  visibleCount?: number;
  duration?: number;
  dragThresholdPercent?: number;
  ariaLabel?: string;
  className?: string;
};

const tones = ["bg-accent text-accent-foreground", "bg-card text-card-foreground", "bg-primary text-primary-foreground"];

const minTotalForLoop = 5;

const DroppingCards = ({
  items,
  visibleCount = 4,
  duration = 0.75,
  dragThresholdPercent = 20,
  ariaLabel = "Card stack",
  className,
}: DroppingCardsProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const collectionRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const prevRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const count = items.length;
  const total = count >= 3 && count < minTotalForLoop ? Math.ceil(minTotalForLoop / count) * count : count;

  useGSAP(
    () => {
      const stackEl = ref.current;
      const collectionEl = collectionRef.current;
      const list = listRef.current;
      const nextBtn = nextRef.current;
      const prevBtn = prevRef.current;
      if (!stackEl || !collectionEl || !list || !nextBtn || !prevBtn) return;
      const cards = Array.from(list.querySelectorAll<HTMLElement>("[data-card]"));
      if (cards.length < 3) return;
      if (!CustomEase.get("osmo")) CustomEase.create("osmo", "0.625, 0.05, 0, 1");
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const dur = reduce ? 0.01 : duration;
      const length = cards.length;
      let activeIndex = 0;
      let isAnimating = false;
      let dragCard: HTMLElement | null = null;
      let draggable: Draggable | null = null;
      let limitX = 1;
      let limitY = 1;
      let stepX = 0;
      let stepY = 0;
      let isActive = false;

      const mod = (n: number, m: number) => ((n % m) + m) % m;
      const cardAt = (offset: number) => cards[mod(activeIndex + offset, length)];

      const updateOffsets = () => {
        const styles = getComputedStyle(collectionEl);
        const padRight = parseFloat(styles.paddingRight) || 0;
        const padLeft = parseFloat(styles.paddingLeft) || 0;
        const padBottom = parseFloat(styles.paddingBottom) || 0;
        const padTop = parseFloat(styles.paddingTop) || 0;
        const steps = Math.max(1, visibleCount - 1);
        stepX = (Math.max(padRight, padLeft) / steps) * (padLeft > padRight ? -1 : 1);
        stepY = (Math.max(padBottom, padTop) / steps) * (padTop > padBottom ? -1 : 1);
      };

      const magnetize = (raw: number, limit: number) => (Math.sign(raw) || 1) * limit * Math.tanh(Math.abs(raw) / limit);

      const applyState = () => {
        updateOffsets();
        cards.forEach((card) => {
          gsap.set(card, { opacity: 0, pointerEvents: "none", zIndex: 0, x: 0, y: 0, xPercent: 0, yPercent: 0, touchAction: "auto" });
          card.setAttribute("aria-hidden", "true");
        });
        for (let depth = 0; depth < visibleCount; depth++) {
          const card = cardAt(depth);
          gsap.set(card, { opacity: 1, zIndex: 999 - depth, pointerEvents: depth === 0 ? "auto" : "none", x: stepX * depth, y: stepY * depth });
        }
        dragCard = cardAt(0);
        dragCard.setAttribute("aria-hidden", "false");
        gsap.set(dragCard, { touchAction: "none" });
        const rect = dragCard.getBoundingClientRect();
        limitX = rect.width || 1;
        limitY = rect.height || 1;
        draggable?.kill();
        const card = dragCard;
        [draggable] = Draggable.create(card, {
          type: "x,y",
          inertia: false,
          onPress() {
            if (isAnimating) return;
            gsap.killTweensOf(card);
            gsap.set(card, { zIndex: 2000, opacity: 1 });
          },
          onDrag() {
            if (isAnimating) return;
            gsap.set(card, { x: magnetize(this.x, limitX), y: magnetize(this.y, limitY), opacity: 1 });
          },
          onRelease() {
            if (isAnimating) return;
            const currentX = Number(gsap.getProperty(card, "x"));
            const currentY = Number(gsap.getProperty(card, "y"));
            const moved = Math.max((Math.abs(currentX) / limitX) * 100, (Math.abs(currentY) / limitY) * 100);
            if (moved >= dragThresholdPercent) {
              animateNext(true, currentX, currentY);
              return;
            }
            gsap.to(card, { x: 0, y: 0, opacity: 1, duration: reduce ? 0.01 : 1, ease: "elastic.out(1, 0.7)", onComplete: applyState });
          },
        });
      };

      const animateNext = (fromDrag = false, releaseX = 0, releaseY = 0) => {
        if (isAnimating) return;
        isAnimating = true;
        const outgoing = cardAt(0);
        const incomingBack = cardAt(visibleCount);
        const tl = gsap.timeline({
          defaults: { duration: dur, ease: "osmo" },
          onComplete: () => {
            activeIndex = mod(activeIndex + 1, length);
            applyState();
            isAnimating = false;
          },
        });
        gsap.set(outgoing, { zIndex: 2000, opacity: 1 });
        if (fromDrag) gsap.set(outgoing, { x: releaseX, y: releaseY });
        tl.to(outgoing, { yPercent: 200 }, 0);
        tl.to(outgoing, { opacity: 0, duration: dur * 0.2, ease: "none" }, dur * 0.4);
        for (let depth = 1; depth < visibleCount; depth++) {
          tl.to(cardAt(depth), { zIndex: 999 - (depth - 1), x: stepX * (depth - 1), y: stepY * (depth - 1) }, 0);
        }
        gsap.set(incomingBack, { opacity: 0, zIndex: 999 - visibleCount, x: stepX * visibleCount, y: stepY * visibleCount });
        tl.to(incomingBack, { opacity: 1, x: stepX * (visibleCount - 1), y: stepY * (visibleCount - 1) }, 0);
      };

      const animatePrev = () => {
        if (isAnimating) return;
        isAnimating = true;
        const incomingTop = cardAt(-1);
        const leavingBack = cardAt(visibleCount - 1);
        const tl = gsap.timeline({
          defaults: { duration: dur, ease: "osmo" },
          onComplete: () => {
            activeIndex = mod(activeIndex - 1, length);
            applyState();
            isAnimating = false;
          },
        });
        gsap.set(leavingBack, { zIndex: 1 });
        gsap.set(incomingTop, { opacity: 0, x: 0, y: 0, xPercent: 0, yPercent: -200, zIndex: 2000 });
        tl.to(incomingTop, { yPercent: 0 }, 0);
        tl.to(incomingTop, { opacity: 1, duration: dur * 0.2, ease: "none" }, dur * 0.3);
        for (let depth = 0; depth < visibleCount - 1; depth++) {
          tl.to(cardAt(depth), { zIndex: 999 - (depth + 1), x: stepX * (depth + 1), y: stepY * (depth + 1) }, 0);
        }
        tl.to(leavingBack, { opacity: 0, x: stepX * visibleCount, y: stepY * visibleCount }, 0);
      };

      const io = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            isActive = entry.isIntersecting && entry.intersectionRatio >= 0.6;
          });
        },
        { threshold: [0, 0.6, 1] },
      );
      io.observe(stackEl);

      const onKeyDown = (e: KeyboardEvent) => {
        if (!isActive || isAnimating) return;
        const target = e.target as HTMLElement | null;
        const tag = target?.tagName?.toLowerCase() ?? "";
        if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) return;
        if (e.key === "ArrowRight") {
          e.preventDefault();
          animateNext(false);
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          animatePrev();
        }
      };
      window.addEventListener("keydown", onKeyDown);

      const onNext = () => animateNext(false);
      nextBtn.addEventListener("click", onNext);
      prevBtn.addEventListener("click", animatePrev);

      const ro = new ResizeObserver(() => {
        if (!isAnimating) applyState();
      });
      ro.observe(stackEl);

      return () => {
        io.disconnect();
        ro.disconnect();
        window.removeEventListener("keydown", onKeyDown);
        nextBtn.removeEventListener("click", onNext);
        prevBtn.removeEventListener("click", animatePrev);
        draggable?.kill();
      };
    },
    { scope: ref, dependencies: [total, visibleCount, duration, dragThresholdPercent] },
  );

  return (
    <div ref={ref} role="region" aria-roledescription="carousel" aria-label={ariaLabel} className={cn("flex flex-col items-center gap-[2em]", className)}>
      <div ref={collectionRef} className="pb-[4.5em] pr-[4.5em] md:pb-[7.5em] md:pr-[7.5em]">
        <div ref={listRef} className="relative flex items-center justify-center">
          {Array.from({ length: total }, (_, i) => {
            const item = items[i % count];
            return (
              <div key={i} data-card className="absolute select-none will-change-[transform,opacity] first:relative">
                <div
                  className={cn(
                    "flex aspect-[2/3] w-[calc(100vw-6.5em)] cursor-grab flex-col-reverse gap-[1.5em] overflow-hidden rounded-[1.5em] p-[1em] active:cursor-grabbing md:aspect-[16/10] md:w-[min(52em,100vw-10em)] md:flex-row md:gap-[2em]",
                    tones[(i % count) % tones.length],
                  )}
                >
                  <div className="flex flex-col-reverse justify-between gap-[1em] px-[0.5em] pb-[0.5em] md:w-[46%] md:flex-col md:p-[1.5em]">
                    <p className="text-[1em] leading-[1.45] text-balance md:text-[1.125em]">{item.description}</p>
                    <h3 className="text-[2.5em] leading-none md:text-[4.25em]">{item.title}</h3>
                  </div>
                  <div className="relative min-h-0 flex-1 overflow-hidden rounded-[0.75em] bg-muted">
                    <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex gap-[0.375em]">
        <button ref={prevRef} type="button" aria-label="Previous card" className="group/ctrl -scale-x-100 cursor-pointer rounded-full">
          <div className="relative flex h-[3em] w-[3em] flex-none items-center justify-center rounded-full bg-muted text-foreground transition-transform duration-300 ease-[ease] group-hover/ctrl:-translate-y-[0.25em]">
            <svg viewBox="0 0 18 18" fill="none" aria-hidden className="w-[40%]">
              <path d="M2 9h13M10 4l5 5-5 5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </button>
        <button ref={nextRef} type="button" aria-label="Next card" className="group/ctrl cursor-pointer rounded-full">
          <div className="relative flex h-[3em] w-[3em] flex-none items-center justify-center rounded-full bg-foreground text-background transition-transform duration-300 ease-[ease] group-hover/ctrl:-translate-y-[0.25em]">
            <svg viewBox="0 0 18 18" fill="none" aria-hidden className="w-[40%]">
              <path d="M2 9h13M10 4l5 5-5 5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
        </button>
      </div>
    </div>
  );
};

export default DroppingCards;
