"use client";

import { useEffect, useId, useRef } from "react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(SplitText);

type QuoteItem = { quote: string; name: string; role: string; avatarSrc: string };

type MaskedLineQuoteCarouselProps = {
  items: QuoteItem[];
  title: string;
  mutedTitle?: string;
  autoplayMs?: number;
  ariaLabel?: string;
  className?: string;
};

type SlideSplit = { quote: SplitText; person: SplitText[]; avatar: HTMLElement };

const motion = {
  travel: 110,
  hiddenAvatarScale: 0.72,
  ease: { progressFill: "none", out: "expo.out", in: "expo.out" },
  quote: { outDuration: 1.5, inDuration: 1.5, inDelay: 0.3, stagger: 0.055 },
  person: { outDuration: 1.3, inDuration: 1.3, stagger: 0.06, outDelay: 0, inDelay: 0.3 },
  avatar: { outDuration: 1.3, inDuration: 1.3, outDelay: 0, inDelay: 0.3 },
  progress: { outDuration: 0.52, restartDelay: 0.53 },
  unlockBeforeEnd: 0.7,
};

const ARROW = "M0 8.88482V6.76069L13.2244 6.78353L12.8362 6.3724L7.94837 1.50745L9.41014 0L17.2672 7.81133L9.43298 15.6455L7.94837 14.1381L13.2473 8.86198L0 8.88482Z";

