"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useReducedMotion } from "motion/react";
import Media from "@/components/kit/Media";
import { introSignal } from "@/components/kit/introSignal";

type LoaderEmblemFillProps = {
  imageSrc?: string;
  imageAlt?: string;
  videoSrc?: string;
  introDelay?: number;
  fillDuration?: number;
  exit?: "wipe" | "hero";
  maxWait?: number;
  emblem?: EmblemPiece[];
  onComplete?: () => void;
  emblemClassName?: string;
  monogram?: string;
  label?: string;
};

type EmblemPiece = { d: string; top: number; bottom: number; start: number };

const PIECES: EmblemPiece[] = [
  { d: "M27.9271 35.2244L28.9161 42.818L18.486 35.4071L7.90283 42.9264L8.88835 35.3355L18.4858 28.5164L27.9271 35.2244Z", top: 28.5, bottom: 43, start: 0.06 },
  { d: "M15.4903 23.3423L0 34.2789L1.75369 20.6774L7.34806 16.7187L6.74483 23.1164L10.9979 20.1124L13.1327 3.79814L18.5 0L15.4903 23.3423Z", top: 0, bottom: 34.3, start: 0.4 },
  { d: "M23.8673 3.79814L26.0021 20.1124L30.2552 23.1164L29.6519 16.7187L35.2463 20.6774L37 34.2789L21.5097 23.3423L18.5 0L23.8673 3.79814Z", top: 0, bottom: 34.3, start: 0.66 },
];

const RING: EmblemPiece[] = [
  { d: "M1.5 21.5a17 17 0 1 0 34 0a17 17 0 1 0 -34 0Z M3 21.5a15.5 15.5 0 1 0 31 0a15.5 15.5 0 1 0 -31 0Z", top: 4.5, bottom: 38.5, start: 0 },
];

