"use client";

import { useEffect, useMemo, useRef } from "react";
import gsap from "gsap";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import landDots from "./geo/landDots.json";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type WorldMapPlace = { lat: number; lng: number; label?: string };

export type WorldMapRoute = { from: WorldMapPlace; to: WorldMapPlace };

export type WorldMapProps = {
  routes: WorldMapRoute[];
  travelDuration?: number;
  ariaLabel?: string;
  className?: string;
};

type Box = { x0: number; y0: number; x1: number; y1: number };

const STEP = 1.8;
const ROW = STEP * 0.866;
const WIDTH = 360;
const HEIGHT = landDots.length * ROW;
const TRAIL = 0.22;
const MARGIN = 10;

const miller = (lat: number) => (1.25 * Math.log(Math.tan(Math.PI / 4 + (0.4 * lat * Math.PI) / 180)) * 180) / Math.PI;
const TOP = miller(78);
const project = ({ lat, lng }: WorldMapPlace) => ({ x: lng + 180, y: gsap.utils.clamp(0, HEIGHT, TOP - miller(lat)) });

const DOTS = landDots.flatMap((line, row) =>
  [...line].flatMap((digit, i) => [0, 1, 2, 3].filter((bit) => parseInt(digit, 16) & (8 >> bit)).map((bit) => ({ x: (i * 4 + bit + (row % 2 ? 0.75 : 0.25)) * STEP, y: (row + 0.5) * ROW }))),
);

const union = (boxes: Box[]): Box => ({
  x0: Math.min(...boxes.map((b) => b.x0)),
  y0: Math.min(...boxes.map((b) => b.y0)),
  x1: Math.max(...boxes.map((b) => b.x1)),
  y1: Math.max(...boxes.map((b) => b.y1)),
});

const hits = (a: Box, b: Box) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

const buildMap = (routes: WorldMapRoute[]) => {
  const places: (WorldMapPlace & { x: number; y: number })[] = [];
  const indexOf = (place: WorldMapPlace) => {
    const known = places.findIndex((p) => p.lat === place.lat && p.lng === place.lng);
    if (known < 0) return places.push({ ...place, ...project(place) }) - 1;
    places[known].label ??= place.label;
    return known;
  };
  const lines = routes.map((route) => {
    const ends = [indexOf(route.from), indexOf(route.to)];
    const [a, b] = ends.map((i) => places[i]);
    const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const side = b.x >= a.x ? 1 : -1;
    const nx = (side * (b.y - a.y)) / length;
    const ny = (-side * (b.x - a.x)) / length;
    const midX = (a.x + b.x) / 2;
    const midY = (a.y + b.y) / 2;
    const lift = Math.min(length * 0.45, (2 * Math.max(midY - 3, 0)) / Math.max(-ny, 0.01));
    const apex = { x: midX + (nx * lift) / 2, y: midY + (ny * lift) / 2 };
    const points = [a, b, apex];
    return {
      ends,
      d: `M${a.x} ${a.y}Q${midX + nx * lift} ${midY + ny * lift} ${b.x} ${b.y}`,
      box: { x0: Math.min(...points.map((p) => p.x)), y0: Math.min(...points.map((p) => p.y)), x1: Math.max(...points.map((p) => p.x)), y1: Math.max(...points.map((p) => p.y)) },
    };
  });
  return { places, lines };
};

