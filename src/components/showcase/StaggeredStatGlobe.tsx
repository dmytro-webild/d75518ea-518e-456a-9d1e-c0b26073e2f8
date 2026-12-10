"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import BlurWordReveal from "@/components/animation/BlurWordReveal";
import CountUp from "@/components/library/reactbits/text/CountUp";

gsap.registerPlugin(ScrollTrigger, useGSAP);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type StaggeredStatGlobeItem = {
  value: string;
  label: string;
};

type StaggeredStatGlobeProps = {
  items: StaggeredStatGlobeItem[];
  className?: string;
  ariaLabel?: string;
};

const RADIUS = 98;
const MERIDIANS = Array.from({ length: 12 }, (_, i) => (i * Math.PI) / 6);
const PARALLELS = [-60, -30, 0, 30, 60];
const CRUISE = 0.14;

const meridianPath = (angle: number) => {
  const rx = RADIUS * Math.sin(angle);
  return `M0,${-RADIUS} A${Math.abs(rx).toFixed(2)},${RADIUS} 0 0 ${rx >= 0 ? 1 : 0} 0,${RADIUS}`;
};

const meridianOpacity = (angle: number) => (Math.cos(angle) >= 0 ? 1 : 0.35);

const parseFigure = (value: string) => {
  const match = value.match(/^([^\d]*)([\d,.]+)(.*)$/);
  if (!match) return null;
  const to = Number(match[2].replace(/,/g, ""));
  if (!Number.isFinite(to)) return null;
  const decimals = match[2].split(".")[1]?.length ?? 0;
  return { prefix: match[1], to, decimals, suffix: match[3], separator: match[2].includes(",") ? "," : "" };
};

const StaggeredStatGlobe = ({ items, className, ariaLabel = "Company figures" }: StaggeredStatGlobeProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const globeRef = useRef<SVGSVGElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const globe = root.querySelector("[data-stat-globe]");
        if (globe) {
          gsap.fromTo(
            globe,
            { yPercent: -12 },
            { yPercent: 12, ease: "none", scrollTrigger: { trigger: root, start: "top bottom", end: "bottom top", scrub: 0.5 } },
          );
        }
      });
      return () => mm.revert();
    },
    { scope: rootRef },
  );

  useEffect(() => {
    const globe = globeRef.current;
    if (!globe || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const paths = Array.from(globe.querySelectorAll<SVGPathElement>("[data-meridian]"));
    let spin = 0;
    let frame = 0;
    let last = 0;
    const draw = (now: number) => {
      const delta = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      spin += CRUISE * delta;
      paths.forEach((path, i) => {
        const angle = MERIDIANS[i] + spin;
        path.setAttribute("d", meridianPath(angle));
        path.style.opacity = String(meridianOpacity(angle));
      });
      frame = requestAnimationFrame(draw);
    };
    const views = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting) frame = requestAnimationFrame(draw);
    });
    views.observe(globe);
    return () => {
      views.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section ref={rootRef} aria-label={ariaLabel} className={cn("relative w-full overflow-hidden bg-background text-foreground", className)}>
      <div aria-hidden="true" className="pointer-events-none absolute right-[-22vw] top-1/2 w-[44vw] -translate-y-1/2 opacity-30 lg:right-[-10vw] lg:w-[34vw]">
        <svg ref={globeRef} data-stat-globe viewBox="-100 -100 200 200" fill="none" stroke="currentColor" strokeWidth="0.35" className="w-full">
          <circle r={RADIUS} />
          {MERIDIANS.map((angle) => (
            <path key={angle} data-meridian d={meridianPath(angle)} style={{ opacity: meridianOpacity(angle) }} />
          ))}
          {PARALLELS.map((y) => (
            <ellipse key={y} cy={y} rx={Math.sqrt(RADIUS * RADIUS - y * y)} ry={Math.abs(y) / 4 + 4} />
          ))}
        </svg>
      </div>
      <div className="relative mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-y-[15vw] px-5 py-[20vw] lg:grid-cols-12 lg:gap-y-20 lg:px-0 lg:py-40">
        {items.map((item, i) => {
          const figure = parseFigure(item.value);
          return (
            <div
              key={item.value}
              className={cn(
                "flex flex-col gap-4 lg:col-span-5",
                i % 2 === 0 ? "lg:col-start-2" : "lg:col-start-6 lg:pl-0",
              )}
            >
              <div className="text-[16.5vw] leading-[0.85] tracking-[-0.05em] tabular-nums lg:text-[clamp(5.75rem,10.75vw,10.75rem)]">
                {figure ? (
                  <CountUp
                    to={figure.to}
                    prefix={figure.prefix}
                    suffix={figure.suffix}
                    separator={figure.separator}
                    decimals={figure.decimals}
                    duration={1.4}
                    easing="easeOut"
                  />
                ) : (
                  item.value
                )}
              </div>
              <BlurWordReveal text={item.label} className="max-w-[16ch] text-[clamp(1.1rem,1.6vw,1.5rem)] leading-snug" />
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default StaggeredStatGlobe;
