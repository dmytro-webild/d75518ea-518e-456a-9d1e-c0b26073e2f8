"use client";

import { useEffect, useRef, type CSSProperties } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface LiquidArrowButtonProps {
  text?: string;
  href?: string;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
  size?: number;
  overlap?: number;
  travel?: number;
}

const DURATION = 880;
const CURVE = [0.14, 0.9, 0.16, 1];
const ROTATION = 45;

const ease = (progress: number) => {
  if (progress <= 0 || progress >= 1) return progress;
  const [x1, y1, x2, y2] = CURVE;
  const cubic = (t: number, a: number, b: number) => 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b + t ** 3;
  let low = 0;
  let high = 1;
  for (let i = 0; i < 12; i += 1) {
    const t = (low + high) / 2;
    if (cubic(t, x1, x2) < progress) low = t;
    else high = t;
  }
  return cubic((low + high) / 2, y1, y2);
};

type Geometry = { radius: number; left: number; right: number; travel: number; pillPath: string };

const LiquidArrowButton = ({ text = "Explore more", href, onClick, className, ariaLabel, size = 40, overlap = 4, travel = 11.8 }: LiquidArrowButtonProps) => {
  const buttonRef = useRef<HTMLElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const arrowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const button = buttonRef.current;
    const surface = surfaceRef.current;
    const arrow = arrowRef.current;
    if (!button || !surface || !arrow) return;

    const controller = new AbortController();
    const options = { signal: controller.signal };
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let geometry: Geometry | undefined;
    let value = 0;
    let from = 0;
    let target = 0;
    let started = 0;
    let duration = 0;
    let frame = 0;
    let hovered = false;
    let focused = false;
    let pressed = false;

    const format = (number: number) => Number(number.toFixed(3));

    const render = () => {
      if (!geometry) return;
      const { radius, left, right, travel: maxTravel, pillPath } = geometry;
      const offset = maxTravel * value;
      const distance = right + offset - left;
      const remainingConnection = Math.min(1, (1 - value) / 0.1);
      const smoothness = radius * 1.05 * remainingConnection ** 2 * (3 - 2 * remainingConnection);

      const circleX = right + offset;
      const circlePath = `M ${circleX} 0 A ${radius} ${radius} 0 0 1 ${circleX} ${radius * 2} A ${radius} ${radius} 0 0 1 ${circleX} 0 Z`;
      let path = `${pillPath} ${circlePath} `;
      arrow.style.transform = `translateX(${offset}px) rotate(${value * ROTATION}deg)`;
      if (smoothness === 0) {
        surface.style.clipPath = `path(nonzero, "${path}")`;
        return;
      }

      const field = (x: number, y: number) => {
        const a = Math.hypot(x, y) - radius;
        const b = Math.hypot(x - distance, y) - radius;
        const blend = Math.max(smoothness - Math.abs(a - b), 0) / smoothness;
        return Math.min(a, b) - (blend ** 3 * smoothness) / 6;
      };

      const findTip = (insideX: number, outsideX: number) => {
        for (let step = 0; step < 16; step += 1) {
          const middleX = (insideX + outsideX) / 2;
          if (field(middleX, 0) < 0) insideX = middleX;
          else outsideX = middleX;
        }
        return (insideX + outsideX) / 2;
      };

      let upper = "";
      let lower = "";
      const samples = Math.ceil(distance) * 2;
      for (let i = 0; i <= samples; i += 1) {
        const x = (distance * i) / samples;
        const previousX = (distance * (i - 1)) / samples;
        const px = format(left + x);
        if (field(x, 0) >= 0) {
          if (upper) {
            const tipX = format(left + findTip(previousX, x));
            path += `${upper} L ${tipX} ${radius} ${lower} Z `;
          }
          upper = "";
          lower = "";
          continue;
        }
        let low = 0;
        let high = radius + smoothness / 6;
        for (let step = 0; step < 11; step += 1) {
          const y = (low + high) / 2;
          if (field(x, y) < 0) low = y;
          else high = y;
        }
        const height = (low + high) / 2;
        if (!upper) {
          const tipX = i === 0 ? px : format(left + findTip(x, previousX));
          upper = `M ${tipX} ${radius}`;
        }
        upper += ` L ${px} ${format(radius - height)}`;
        lower = `L ${px} ${format(radius + height)} ${lower}`;
      }
      if (upper) path += `${upper} ${lower} Z`;

      surface.style.clipPath = `path(nonzero, "${path}")`;
    };

    const measure = () => {
      const { width, height } = button.getBoundingClientRect();
      if (!width || !height) return;
      const radius = height / 2;
      const pillWidth = width - height + overlap;
      const left = pillWidth - radius;
      const pillPath = `M ${radius} 0 H ${left} A ${radius} ${radius} 0 0 1 ${left} ${height} H ${radius} A ${radius} ${radius} 0 0 1 ${radius} 0 Z`;
      geometry = { radius, left, right: width - radius, travel, pillPath };
      render();
    };

    const tick = (now: number) => {
      frame = 0;
      const progress = Math.min((now - started) / duration, 1);
      value = from + (target - from) * ease(progress);
      render();
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    const update = () => {
      const next = hovered || focused || pressed ? 1 : 0;
      if (next === target) return;
      cancelAnimationFrame(frame);
      frame = 0;
      from = value;
      target = next;
      duration = reduced.matches ? 0 : DURATION * Math.abs(target - from);
      if (duration < 1) {
        value = target;
        render();
        return;
      }
      started = performance.now();
      frame = requestAnimationFrame(tick);
    };

    button.addEventListener(
      "pointerenter",
      (event) => {
        if ((event as PointerEvent).pointerType === "touch") return;
        hovered = true;
        update();
      },
      options,
    );
    button.addEventListener(
      "pointerleave",
      () => {
        hovered = false;
        pressed = false;
        update();
      },
      options,
    );
    button.addEventListener(
      "focus",
      () => {
        focused = button.matches(":focus-visible");
        update();
      },
      options,
    );
    button.addEventListener(
      "blur",
      () => {
        focused = false;
        update();
      },
      options,
    );
    button.addEventListener(
      "pointerdown",
      (event) => {
        if ((event as PointerEvent).pointerType !== "touch") return;
        pressed = true;
        update();
      },
      options,
    );
    const release = () => {
      pressed = false;
      update();
    };
    window.addEventListener("pointerup", release, options);
    window.addEventListener("pointercancel", release, options);

    const observer = new ResizeObserver(measure);
    observer.observe(button);
    measure();

    return () => {
      controller.abort();
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [overlap, travel]);

  const Tag = href ? "a" : "button";
  const sizeStyle: CSSProperties = { height: size, width: size };

  return (
    <Tag
      ref={buttonRef as never}
      {...(href ? { href } : { type: "button" as const })}
      onClick={onClick}
      aria-label={ariaLabel ?? text}
      style={{ paddingRight: size - overlap, marginRight: travel }}
      className={cn(
        "relative isolate m-0 inline-flex cursor-pointer items-center rounded-full border-0 bg-transparent p-0 text-[1rem] text-background no-underline outline-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
        className,
      )}
    >
      <div ref={surfaceRef} aria-hidden="true" style={{ right: -travel }} className="pointer-events-none absolute inset-y-0 left-0 bg-foreground [clip-path:inset(0_0.74rem_0_0_round_999px)]" />
      <p style={{ height: size, paddingInline: size * 0.6 }} className="relative m-0 inline-flex items-center justify-center whitespace-nowrap leading-none">
        {text}
      </p>
      <div ref={arrowRef} aria-hidden="true" style={sizeStyle} className="absolute right-0 top-0 grid place-items-center">
        <svg viewBox="0 0 16 16" fill="none" focusable="false" stroke="currentColor" strokeWidth="1.8" style={{ width: size * 0.3, height: size * 0.3 }} className="block">
          <path d="M3 13 13 3M3 3h10v10" />
        </svg>
      </div>
    </Tag>
  );
};

export default LiquidArrowButton;