const WorldMap = ({ routes, travelDuration = 2, ariaLabel = "Where we work", className }: WorldMapProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const worldRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const lineRefs = useRef<(SVGPathElement | null)[]>([]);
  const trailRefs = useRef<(SVGPathElement | null)[]>([]);
  const ringRefs = useRef<(HTMLDivElement | null)[]>([]);
  const labelRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const key = JSON.stringify(routes);
  const map = useMemo(() => buildMap(JSON.parse(key)), [key]);

  useEffect(() => {
    const root = rootRef.current;
    const world = worldRef.current;
    const canvas = canvasRef.current;
    const { places, lines } = map;
    if (!root || !world || !canvas || !lines.length) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const camera = { x: 0, y: 0 };
    let width = 0;
    let height = 0;
    let scale = 1;
    let follow = false;
    let step = 0;
    let visible = false;
    let timeline: gsap.core.Timeline | null = null;

    const moveCamera = () => {
      world.style.transform = `translate3d(${camera.x}px, ${camera.y}px, 0)`;
    };

    const frame = (box: Box) => {
      const axis = (size: number, full: number, centre: number) => (full <= size ? (size - full) / 2 : gsap.utils.clamp(size - full, 0, size / 2 - centre));
      return {
        x: Math.round(axis(width, WIDTH * scale, ((box.x0 + box.x1) / 2) * scale)),
        y: Math.round(axis(height, HEIGHT * scale, ((box.y0 + box.y1) / 2) * scale)),
      };
    };

    const placeLabels = (shown: number[], view: { x: number; y: number }) => {
      const taken: Box[] = places.map((p) => ({ x0: p.x * scale - 6, y0: p.y * scale - 6, x1: p.x * scale + 6, y1: p.y * scale + 6 }));
      labelRefs.current.slice(0, places.length).forEach((label, i) => {
        if (!label) return;
        const w = label.offsetWidth;
        const h = label.offsetHeight;
        const x = places[i].x * scale;
        const y = places[i].y * scale;
        const spot = shown.includes(i)
          ? [
              [x - w / 2, y + 10],
              [x - w / 2, y - 10 - h],
              [x + 12, y - h / 2],
              [x - 12 - w, y - h / 2],
            ]
              .map(([left, top]) => {
                const x0 = gsap.utils.clamp(MARGIN - view.x, width - MARGIN - w - view.x, left);
                const y0 = gsap.utils.clamp(MARGIN - view.y, height - MARGIN - h - view.y, top);
                return { x0, y0, x1: x0 + w, y1: y0 + h };
              })
              .find((box) => !taken.some((other) => hits(box, other)))
          : undefined;
        label.style.opacity = spot ? "1" : "0";
        if (!spot) return;
        taken.push(spot);
        label.style.transform = `translate(${spot.x0}px, ${spot.y0}px)`;
      });
    };

    const drawDots = (views: { x: number; y: number }[]) => {
      const area = union(views.map((v) => ({ x0: Math.max(0, -v.x), y0: Math.max(0, -v.y), x1: Math.min(WIDTH * scale, width - v.x), y1: Math.min(HEIGHT * scale, height - v.y) })));
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.ceil(area.x1 - area.x0);
      const h = Math.ceil(area.y1 - area.y0);
      canvas.width = Math.round(w * ratio);
      canvas.height = Math.round(h * ratio);
      canvas.style.cssText = `left:${area.x0}px;top:${area.y0}px;width:${w}px;height:${h}px`;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const radius = STEP * scale * 0.27;
      ctx.scale(ratio, ratio);
      ctx.translate(-area.x0, -area.y0);
      ctx.fillStyle = getComputedStyle(canvas).color;
      ctx.beginPath();
      DOTS.forEach((dot) => {
        const x = dot.x * scale;
        const y = dot.y * scale;
        if (x < area.x0 - radius || x > area.x1 + radius || y < area.y0 - radius || y > area.y1 + radius) return;
        ctx.moveTo(x + radius, y);
        ctx.arc(x, y, radius, 0, Math.PI * 2);
      });
      ctx.fill();
    };

    const layout = () => {
      width = root.clientWidth;
      height = root.clientHeight;
      if (!width || !height) return;
      const pad = Math.min(96, width * 0.12);
      const fit = (box: Box) => Math.min((width - pad * 2) / Math.max(box.x1 - box.x0, 1), (height - pad * 2) / Math.max(box.y1 - box.y0, 1));
      const all = union(lines.map((line) => line.box));
      const cover = Math.max(width / WIDTH, height / HEIGHT);
      follow = !reduce && fit(all) < 2.2;
      scale = follow ? Math.min(cover, ...lines.map((line) => fit(line.box))) : Math.min(Math.max(cover, 10), fit(all));
      world.style.width = `${WIDTH * scale}px`;
      world.style.height = `${HEIGHT * scale}px`;
      world.style.setProperty("--unit", String(1 / scale));
      const views = follow ? lines.map((line) => frame(line.box)) : [frame(all)];
      drawDots(views);
      Object.assign(camera, views[follow ? step : 0]);
      moveCamera();
      placeLabels(follow ? lines[step].ends : places.map((_, i) => i), camera);
    };

    const pulse = (index: number) => gsap.fromTo(ringRefs.current[index], { scale: 1, opacity: 0.7 }, { scale: 5, opacity: 0, duration: 1.1, ease: "power2.out" });

    const travel = () => {
      const line = lineRefs.current[step];
      const trail = trailRefs.current[step];
      if (!line || !trail) return;
      const { ends, box } = lines[step];
      const head = { at: 0 };
      const fresh = !line.dataset.drawn;
      const duration = fresh ? travelDuration * 0.6 : travelDuration;
      timeline = gsap.timeline({
        onComplete: () => {
          step = (step + 1) % lines.length;
          travel();
        },
      });
      if (follow) {
        const view = frame(box);
        const distance = Math.hypot(view.x - camera.x, view.y - camera.y);
        if (distance > 1) {
          placeLabels(ends, view);
          timeline.to(camera, { ...view, duration: Math.min(2.2, 1 + distance / 1200), ease: "power2.inOut", onUpdate: moveCamera });
        } else placeLabels(ends, view);
      }
      timeline
        .add(pulse(ends[0]))
        .set(trail, { opacity: 1 }, "<")
        .to(
          head,
          {
            at: 1 + TRAIL,
            duration,
            ease: "sine.inOut",
            onUpdate: () => {
              trail.style.strokeDashoffset = String(3 + TRAIL * 2 - head.at);
              if (fresh) line.style.strokeDashoffset = String(Math.max(0, 1 - head.at));
            },
            onComplete: () => {
              line.dataset.drawn = "true";
            },
          },
          "<",
        )
        .set(trail, { opacity: 0 })
        .add(pulse(ends[1]), `-=${duration * 0.28}`);
    };

    const resize = new ResizeObserver(() => {
      timeline?.revert();
      timeline = null;
      layout();
      if (visible && !reduce && width && height) travel();
    });
    resize.observe(root);
    labelRefs.current.slice(0, places.length).forEach((label) => label && resize.observe(label));

    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (!visible) timeline?.pause();
      else if (timeline) timeline.resume();
      else if (!reduce && width && height) travel();
    });
    view.observe(root);

    if (reduce) lineRefs.current.slice(0, lines.length).forEach((line) => line && (line.style.strokeDashoffset = "0"));

    return () => {
      timeline?.revert();
      resize.disconnect();
      view.disconnect();
    };
  }, [map, travelDuration]);

  return (
    <section ref={rootRef} aria-label={ariaLabel} className={cn("relative h-svh w-full overflow-hidden bg-background text-foreground", className)}>
      <div ref={worldRef} className="absolute left-0 top-0 will-change-transform">
        <canvas ref={canvasRef} aria-hidden="true" className="absolute max-w-none text-foreground opacity-30" />
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="none" aria-hidden="true" className="absolute inset-0 h-full w-full overflow-visible">
          {map.lines.map((line, i) => (
            <path
              key={`line-${i}`}
              ref={(el) => {
                lineRefs.current[i] = el;
              }}
              d={line.d}
              pathLength={1}
              strokeDasharray="1 2"
              style={{ stroke: "var(--accent)", strokeOpacity: 0.5, strokeWidth: "calc(1.5px * var(--unit, 1))", strokeDashoffset: 1 }}
            />
          ))}
          {map.lines.map((line, i) => (
            <path
              key={`trail-${i}`}
              ref={(el) => {
                trailRefs.current[i] = el;
              }}
              d={line.d}
              pathLength={1}
              strokeDasharray={`${TRAIL} 3`}
              style={{ stroke: "var(--accent)", strokeWidth: "calc(3px * var(--unit, 1))", strokeDashoffset: TRAIL, opacity: 0 }}
            />
          ))}
        </svg>
        {map.places.map((place, i) => (
          <div key={`point-${i}`} aria-hidden="true" className="absolute size-[0.625rem] -translate-x-1/2 -translate-y-1/2" style={{ left: `${(place.x / WIDTH) * 100}%`, top: `${(place.y / HEIGHT) * 100}%` }}>
            <div
              ref={(el) => {
                ringRefs.current[i] = el;
              }}
              className="absolute inset-0 rounded-full opacity-0"
              style={{ backgroundColor: "var(--accent)" }}
            />
            <div className="absolute inset-0 rounded-full" style={{ backgroundColor: "var(--accent)" }} />
          </div>
        ))}
        {map.places.map((place, i) =>
          place.label ? (
            <p
              key={`label-${i}`}
              ref={(el) => {
                labelRefs.current[i] = el;
              }}
              className="absolute left-0 top-0 whitespace-nowrap rounded-full bg-background px-[0.5em] py-[0.1em] text-[0.9375rem] font-medium leading-[1.3] opacity-0 transition-opacity duration-500"
            >
              {place.label}
            </p>
          ) : null,
        )}
      </div>
    </section>
  );
};

export default WorldMap;