const MaskedLineQuoteCarousel = ({ items, title, mutedTitle, autoplayMs = 4000, ariaLabel, className = "" }: MaskedLineQuoteCarouselProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const stageId = useId();

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const slides = [...root.querySelectorAll<HTMLElement>("[data-slide]")];
    const previousButton = root.querySelector<HTMLButtonElement>("[data-previous]");
    const nextButton = root.querySelector<HTMLButtonElement>("[data-next]");
    const progress = root.querySelector<HTMLElement>("[data-progress]");
    if (slides.length < 2 || !previousButton || !nextButton || !progress) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const controller = new AbortController();
    let activeIndex = 0;
    let progressTween: gsap.core.Tween | undefined;
    let transition: gsap.core.Timeline | null = null;
    let splitSlides: SlideSplit[] = [];
    let destroyed = false;

    const normalizeIndex = (index: number) => (index + slides.length) % slides.length;
    const profileLines = (data: SlideSplit) => data.person.flatMap((split) => split.lines);
    const updateAccessibility = () => {
      slides.forEach((slide, index) => slide.setAttribute("aria-hidden", String(index !== activeIndex)));
    };

    const startProgress = () => {
      progressTween?.kill();
      gsap.set(progress, { scaleX: 0, autoAlpha: reduce ? 0 : 1 });
      if (reduce) return;
      progressTween = gsap.to(progress, { scaleX: 1, duration: autoplayMs / 1000, ease: motion.ease.progressFill, onComplete: () => requestMove(1) });
    };

    const goTo = (requestedIndex: number) => {
      if (!splitSlides.length) return;
      const nextIndex = normalizeIndex(requestedIndex);
      if (nextIndex === activeIndex) return;
      progressTween?.kill();

      const outgoingIndex = activeIndex;
      const outgoing = splitSlides[outgoingIndex];
      const incoming = splitSlides[nextIndex];
      const outgoingSlide = slides[outgoingIndex];
      const incomingSlide = slides[nextIndex];
      const outgoingPerson = profileLines(outgoing);
      const incomingPerson = profileLines(incoming);

      activeIndex = nextIndex;
      updateAccessibility();

      gsap.set(outgoingSlide, { autoAlpha: 1, zIndex: 1 });
      gsap.set(incomingSlide, { autoAlpha: 1, zIndex: 2 });
      gsap.set(incoming.quote.lines, { yPercent: motion.travel });
      gsap.set(incomingPerson, { yPercent: motion.travel });
      gsap.set(incoming.avatar, { clipPath: "circle(0% at 50% 50%)", scale: motion.hiddenAvatarScale });

      transition = gsap
        .timeline({
          onComplete: () => {
            gsap.set(outgoingSlide, { autoAlpha: 0, zIndex: 0 });
            gsap.set(outgoing.quote.lines, { yPercent: motion.travel });
            gsap.set(outgoingPerson, { yPercent: motion.travel });
            gsap.set(outgoing.avatar, { clipPath: "circle(0% at 50% 50%)", scale: motion.hiddenAvatarScale });
            transition = null;
          },
        })
        .addLabel("out", 0)
        .to(outgoing.quote.lines, { yPercent: -motion.travel, duration: motion.quote.outDuration, stagger: motion.quote.stagger, ease: motion.ease.out }, "out")
        .to(outgoingPerson, { yPercent: -motion.travel, duration: motion.person.outDuration, stagger: motion.person.stagger, ease: motion.ease.out }, `out+=${motion.person.outDelay}`)
        .to(outgoing.avatar, { clipPath: "circle(0% at 50% 50%)", scale: motion.hiddenAvatarScale, duration: motion.avatar.outDuration, ease: motion.ease.out }, `out+=${motion.avatar.outDelay}`)
        .addLabel("in", motion.quote.inDelay)
        .to(progress, { autoAlpha: 0, duration: motion.progress.outDuration, ease: motion.ease.out }, "out")
        .to(incoming.quote.lines, { yPercent: 0, duration: motion.quote.inDuration, stagger: motion.quote.stagger, ease: motion.ease.in }, "in")
        .to(incoming.avatar, { clipPath: "circle(50% at 50% 50%)", scale: 1, duration: motion.avatar.inDuration, ease: motion.ease.in }, `in+=${motion.avatar.inDelay}`)
        .to(incomingPerson, { yPercent: 0, duration: motion.person.inDuration, stagger: motion.person.stagger, ease: motion.ease.in }, `in+=${motion.person.inDelay}`)
        .call(startProgress, [], `in+=${motion.progress.restartDelay}`);
    };

    const requestMove = (direction: number) => {
      if (!splitSlides.length) return;
      if (transition?.isActive()) {
        const remaining = transition.duration() - transition.time();
        if (remaining > motion.unlockBeforeEnd) return;
        transition.progress(1);
      }
      goTo(activeIndex + direction);
    };

    const prepare = () => {
      const createSplit = (element: Element, slideIndex: number) =>
        SplitText.create(element, {
          type: "lines",
          mask: "lines",
          linesClass: "split-line",
          autoSplit: true,
          onSplit(instance: SplitText) {
            return gsap.set(instance.lines, { yPercent: slideIndex === activeIndex ? 0 : motion.travel });
          },
        });

      splitSlides = slides.map((slide, index) => ({
        quote: createSplit(slide.querySelector("[data-quote]") as Element, index),
        person: [...slide.querySelectorAll("[data-person-line]")].map((line) => createSplit(line, index)),
        avatar: slide.querySelector("[data-avatar]") as HTMLElement,
      }));

      slides.forEach((slide, index) => {
        gsap.set(slide, { autoAlpha: index === activeIndex ? 1 : 0, zIndex: index === activeIndex ? 1 : 0 });
        gsap.set(splitSlides[index].avatar, {
          clipPath: index === activeIndex ? "circle(50% at 50% 50%)" : "circle(0% at 50% 50%)",
          scale: index === activeIndex ? 1 : motion.hiddenAvatarScale,
        });
      });

      updateAccessibility();
      startProgress();
    };

    previousButton.addEventListener("click", () => requestMove(-1), { signal: controller.signal });
    nextButton.addEventListener("click", () => requestMove(1), { signal: controller.signal });

    (document.fonts?.ready ?? Promise.resolve()).then(() => {
      if (!destroyed) prepare();
    });

    return () => {
      destroyed = true;
      controller.abort();
      progressTween?.kill();
      transition?.kill();
      splitSlides.forEach((slide) => {
        slide.quote.revert();
        slide.person.forEach((split) => split.revert());
      });
      gsap.set(slides, { clearProps: "opacity,visibility,zIndex" });
      gsap.set(
        splitSlides.map((slide) => slide.avatar),
        { clearProps: "clipPath,transform" },
      );
      gsap.set(progress, { clearProps: "transform,opacity,visibility" });
    };
  }, [items, autoplayMs]);

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel ?? title}
      className={`w-full bg-background px-[1.25rem] py-[3.5rem] text-foreground min-[880px]:px-[2.5rem] min-[880px]:py-[6rem] [&_.split-line]:will-change-transform [&_.split-line-mask]:overflow-clip [&_[data-quote]_.split-line-mask]:[clip-path:inset(0.2em_0_0)] ${className}`}
    >
      <header className="mb-[3.5rem] min-[880px]:mb-[5.8rem]">
        <h2 className="m-0 max-w-[17em] text-balance text-[clamp(2rem,4.2vw,3.5rem)] leading-[0.98]">
          {title}
          {mutedTitle ? <em className="not-italic text-muted-foreground"> {mutedTitle}</em> : null}
        </h2>
      </header>

      <div aria-hidden="true" className="h-[0.1875rem] overflow-hidden bg-border">
        <div data-progress className="h-full w-full origin-left scale-x-0 bg-foreground will-change-transform" />
      </div>

      <div className="mt-[3rem] grid grid-cols-1 gap-[2.5rem] min-[880px]:mt-[4.5rem] min-[880px]:grid-cols-[0.4fr_1fr] min-[880px]:gap-[clamp(3rem,6vw,6rem)]">
        <nav aria-label="Testimonial controls" className="order-2 flex items-start gap-[1rem] min-[880px]:order-1">
          {[
            { key: "previous", label: "Previous testimonial", flip: true },
            { key: "next", label: "Next testimonial", flip: false },
          ].map((button) => (
            <button
              key={button.key}
              type="button"
              {...{ [`data-${button.key}`]: "" }}
              aria-label={button.label}
              aria-controls={stageId}
              className="group relative grid size-[3rem] place-items-center rounded-full text-foreground before:absolute before:inset-0 before:rounded-[inherit] before:bg-secondary before:transition-transform before:duration-[400ms] before:ease-[cubic-bezier(0.19,1,0.22,1)] hover:before:scale-[1.06] active:before:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground min-[880px]:size-[clamp(3.375rem,4.5vw,3.75rem)]"
            >
              <div aria-hidden="true" className={`absolute inset-0 z-[1] block overflow-clip rounded-[inherit] ${button.flip ? "rotate-180" : ""}`}>
                <svg width="18" height="16" viewBox="0 0 18 16" fill="none" className="absolute left-1/2 top-1/2 -ml-[0.5625rem] -mt-[0.5rem] block h-[1rem] w-[1.125rem] translate-x-0 text-foreground transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:translate-x-[3rem]">
                  <path d={ARROW} fill="currentColor" />
                </svg>
                <svg width="18" height="16" viewBox="0 0 18 16" fill="none" className="absolute left-1/2 top-1/2 -ml-[0.5625rem] -mt-[0.5rem] block h-[1rem] w-[1.125rem] -translate-x-[3rem] text-foreground transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover:translate-x-0">
                  <path d={ARROW} fill="currentColor" />
                </svg>
              </div>
            </button>
          ))}
        </nav>

        <div id={stageId} className="order-1 grid min-[880px]:order-2">
          {items.map((item, i) => (
            <article key={`${item.name}-${i}`} data-slide aria-hidden={i !== 0} className={`col-start-1 row-start-1 flex min-w-0 flex-col ${i === 0 ? "" : "invisible"}`}>
              <blockquote className="m-0 max-w-[28ch] text-[clamp(1.625rem,3.6vw,3.375rem)] leading-[1.18]">
                <p data-quote className="m-0">
                  {item.quote}
                </p>
              </blockquote>
              <footer className="mt-[clamp(1.75rem,3.4vw,4.25rem)] flex items-center gap-[1.375rem]">
                <div data-avatar className="aspect-square flex-[0_0_clamp(3.25rem,5vw,4rem)] overflow-hidden rounded-full will-change-[clip-path,transform]">
                  <img src={item.avatarSrc} alt="" width={224} height={224} className="block h-full w-full object-cover" />
                </div>
                <div className="text-[clamp(1rem,1.8vw,1.375rem)] leading-[1.15]">
                  <p data-person-line className="m-0">
                    {item.name}
                  </p>
                  <p data-person-line className="m-0 mt-[0.25rem] text-muted-foreground">
                    {item.role}
                  </p>
                </div>
              </footer>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default MaskedLineQuoteCarousel;
