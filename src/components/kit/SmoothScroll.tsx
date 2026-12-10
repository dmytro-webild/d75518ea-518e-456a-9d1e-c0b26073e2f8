"use client";

import { useEffect, useState } from "react";
import { ReactLenis, useLenis } from "lenis/react";
import type { LenisOptions } from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

type SmoothScrollProps = {
  syncGsap?: boolean;
  options?: LenisOptions;
};

const GsapSync = () => {
  const lenis = useLenis(ScrollTrigger.update);

  useEffect(() => {
    if (!lenis) return;
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
    };
  }, [lenis]);

  return null;
};

const SmoothScroll = ({ syncGsap = false, options }: SmoothScrollProps) => {
  const [on, setOn] = useState(false);

  useEffect(() => {
    setOn(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  if (!on) return null;
  if (!syncGsap) return <ReactLenis root options={{ lerp: 0.1, anchors: true, ...options }} />;
  return (
    <>
      <ReactLenis root options={{ lerp: 0.1, anchors: true, ...options, autoRaf: false }} />
      <GsapSync />
    </>
  );
};

export default SmoothScroll;
