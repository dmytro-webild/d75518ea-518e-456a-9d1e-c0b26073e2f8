"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

gsap.registerPlugin(ScrollTrigger, SplitText);

type MarkerDirection = "left" | "right" | "up" | "down";

type MarkerTextProps = {
  as?: "h1" | "h2" | "h3" | "h4" | "p" | "div";
  children: ReactNode;
  className?: string;
  direction?: MarkerDirection;
  color?: string;
  trigger?: "scroll" | "manual";
  start?: string;
  stagger?: number;
  duration?: number;
  ease?: string;
  fromEnd?: boolean;
};

const directionMap = {
  right: { prop: "scaleX", origin: "right center" },
  left: { prop: "scaleX", origin: "left center" },
  up: { prop: "scaleY", origin: "center top" },
  down: { prop: "scaleY", origin: "center bottom" },
} as const;

const PLATINUM = "linear-gradient(100deg, #8e9299 0%, #e9eaec 28%, #ffffff 46%, #c4c7cc 64%, #f2f2f3 82%, #9da1a8 100%)";

const MarkerText = ({
  as = "p",
  children,
  className,
  direction = "right",
  color = PLATINUM,
  trigger = "scroll",
  start = "top 90%",
  stagger = 100,
  duration = 0.6,
  ease = "power3.inOut",
  fromEnd = false,
}: MarkerTextProps) => {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;
      const dir = directionMap[direction];
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(el, { autoAlpha: 1 });
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        let tl: gsap.core.Timeline | null = null;
        let st: ScrollTrigger | null = null;
        let played = false;
        const split = SplitText.create(el, {
          type: "lines",
          linesClass: "highlight-marker-line",
          autoSplit: true,
          onSplit(self) {
            tl?.kill();
            st?.kill();
            el.querySelectorAll(".highlight-marker-bar").forEach((bar) => bar.remove());
            const lines = self.lines;
            const timeline = gsap.timeline({ paused: true });
            lines.forEach((line, i) => {
              gsap.set(line, { position: "relative", overflow: "hidden", paddingBottom: "0.12em", marginBottom: "-0.12em" });
              const bar = document.createElement("div");
              bar.className = "highlight-marker-bar";
              Object.assign(bar.style, { background: color, transformOrigin: dir.origin });
              line.appendChild(bar);
              const index = fromEnd ? lines.length - 1 - i : i;
              timeline.to(bar, { [dir.prop]: 0, duration, ease }, index * (stagger / 1000));
            });
            gsap.set(el, { autoAlpha: 1 });
            tl = timeline;
            if (played) timeline.progress(1);
            if (trigger === "scroll") {
              st = ScrollTrigger.create({ trigger: el, start, once: true, onEnter: () => timeline.play() });
            }
          },
        });

        const play = () => {
          played = true;
          tl?.play();
        };
        const reset = () => {
          played = false;
          tl?.pause(0);
        };
        if (trigger === "manual") {
          el.addEventListener("marker:play", play);
          el.addEventListener("marker:reset", reset);
        }

        return () => {
          el.removeEventListener("marker:play", play);
          el.removeEventListener("marker:reset", reset);
          tl?.kill();
          st?.kill();
          split.revert();
          el.querySelectorAll(".highlight-marker-bar").forEach((bar) => bar.remove());
        };
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [direction, color, trigger, start, stagger, duration, ease, fromEnd] },
  );

  const Tag = as;
  return (
    <Tag ref={(node: HTMLElement | null) => { ref.current = node; }} className={className} data-highlight-marker-reveal="" data-marker-manual={trigger === "manual" ? "" : undefined}>
      {children}
    </Tag>
  );
};

export default MarkerText;
