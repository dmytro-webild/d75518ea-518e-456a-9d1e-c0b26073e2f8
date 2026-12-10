"use client";

import { useEffect, useRef, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { resolveColor, rgba } from "./resolveColor";

type GradientWaveTextProps = {
  text?: string;
  children?: ReactNode;
  as?: "p" | "h1" | "h2" | "h3";
  waveColor?: string;
  startOpacity?: number;
  start?: string;
  end?: string;
  waveDuration?: number;
  scrub?: number;
  className?: string;
};

const GradientWaveText = ({
  text,
  children,
  as: Tag = "p",
  waveColor = "var(--accent)",
  startOpacity = 0.2,
  start = "top 90%",
  end = "center 40%",
  waveDuration = 0.4,
  scrub = 0.1,
  className,
}: GradientWaveTextProps) => {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = rootRef.current?.firstElementChild as HTMLElement | null;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    gsap.registerPlugin(ScrollTrigger, SplitText);

    const ctx = gsap.context(() => {
      SplitText.create(el, {
        type: "words,chars",
        autoSplit: true,
        onSplit(self) {
          const chars = self.chars as HTMLElement[];
          const cache = new Map<string, [string, string]>();
          const tones = chars.map((char) => {
            const own = getComputedStyle(char).color;
            let tone = cache.get(own);
            if (!tone) {
              tone = [rgba(resolveColor(char, own)), rgba(resolveColor(char, `color-mix(in srgb, ${own} ${Math.round(startOpacity * 100)}%, transparent)`))];
              cache.set(own, tone);
            }
            return tone;
          });
          const wave = rgba(resolveColor(el, waveColor));
          let active = 0;

          const sync = (count: number) => {
            gsap.killTweensOf(chars);
            chars.forEach((char, i) => gsap.set(char, { color: tones[i][i < count ? 0 : 1] }));
            active = count;
          };

          const turnOn = (i: number) => {
            gsap.killTweensOf(chars[i]);
            gsap
              .timeline()
              .to(chars[i], { color: wave, duration: waveDuration * 0.3, ease: "power2.out" })
              .to(chars[i], { color: tones[i][0], duration: waveDuration * 0.7, ease: "power2.in" });
          };

          const turnOff = (i: number) => {
            gsap.killTweensOf(chars[i]);
            gsap.to(chars[i], { color: tones[i][1], duration: waveDuration * 0.5, ease: "none" });
          };

          sync(0);
          const progress = { value: 0 };
          return gsap.to(progress, {
            value: 1,
            ease: "none",
            scrollTrigger: {
              trigger: el,
              start,
              end,
              scrub,
              onRefresh: (trigger) => sync(Math.round(trigger.progress * chars.length)),
            },
            onUpdate: () => {
              const next = Math.round(progress.value * chars.length);
              for (let i = active; i < next; i++) turnOn(i);
              for (let i = next; i < active; i++) turnOff(i);
              active = next;
            },
          });
        },
      });
    }, el);

    return () => ctx.revert();
  }, [text, waveColor, startOpacity, start, end, waveDuration, scrub]);

  return (
    <div ref={rootRef} data-effect-copy className="contents">
      <Tag className={className}>{children ?? text}</Tag>
    </div>
  );
};

export default GradientWaveText;
