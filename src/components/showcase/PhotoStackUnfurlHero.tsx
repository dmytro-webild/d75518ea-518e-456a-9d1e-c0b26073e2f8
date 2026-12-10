"use client";

import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { Observer } from "gsap/Observer";
import { SplitText } from "gsap/SplitText";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(CustomEase, Observer, SplitText);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type HeroButton = { text: string; href: string };

type PhotoStackUnfurlHeroProps = {
  title: string;
  description: string;
  primaryButton: HeroButton;
  secondaryButton: HeroButton;
  images: string[];
  ariaLabel?: string;
  className?: string;
};

const PhotoStackUnfurlHero = ({ title, description, primaryButton, secondaryButton, images, ariaLabel, className }: PhotoStackUnfurlHeroProps) => {
  const heroRef = useRef<HTMLElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const list = [...images, ...images];

  useEffect(() => {
    const hero = heroRef.current;
    const track = trackRef.current;
    if (!hero || !track) return;

    const tiles = [...hero.querySelectorAll<HTMLElement>("[data-tile]")];
    const stages = tiles.map((tile) => tile.querySelector<HTMLElement>("[data-stage]") as HTMLElement);
    const imgs = stages.map((stage) => stage.querySelector("img") as HTMLImageElement);
    const textBlocks = [...hero.querySelectorAll<HTMLElement>("[data-split]")];
    const buttons = [...hero.querySelectorAll<HTMLElement>("[data-button]")];

    const reveal = CustomEase.create("unfurlReveal", "0.45, 0, 0.1, 1");
    const isPhone = window.matchMedia("(max-width: 767px)").matches;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const tileRadius = parseFloat(getComputedStyle(hero).getPropertyValue("--tile-radius"));

    const introDelay = 0.55;
    const stackSize = 4;
    const stackStartScale = isPhone ? 0.37 : 0.41;
    const stackEndScale = isPhone ? 0.74 : 0.7;
    const layerScaleStep = 0.001;
    const imageRestScale = 1.14;
    const imageStartScale = imageRestScale * 1.48;
    const closedClip = `inset(50% 50% 50% 50% round ${tileRadius}px)`;
    const openClip = `inset(0% 0% 0% 0% round ${tileRadius}px)`;
    const openingDuration = 1.46;
    const openingGap = 0.48;
    const holdAfterLastOpening = 0.5;
    const dropDuration = 1.1;
    const dropStagger = 0.05;
    const fanOffset = -0.45;
    const fanDuration = 1.3;
    const minimumFanReach = 3;
    const topLayer = 30;
    const copyOffset = 0.1;
    const lineStagger = 0.07;
    const marqueeDelay = 0.7;
    const marqueeSpeed = 60;
    const marqueeRamp = 1.6;
    const dragFollow = 0.48;
    const pressScale = 0.955;
    const pressDuration = 0.48;
    const imageTimeout = 4000;

    const tilesPerCopy = tiles.length / 2;
    const landingIndex = tilesPerCopy;
    const stackIndexes = Array.from({ length: stackSize }, (_, layer) => landingIndex + layer);
    const stackStages = stackIndexes.map((index) => stages[index]);
    const stackImages = stackIndexes.map((index) => imgs[index]);

    const marquee = { offset: 0, speed: 0, copyWidth: 0 };
    const listeners = new AbortController();
    let moveTrackTo: ((value: number, start?: number) => void) | null = null;
    let dragObserver: Observer | null = null;
    let pressTween: gsap.core.Tween | null = null;
    let splits: SplitText[] = [];
    let fanStages: HTMLElement[] = [];
    let neighbourStages: HTMLElement[] = [];
    let intro: gsap.core.Timeline | null = null;
    let destroyed = false;

    const wrapOffset = (offset: number) => gsap.utils.wrap(-marquee.copyWidth, 0, offset);
    const measureCopyWidth = () => {
      marquee.copyWidth = tiles[tilesPerCopy].offsetLeft - tiles[0].offsetLeft;
    };
    const moveTrack = (_time: number, deltaTime: number) => {
      marquee.offset -= (marquee.speed * deltaTime) / 1000;
      moveTrackTo?.(marquee.offset);
    };

    const startMarquee = () => {
      measureCopyWidth();
      moveTrackTo = gsap.quickTo(track, "x", {
        duration: dragFollow,
        ease: "power3.out",
        modifiers: { x: gsap.utils.unitize(wrapOffset) },
      }) as unknown as (value: number, start?: number) => void;
      moveTrackTo(marquee.offset, marquee.offset);
      window.addEventListener("resize", measureCopyWidth, { signal: listeners.signal });
      gsap.ticker.add(moveTrack);
    };

    const enableDragging = () => {
      pressTween = gsap.to(tiles, { scale: pressScale, duration: pressDuration, ease: "power1.inOut", paused: true });
      track.setAttribute("data-draggable", "");
      dragObserver = Observer.create({
        target: track,
        type: "pointer,touch",
        onPress: () => {
          track.setAttribute("data-pressed", "");
          pressTween?.play();
        },
        onDrag: (self) => {
          marquee.offset += self.deltaX;
          moveTrackTo?.(marquee.offset);
        },
        onRelease: () => {
          track.removeAttribute("data-pressed");
          pressTween?.reverse();
        },
        onStop: () => {
          track.removeAttribute("data-pressed");
          pressTween?.reverse();
        },
      });
    };

    const waitForImages = (toDecode: HTMLImageElement[]) => {
      const allDecoded = Promise.all(toDecode.map((image) => image.decode())).then(
        () => true,
        () => false,
      );
      const timeLimit = new Promise<boolean>((resolve) => setTimeout(() => resolve(false), imageTimeout));
      return Promise.race([allDecoded, timeLimit]);
    };

    const hideCopy = () => {
      splits = textBlocks.map((block) => SplitText.create(block, { type: "lines", mask: "lines", linesClass: "line" }));
      const lines = splits.flatMap((split) => split.lines as HTMLElement[]);
      gsap.set(lines, { yPercent: 110 });
      gsap.set(buttons, { yPercent: 120 });
      return lines;
    };

    const restoreCopy = () => {
      splits.forEach((split) => split.revert());
      splits = [];
      gsap.set(buttons, { clearProps: "transform" });
    };

    const showWithoutIntro = () => {
      hero.dataset.intro = "done";
      if (!reduce) gsap.to(marquee, { speed: marqueeSpeed, duration: marqueeRamp, ease: "sine.inOut" });
      enableDragging();
    };

    const finishIntro = () => {
      restoreCopy();
      gsap.set(fanStages, { clearProps: "all" });
      gsap.set(stackImages, { clearProps: "transform" });
      hero.dataset.intro = "done";
    };

    const placeTiles = (heroBox: DOMRect, landingTileBox: DOMRect) => {
      const pitch = tiles[1].offsetLeft - tiles[0].offsetLeft;
      const fanReach = Math.max(minimumFanReach, Math.ceil((heroBox.width / 2 + landingTileBox.width / 2) / pitch));
      const fanIndexes: number[] = [];
      for (let index = landingIndex - fanReach; index <= landingIndex + fanReach; index++) {
        if (index >= 0 && index < tiles.length) fanIndexes.push(index);
      }
      fanStages = fanIndexes.map((index) => stages[index]);
      neighbourStages = fanIndexes.filter((index) => !stackIndexes.includes(index)).map((index) => stages[index]);

      const visibleTop = Math.max(heroBox.top, 0);
      const visibleBottom = Math.min(heroBox.bottom, window.innerHeight);
      const stackCenterY = (visibleTop + visibleBottom) / 2;
      const liftY = stackCenterY - (landingTileBox.top + landingTileBox.height / 2);

      fanIndexes.forEach((index) => {
        const distanceFromLanding = index - landingIndex;
        gsap.set(stages[index], { x: -distanceFromLanding * pitch, zIndex: topLayer - Math.abs(distanceFromLanding) });
      });
      gsap.set(neighbourStages, { autoAlpha: 0, y: liftY, scale: stackStartScale });
      stackStages.forEach((stage, layer) => {
        gsap.set(stage, { y: liftY, scale: stackStartScale - layer * layerScaleStep });
      });
    };

    const keepStackCentered = () => {
      if (hero.dataset.intro !== "playing") return;
      const heroBox = hero.getBoundingClientRect();
      const landingTileBox = tiles[landingIndex].getBoundingClientRect();
      marquee.offset += heroBox.left + heroBox.width / 2 - (landingTileBox.left + landingTileBox.width / 2);
      moveTrackTo?.(marquee.offset, marquee.offset);
    };

    const start = async () => {
      await document.fonts.ready;
      const imagesReady = await waitForImages(stackImages);
      if (destroyed) return;

      const heroBox = hero.getBoundingClientRect();
      const landingTileBox = tiles[landingIndex].getBoundingClientRect();
      marquee.offset = heroBox.left + heroBox.width / 2 - (landingTileBox.left + landingTileBox.width / 2);
      startMarquee();

      if (!imagesReady || reduce) {
        showWithoutIntro();
        return;
      }

      const lines = hideCopy();
      placeTiles(heroBox, landingTileBox);
      window.addEventListener("resize", keepStackCentered, { signal: listeners.signal });

      const tl = gsap.timeline({ delay: introDelay, onComplete: finishIntro });
      intro = tl;
      const dropStart = (stackSize - 1) * openingGap + holdAfterLastOpening;
      const topImageLanding = dropStart + (stackSize - 1) * dropStagger + dropDuration;
      const fanStart = topImageLanding + fanOffset;
      const copyStart = fanStart + copyOffset;

      stackStages.forEach((stage, layer) => {
        const openingStart = (stackSize - 1 - layer) * openingGap;
        tl.fromTo(
          stage,
          { clipPath: closedClip },
          { clipPath: openClip, duration: openingDuration, ease: "power4.out", onComplete: () => gsap.set(stage, { clipPath: "none" }) },
          openingStart,
        );
        tl.fromTo(
          stackImages[layer],
          { scale: imageStartScale },
          { scale: imageRestScale, duration: openingDuration, ease: "power4.out" },
          openingStart,
        );
      });

      stackStages.forEach((stage, layer) => {
        const layerStages = layer === 0 ? [stage, ...neighbourStages] : [stage];
        const layerDropStart = dropStart + (stackSize - 1 - layer) * dropStagger;
        tl.to(layerStages, { scale: stackEndScale - layer * layerScaleStep, duration: dropStart, ease: "none" }, 0);
        tl.to(layerStages, { y: 0, scale: 1, duration: dropDuration, ease: reveal }, layerDropStart);
      });

      tl.set(neighbourStages, { autoAlpha: 1 }, fanStart);
      tl.to(fanStages, { x: 0, duration: fanDuration, ease: reveal }, fanStart);

      tl.to(lines, { yPercent: 0, duration: 1, ease: "power2.out", stagger: lineStagger }, copyStart);
      tl.to(
        buttons,
        {
          yPercent: 0,
          duration: 1,
          ease: "power2.out",
          stagger: lineStagger,
          onComplete: () => {
            gsap.set(buttons, { clearProps: "transform" });
          },
        },
        copyStart + lines.length * lineStagger,
      );

      tl.to(marquee, { speed: marqueeSpeed, duration: marqueeRamp, ease: "sine.inOut" }, fanStart + marqueeDelay);
      tl.call(enableDragging, undefined, fanStart + fanDuration);
      hero.dataset.intro = "playing";
    };

    start();

    return () => {
      destroyed = true;
      intro?.kill();
      gsap.killTweensOf([marquee, track]);
      gsap.ticker.remove(moveTrack);
      listeners.abort();
      dragObserver?.kill();
      pressTween?.kill();
      track.removeAttribute("data-draggable");
      track.removeAttribute("data-pressed");
      restoreCopy();
      gsap.set([track, ...tiles, ...stages, ...imgs], { clearProps: "all" });
      hero.dataset.intro = "pending";
    };
  }, []);

  return (
    <section
      ref={heroRef}
      data-intro="pending"
      aria-label={ariaLabel ?? title}
      className={cn(
        "group/hero relative flex h-[calc(100svh+8.75rem)] min-h-[43.75rem] flex-col overflow-hidden bg-background pt-[8.75rem] text-foreground [--row-edge:8px] [--tile-gap:8px] [--tile-height:44svh] [--tile-radius:4px] min-[768px]:min-h-[46.25rem] min-[768px]:[--row-edge:16px] min-[768px]:[--tile-gap:16px] min-[768px]:[--tile-height:46svh] min-[768px]:[--tile-radius:10px] min-[880px]:[--tile-height:50svh]",
        className,
      )}
    >
      <div className="relative flex flex-1 flex-col items-center justify-center px-5 pb-8 pt-10 text-center group-data-[intro=pending]/hero:invisible min-[768px]:px-6 min-[768px]:pb-10 min-[768px]:pt-12">
        <h1
          data-split
          className="m-0 max-w-[54rem] text-balance text-[clamp(2.5rem,6vw,4.5rem)] leading-[1.04] [&_.line-mask]:-mb-[0.18em] [&_.line-mask]:overflow-clip [&_.line-mask]:[overflow-clip-margin:0.06em] [&_.line]:pb-[0.18em] [&_.line]:will-change-transform"
        >
          {title}
        </h1>
        <p
          data-split
          className="m-0 mt-4 max-w-[28rem] text-balance text-[1rem] leading-[1.45] text-muted-foreground min-[768px]:mt-5 min-[768px]:text-[1.125rem] [&_.line-mask]:-mb-[0.18em] [&_.line-mask]:overflow-clip [&_.line-mask]:[overflow-clip-margin:0.06em] [&_.line]:pb-[0.18em] [&_.line]:will-change-transform"
        >
          {description}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2 overflow-clip p-1 min-[768px]:mt-7">
          <a
            href={primaryButton.href}
            data-button
            className="group/btn relative inline-flex min-h-12 items-center rounded-full text-[1.0625rem] leading-[1.35] text-background no-underline"
          >
            <div
              aria-hidden="true"
              className="absolute inset-0 rounded-[inherit] bg-foreground [transition:background-color_620ms_cubic-bezier(0.2,1,0.25,1),scale_620ms_cubic-bezier(0.2,1,0.25,1)] group-hover/btn:scale-y-[0.955] group-hover/btn:bg-foreground/85 group-active/btn:scale-y-[0.93] group-active/btn:[transition:scale_210ms_cubic-bezier(0.2,1,0.25,1)]"
            />
            <div className="relative inline-flex items-center overflow-hidden pl-6 pr-[3.25rem] [transition:translate_210ms_cubic-bezier(0.2,1,0.25,1)] group-active/btn:translate-x-[2px] before:absolute before:left-6 before:top-1/2 before:z-[1] before:w-4 before:text-center before:text-[1.25rem] before:leading-[1.2] before:content-['→'] before:[translate:calc(-100%_-_24px_-_4px)_-50%] before:[transition:translate_620ms_cubic-bezier(0.2,1,0.25,1)] group-hover/btn:before:[translate:0_-50%] group-hover/btn:before:[transition:translate_620ms_cubic-bezier(0.2,1,0.25,1)_80ms] after:absolute after:right-6 after:top-1/2 after:z-[1] after:w-4 after:text-center after:text-[1.25rem] after:leading-[1.2] after:content-['→'] after:[translate:0_-50%] after:[transition:translate_620ms_cubic-bezier(0.2,1,0.25,1)_80ms] group-hover/btn:after:[translate:calc(100%_+_24px)_-50%] group-hover/btn:after:[transition:translate_620ms_cubic-bezier(0.2,1,0.25,1)]">
              <p className="relative z-[1] m-0 [transition:translate_620ms_cubic-bezier(0.2,1,0.25,1)] group-hover/btn:translate-x-7">{primaryButton.text}</p>
            </div>
          </a>
          <a
            href={secondaryButton.href}
            data-button
            className="inline-flex min-h-12 items-center rounded-full px-6 text-[1.0625rem] leading-[1.35] text-foreground no-underline transition-[color,scale] duration-200 hover:text-muted-foreground active:scale-[0.97]"
          >
            {secondaryButton.text}
          </a>
        </div>
      </div>
      <div aria-hidden="true" className="relative z-[1] flex-none select-none overflow-x-clip overflow-y-visible pb-[var(--row-edge)] group-data-[intro=pending]/hero:invisible">
        <div ref={trackRef} className="flex w-max touch-pan-y pl-[var(--row-edge)] will-change-transform data-[draggable]:cursor-grab data-[pressed]:cursor-grabbing">
          {list.map((src, index) => (
            <div key={index} data-tile className="relative mr-[var(--tile-gap)] aspect-[4/5] h-[var(--tile-height)] flex-none">
              <div data-stage className="absolute inset-0 origin-center overflow-hidden rounded-[var(--tile-radius)] bg-card">
                <img
                  src={src}
                  alt=""
                  draggable={false}
                  loading="eager"
                  className="pointer-events-none block size-full origin-center object-cover [transform:scale(1.14)]"
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PhotoStackUnfurlHero;