const FILL = 2.8;
const WIPE = 0.9;
const SETTLE = 0.35;
const WIPE_EASE = "cubic-bezier(0.65, 0.05, 0.36, 1)";

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const LoaderEmblemFill = ({
  imageSrc,
  imageAlt = "Justin Jefferson walking out under stadium lights",
  videoSrc = "https://storage.googleapis.com/webild/default/templates/jettas/intro-1600.mp4",
  introDelay = 4.4,
  fillDuration = FILL,
  exit = "wipe",
  maxWait = 8,
  emblem = PIECES,
  onComplete,
  emblemClassName = "w-[clamp(5rem,8.7vw,7.8rem)]",
  monogram,
  label,
}: LoaderEmblemFillProps) => {
  const pieces = monogram ? RING : emblem;
  const span = monogram ? 1 : 0.22;
  const bar = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const hero = exit === "hero";
  const [held] = useState(() => {
    if (!hero || typeof window === "undefined" || introSignal.isRevealed()) return false;
    introSignal.claim();
    return true;
  });
  const [done, setDone] = useState(false);
  const finish = useRef(onComplete);
  const ink = useRef<HTMLDivElement>(null);
  const inkInner = useRef<HTMLDivElement>(null);
  const media = useRef<HTMLDivElement>(null);
  const mediaInner = useRef<HTMLDivElement>(null);
  const zoom = useRef<HTMLDivElement>(null);
  const counter = useRef<HTMLParagraphElement>(null);
  const rects = useRef<(SVGRectElement | null)[]>([]);
  const id = useId().replace(/:/g, "");
  const skip = reduce || (hero && !held);

  useEffect(() => {
    finish.current = onComplete;
  });

  useEffect(() => {
    if (skip) {
      if (hero) introSignal.reveal();
      setDone(true);
      finish.current?.();
      return;
    }
    const travel = window.innerWidth * 1.18;
    const wipe = (panel: HTMLDivElement | null, inner: HTMLDivElement | null, at: number) => [
      panel?.animate([{ transform: "translate3d(0,0,0)" }, { transform: `translate3d(${travel}px,0,0)` }], { duration: WIPE * 1000, delay: at * 1000, easing: WIPE_EASE, fill: "both" }),
      inner?.animate([{ transform: "translate3d(0,0,0)" }, { transform: `translate3d(${-travel}px,0,0)` }], { duration: WIPE * 1000, delay: at * 1000, easing: WIPE_EASE, fill: "both" }),
    ];
    const animations = hero
      ? []
      : [
          ...wipe(ink.current, inkInner.current, fillDuration),
          ...wipe(media.current, mediaInner.current, introDelay),
          zoom.current?.animate([{ transform: "scale(1.12)" }, { transform: "scale(1)" }], { duration: (introDelay + WIPE - fillDuration) * 1000, delay: fillDuration * 1000, easing: "linear", fill: "both" }),
        ];

    let ready = false;
    let wipeAt = hero ? Infinity : fillDuration;
    const endAt = () => (hero ? wipeAt + WIPE : introDelay + WIPE);
    const stopReady = hero ? introSignal.onReady(() => (ready = true)) : () => {};
    let frame = 0;
    let last = -1;
    const start = performance.now();
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      if (hero && wipeAt === Infinity && t >= fillDuration && (ready || t >= maxWait)) {
        wipeAt = t + SETTLE;
        animations.push(...wipe(ink.current, inkInner.current, SETTLE));
      }
      if (hero && t >= wipeAt + WIPE * 0.3) introSignal.reveal();
      const fill = clamp01(t / fillDuration) ** 3;
      const p = hero ? (wipeAt === Infinity ? fill * 0.99 : 0.99 + 0.01 * clamp01((t - wipeAt + SETTLE) / SETTLE)) : fill;
      const pct = Math.round(p * 100);
      if (pct !== last && counter.current) {
        counter.current.textContent = `${pct}%`;
        last = pct;
        if (bar.current) bar.current.style.transform = `scaleX(${p})`;
      }
      pieces.forEach((piece, i) => {
        const rect = rects.current[i];
        if (!rect) return;
        const f = clamp01((p - piece.start) / span);
        const h = (piece.bottom - piece.top) * f;
        rect.setAttribute("y", String(piece.bottom - h));
        rect.setAttribute("height", String(h));
      });
      if (t < endAt()) {
        frame = requestAnimationFrame(tick);
        return;
      }
      if (hero) introSignal.reveal();
      setDone(true);
      finish.current?.();
    };
    frame = requestAnimationFrame(tick);
    return () => {
      stopReady();
      cancelAnimationFrame(frame);
      animations.forEach((a) => a?.cancel());
    };
  }, [skip, hero, introDelay, fillDuration, maxWait, pieces, span]);

  if (skip || done) return null;

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-[100000] overflow-hidden">
      {!hero && (
        <div ref={media} className="absolute inset-y-0 left-[-18vw] w-[118vw] overflow-hidden bg-deep will-change-transform [clip-path:polygon(18vw_0,100%_0,100%_100%,0_100%)]">
          <div ref={mediaInner} className="absolute inset-y-0 left-[18vw] w-screen overflow-hidden will-change-transform">
            <div ref={zoom} className="absolute inset-0 will-change-transform">
              <Media src={videoSrc || imageSrc} alt={imageAlt} loading="eager" decoding="async" className="h-full w-full object-cover" />
            </div>
          </div>
        </div>
      )}

      <div ref={ink} className="absolute inset-y-0 left-[-18vw] w-[118vw] bg-background will-change-transform [clip-path:polygon(18vw_0,100%_0,100%_100%,0_100%)]">
        <div ref={inkInner} className="absolute inset-y-0 left-[18vw] flex w-screen flex-col items-center justify-center will-change-transform">
          <svg viewBox="0 0 37 43" className={`${emblemClassName} text-foreground`}>
            <defs>
              {pieces.map((piece, i) => (
                <clipPath key={i} id={`${id}-p${i}`}>
                  <rect ref={(el) => void (rects.current[i] = el)} x="0" y={piece.bottom} width="37" height="0" />
                </clipPath>
              ))}
            </defs>
            {pieces.map((piece, i) => (
              <path key={`dim-${i}`} d={piece.d} fill="currentColor" fillRule="evenodd" opacity="0.22" />
            ))}
            {pieces.map((piece, i) => (
              <path key={`lit-${i}`} d={piece.d} fill="currentColor" fillRule="evenodd" clipPath={`url(#${id}-p${i})`} />
            ))}
            {monogram && (
              <>
                <text x="18.5" y="22.5" textAnchor="middle" dominantBaseline="central" fontSize="17" fill="currentColor" opacity="0.22" style={{ fontFamily: "var(--font-heading)" }}>
                  {monogram.slice(0, 1).toUpperCase()}
                </text>
                <text x="18.5" y="22.5" textAnchor="middle" dominantBaseline="central" fontSize="17" fill="currentColor" clipPath={`url(#${id}-p0)`} style={{ fontFamily: "var(--font-heading)" }}>
                  {monogram.slice(0, 1).toUpperCase()}
                </text>
              </>
            )}
          </svg>
          {label ? (
            <div className="mt-[1.75rem] flex w-[min(16rem,64vw)] flex-col gap-3">
              <div className="h-px w-full overflow-hidden bg-foreground/15">
                <div ref={bar} className="h-full w-full origin-left scale-x-0 bg-foreground" />
              </div>
              <div className="flex items-baseline justify-between gap-4 font-mono text-[length:var(--text-label)] uppercase leading-none tracking-[0.15em] text-muted-foreground">
                <p className="min-w-0 truncate">{label}</p>
                <p ref={counter} className="tabular-nums">0%</p>
              </div>
            </div>
          ) : (
            <p ref={counter} className="mt-[1.25rem] pl-[0.15em] font-mono text-[length:var(--text-label)] leading-none tracking-[0.15em] text-muted-foreground">
              0%
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoaderEmblemFill;
