"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Map as MapLibreMap, StyleSpecification } from "maplibre-gl";
import landUrl from "./geo/land.json?url";
import bordersUrl from "./geo/borders.json?url";

export type GlobeLocationRow = { label: string; value: string };

export type GlobeLocationItem = { lat: number; lng: number; label: string; title: string; lines?: string[]; rows?: GlobeLocationRow[]; href?: string };

type GlobeLocationProps = {
  locations: GlobeLocationItem[];
  zoom?: number;
  linkLabel?: string;
  ariaLabel?: string;
  className?: string;
};

const EASE = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const PIN_SVG = `<svg viewBox="0 0 24 24" width="45%" height="45%" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>`;

const directionsUrl = (l: GlobeLocationItem) => `https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}`;

const resolveColor = (host: HTMLElement, value: string) => {
  const probe = document.createElement("div");
  probe.style.color = value;
  host.appendChild(probe);
  const css = getComputedStyle(probe).color;
  probe.remove();
  const ctx = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  if (!ctx) return css;
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `rgb(${r}, ${g}, ${b})`;
};

const flatStyle = (host: HTMLElement): StyleSpecification => ({
  version: 8,
  projection: { type: "globe" },
  sky: { "atmosphere-blend": 0 },
  sources: { land: { type: "geojson", data: new URL(landUrl, window.location.href).href }, borders: { type: "geojson", data: new URL(bordersUrl, window.location.href).href } },
  layers: [
    { id: "water", type: "background", paint: { "background-color": resolveColor(host, "color-mix(in srgb, var(--background) 88%, var(--foreground))") } },
    { id: "land", type: "fill", source: "land", paint: { "fill-color": resolveColor(host, "color-mix(in srgb, var(--background) 72%, var(--foreground))"), "fill-antialias": false } },
    { id: "borders", type: "line", source: "borders", paint: { "line-color": resolveColor(host, "color-mix(in srgb, var(--background) 56%, var(--foreground))"), "line-width": 0.6 } },
  ],
});

