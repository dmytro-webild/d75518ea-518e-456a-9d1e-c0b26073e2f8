import { useCallback, useEffect, useRef, useState } from "react";
import { useFullBleed } from "@/components/kit/useFullBleed";

export type MosaicStatItem = {
  value: string;
  unit: string;
  imageSrc: string;
};

type MosaicStatCarouselProps = {
  title: string;
  items: MosaicStatItem[];
  className?: string;
  ariaLabel?: string;
};

const GLYPHS = " .:-=+x*%#";
const CELL = 6;
const DESKTOP_QUERY = "(min-width: 880px) and (hover: hover)";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const GlyphCanvas = ({ src, revealed }: { src: string; revealed: boolean }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const setTargetRef = useRef<((reveal: number) => void) | null>(null);
  const revealedRef = useRef(revealed);

  useEffect(() => {
    revealedRef.current = revealed;
    setTargetRef.current?.(revealed ? 1 : 0);
  }, [revealed]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let disposed = false;
    let frame = 0;
    let observer: IntersectionObserver | null = null;
    const img = new Image();
    img.decoding = "async";
    img.src = src;

    img.onload = () => {
      if (disposed) return;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (!width || !height) return;
      const cols = Math.ceil(width / CELL);
      const rows = Math.ceil(height / CELL);
      const count = cols * rows;
      const sample = document.createElement("canvas");
      sample.width = cols;
      sample.height = rows;
      const sctx = sample.getContext("2d", { willReadFrequently: true });
      if (!sctx) return;
      const scale = Math.max(cols / img.width, rows / img.height);
      sctx.drawImage(img, (cols - img.width * scale) / 2, (rows - img.height * scale) / 2, img.width * scale, img.height * scale);
      const data = sctx.getImageData(0, 0, cols, rows).data;

      const glyph = new Uint8Array(count);
      const colour: string[] = new Array(count);
      const enterAt = new Float32Array(count);
      const revealAt = new Float32Array(count);
      const drawn = new Uint8Array(count);
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const i = y * cols + x;
          const lum = (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
          glyph[i] = Math.min(GLYPHS.length - 1, Math.round(lum * (GLYPHS.length - 1)));
          const base = 64 + 170 * lum;
          const tint = (1 - lum) * 0.22;
          colour[i] = `rgb(${Math.round(base + (104 - base) * tint)}, ${Math.round(base + (112 - base) * tint)}, ${Math.round(base + (134 - base) * tint)})`;
          enterAt[i] = 0.02 + 0.98 * Math.min(1, 0.8 * ((x / cols) * 0.75 + (y / rows) * 0.25) + 0.2 * Math.random());
          revealAt[i] = 0.02 + 0.98 * Math.min(1, (Math.hypot(x / cols - 0.5, y / rows - 0.5) / 0.71) * 0.55 + 0.45 * Math.random());
        }
      }

      const dpr = window.devicePixelRatio >= 1.5 ? 2 : 1;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const tile = getComputedStyle(canvas).getPropertyValue("--background").trim() || "#101217";
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = "500 7px ui-monospace, Menlo, monospace";
      ctx.textBaseline = "top";

      const paint = (enter: number, reveal: number) => {
        for (let i = 0; i < count; i++) {
          const on = enterAt[i] <= enter && revealAt[i] > reveal ? 1 : 0;
          if (on === drawn[i]) continue;
          const px = (i % cols) * CELL;
          const py = Math.floor(i / cols) * CELL;
          if (on) {
            ctx.fillStyle = tile;
            ctx.fillRect(px, py, CELL, CELL);
            const ch = GLYPHS[glyph[i]];
            if (ch !== " ") {
              ctx.fillStyle = colour[i];
              ctx.fillText(ch, px, py);
            }
          } else {
            ctx.clearRect(px, py, CELL, CELL);
          }
          drawn[i] = on;
        }
      };

      const now = { enter: 0, reveal: revealedRef.current ? 1 : 0 };
      const target = { enter: 0, reveal: now.reveal };

      if (reducedMotion()) {
        now.enter = 1;
        paint(1, now.reveal);
        setTargetRef.current = (reveal) => {
          now.reveal = reveal;
          paint(1, reveal);
        };
        return;
      }

      const tick = () => {
        let moving = false;
        const de = target.enter - now.enter;
        if (Math.abs(de) > 0.0015) {
          now.enter += de * 0.085;
          moving = true;
        } else now.enter = target.enter;
        const dr = target.reveal - now.reveal;
        if (Math.abs(dr) > 0.0015) {
          now.reveal += dr * 0.055;
          moving = true;
        } else now.reveal = target.reveal;
        paint(now.enter, now.reveal);
        frame = moving ? requestAnimationFrame(tick) : 0;
      };
      const kick = () => {
        if (!frame) frame = requestAnimationFrame(tick);
      };
      setTargetRef.current = (reveal) => {
        target.reveal = reveal;
        kick();
      };
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          target.enter = 1;
          kick();
          observer?.disconnect();
          observer = null;
        },
        { rootMargin: "0px 15% 0px 15%" },
      );
      observer.observe(canvas);
    };

    return () => {
      disposed = true;
      img.onload = null;
      cancelAnimationFrame(frame);
      observer?.disconnect();
      setTargetRef.current = null;
    };
  }, [src]);

  return <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />;
};

