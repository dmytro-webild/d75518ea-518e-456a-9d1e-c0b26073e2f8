"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";

gsap.registerPlugin(ScrollTrigger, CustomEase);

type FoldCardItem = { label?: string; number?: string; description: string; imageSrc: string; imageAlt?: string };

type PinnedFoldCardStackProps = {
  title: string;
  description?: string;
  items: FoldCardItem[];
  ariaLabel?: string;
  className?: string;
};

const settings = {
  scroll: { perCard: 100, scrub: 0.5, overlap: 0.22, stagger: 0.012, ease: "0.455,0.03,0.515,0.955" },
  stack: { perspective: 21, offset: 9.5, depth: -32 },
  exit: { lift: -100, tilt: 14 },
  title: { shift: -96, tilt: 38 },
  content: { shift: -48, tilt: 38 },
  stackedLayout: { maxWidth: 880 },
  mobile: { maxWidth: 767, pinOffset: 84, perspective: 104 },
};

const PinnedFoldCardStack = ({ title, description, items, ariaLabel, className = "" }: PinnedFoldCardStackProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const runwayRef = useRef<HTMLDivElement>(null);
  const stackRef = useRef<HTMLDivElement>(null);
  const [reduce] = useState(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    const root = rootRef.current;
    const runway = runwayRef.current;
    const stack = stackRef.current;
    if (!root || !runway || !stack || reduce) return;
    const cards = [...root.querySelectorAll<HTMLElement>("[data-card]")];
    if (cards.length === 0) return;

    const ease = CustomEase.create("pinned-fold-card-stack", settings.scroll.ease);
    let context: gsap.Context | undefined;
    let resizeFrame = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;

    const mobile = () => window.innerWidth <= settings.mobile.maxWidth;
    const stackedLayout = () => window.innerWidth <= settings.stackedLayout.maxWidth;
    const perspective = () => (mobile() ? settings.mobile.perspective : (settings.stack.perspective / 100) * window.innerWidth);
    const pinOffset = () => (mobile() ? settings.mobile.pinOffset : Math.max(0, (window.innerHeight - stack.offsetHeight) / 2));
    const runwayHeight = () => cards.length * (settings.scroll.perCard / 100) * window.innerHeight;
    const restPose = (slot: number) => ({ yPercent: settings.stack.offset * slot, z: settings.stack.depth * slot });

    const build = () => {
      context?.revert();
      context = gsap.context(() => {
        runway.style.height = `${Math.round(runwayHeight())}px`;
        stack.style.perspective = `${Math.round(perspective())}px`;
        cards.forEach((card, index) => {
          gsap.set(card, { zIndex: cards.length - index, ...restPose(index) });
        });

        const timeline = gsap.timeline({
          defaults: { duration: 1, ease },
          scrollTrigger: {
            trigger: runway,
            start: () => `top top+=${Math.round(pinOffset())}`,
            end: "bottom top",
            pin: stack,
            pinSpacing: false,
            scrub: settings.scroll.scrub > 0 ? settings.scroll.scrub : true,
            invalidateOnRefresh: true,
          },
        });

        cards.forEach((card, index) => {
          timeline.to(card, { y: () => (settings.exit.lift / 100) * window.innerHeight, rotationX: settings.exit.tilt }, index > 0 ? `-=${settings.scroll.overlap}` : 0);
          const recent = timeline.recent();
          const start = recent && typeof recent !== "function" ? recent.startTime() : 0;

          if (!stackedLayout()) {
            timeline.to(card.querySelectorAll("[data-card-title]"), { y: settings.title.shift, rotationX: settings.title.tilt }, start);
            timeline.to(card.querySelectorAll("[data-card-content]"), { y: settings.content.shift, rotationX: settings.content.tilt }, start);
          }

          for (let behind = index + 1; behind < cards.length; behind += 1) {
            timeline.to(cards[behind], restPose(behind - index - 1), start + settings.scroll.stagger * (behind - index));
          }
        });
      }, root);
      ScrollTrigger.refresh();
    };

    const onResize = () => {
      if (width === window.innerWidth && height === window.innerHeight) return;
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        width = window.innerWidth;
        height = window.innerHeight;
        build();
      });
    };

    build();
    window.addEventListener("resize", onResize);

    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(resizeFrame);
      context?.revert();
      runway.style.height = "";
      stack.style.perspective = "";
    };
  }, [items, reduce]);

  return (
    <section ref={rootRef} aria-label={ariaLabel ?? title} className={`relative w-full bg-background px-[1rem] py-[3.5rem] text-foreground md:px-[1.5rem] min-[880px]:px-[2rem] min-[880px]:py-[6rem] ${className}`}>
      <header className="mb-[3.4rem] flex flex-col items-center text-center md:mb-[4.3rem] min-[880px]:mb-[6.8rem]">
        <h2 className="m-0 max-w-[13em] text-balance text-[clamp(2rem,4.2vw,3.5rem)] leading-[0.98]">{title}</h2>
        {description ? <p className="m-0 mt-[0.75rem] max-w-[34ch] text-pretty text-[1.2rem] leading-[1.35] text-muted-foreground">{description}</p> : null}
      </header>

      <div ref={runwayRef} className="relative">
        <div ref={stackRef} className="relative mx-auto w-[min(100%,77.5rem)]">
          {items.map((item, i) => (
            <article
              key={`${item.imageSrc}-${i}`}
              data-card
              className={`${reduce && i > 0 ? "mt-[1rem]" : ""} ${reduce || i === 0 ? "relative" : "absolute left-0 top-0"} flex w-full flex-col overflow-hidden rounded-[1.25rem] bg-card text-card-foreground [backface-visibility:hidden] md:rounded-[1.5rem] min-[880px]:grid min-[880px]:h-[min(82svh,42.5rem)] min-[880px]:min-h-[35rem] min-[880px]:grid-cols-[minmax(0,1fr)_minmax(22rem,calc(36%+2rem))] min-[880px]:rounded-[2rem]`}
            >
              <div className="flex min-h-[18.75rem] min-w-0 flex-col justify-between p-[1rem] min-[480px]:p-[1.25rem] md:min-h-[21.25rem] md:p-[1.5rem] min-[880px]:min-h-0 min-[880px]:p-[2.5rem]">
                <h3 data-card-title className="m-0 text-[clamp(2.25rem,5vw,4rem)] leading-none">
                  {item.label ?? "Feature"}
                  <br />
                  {item.number ?? String(i + 1).padStart(2, "0")}
                </h3>
                <div data-card-content className="flex flex-col items-start gap-[1.5rem]">
                  <p className="m-0 w-full max-w-[44ch] text-pretty text-[clamp(1rem,1.6vw,1.375rem)] leading-[1.4] text-muted-foreground min-[880px]:w-[min(75%,34rem)]">{item.description}</p>
                </div>
              </div>
              <div aria-hidden="true" className="relative order-first m-[0.5rem] mb-0 h-[13.75rem] min-h-0 min-w-0 flex-none overflow-hidden rounded-[1.125rem] bg-muted md:h-[18.75rem] min-[880px]:order-none min-[880px]:m-[0.5rem] min-[880px]:ml-0 min-[880px]:h-auto min-[880px]:rounded-[1.5rem]">
                <img src={item.imageSrc} alt={item.imageAlt ?? ""} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PinnedFoldCardStack;
