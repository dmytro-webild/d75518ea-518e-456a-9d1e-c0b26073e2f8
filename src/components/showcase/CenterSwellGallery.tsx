import { useEffect, useRef } from "react";
import { useFullBleed } from "@/components/kit/useFullBleed";

type Item = { title: string; imageSrc: string; imageAlt?: string };

type CenterSwellGalleryProps = {
  items: Item[];
  ariaLabel?: string;
  className?: string;
};

type Tile = { el: HTMLElement; left: number; width: number; key: string };

const PACE = 1;

const clamp = (v: number, a: number, b: number) => Math.min(Math.max(v, a), b);

const CenterSwellGallery = ({ items, ariaLabel = "Gallery", className = "" }: CenterSwellGalleryProps) => {
  const bleedRef = useRef<HTMLDivElement>(null);
  useFullBleed(bleedRef);
  const outerRef = useRef<HTMLElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const outer = outerRef.current;
    const sticky = stickyRef.current;
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!outer || !sticky || !scroller || !track) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

    let tiles: Tile[] = [];
    let startSL = 0;
    let range = 1;
    let visual = 0;
    let raf = 0;

    const measure = () => {
      tiles = [...track.querySelectorAll<HTMLElement>("[data-tile]")].map((el) => ({
        el,
        left: el.offsetLeft + (el.offsetParent === track ? 0 : (el.offsetParent as HTMLElement).offsetLeft),
        width: el.offsetWidth,
        key: "",
      }));
      const first = tiles[items.length];
      const final = tiles[items.length * 2 - 1];
      const half = window.innerWidth / 2;
      startSL = first.left + first.width / 2 - half;
      range = Math.max(final.left + final.width / 2 - half - startSL, 1);
      outer.style.height = `${sticky.offsetHeight + range * PACE}px`;
    };

    const paint = () => {
      const W = window.innerWidth;
      const reach = W * 0.65;
      const still = reduce.matches;
      for (const t of tiles) {
        const center = t.left + t.width / 2 - visual;
        const travel = clamp((W / 2 - center) / reach, -1, 1);
        const dist = Math.min(Math.abs(center - W / 2) / reach, 1);
        const scale = still ? 1 : 1 + 0.1 * (1 + Math.cos(dist * Math.PI));
        const shown = still ? Number(Math.abs(travel) < 0.45) : 1 - clamp(travel / 0.6, 0, 1);
        const key = `${scale.toFixed(4)}|${(still ? 0 : travel).toFixed(4)}|${shown.toFixed(3)}`;
        if (key === t.key) continue;
        t.key = key;
        t.el.style.setProperty("--swell", scale.toFixed(4));
        t.el.style.setProperty("--swell-travel", (still ? 0 : travel).toFixed(4));
        t.el.style.setProperty("--swell-label", shown.toFixed(3));
      }
    };

    const frame = () => {
      raf = 0;
      visual = scroller.scrollLeft;
      paint();
    };

    const schedule = () => {
      if (!raf && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const sync = () => {
      const p = clamp(-outer.getBoundingClientRect().top / (range * PACE), 0, 1);
      scroller.scrollLeft = startSL + p * range;
      schedule();
    };

    const place = () => {
      measure();
      scroller.scrollLeft = startSL;
      sync();
      visual = scroller.scrollLeft;
      tiles.forEach((t) => (t.key = ""));
      paint();
    };

    place();
    const ro = new ResizeObserver(place);
    ro.observe(sticky);
    window.addEventListener("scroll", sync, { passive: true });
    document.addEventListener("visibilitychange", schedule);
    reduce.addEventListener("change", place);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", sync);
      document.removeEventListener("visibilitychange", schedule);
      reduce.removeEventListener("change", place);
    };
  }, [items.length]);

  if (!items.length) return null;

  return (
    <div ref={bleedRef} className="relative mx-[calc(50%-50vw+var(--sbw,0px)/2)] w-[calc(100vw-var(--sbw,0px))] max-w-none">
    <section ref={outerRef} aria-label={ariaLabel} className={`relative w-full ${className}`}>
      <div ref={stickyRef} className="sticky top-0 h-svh w-full overflow-hidden">
        <div ref={scrollerRef} className="absolute inset-0 overflow-hidden">
          <div ref={trackRef} className="relative flex h-full w-[max-content] items-center">
            {[0, 1, 2].map((copy) => (
              <div
                key={copy}
                aria-hidden={copy !== 1 || undefined}
                inert={copy !== 1}
                className="relative flex h-full flex-none items-center gap-[4rem] pr-[4rem] will-change-transform lg:gap-[clamp(5rem,9vw,8rem)] lg:pr-[clamp(5rem,9vw,8rem)]"
              >
                {items.map((item, i) => {
                  const inner = (
                    <>
                      <img
                        src={item.imageSrc}
                        alt={item.imageAlt ?? ""}
                        draggable={false}
                        decoding="async"
                        loading={i < 3 ? "eager" : "lazy"}
                        className="absolute inset-0 z-[1] h-full w-full rounded-[var(--radius-image,0.5rem)] object-cover"
                      />
                                      <p className="pointer-events-none absolute left-1/2 top-full z-0 whitespace-nowrap pt-[1.5rem] font-label text-[0.75rem] text-[var(--muted-foreground)] opacity-[var(--swell-label,0)] [transform:translate(-50%,calc(var(--swell-travel,-1)*(100%_+_1.5rem)))]">
                        {item.title}
                      </p>
                    </>
                  );
                  const tileClass =
                    "relative block aspect-[3/4] h-[min(50svh,calc((100vw_-_48px)/0.9))] flex-none [scale:var(--swell,1)] md:h-[min(42svh,calc((100vw_-_48px)/0.9))] lg:aspect-[13/10] lg:h-[min(46svh,48vw)]";
                  return (
                    <div key={i} data-tile className={tileClass}>
                      {inner}
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
    </div>
  );
};

export default CenterSwellGallery;
