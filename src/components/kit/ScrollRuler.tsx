"use client";

import { useEffect, useRef, type RefObject } from "react";
import gsap from "gsap";
import "./ScrollRuler.css";

type ScrollRulerProps = {
  sectionRef: RefObject<HTMLElement | null>;
  labels: string[];
  progressRef?: RefObject<number>;
  activeRef?: RefObject<number>;
  className?: string;
};

const TICKS = 65;
const WAVE_SIZE = 0.6;
const WAVE_WIDTH = 0.035;
const SPEED_BOOST = 1;
const CURSOR_SIZE = 1.2;
const CURSOR_WIDTH = 0.06;
const IDLE_DELAY = 1.2;
const ARRIVE = 0.3;
const PUSH = 14;

const gaussian = (distance: number, width: number) => Math.exp(-(distance * distance) / (2 * width * width));

const ScrollRuler = ({ sectionRef, labels, progressRef, activeRef, className }: ScrollRulerProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const labelWrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const list = listRef.current;
    const labelWrap = labelWrapRef.current;
    const section = sectionRef.current;
    if (!root || !list || !labelWrap || !section) return;

    const ticks = Array.from(list.children) as HTMLElement[];
    const labelEls = Array.from(labelWrap.children) as HTMLElement[];
    const tickSetters = ticks.map((tick) => gsap.quickSetter(tick, "scaleX"));
    const tickPositions = ticks.map((_, index) => index / (TICKS - 1));
    const tickStatus = ticks.map(() => "");
    const values = ticks.map(() => 0);
    const stops = labels.map((_, i) => (labels.length > 1 ? i / (labels.length - 1) : 0));
    const stopTicks = stops.map((start) => Math.round(start * (TICKS - 1)));
    const labelState = labelEls.map((element, i) => ({
      element,
      tickIndex: stopTicks[i],
      tickWidth: 0,
      push: 0,
      setX: gsap.quickSetter(element, "x", "px") as (value: number) => void,
    }));

    let rangeStart = 0;
    let rangeLength = 1;
    let lastScroll = window.scrollY;
    let speed = 0;
    let currentIndex: number | null = null;
    let activePart: number | null = null;
    let pointerPosition = 0.5;
    let cursorTarget = 0;
    let cursorStrength = 0;
    let lastActive = 0;
    let rootStatus = "";
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const measure = () => {
      rangeStart = section.getBoundingClientRect().top + window.scrollY;
      rangeLength = Math.max(section.offsetHeight - window.innerHeight, 1);

      ticks.forEach((tick, index) => {
        let size = index % 5 === 0 ? "mid" : "minor";
        if (stopTicks.includes(index)) size = "major";
        tick.setAttribute("data-scroll-ruler-size", size);
      });

      let lastLabelY = -Infinity;
      labelState.forEach((label) => {
        const tick = ticks[label.tickIndex];
        const y = tick.offsetTop + tick.offsetHeight / 2;
        label.element.hidden = false;
        label.tickWidth = tick.offsetWidth;
        if (y - lastLabelY < label.element.offsetHeight * 1.1) {
          label.element.hidden = true;
          return;
        }
        lastLabelY = y;
        gsap.set(label.element, { y, yPercent: -50 });
      });

      currentIndex = null;
    };

    const scrollToStop = (index: number) => {
      window.scrollTo({ top: rangeStart + stops[index] * rangeLength, behavior: reduceMotion ? "auto" : "smooth" });
    };

    const findStop = (position: number) => {
      let stop = 0;
      stops.forEach((start, index) => {
        if (position >= start - 0.5 / Math.max(labels.length - 1, 1)) stop = index;
      });
      return stop;
    };

    const update = (time: number) => {
      const frame = Math.min(gsap.ticker.deltaRatio(60), 3);
      const scrollY = window.scrollY;
      const scrollDelta = scrollY - lastScroll;
      lastScroll = scrollY;
      if (!onScreen) return;

      const speedNow = reduceMotion ? 0 : Math.min(Math.abs(scrollDelta) / window.innerHeight / frame / 0.04, 1);
      const speedEase = speedNow > speed ? 0.3 : 0.05;
      speed += (speedNow - speed) * Math.min(speedEase * frame, 1);

      const scrolled = (scrollY - rangeStart) / rangeLength;
      const within = scrolled >= -0.002 && scrolled <= 1.002;
      const rawMarker = progressRef && within ? progressRef.current : scrolled;
      const marker = gsap.utils.clamp(0, 1, rawMarker);
      const insideRange = (rawMarker >= 0 && rawMarker <= 1) || (!!progressRef && within);

      cursorStrength += (cursorTarget - cursorStrength) * Math.min(0.15 * frame, 1);

      const waveAmount = WAVE_SIZE * (1 + SPEED_BOOST * speed);
      const waveSpread = WAVE_WIDTH * (1 + SPEED_BOOST * 0.8 * speed);
      const follow = reduceMotion ? 1 : Math.min(0.2 * frame, 1);

      for (let i = 0; i < TICKS; i++) {
        let target = waveAmount * gaussian(tickPositions[i] - marker, waveSpread);
        if (CURSOR_SIZE > 0) target += CURSOR_SIZE * cursorStrength * gaussian(tickPositions[i] - pointerPosition, CURSOR_WIDTH);
        values[i] += (target - values[i]) * follow;
        tickSetters[i](1 + values[i]);
      }

      const nextIndex = insideRange ? Math.round(marker * (TICKS - 1)) : -1;
      if (nextIndex !== currentIndex) {
        currentIndex = nextIndex;
        ticks.forEach((tick, index) => {
          let status = "upcoming";
          if (index === currentIndex) status = "current";
          else if (rawMarker > 0 && tickPositions[index] <= marker) status = "passed";
          if (tickStatus[index] === status) return;
          tickStatus[index] = status;
          tick.setAttribute("data-scroll-ruler-status", status);
        });
      }

      const along = marker * Math.max(labels.length - 1, 0);
      const nearest = Math.round(along);
      const arrived = Math.abs(along - nearest) < ARRIVE;
      const guessed = arrived || activePart === null || activePart < 0 ? nearest : activePart;
      const nextPart = !insideRange ? -1 : activeRef && activeRef.current >= 0 ? activeRef.current : guessed;
      if (nextPart !== activePart) {
        activePart = nextPart;
        labelState.forEach((label, i) => label.element.setAttribute("data-scroll-ruler-status", i === activePart ? "active" : "inactive"));
      }

      const pushEase = reduceMotion ? 1 : Math.min(0.05 * frame, 1);
      labelState.forEach((label, i) => {
        label.push += ((i === activePart ? 1 : 0) - label.push) * pushEase;
        label.setX(values[label.tickIndex] * label.tickWidth + label.push * PUSH);
      });

      if (speed > 0.02 || cursorStrength > 0.1 || root.matches(":focus-within")) lastActive = time;
      const nextStatus = time - lastActive < IDLE_DELAY ? "active" : "idle";
      if (nextStatus !== rootStatus) {
        rootStatus = nextStatus;
        root.setAttribute("data-scroll-ruler-status", rootStatus);
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const rect = list.getBoundingClientRect();
      const reach = rect.height * 0.25;
      const distance = Math.max(event.clientX - rect.left - root.offsetWidth * 0.5, 0);
      cursorTarget = gsap.utils.clamp(0, 1, 1 - distance / reach);
      pointerPosition = (event.clientY - rect.top) / rect.height;
    };
    const onPointerLeave = () => (cursorTarget = 0);
    const onRootClick = (event: MouseEvent) => {
      const rect = list.getBoundingClientRect();
      scrollToStop(findStop(gsap.utils.clamp(0, 1, (event.clientY - rect.top) / rect.height)));
    };
    const labelClicks = labelState.map((label, i) => {
      const onClick = (event: MouseEvent) => {
        event.stopPropagation();
        scrollToStop(i);
      };
      label.element.addEventListener("click", onClick);
      return () => label.element.removeEventListener("click", onClick);
    });

    window.addEventListener("pointermove", onPointerMove);
    document.documentElement.addEventListener("pointerleave", onPointerLeave);
    root.addEventListener("click", onRootClick);

    let resizeTimer: ReturnType<typeof setTimeout>;
    const resizeObserver = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measure, 100);
    });
    resizeObserver.observe(document.body);
    resizeObserver.observe(root);

    let onScreen = true;
    const io = new IntersectionObserver(([entry]) => (onScreen = entry.isIntersecting));
    io.observe(section);

    measure();
    gsap.ticker.add(update);

    return () => {
      gsap.ticker.remove(update);
      io.disconnect();
      clearTimeout(resizeTimer);
      resizeObserver.disconnect();
      window.removeEventListener("pointermove", onPointerMove);
      document.documentElement.removeEventListener("pointerleave", onPointerLeave);
      root.removeEventListener("click", onRootClick);
      labelClicks.forEach((off) => off());
    };
  }, [sectionRef, labels, progressRef, activeRef]);

  return (
    <nav ref={rootRef} aria-label="Project progress" className={"scroll-ruler" + (className ? " " + className : "")}>
      <div ref={listRef} aria-hidden="true" className="scroll-ruler__list">
        {Array.from({ length: TICKS }, (_, i) => (
          <div key={i} className="scroll-ruler__tick" />
        ))}
      </div>
      <div ref={labelWrapRef} className="scroll-ruler__labels">
        {labels.map((label) => (
          <button key={label} type="button" className="scroll-ruler__label">
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
};

export default ScrollRuler;
