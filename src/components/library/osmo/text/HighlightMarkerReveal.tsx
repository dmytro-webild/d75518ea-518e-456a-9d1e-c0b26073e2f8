"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger, SplitText);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type MarkerDirection = "left" | "right" | "up" | "down";

interface HighlightMarkerRevealProps {
  title?: string;
  direction?: MarkerDirection;
  color?: string;
  start?: string;
  stagger?: number;
  fromEnd?: boolean;
  drawIn?: boolean;
  className?: string;
}

const directionMap = {
  right: { prop: "scaleX", origin: "right center", drawOrigin: "left center" },
  left: { prop: "scaleX", origin: "left center", drawOrigin: "right center" },
  up: { prop: "scaleY", origin: "center top", drawOrigin: "center bottom" },
  down: { prop: "scaleY", origin: "center bottom", drawOrigin: "center top" },
} as const;

const HighlightMarkerReveal = ({
  title = "Here's a text reveal that looks like a highlight marker",
  direction = "right",
  color = "var(--color-primary)",
  start = "top 90%",
  stagger = 100,
  fromEnd = false,
  drawIn = false,
  className,
}: HighlightMarkerRevealProps) => {
  const ref = useRef<HTMLHeadingElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const dir = directionMap[direction];
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        let tl: gsap.core.Timeline | null = null;
        let st: ScrollTrigger | null = null;
        const split = SplitText.create(el, {
          type: "lines",
          linesClass: "relative !inline-block w-auto overflow-hidden mt-[-0.055em] mb-[-0.205em] pb-[0.15em]",
          autoSplit: true,
          onSplit(self) {
            tl?.kill();
            st?.kill();
            el.querySelectorAll("[data-marker-bar]").forEach((bar) => bar.remove());
            const lines = self.lines;
            const timeline = gsap.timeline({ paused: true });
            lines.forEach((line, i) => {
              const bar = document.createElement("div");
              bar.setAttribute("data-marker-bar", "");
              bar.className = "pointer-events-none absolute inset-x-0 inset-y-[-0.055em] z-[1]";
              Object.assign(bar.style, { backgroundColor: color, transformOrigin: dir.origin });
              line.appendChild(bar);
              const index = fromEnd ? lines.length - 1 - i : i;
              const at = index * (stagger / 1000);
              if (drawIn) {
                gsap.set(line, { color: "transparent" });
                gsap.set(bar, { [dir.prop]: 0, transformOrigin: dir.drawOrigin });
                timeline.to(bar, { [dir.prop]: 1, duration: 0.55, ease: "expo.out" }, at);
                timeline.set(line, { clearProps: "color" }, at + 0.55);
                timeline.set(bar, { transformOrigin: dir.origin }, at + 0.55);
              }
              timeline.to(bar, { [dir.prop]: 0, duration: 0.6, ease: "power3.inOut" }, drawIn ? at + 0.56 : at);
            });
            tl = timeline;
            st = ScrollTrigger.create({ trigger: el, start, once: true, onEnter: () => timeline.play() });
          },
        });
        return () => {
          tl?.kill();
          st?.kill();
          split.revert();
          el.querySelectorAll("[data-marker-bar]").forEach((bar) => bar.remove());
        };
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [title, direction, color, start, stagger, fromEnd, drawIn] },
  );

  return (
    <h2
      ref={ref}
      className={cn("m-0 text-center text-[11vw] font-black uppercase leading-[0.9] tracking-[-0.03em] text-foreground md:text-[6vw]", className)}
    >
      {title}
    </h2>
  );
};

export default HighlightMarkerReveal;
