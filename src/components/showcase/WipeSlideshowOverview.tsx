"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

type WipeSlide = { title: string; imageSrc: string; imageAlt?: string };

type WipeSlideshowOverviewProps = {
  items: WipeSlide[];
  className?: string;
  ariaLabel?: string;
};

const HIDDEN_DOWN = "inset(100% 0% 0% 0%)";
const SHOWN = "inset(0% 0% 0% 0%)";
const pad2 = (v: number) => String(v).padStart(2, "0");

const WipeSlideshowOverview = ({ items, className = "", ariaLabel = "Projects" }: WipeSlideshowOverviewProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const n = items.length;

  useEffect(() => {
    const root = rootRef.current;
    const frame = frameRef.current;
    if (!root || !frame || n < 2) return;
    let ctx: gsap.Context | null = null;
    let lastW = 0;

    const build = () => {
      ctx?.revert();
      lastW = window.innerWidth;
      const vh = window.innerHeight;
      const travel = frame.offsetHeight;
      const hold = vh * 0.2;
      const pad = vh * 0.1;
      const total = pad * 2 + (n - 1) * travel + (n - 2) * hold;
      root.style.height = `${vh + total}px`;
      ctx = gsap.context(() => {
        const slides = gsap.utils.toArray<HTMLElement>("[data-slide]", root);
        const titles = gsap.utils.toArray<HTMLElement>("[data-title]", root);
        const fill = root.querySelector<HTMLElement>("[data-fill]");
        const count = root.querySelector<HTMLElement>("[data-count]");
        slides.forEach((s, i) => gsap.set(s, { clipPath: i === 0 ? SHOWN : HIDDEN_DOWN, zIndex: i === 0 ? 2 : 0, yPercent: 0, scale: 1, rotate: 0 }));
        const startAt = (i: number) => pad + (i - 1) * (travel + hold);
        const clamp = (v: number) => Math.min(1, Math.max(0, v));
        let shown = -1;
        const render = (t: number) => {
          titles.forEach((el, i) => {
            const enter = i === 0 ? 1 : clamp((t - startAt(i)) / travel);
            const exit = i === n - 1 ? 0 : clamp((t - startAt(i + 1)) / travel);
            el.style.transform = `translate3d(0, ${110 * (1 - enter) - 110 * exit}%, 0)`;
          });
          if (fill) fill.style.transform = `scaleX(${clamp(t / total)})`;
          let cur = 0;
          for (let i = 1; i < n; i++) if (t >= startAt(i) + travel / 2) cur = i;
          if (cur !== shown) {
            shown = cur;
            if (count) count.textContent = `${pad2(cur + 1)} / ${pad2(n)}`;
            titles.forEach((el, i) => el.setAttribute("aria-hidden", i === cur ? "false" : "true"));
          }
        };
        const tl = gsap.timeline({
          defaults: { ease: "none", duration: travel },
          scrollTrigger: { trigger: root, start: "top top", end: "bottom bottom", scrub: 0.3 },
        });
        tl.eventCallback("onUpdate", () => render(tl.time()));
        for (let i = 1; i < n; i++) {
          const at = startAt(i);
          const from = slides[i - 1];
          const next = slides[i];
          tl.set(next, { zIndex: 3 }, at);
          tl.set(from, { zIndex: 2 }, at);
          tl.fromTo(next, { clipPath: HIDDEN_DOWN }, { clipPath: SHOWN, immediateRender: false }, at);
          tl.fromTo(next.children, { yPercent: 10, scale: 1.3 }, { yPercent: 0, scale: 1, immediateRender: false }, at);
          tl.to(from, { yPercent: -25, scale: 1.3, rotate: 4 }, at);
        }
        tl.set({}, {}, total);
        render(tl.time());
      }, root);
      ScrollTrigger.refresh();
    };

    build();
    let timer = 0;
    const onResize = () => {
      if (window.innerWidth === lastW) return;
      window.clearTimeout(timer);
      timer = window.setTimeout(build, 150);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
      ctx?.revert();
      root.style.height = "";
    };
  }, [n]);

  if (!items[0]) return null;

  return (
    <div className={className}>
      <section ref={rootRef} aria-label={ariaLabel} className="relative w-full bg-background text-foreground">
        <div className="sticky top-0 flex h-svh w-full items-center justify-center overflow-hidden">
          <div className="flex w-[90vw] flex-col rounded-xl bg-card p-3 text-card-foreground lg:w-[60vw] lg:p-5">
            <div ref={frameRef} className="relative h-[44svh] w-full overflow-hidden rounded-lg bg-foreground lg:h-[46svh]">
              {items.map((it, i) => (
                <div
                  key={`slide-${i}`}
                  data-slide
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: i === 0 ? SHOWN : HIDDEN_DOWN, zIndex: i === 0 ? 2 : 0 }}
                >
                  <img draggable={false} decoding="async" src={it.imageSrc} alt={it.imageAlt ?? it.title} className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
            <div className="relative mt-4 h-[1.2em] w-full overflow-hidden text-[clamp(1.75rem,3.2vw,3.25rem)]">
              {items.map((it, i) => (
                <h2
                  key={`title-${i}`}
                  data-title
                  aria-hidden={i === 0 ? undefined : true}
                  className="absolute inset-x-0 top-0 h-[1.2em] truncate leading-[1.2] tracking-tight"
                  style={{ transform: `translate3d(0, ${i === 0 ? 0 : 110}%, 0)` }}
                >
                  {it.title}
                </h2>
              ))}
            </div>
            <div className="mt-3 flex items-center gap-4">
              <div className="relative h-[2px] flex-1 overflow-hidden rounded-full bg-card-foreground/15">
                <div data-fill className="absolute inset-0 origin-left bg-card-foreground" style={{ transform: "scaleX(0)" }} />
              </div>
              <p data-count className="shrink-0 text-sm tabular-nums opacity-70">{`01 / ${pad2(n)}`}</p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};

export default WipeSlideshowOverview;
