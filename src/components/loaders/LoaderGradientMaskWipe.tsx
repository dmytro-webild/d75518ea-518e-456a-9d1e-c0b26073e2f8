"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { useReducedMotion } from "motion/react";
import { useLenis } from "lenis/react";
import BlurReveal from "@/components/kit/BlurReveal";
import SplitReveal from "@/components/kit/SplitReveal";
import { introSignal } from "@/components/kit/introSignal";

gsap.registerPlugin(CustomEase);
const OUT = CustomEase.create("aviation-out", "0.25,1,0.5,1");
const EASE_IN: [number, number, number, number] = [0.5, 0, 0.75, 0];

type LoaderGradientMaskWipeProps = {
  brand?: string;
  tagline?: string;
  onComplete?: () => void;
};

const GRADIENT = "linear-gradient(135deg, var(--loader-1), var(--loader-2))";
const MASK = "linear-gradient(180deg, black 0%, black 52%, color-mix(in srgb, black 63%, transparent) 70%, color-mix(in srgb, black 11%, transparent) 90%, transparent 100%)";

export default function LoaderGradientMaskWipe({ brand = "Altavento", tagline = "Ultra-long-range private aviation", onComplete }: LoaderGradientMaskWipeProps) {
  const reduce = useReducedMotion();
  const lenis = useLenis();
  const [playing] = useState(() => {
    if (typeof window === "undefined" || introSignal.isRevealed()) return false;
    introSignal.claim();
    return true;
  });
  const [phase, setPhase] = useState<"wait" | "in" | "out">("wait");
  const [holding, setHolding] = useState(playing);
  const [gone, setGone] = useState(false);
  const finish = useRef(onComplete);
  const rootRef = useRef<HTMLDivElement>(null);
  const wipeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    finish.current = onComplete;
  });

  useEffect(() => {
    if (!holding) return;
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis, holding]);

  useEffect(() => {
    if (!holding) return;
    history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    const pin = () => window.scrollY !== 0 && window.scrollTo(0, 0);
    window.addEventListener("scroll", pin, { passive: true });
    return () => window.removeEventListener("scroll", pin);
  }, [holding]);

  useEffect(() => {
    const root = rootRef.current;
    const wipe = wipeRef.current;
    if (!playing || !root || !wipe) return;
    let visited = false;
    try {
      visited = !!sessionStorage.getItem("hasVisited");
      sessionStorage.setItem("hasVisited", "true");
    } catch {
      visited = false;
    }
    const o = visited ? 1 : 3;
    const timers: number[] = [];
    const tweens: gsap.core.Tween[] = [];
    const at = (s: number, fn: () => void) => timers.push(window.setTimeout(fn, Math.max(0, s) * 1000));
    const done = () => {
      setGone(true);
      finish.current?.();
    };
    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      if (reduce) {
        introSignal.reveal();
        setHolding(false);
        done();
        return;
      }
      root.style.backgroundImage = "none";
      setPhase("in");
      tweens.push(gsap.fromTo(wipe, { "--mask-y": "0%" }, { "--mask-y": "200%", duration: 1.2, delay: o - 0.4, ease: OUT }));
      at(o - 0.4, () => introSignal.reveal());
      at(o, () => {
        setPhase("out");
        setHolding(false);
        tweens.push(gsap.to(root, { autoAlpha: 0, duration: 0.6, delay: 0.4, ease: OUT, onComplete: done }));
      });
    };
    const stop = introSignal.onReady(go);
    at(4, go);
    return () => {
      stop();
      timers.forEach((t) => window.clearTimeout(t));
      tweens.forEach((t) => t.kill());
    };
  }, [playing, reduce]);

  if (!playing || gone) return null;

  return (
    <div ref={rootRef} role="status" aria-label={`Loading ${brand}`} style={{ backgroundImage: GRADIENT }} className="fixed inset-0 z-[9999]">
      <div className="relative z-[1] flex h-full flex-col items-center justify-center text-center">
        <BlurReveal y={0} blurAmount={36} duration={phase === "out" ? 0.6 : 0} ease={EASE_IN} show={phase !== "out"}>
          <SplitReveal text={brand} mode="lines" className="text-[length:var(--text-label)] tracking-[0.3em] uppercase" blur={36} delay={0} stagger={0.08} show={phase !== "wait"} />
          <div className="h-3" />
          <SplitReveal text={tagline} mode="lines" className="mx-auto max-w-[18em] text-[length:var(--text-chip)] leading-[1.5] tracking-[var(--lead-tracking)] uppercase" blur={36} delay={0.08} stagger={0.08} show={phase !== "wait"} />
        </BlurReveal>
      </div>
      <div
        ref={wipeRef}
        aria-hidden="true"
        style={{
          backgroundImage: GRADIENT,
          maskImage: MASK,
          WebkitMaskImage: MASK,
          maskRepeat: "no-repeat",
          WebkitMaskRepeat: "no-repeat",
          maskSize: "100% 200%",
          WebkitMaskSize: "100% 200%",
          maskPosition: "50% var(--mask-y, 0%)",
          WebkitMaskPosition: "50% var(--mask-y, 0%)",
        }}
        className="absolute inset-0 z-0"
      />
    </div>
  );
}
