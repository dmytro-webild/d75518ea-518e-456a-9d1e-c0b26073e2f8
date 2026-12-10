"use client";

import { Fragment, useRef } from "react";
import { useInView } from "motion/react";
import BlurReveal from "@/components/kit/BlurReveal";
import { useWordLines } from "@/components/kit/useWordLines";

// eslint-disable-next-line react-refresh/only-export-components
export const EASE_OUT: [number, number, number, number] = [0.25, 1, 0.5, 1];

type SplitRevealProps = {
  text: string;
  mode?: "chars" | "lines";
  as?: "div" | "h1" | "h2" | "h3";
  className?: string;
  blur?: number;
  delay?: number;
  stagger?: number;
  duration?: number;
  show?: boolean;
};

export default function SplitReveal({ text, mode = "chars", as = "div", className, blur = 14, delay = 0.3, stagger, duration = 1, show }: SplitRevealProps) {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: "0px 0px -10% 0px" });
  const lines = useWordLines(ref, mode === "lines" ? text : "");
  const on = show ?? inView;
  const Tag = as as "div";
  const words = text.split(" ").filter(Boolean);
  const step = stagger ?? (mode === "chars" ? 0.05 : 0.1);
  let index = 0;

  return (
    <Tag ref={ref} className={className}>
      <div className="sr-only">{text}</div>
      <div aria-hidden="true">
        {words.map((word, w) => (
          <Fragment key={w}>
            {mode === "chars" ? (
              <div className="inline-block whitespace-nowrap">
                {Array.from(word).map((char, c) => (
                  <BlurReveal key={c} className="inline-block" y={0} blurAmount={blur} duration={duration} ease={EASE_OUT} delay={delay + index++ * step} show={on}>
                    {char}
                  </BlurReveal>
                ))}
              </div>
            ) : (
              <div data-word className="inline-block">
                <BlurReveal className="inline-block" y={0} blurAmount={blur} duration={duration} ease={EASE_OUT} delay={delay + (lines[w] ?? 0) * step} show={on}>
                  {word}
                </BlurReveal>
              </div>
            )}
            {w < words.length - 1 ? " " : null}
          </Fragment>
        ))}
      </div>
    </Tag>
  );
}
