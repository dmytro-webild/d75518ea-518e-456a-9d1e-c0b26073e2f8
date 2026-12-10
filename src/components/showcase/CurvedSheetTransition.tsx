import { useEffect, useLayoutEffect, useRef } from "react";
import gsap from "gsap";

type CurvedSheetTransitionProps = {
  colors?: string[];
  onComplete?: () => void;
  className?: string;
};

const COLORS = [
  "var(--primary)",
  "color-mix(in srgb, var(--primary) 60%, var(--foreground))",
  "var(--foreground)",
  "color-mix(in srgb, var(--primary) 70%, var(--background))",
  "color-mix(in srgb, var(--primary) 50%, var(--background))",
  "var(--card)",
];
const CURVE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 10' preserveAspectRatio='none'%3E%3Cpath d='M0 0Q50 20 100 0Z'/%3E%3C/svg%3E")`;
const EASE = "power3.inOut";

const jitter = (index: number) => {
  const x = Math.sin(index * 91.7) * 4375.85;
  return (x - Math.floor(x)) * 2 - 1;
};

const schedule = (count: number, start: number) => {
  let at = start;
  return Array.from({ length: count }, (_, index) => {
    if (index > 0) at += 0.055 * (1 + jitter(index) * 0.4);
    return { at, duration: 0.8 * (1 + index * 0.018) };
  });
};

const CurvedSheetTransition = ({ colors = COLORS, onComplete, className = "" }: CurvedSheetTransitionProps) => {
  const overlayRef = useRef<HTMLDivElement>(null);
  const doneRef = useRef(onComplete);
  useEffect(() => {
    doneRef.current = onComplete;
  });

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      overlay.style.visibility = "hidden";
      return;
    }
    const ctx = gsap.context(() => {
      const sheets = gsap.utils.toArray<HTMLElement>("[data-sheet]", overlay);
      const plan = schedule(sheets.length, 0.3);
      const last = plan[plan.length - 1];
      const tl = gsap.timeline({ onComplete: () => doneRef.current?.() });
      sheets.forEach((sheet, n) => tl.to(sheet, { yPercent: -100, duration: plan[n].duration, ease: EASE }, plan[n].at));
      tl.set(overlay, { visibility: "hidden" }, last.at + last.duration);
    }, overlay);
    return () => ctx.revert();
  }, []);

  return (
    <div ref={overlayRef} aria-hidden="true" className={`pointer-events-none absolute inset-0 z-20 overflow-hidden [--arc:10vw] ${className}`}>
      {["var(--background)", ...colors].map((color, n, all) => (
        <div
          key={`${color}-${n}`}
          data-sheet
          style={{
            zIndex: all.length - n,
            background: color,
            maskImage: `linear-gradient(#000 0 0), ${CURVE}`,
            WebkitMaskImage: `linear-gradient(#000 0 0), ${CURVE}`,
            maskSize: "100% calc(100% - var(--arc) + 1px), 100% var(--arc)",
            WebkitMaskSize: "100% calc(100% - var(--arc) + 1px), 100% var(--arc)",
            maskPosition: "0 0, 0 100%",
            WebkitMaskPosition: "0 0, 0 100%",
            maskRepeat: "no-repeat",
            WebkitMaskRepeat: "no-repeat",
          }}
          className="absolute left-0 top-0 h-[calc(100%+var(--arc))] w-full"
        />
      ))}
    </div>
  );
};

export default CurvedSheetTransition;
