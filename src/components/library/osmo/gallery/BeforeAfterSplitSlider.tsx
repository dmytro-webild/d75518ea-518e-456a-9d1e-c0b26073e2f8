"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Draggable } from "gsap/Draggable";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(Draggable);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface BeforeAfterSplitSliderProps {
  beforeSrc?: string;
  afterSrc?: string;
  beforeAlt?: string;
  afterAlt?: string;
  initial?: number;
  ariaLabel?: string;
  className?: string;
}

const BeforeAfterSplitSlider = ({
  beforeSrc = "https://images.pexels.com/photos/6339488/pexels-photo-6339488.jpeg?auto=compress&cs=tinysrgb&w=1200",
  afterSrc = "https://images.pexels.com/photos/6339488/pexels-photo-6339488.jpeg?auto=compress&cs=tinysrgb&w=1200",
  beforeAlt = "",
  afterAlt = "",
  initial = 25,
  ariaLabel = "Compare before and after",
  className,
}: BeforeAfterSplitSliderProps) => {
  const ref = useRef<HTMLDivElement>(null);
  const handleRef = useRef<HTMLDivElement>(null);
  const afterRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const wrap = ref.current;
      const handle = handleRef.current;
      const after = afterRef.current;
      if (!wrap || !handle || !after) return;
      let percent = initial;
      let width = wrap.getBoundingClientRect().width;

      const apply = (value: number) => {
        percent = Math.min(100, Math.max(0, value));
        gsap.set(after, { clipPath: `inset(0 0 0 ${percent}%)` });
        handle.setAttribute("aria-valuenow", String(Math.round(percent)));
      };

      const setPositions = (value: number) => {
        width = wrap.getBoundingClientRect().width;
        gsap.set(handle, { x: (value / 100) * width, left: "unset" });
        apply(value);
      };

      setPositions(percent);

      const [drag] = Draggable.create(handle, {
        type: "x",
        bounds: wrap,
        cursor: "ew-resize",
        activeCursor: "grabbing",
        onDrag() {
          apply((this.x / width) * 100);
        },
      });

      const onKey = (event: KeyboardEvent) => {
        const step = event.shiftKey ? 10 : 2;
        if (event.key === "ArrowLeft") setPositions(percent - step);
        else if (event.key === "ArrowRight") setPositions(percent + step);
        else return;
        event.preventDefault();
        drag.update();
      };
      handle.addEventListener("keydown", onKey);

      const ro = new ResizeObserver(() => {
        setPositions(percent);
        drag.update();
      });
      ro.observe(wrap);

      return () => {
        ro.disconnect();
        handle.removeEventListener("keydown", onKey);
        drag.kill();
      };
    },
    { scope: ref, dependencies: [initial] },
  );

  return (
    <div ref={ref} className={cn("relative aspect-[3/2] w-full max-w-[60em] overflow-hidden rounded-[1rem] bg-muted select-none md:rounded-[2rem]", className)}>
      <div className="absolute inset-0 z-0">
        <img src={beforeSrc} alt={beforeAlt} draggable={false} loading="lazy" className="h-full w-full object-cover" />
      </div>
      <div ref={afterRef} className="absolute inset-0 z-0" style={{ clipPath: `inset(0 0 0 ${initial}%)` }}>
        <img src={afterSrc} alt={afterAlt} draggable={false} loading="lazy" className="h-full w-full object-cover" />
      </div>
      <div
        ref={handleRef}
        role="slider"
        tabIndex={0}
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={initial}
        className="group absolute top-0 bottom-0 z-[2] -ml-[0.125em] flex h-full w-[0.25em] cursor-ew-resize touch-none items-center justify-center bg-background focus-visible:outline-none"
        style={{ left: `${initial}%` }}
      >
        <div className="relative flex h-[2.5em] w-[2.5em] flex-none items-center justify-center rounded-full bg-background text-foreground group-focus-visible:ring-2 group-focus-visible:ring-foreground/50">
          <div className="absolute top-1/2 left-1/2 z-[1] h-full w-full -translate-x-1/2 -translate-y-1/2 rounded-full border border-background opacity-100 transition-all duration-[400ms] ease-[cubic-bezier(0.35,1,0.6,1)] group-hover:h-[130%] group-hover:w-[130%] group-hover:opacity-50" />
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" className="w-[1.25em]" aria-hidden="true">
            <path
              d="M20.7931 11.5L15.2931 5.99995L16.0002 5.29285L22.3537 11.6464V12.3535L16.0002 18.7071L15.2931 18L20.793 12.5L3.20719 12.5L8.70714 18L8.00004 18.7071L1.64648 12.3535L1.64648 11.6464L8.00004 5.29285L8.70714 5.99995L3.2071 11.5L20.7931 11.5Z"
              fill="currentColor"
            />
          </svg>
        </div>
      </div>
    </div>
  );
};

export default BeforeAfterSplitSlider;