const MosaicStatCarousel = ({ title, items, className, ariaLabel }: MosaicStatCarouselProps) => {
  const [desktop, setDesktop] = useState(() => typeof window !== "undefined" && window.matchMedia(DESKTOP_QUERY).matches);
  const [hovered, setHovered] = useState<number | null>(null);
  const [railIndex, setRailIndex] = useState(0);
  const bleedRef = useRef<HTMLDivElement>(null);
  useFullBleed(bleedRef);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const motion = useRef({ offset: 0, vel: 0.35, boost: 0, scrollBoost: 0, dir: -1, lastY: 0, dragging: false, lastX: 0, dragDist: 0, cardW: 304, spacing: 332, half: 332 * items.length, origin: 0, paint: () => {} });

  useEffect(() => {
    const mq = window.matchMedia(DESKTOP_QUERY);
    const onChange = () => setDesktop(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!desktop) return;
    const track = trackRef.current;
    const viewport = viewportRef.current;
    if (!track || !viewport) return;
    const reduce = reducedMotion();
    const m = motion.current;
    const cards = Array.from(track.querySelectorAll<HTMLElement>("[data-mosaic-card]"));
    let raf = 0;
    let visible = true;
    let vw = window.innerWidth;
    let measured = false;

    const wrap = () => {
      if (m.offset > 0) m.offset -= m.half;
      else if (m.offset <= -m.half) m.offset += m.half;
    };

    const measure = () => {
      vw = window.innerWidth;
      m.origin = track.getBoundingClientRect().left - m.offset;
      const [a, b] = [track.children[0] as HTMLElement | undefined, track.children[1] as HTMLElement | undefined];
      const half = a && b ? b.getBoundingClientRect().left - a.getBoundingClientRect().left : 0;
      if (half > 0) {
        const spacing = half / items.length;
        const cardW = cards[0]?.offsetWidth ?? m.cardW;
        if (measured && Math.abs(spacing - m.spacing) > 0.01) {
          const centre = (vw / 2 - m.origin - m.offset - m.cardW / 2) / m.spacing;
          m.offset = vw / 2 - m.origin - cardW / 2 - centre * spacing;
          while (m.offset > 0) m.offset -= half;
          while (m.offset <= -half) m.offset += half;
        }
        m.spacing = spacing;
        m.half = half;
        m.cardW = cardW;
      }
      measured = true;
    };

    const paint = () => {
      track.style.transform = `translate3d(${m.offset}px, 0, 0)`;
      const mid = vw / 2;
      const s = m.cardW / 304;
      for (let i = 0; i < cards.length; i++) {
        const copy = i < items.length ? 0 : 1;
        const idx = i - copy * items.length;
        const d = m.origin + m.offset + copy * m.half + idx * m.spacing + m.cardW / 2 - mid;
        if (reduce || d > mid + m.spacing || d < -mid - m.spacing) {
          cards[i].style.transform = "";
          cards[i].style.zIndex = "";
          continue;
        }
        const u = Math.max(-1.15, Math.min(1.15, d / mid));
        const u2 = u * u;
        cards[i].style.transform = `perspective(${(1200 * s).toFixed(1)}px) translateX(${(-48 * s * u * Math.abs(u)).toFixed(1)}px) translateY(${(20 * s * u2).toFixed(1)}px) translateZ(${(-210 * s * u2).toFixed(1)}px) rotateY(${(16 * u).toFixed(2)}deg) rotateZ(${(1.1 * u).toFixed(2)}deg)`;
        cards[i].style.zIndex = String(100 - Math.round(50 * Math.abs(u)));
      }
    };
    m.paint = paint;

    measure();
    const ro = new ResizeObserver(() => {
      measure();
      paint();
    });
    ro.observe(viewport);
    m.lastY = window.scrollY;

    const loop = () => {
      const y = window.scrollY;
      const dy = y - m.lastY;
      m.lastY = y;
      if (dy < -0.5) m.dir = 1;
      else if (dy > 0.5) m.dir = -1;
      m.scrollBoost += (Math.min(0.08 * Math.abs(dy), 2.4) - m.scrollBoost) * 0.08;
      if (visible && !reduce && !m.dragging) {
        m.vel += (0.35 * m.dir - m.vel) * 0.05;
        m.boost *= 0.92;
        if (Math.abs(m.boost) < 0.01) m.boost = 0;
        m.offset += m.vel + m.dir * m.scrollBoost + m.boost;
        wrap();
        paint();
      }
      raf = requestAnimationFrame(loop);
    };

    const onMove = (e: PointerEvent) => {
      const dx = e.clientX - m.lastX;
      m.lastX = e.clientX;
      m.offset += dx;
      m.boost = dx;
      m.dragDist += Math.abs(dx);
      if (dx < -0.4) m.dir = -1;
      else if (dx > 0.4) m.dir = 1;
      wrap();
      paint();
    };
    const onUp = () => {
      m.dragging = false;
      track.style.cursor = "grab";
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
    const onDown = (e: PointerEvent) => {
      m.dragging = true;
      m.lastX = e.clientX;
      m.boost = 0;
      m.dragDist = 0;
      track.style.cursor = "grabbing";
      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };
    track.style.cursor = "grab";
    track.addEventListener("pointerdown", onDown);

    const io = new IntersectionObserver(([entry]) => {
      visible = !!entry?.isIntersecting;
    }, { rootMargin: "25% 0px" });
    io.observe(viewport);

    paint();
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      track.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      m.paint = () => {};
    };
  }, [desktop, items]);

  const onRailScroll = useCallback(() => {
    const rail = railRef.current;
    if (!rail) return;
    const mid = rail.scrollLeft + rail.clientWidth / 2;
    let best = 0;
    let bestDist = Infinity;
    Array.from(rail.children).forEach((child, i) => {
      const el = child as HTMLElement;
      const dist = Math.abs(el.offsetLeft + el.offsetWidth / 2 - mid);
      if (dist < bestDist) {
        bestDist = dist;
        best = i;
      }
    });
    setRailIndex(best);
  }, []);

  const renderCard = (item: MosaicStatItem, i: number, copy: number) => {
    const active = hovered === i;
    return (
      <button
        key={`${copy}-${i}`}
        type="button"
        data-mosaic-card
        tabIndex={copy === 1 ? -1 : undefined}
        onMouseEnter={() => setHovered(i)}
        onMouseLeave={() => setHovered((h) => (h === i ? null : h))}
        onFocus={() => setHovered(i)}
        onBlur={() => setHovered((h) => (h === i ? null : h))}
        className="relative block h-[min(432px,calc(54*max(0.83vh,6px)))] w-[min(304px,calc(38*max(0.83vh,6px)))] shrink-0 overflow-hidden rounded-[1rem] border border-foreground/10 bg-card/80 text-center outline-none focus-visible:ring-2 focus-visible:ring-foreground/40"
      >
        <div className="absolute inset-x-0 top-0 h-[75%] bg-secondary [mask-image:linear-gradient(to_bottom,black_45%,transparent_96%)]">
          <img
            src={item.imageSrc}
            alt=""
            draggable={false}
            decoding="async"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${active ? "opacity-100" : "opacity-0"}`}
          />
          <GlyphCanvas src={item.imageSrc} revealed={active} />
        </div>
        <div className="absolute inset-x-0 bottom-[min(28px,calc(3.5*max(0.83vh,6px)))] px-[min(28px,calc(3.5*max(0.83vh,6px)))]">
          <p className="text-[min(84px,calc(10.5*max(0.83vh,6px)))] font-semibold leading-none tracking-[-0.04em] text-foreground">{item.value}</p>
          <p className="mt-[0.625rem] text-[min(24px,calc(3*max(0.83vh,6px)))] font-medium leading-tight text-foreground">{item.unit}</p>
        </div>
      </button>
    );
  };

  if (items.length === 0) return null;

  return (
    <div ref={bleedRef} className="relative mx-[calc(50%-50vw+var(--sbw,0px)/2)] w-[calc(100vw-var(--sbw,0px))] max-w-none">
    <section aria-label={ariaLabel ?? title} className={`relative w-full overflow-hidden bg-background pb-[2.5rem] pt-[4rem] text-foreground lg:pb-[2.5rem] lg:pt-[min(80px,5vh)] ${className ?? ""}`}>
      <h2 className="mx-auto max-w-[1100px] px-[1.5rem] text-center text-balance text-[clamp(2.75rem,8vw,7.25rem)] !font-semibold leading-[0.92] !tracking-[-0.035em] lg:text-[min(6.5vw,9.5vh,6.5rem)]">{title}</h2>

      {desktop ? (
        <div ref={viewportRef} className="relative mt-[min(48px,3vh)] touch-pan-y">
          <div ref={trackRef} className="flex w-max select-none gap-[min(28px,calc(3.5*max(0.83vh,6px)))] py-[1.5rem] will-change-transform">
            {[0, 1].map((copy) => (
              <div key={copy} aria-hidden={copy === 1} className="flex shrink-0 gap-[min(28px,calc(3.5*max(0.83vh,6px)))]">
                {items.map((item, i) => renderCard(item, i, copy))}
              </div>
            ))}
          </div>
          {(["left", "right"] as const).map((side) => (
            <div key={side} aria-hidden="true" className={`pointer-events-none absolute inset-y-0 z-[150] w-[clamp(110px,20vw,440px)] ${side === "left" ? "left-0" : "right-0"}`}>
              {[1, 2, 3.2, 4.8, 7].map((blur, k) => {
                const stop = [0, 20, 42, 62, 80][k];
                const mask = `linear-gradient(to ${side}, transparent ${stop}%, black ${Math.min(stop + 24, 100)}%)`;
                return <div key={blur} className="absolute inset-0" style={{ backdropFilter: `blur(${blur}px)`, WebkitBackdropFilter: `blur(${blur}px)`, maskImage: mask, WebkitMaskImage: mask }} />;
              })}
            </div>
          ))}
        </div>
      ) : (
        <div
          ref={railRef}
          onScroll={onRailScroll}
          className="mt-[3rem] flex snap-x snap-mandatory gap-[18px] overflow-x-auto px-[calc(50%-clamp(100px,15.5lvh,131px))] py-[1rem] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {items.map((item, i) => {
            const current = railIndex === i;
            return (
              <div
                key={i}
                aria-current={current}
                className="relative h-[clamp(290px,44.5lvh,376px)] w-[clamp(200px,31lvh,262px)] shrink-0 snap-center overflow-hidden rounded-[1rem] border border-foreground/10 bg-card/80 text-center"
              >
                <div className="absolute inset-x-0 top-0 h-[75%] bg-secondary [mask-image:linear-gradient(to_bottom,black_45%,transparent_96%)]">
                  <img src={item.imageSrc} alt="" draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                  <GlyphCanvas src={item.imageSrc} revealed={current} />
                </div>
                <div className={`absolute inset-x-0 bottom-[1.25rem] px-[1.25rem] transition-[opacity,transform] duration-[550ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${current ? "translate-y-0 opacity-100" : "translate-y-[10px] opacity-30"}`}>
                  <p className="text-[clamp(48px,7.3lvh,62px)] font-semibold leading-none tracking-[-0.04em] text-foreground">{item.value}</p>
                  <p className="mt-[0.625rem] text-[20px] font-medium leading-tight text-foreground">{item.unit}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
    </div>
  );
};

export default MosaicStatCarousel;
