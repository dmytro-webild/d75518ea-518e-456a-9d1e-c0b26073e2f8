"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { CustomEase } from "gsap/CustomEase";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(Draggable, InertiaPlugin, CustomEase);
CustomEase.create("spatial", "0.25, 0.1, 0, 1");

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type SpatialImage = string | { imageSrc: string; imageAlt?: string };

interface SpatialCardsSliderProps {
  images?: SpatialImage[];
  direction?: 1 | -1;
  className?: string;
}

const DEFAULT_IMAGES = [1179863, 10499488, 3184465, 1640777, 2079249, 323780].map(
  (id) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=800`,
);

const SpatialCardsSlider = ({ images = DEFAULT_IMAGES, direction = 1, className }: SpatialCardsSliderProps) => {
  const items = images.map((image) => (typeof image === "string" ? { imageSrc: image } : image));
  const containerRef = useRef<HTMLDivElement>(null);
  const collectionRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const proxyRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef<(dir: 1 | -1) => void>(() => {});
  const [renderCount, setRenderCount] = useState(items.length);
  const [layoutKey, setLayoutKey] = useState(0);
  const [grabbing, setGrabbing] = useState(false);

  useEffect(() => {
    let lastWidth = window.innerWidth;
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (window.innerWidth === lastWidth) return;
        lastWidth = window.innerWidth;
        setLayoutKey((k) => k + 1);
      }, 200);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  useGSAP(
    () => {
      const container = containerRef.current;
      const collection = collectionRef.current;
      const track = trackRef.current;
      const proxy = proxyRef.current;
      const n = items.length;
      if (!container || !collection || !track || !proxy || !n) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const slideDuration = reduce ? 0 : 1;
      const allItems = Array.from(track.querySelectorAll<HTMLElement>(":scope > [data-item]"));
      gsap.set([track, ...allItems], { clearProps: "transform" });
      track.style.height = "";

      const curve = window.matchMedia("(max-width: 767px)").matches ? 45 : 30;
      const trackStyles = getComputedStyle(track);
      const gap = parseFloat(trackStyles.columnGap) || 0;
      const curveRadians = (curve * Math.PI) / 180;
      const firstRect = allItems[0].getBoundingClientRect();
      const itemWidth = firstRect.width;
      const itemHeight = firstRect.height;
      const perspectiveValue = parseFloat(trackStyles.perspective);
      const perspective = Number.isFinite(perspectiveValue) ? perspectiveValue : 1200;

      const projectedEdgeX = (radius: number, angle: number, side: number) => {
        const radians = (angle * Math.PI) / 180;
        const rotation = -direction * radians;
        const localX = (side * itemWidth) / 2;
        const cx = Math.sin(radians) * radius;
        const cz = direction * radius * (1 - Math.cos(radians));
        const x = cx + localX * Math.cos(rotation);
        const z = cz - localX * Math.sin(rotation);
        return (x * perspective) / (perspective - z);
      };
      let radius = itemWidth / Math.sin(curveRadians);
      for (let i = 0; i < 8; i++) {
        const currentGap = projectedEdgeX(radius, curve, -1) - itemWidth / 2;
        radius += (gap - currentGap) / Math.sin(curveRadians);
      }
      const stepDistance = Math.sin(curveRadians) * radius;
      const tangentRatio = (-direction * radius) / (perspective - direction * radius);
      const edgeAngle = (Math.acos(gsap.utils.clamp(-1, 1, tangentRatio)) * 180) / Math.PI;
      const maxSideItems = Math.ceil(edgeAngle / curve);
      const maxLoopItems = maxSideItems * 2;

      const spatialPosition = (offset: number) => {
        const angle = gsap.utils.clamp(-edgeAngle, edgeAngle, offset * curve);
        const radians = (angle * Math.PI) / 180;
        return { x: Math.sin(radians) * radius, z: direction * radius * (1 - Math.cos(radians)), rotationY: -direction * angle };
      };

      const cRect = container.getBoundingClientRect();
      const tRect = track.getBoundingClientRect();
      const originX = tRect.left + tRect.width / 2;
      const leftLimit = cRect.left - originX;
      const rightLimit = cRect.right - originX;
      const isOffsetInside = (offset: number) => {
        if (Math.abs(offset * curve) >= edgeAngle) return false;
        const p = spatialPosition(offset);
        const scale = perspective / (perspective - p.z);
        const radians = (Math.abs(p.rotationY) * Math.PI) / 180;
        const halfWidth = (Math.abs(Math.cos(radians)) * itemWidth * scale) / 2;
        const x = p.x * scale;
        return x + halfWidth >= leftLimit && x - halfWidth <= rightLimit;
      };
      let left = 0;
      let right = 0;
      for (let i = 1; i < maxSideItems && isOffsetInside(i); i++) right = i;
      for (let i = 1; i < maxSideItems && isOffsetInside(-i); i++) left = i;
      const minNeeded = Math.min(maxLoopItems, 1 + left + right + 2);
      const needed = n >= minNeeded ? n : Math.ceil(minNeeded / n) * n;
      if (needed !== renderCount) {
        setRenderCount(needed);
        return;
      }

      const totalItems = allItems.length;
      track.style.height = `${itemHeight}px`;
      gsap.set(proxy, { x: 0 });
      const setX = allItems.map((item) => gsap.quickSetter(item, "x", "px"));
      const setZ = allItems.map((item) => gsap.quickSetter(item, "z", "px"));
      const setRotationY = allItems.map((item) => gsap.quickSetter(item, "rotationY", "deg"));
      const getIndex = () => -(gsap.getProperty(proxy, "x") as number) / stepDistance;
      const nearestDelta = (index: number, realIndex: number) => {
        const loop = Math.round((realIndex - index) / totalItems);
        return index - (realIndex - loop * totalItems);
      };
      const render = () => {
        const realIndex = getIndex();
        allItems.forEach((_, index) => {
          const p = spatialPosition(nearestDelta(index, realIndex));
          setX[index](p.x);
          setZ[index](p.z);
          setRotationY[index](p.rotationY);
        });
      };

      const tweenTo = (index: number) => {
        gsap.killTweensOf(proxy);
        gsap.to(proxy, { x: -index * stepDistance, duration: slideDuration, ease: "spatial", onUpdate: render });
      };
      stepRef.current = (dir) => tweenTo(Math.round(getIndex()) + dir);

      const [draggable] = Draggable.create(proxy, {
        type: "x",
        trigger: collection,
        inertia: true,
        throwResistance: 2000,
        dragResistance: 0.05,
        maxDuration: 1,
        minDuration: 0.5,
        edgeResistance: 0.75,
        overshootTolerance: 0,
        snap: (value: number) => Math.round(value / stepDistance) * stepDistance,
        onDrag: render,
        onThrowUpdate: render,
        onThrowComplete: () => {
          setGrabbing(false);
          render();
        },
        onPress: () => setGrabbing(true),
        onDragStart: () => setGrabbing(true),
        onRelease: () => setGrabbing(false),
      });
      render();

      return () => {
        draggable.kill();
        gsap.killTweensOf(proxy);
        stepRef.current = () => {};
      };
    },
    { scope: containerRef, dependencies: [images, direction, renderCount, layoutKey], revertOnUpdate: true },
  );

  const slides = items.length ? Array.from({ length: Math.max(renderCount, items.length) }, (_, i) => items[i % items.length]) : [];

  return (
    <div
      ref={containerRef}
      role="region"
      aria-roledescription="carousel"
      aria-label="Carousel"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          stepRef.current(e.key === "ArrowRight" ? 1 : -1);
        }
      }}
      className={cn("relative flex w-full flex-col items-center justify-center gap-8 overflow-clip py-[5em] outline-none focus-visible:ring-2 focus-visible:ring-foreground/50", grabbing ? "cursor-grabbing" : "cursor-grab", className)}
    >
      <div ref={collectionRef} className="relative max-w-full">
        <div
          ref={trackRef}
          role="group"
          aria-label="Slides"
          className="relative flex max-w-full touch-pan-y select-none items-center justify-center gap-[1em] will-change-transform [backface-visibility:hidden] [perspective:120em] [transform-style:preserve-3d] md:gap-[2.5em]"
        >
          {slides.map((slide, i) => (
            <div
              key={i}
              data-item
              role={i < items.length ? "group" : undefined}
              aria-label={i < items.length ? `Slide ${i + 1} of ${items.length}` : undefined}
              aria-hidden={i >= items.length || undefined}
              className={cn("flex-none", i === 0 ? "relative" : "absolute")}
            >
              <div className="relative aspect-[4/5] w-[15em] overflow-hidden rounded-[1.25em] bg-card md:w-[18em]">
                <img src={slide.imageSrc} alt={slide.imageAlt ?? ""} draggable={false} className="absolute inset-0 size-full object-cover" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div ref={proxyRef} aria-hidden="true" className="pointer-events-none absolute size-px opacity-0" />
      <div className="relative flex items-center justify-center gap-3">
        <button
          type="button"
          aria-label="Previous slide"
          onClick={() => stepRef.current(-1)}
          className="relative z-[1] flex size-10 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-200 active:scale-95"
        >
          <ArrowLeft className="size-4" strokeWidth={1.5} />
        </button>
        <button
          type="button"
          aria-label="Next slide"
          onClick={() => stepRef.current(1)}
          className="relative z-[1] flex size-10 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground transition-transform duration-200 active:scale-95"
        >
          <ArrowRight className="size-4" strokeWidth={1.5} />
        </button>
      </div>
    </div>
  );
};

export default SpatialCardsSlider;
