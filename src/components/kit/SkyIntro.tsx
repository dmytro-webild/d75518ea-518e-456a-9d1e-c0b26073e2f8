"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { introSignal } from "@/components/kit/introSignal";
import { localMediaSrc } from "@/components/kit/mediaSrc";

gsap.registerPlugin(ScrollTrigger, useGSAP);

type SkyIntroProps = {
  skySrc?: string;
  cloudsSrc?: string;
  children?: ReactNode;
  className?: string;
};

const HAZE = "linear-gradient(180deg, color-mix(in srgb, var(--sky-haze) 0%, transparent) 0%, color-mix(in srgb, var(--sky-haze) 25%, transparent) 45%, color-mix(in srgb, var(--sky-haze) 76%, transparent) 71%, var(--sky-haze) 100%)";

export default function SkyIntro({
  skySrc = "https://storage.googleapis.com/webild/default/templates/private-jets/sky.jpg",
  cloudsSrc = "https://storage.googleapis.com/webild/default/templates/private-jets/clouds.webp",
  children,
  className = "",
}: SkyIntroProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const skyRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const cloudsRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const hazeRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      const sky = skyRef.current;
      const img = imgRef.current;
      const clouds = cloudsRef.current;
      const list = listRef.current;
      const haze = hazeRef.current;
      const last = root?.lastElementChild;
      if (!root || !sky || !img || !clouds || !list || !haze || !last || last === sky) return;

      ScrollTrigger.create({
        trigger: root,
        start: "bottom top",
        onToggle: (self) => {
          sky.style.visibility = self.isActive ? "hidden" : "";
          list.style.animationPlayState = self.isActive ? "paused" : "";
        },
      });

      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

      const whole = { trigger: root, start: "top top", endTrigger: last, end: "top bottom", scrub: true, invalidateOnRefresh: true };
      gsap.fromTo(img, { y: 0 }, { y: () => innerHeight - img.offsetHeight, ease: "none", scrollTrigger: whole });
      gsap.fromTo(clouds, { y: "0vh" }, { y: "-30vh", ease: "none", scrollTrigger: whole });
      gsap.to(haze, { opacity: 1, ease: "none", scrollTrigger: { trigger: last, start: "top bottom", end: "top top", scrub: true } });
    },
    { scope: rootRef },
  );

  useEffect(() => {
    const timers: number[] = [];
    const idle = (fn: () => void) => (window.requestIdleCallback ? window.requestIdleCallback(fn, { timeout: 1500 }) : window.setTimeout(fn, 0));
    const after = (s: number, fn: () => void) => timers.push(window.setTimeout(() => idle(fn), s * 1000));
    const run = () => {
      after(2, () => ScrollTrigger.refresh());
      after(2.4, () => {
        document.querySelectorAll<HTMLImageElement>('img[loading="lazy"]').forEach((el) => {
          el.loading = "eager";
          el.decode().catch(() => {});
        });
      });
    };
    let stop = () => {};
    if (introSignal.isClaimed()) stop = introSignal.onReveal(run);
    else run();
    return () => {
      stop();
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  return (
    <div ref={rootRef} className={`relative z-0 flex flex-col ${className}`}>
      <div ref={skyRef} data-sky aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <img ref={imgRef} src={localMediaSrc(skySrc)} alt="" loading="eager" decoding="async" className="absolute top-0 left-0 h-[max(100vw,160vh)] w-full object-cover will-change-transform" />
        <div ref={cloudsRef} className="absolute inset-x-0 top-[6vh] h-[46vh]">
          <div ref={listRef} style={{ "--run": "40s" } as CSSProperties} className="aviation-drift absolute flex h-full will-change-transform">
            {[0, 1, 2, 3].map((i) => (
              <img key={i} src={localMediaSrc(cloudsSrc)} alt="" loading="eager" decoding="async" className="h-full w-auto flex-none opacity-75" />
            ))}
          </div>
        </div>
        <div ref={hazeRef} style={{ backgroundImage: HAZE }} className="absolute inset-0 opacity-0" />
      </div>
      {children}
    </div>
  );
}