const GlobeLocation = ({ locations, zoom = 2.5, linkLabel = "Get directions", ariaLabel = "Our locations", className }: GlobeLocationProps) => {
  const uid = useId();
  const wrapRef = useRef<HTMLElement>(null);
  const mapElRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerEls = useRef<HTMLElement[]>([]);
  const firstFly = useRef(true);
  const [active, setActive] = useState(0);
  const [shown, setShown] = useState(0);
  const [ready, setReady] = useState(false);

  const count = locations.length;
  const key = JSON.stringify(locations.map((l) => [l.lat, l.lng, l.title]));

  useEffect(() => {
    const wrap = wrapRef.current;
    const mapEl = mapElRef.current;
    if (!wrap || !mapEl) return;
    const locs: [number, number, string][] = JSON.parse(key);
    if (!locs.length) return;
    let cancelled = false;
    let cleanupMap = () => {};

    const init = async () => {
      const [lib, worker] = await Promise.all([
        import("maplibre-gl"),
        import("maplibre-gl/dist/maplibre-gl-worker.mjs?url"),
        import("maplibre-gl/dist/maplibre-gl.css"),
      ]);
      if (cancelled) return;
      lib.setWorkerUrl(worker.default);
      const [lat, lng] = locs[0];
      const map = new lib.Map({
        container: mapEl,
        style: flatStyle(wrap),
        center: [lng + 60, Math.max(-20, Math.min(20, lat - 10))],
        zoom: 1.2,
        scrollZoom: false,
        touchZoomRotate: false,
        touchPitch: false,
        doubleClickZoom: false,
        dragPan: !window.matchMedia("(pointer: coarse)").matches,
        attributionControl: false,
      });
      mapRef.current = map;

      markerEls.current = locs.map(([mLat, mLng, title], i) => {
        const el = document.createElement("button");
        el.type = "button";
        el.ariaLabel = title;
        el.className = "grid size-5 cursor-pointer place-items-center rounded-full bg-foreground/50 text-transparent outline-offset-[0.35rem] transition-[width,height,background-color,color] duration-300 data-[active=true]:size-9 data-[active=true]:bg-accent data-[active=true]:text-accent-foreground data-[active=true]:outline data-[active=true]:outline-1 data-[active=true]:outline-foreground/40";
        el.innerHTML = PIN_SVG;
        el.addEventListener("click", () => setActive(i));
        new lib.Marker({ element: el }).setLngLat([mLng, mLat]).addTo(map);
        return el;
      });

      map.once("load", () => setReady(true));
      cleanupMap = () => map.remove();
    };

    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        init();
      },
      { rootMargin: "200px" },
    );
    io.observe(wrap);

    return () => {
      cancelled = true;
      io.disconnect();
      cleanupMap();
      mapRef.current = null;
      markerEls.current = [];
      firstFly.current = true;
      setReady(false);
    };
  }, [key]);

  useEffect(() => {
    const map = mapRef.current;
    const l = locations[active];
    markerEls.current.forEach((el, i) => (el.dataset.active = String(i === active)));
    if (!map || !ready || !l) return;
    const el = map.getContainer();
    const target = { center: [l.lng, l.lat] as [number, number], zoom: zoom + Math.log2(Math.min(el.clientWidth, el.clientHeight) / 960) };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) map.jumpTo(target);
    else map.flyTo({ ...target, duration: firstFly.current ? 2400 : 1600, curve: 1.2, easing: EASE, essential: true });
    firstFly.current = false;
  }, [active, ready, zoom, locations]);

  useEffect(() => {
    if (active === shown) return;
    const t = window.setTimeout(() => setShown(active), 200);
    return () => window.clearTimeout(t);
  }, [active, shown]);

  const onTabKey = (e: React.KeyboardEvent) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (active + step + count) % count;
    setActive(next);
    (tabsRef.current?.children[next] as HTMLElement | undefined)?.focus();
  };

  const current = locations[shown] ?? locations[0];
  if (!current) return null;

  return (
    <section ref={wrapRef} aria-label={ariaLabel} className={`w-full bg-background px-4 py-16 text-foreground md:px-8 md:py-24 ${className ?? ""}`}>
      <div className="mx-auto flex w-full max-w-[76rem] flex-col overflow-hidden rounded-[1.5rem] border border-border bg-card text-card-foreground min-[992px]:grid min-[992px]:h-[min(82svh,42rem)] min-[992px]:grid-cols-[5fr_7fr]">
        <div className="flex flex-col items-start p-6 md:p-10 min-[992px]:p-12">
          {count > 1 && (
            <div ref={tabsRef} role="tablist" aria-label="Locations" onKeyDown={onTabKey} className="mb-10 flex w-fit flex-wrap gap-1 rounded-full border border-border bg-background/40 p-1 min-[992px]:mb-auto">
              {locations.map((l, i) => (
                <button
                  key={`${l.title}-${i}`}
                  type="button"
                  role="tab"
                  id={`${uid}-tab-${i}`}
                  aria-selected={i === active}
                  aria-controls={`${uid}-panel`}
                  tabIndex={i === active ? 0 : -1}
                  onClick={() => setActive(i)}
                  className="h-8 rounded-full px-3.5 text-[0.8125rem] font-medium text-muted-foreground transition-colors duration-300 hover:text-foreground aria-selected:bg-foreground aria-selected:text-background"
                >
                  {l.title}
                </button>
              ))}
            </div>
          )}
          <div id={`${uid}-panel`} role={count > 1 ? "tabpanel" : undefined} aria-labelledby={count > 1 ? `${uid}-tab-${active}` : undefined} aria-live="polite" className={`flex w-full flex-col items-start transition-opacity duration-200 ${active === shown ? "opacity-100" : "opacity-0"}`}>
            <p className="inline-flex w-fit items-center rounded-full border border-border bg-secondary/60 px-3 py-1 text-[0.8125rem] font-medium text-foreground font-body">{current.label}</p>
            <h3 className="mt-3 pb-[0.08em] text-[clamp(2.75rem,5.2vw,4.5rem)] leading-[1.05] tracking-[-0.02em]">{current.title}</h3>
            {!!current.lines?.length && (
              <div className="mt-4 flex flex-col">
                {current.lines.map((line) => (
                  <p key={line} className="text-[1rem] leading-[1.5] text-foreground/80">{line}</p>
                ))}
              </div>
            )}
            {!!current.rows?.length && (
              <dl className="mt-8 grid w-full grid-cols-[6rem_1fr] gap-x-6 gap-y-3 border-t border-border pt-8 text-[0.9375rem]">
                {current.rows.map((r) => (
                  <div key={r.label} className="contents">
                    <dt className="text-muted-foreground">{r.label}</dt>
                    <dd className="min-w-0 break-words text-foreground">{r.value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          <a href={current.href ?? directionsUrl(current)} target="_blank" rel="noreferrer" className="btn-primary mt-10 inline-flex h-11 w-fit items-center justify-center gap-2 rounded-full bg-primary px-5 text-[0.875rem] font-medium text-primary-foreground min-[992px]:mt-auto">
            {linkLabel}
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" /></svg>
          </a>
        </div>
        <div className="relative aspect-square w-full overflow-hidden border-t border-border bg-[radial-gradient(circle_at_50%_50%,color-mix(in_srgb,var(--foreground)_10%,transparent)_0%,transparent_62%)] min-[992px]:aspect-auto min-[992px]:h-full min-[992px]:border-l min-[992px]:border-t-0">
          <div className="absolute inset-0">
            <div ref={mapElRef} className="h-full w-full [@media(pointer:coarse)]:touch-pan-y" />
          </div>
        </div>
      </div>
    </section>
  );
};

export default GlobeLocation;
