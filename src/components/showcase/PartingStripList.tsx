"use client";

import { useEffect, useRef, useState } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type PartingStripPhoto = {
  src: string;
  ratio?: number;
};

export type PartingStripItem = {
  label: string;
  href?: string;
  photos: PartingStripPhoto[];
};

export type PartingStripListProps = {
  items: PartingStripItem[];
  ariaLabel?: string;
  className?: string;
};

type Vec = { y: number; L: number; R: number };
type Mover = Vec & { v: Vec };
type Line = Vec & { h: number; wy: number };
type Slot = { photo: PartingStripPhoto; x: number; w: number };
type Card = Mover & { el: HTMLDivElement; img: HTMLImageElement; slot: Slot; x: number; op: number };
type Layer = { index: number; alpha: number; to: number; cards: Map<number, Card>; from: Layer | null; z: number };

const DRIFT = 0.3;
const FOLLOW = 0.12;
const FREQ = 11;
const DAMPING = 0.62;
const WAVE = 0.063;
const FADE_IN = 8;
const FADE_OUT = 10.4;
const PHONE_AIM = 0.45;
const KEYS: (keyof Vec)[] = ["y", "L", "R"];

const PartingStripList = ({ items, ariaLabel = "Services", className }: PartingStripListProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const wordRefs = useRef<(HTMLElement | null)[]>([]);
  const [inView, setInView] = useState(false);
  const itemKey = JSON.stringify(items);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const view = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        setInView(true);
        view.disconnect();
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    view.observe(section);
    return () => view.disconnect();
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    const box = boxRef.current;
    const strip = stripRef.current;
    const words = wordRefs.current.slice(0, items.length);
    if (!section || !box || !strip || !items.length || words.some((w) => !w)) return;
    const els = words as HTMLElement[];

    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const mouse = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    let phone = false;
    let H = 1;
    let gap = 0;
    let W = 0;
    let lines: Line[] = [];
    let seqs: { slots: Slot[]; period: number }[] = [];

    const ease = (o: Mover, k: keyof Vec, to: number, h: number) => {
      if (calm) {
        o[k] = to;
        o.v[k] = 0;
        return;
      }
      const d = o[k] - to;
      const c = o.v[k] + FREQ * d;
      const e = Math.exp(-FREQ * h);
      o[k] = to + (d + c * h) * e;
      o.v[k] = (o.v[k] - FREQ * c * h) * e;
    };

    const bounce = (o: Mover, k: keyof Vec, to: number, h: number) => {
      if (calm) {
        o[k] = to;
        o.v[k] = 0;
        return;
      }
      const steps = Math.max(1, Math.ceil(h * 120));
      const dt = h / steps;
      for (let n = 0; n < steps; n++) {
        o.v[k] += (FREQ * FREQ * (to - o[k]) - 2 * DAMPING * FREQ * o.v[k]) * dt;
        o[k] += o.v[k] * dt;
      }
    };

    const offsetIn = (el: HTMLElement) => {
      let x = 0;
      let y = 0;
      let node: HTMLElement | null = el;
      while (node && node !== box) {
        x += node.offsetLeft;
        y += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }
      return { x, y };
    };

    const measure = () => {
      const vw = window.innerWidth;
      phone = vw < 880;
      H = phone ? Math.min(vw * 0.2586, 220) : vw > 1080 ? vw * 0.09375 : vw * 0.1148;
      gap = H * (phone ? 0.093 : 0.133);
      section.style.setProperty("--strip-h", `${H.toFixed(1)}px`);
      section.style.setProperty("--strip-g", `${gap.toFixed(1)}px`);
      W = strip.offsetWidth;
      lines = els.map((w) => {
        const p = offsetIn(w);
        const mid = p.y + w.offsetHeight / 2;
        if (phone) {
          return { y: mid + w.offsetHeight / 2 + gap + H / 2, h: w.offsetHeight + H + gap * 2, L: -1e5, R: -1e5, wy: mid };
        }
        return { y: mid, h: w.offsetHeight, L: p.x - gap, R: p.x + w.offsetWidth + gap, wy: mid };
      });
      seqs = items.map((item) => {
        let x = 0;
        const slots = item.photos.map((photo) => {
          const slot = { photo, x, w: H * (photo.ratio ?? 0.75) };
          x += slot.w + gap;
          return slot;
        });
        return { slots, period: x };
      });
    };

    const pool: Card[] = [];
    const created: HTMLDivElement[] = [];

    const place = (slot: Slot, from: Mover, z: number): Card => {
      let next = pool.pop();
      if (!next) {
        const el = document.createElement("div");
        el.className = "absolute left-0 top-0 overflow-hidden rounded-[var(--radius-image,0.5rem)] bg-foreground/5 will-change-transform";
        const img = document.createElement("img");
        img.className = "block h-full w-full object-cover";
        img.alt = "";
        img.draggable = false;
        img.decoding = "async";
        el.appendChild(img);
        strip.appendChild(el);
        created.push(el);
        next = { el, img, slot, x: 0, op: -1, y: 0, L: 0, R: 0, v: { y: 0, L: 0, R: 0 } };
      }
      const card = next;
      card.slot = slot;
      card.op = -1;
      card.x = 0;
      card.el.style.width = `${slot.w.toFixed(1)}px`;
      card.el.style.height = `${H.toFixed(1)}px`;
      card.el.style.zIndex = String(z);
      card.el.style.display = "";
      if (card.img.getAttribute("src") !== slot.photo.src) card.img.src = slot.photo.src;
      KEYS.forEach((k) => {
        card[k] = from[k];
        card.v[k] = from.v[k];
      });
      return card;
    };

    const drop = (card: Card) => {
      card.el.style.display = "none";
      pool.push(card);
    };

    const closest = (layer: Layer | null, x: number) => {
      let best: Card | null = null;
      let dist = Infinity;
      layer?.cards.forEach((c) => {
        const d = Math.abs(c.x + c.slot.w / 2 - x);
        if (d < dist) {
          dist = d;
          best = c;
        }
      });
      return best as Card | null;
    };

    let layers: Layer[] = [];
    let shown = -1;
    let lead: Mover = { y: 0, L: 0, R: 0, v: { y: 0, L: 0, R: 0 } };
    let on = mouse && window.innerWidth >= 880 ? -1 : 0;
    let last = 0;
    let turns: { t: number; i: number }[] = [];
    let z = 1;

    const lineAt = (t: number) => {
      let j = turns.length - 1;
      while (j > 0 && turns[j].t > t) j--;
      return lines[turns[j].i];
    };

    const layerOf = (index: number) => layers.find((l) => l.index === index) ?? null;

    const show = (index: number) => {
      const prev = layerOf(shown);
      const next = layerOf(index);
      if (prev) prev.to = 0;
      if (next) next.to = 1;
      else layers.push({ index, alpha: calm ? 1 : 0, to: 1, cards: new Map(), from: prev, z: ++z });
      shown = index;
    };

    const start = (i: number) => {
      const l = lines[i];
      lead = { y: l.y, L: l.L, R: l.R, v: { y: 0, L: 0, R: 0 } };
      turns = [{ t: 0, i }];
    };

    const mark = () => els.forEach((w, j) => w.toggleAttribute("data-on", j === on));

    const turnOn = (i: number) => {
      if (!lines[i] || i === on) return;
      const fresh = on < 0 && !layers.length;
      on = last = i;
      mark();
      if (fresh) {
        start(i);
        return;
      }
      const now = performance.now();
      turns.push({ t: now, i });
      while (turns.length > 1 && turns[1].t < now - 3000) turns.shift();
    };

    const turnOff = () => {
      if (on < 0) return;
      on = -1;
      mark();
      const layer = layerOf(shown);
      if (layer) layer.to = 0;
      shown = -1;
    };

    const rebuild = () => {
      measure();
      layers.forEach((l) => l.cards.forEach(drop));
      layers = [];
      shown = -1;
      start(on < 0 ? last : on);
    };

    let pointer: { x: number; y: number } | null = null;
    let over = false;

    const follow = () => {
      const was = over;
      over = false;
      if (pointer) {
        const y = pointer.y - strip.getBoundingClientRect().top;
        const first = lines[0];
        const end = lines[lines.length - 1];
        if (y >= first.y - first.h / 2 && y <= end.y + end.h / 2) {
          over = true;
          let best = 0;
          lines.forEach((l, i) => {
            if (Math.abs(l.y - y) < Math.abs(lines[best].y - y)) best = i;
          });
          turnOn(best);
        }
      }
      if (was && !over) turnOff();
    };

    const pick = () => {
      const top = strip.getBoundingClientRect().top;
      const aim = window.innerHeight * PHONE_AIM;
      let best = on < 0 ? last : on;
      lines.forEach((l, i) => {
        if (Math.abs(top + l.wy - aim) < Math.abs(top + lines[best].wy - aim) - 12) best = i;
      });
      if (best !== on) turnOn(best);
    };

    let offset = 0;
    let target = 0;
    let onScreen = false;
    let prevTime = 0;
    let raf = 0;

    const tick = (time: number) => {
      raf = requestAnimationFrame(tick);
      const dtMs = prevTime ? time - prevTime : 16;
      prevTime = time;
      if (!onScreen) return;
      if (mouse && !phone) follow();
      else pick();
      const h = Math.min(dtMs, 50) / 1000;
      const line = lines[on < 0 ? last : on];
      if (!calm) target += DRIFT * H * h;
      offset += (target - offset) * (1 - Math.pow(1 - FOLLOW, h * 60));
      KEYS.forEach((k) => ease(lead, k, line[k], h));
      if (on >= 0 && shown !== on && Math.abs(lead.y - line.y) < line.h / 2) show(on);
      const mid = phone ? W / 2 : (line.L + line.R) / 2;
      const margin = H * 2.5;
      const now = performance.now();
      layers = layers.filter((layer) => {
        layer.alpha = calm ? layer.to : layer.alpha + (layer.to - layer.alpha) * (1 - Math.exp(-(layer.to ? FADE_IN : FADE_OUT) * h));
        if (!layer.to && layer.alpha < 0.01) {
          layer.cards.forEach(drop);
          layer.cards.clear();
          return false;
        }
        const grow = 0.8 + 0.2 * layer.alpha;
        const seq = seqs[layer.index];
        const seen = new Set<number>();
        const n = seq?.slots.length ?? 0;
        if (n && seq.period > 0) {
          for (let k = Math.floor((offset - margin) / seq.period) * n; ; k++) {
            const slot = seq.slots[((k % n) + n) % n];
            const x = slot.x + Math.floor(k / n) * seq.period - offset;
            if (x > W + margin) break;
            if (x + slot.w < -margin) continue;
            const card = layer.cards.get(k) ?? place(slot, layer.cards.get(k - 1) ?? layer.cards.get(k + 1) ?? closest(layer.from, x + slot.w / 2) ?? lead, layer.z);
            layer.cards.set(k, card);
            seen.add(k);
            const to = calm ? line : lineAt(now - (WAVE * 1000 * Math.abs(x + slot.w / 2 - mid)) / H);
            KEYS.forEach((key) => bounce(card, key, to[key], h));
            const outside = Math.max(card.L - x - slot.w, x - card.R);
            const fit = Math.max(0, Math.min(1, 1 + outside / slot.w));
            const left = x + slot.w / 2 < (card.L + card.R) / 2 ? x : x + slot.w * (1 - fit);
            const s = fit * grow;
            const vx = left + (slot.w * fit * (1 - grow)) / 2;
            card.x = x;
            card.el.style.width = `${(slot.w * s).toFixed(1)}px`;
            card.el.style.height = `${(H * s).toFixed(1)}px`;
            card.el.style.transform = `translate3d(${vx.toFixed(1)}px,${(card.y - (s * H) / 2).toFixed(1)}px,0)`;
            const op = Math.round(layer.alpha * 100) / 100;
            if (op !== card.op) {
              card.op = op;
              card.el.style.opacity = String(op);
            }
          }
        }
        layer.cards.forEach((card, k) => {
          if (seen.has(k)) return;
          drop(card);
          layer.cards.delete(k);
        });
        return true;
      });
    };

    rebuild();
    mark();
    raf = requestAnimationFrame(tick);

    const resize = new ResizeObserver(() => rebuild());
    resize.observe(box);
    let alive = true;
    document.fonts?.ready.then(() => {
      if (alive) rebuild();
    });

    const seen = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry.isIntersecting;
      },
      { rootMargin: "200px 0px" },
    );
    seen.observe(section);

    const onMove = (e: MouseEvent) => {
      pointer = { x: e.clientX, y: e.clientY };
    };
    const onOut = (e: MouseEvent) => {
      if (!e.relatedTarget) pointer = null;
    };
    if (mouse) {
      document.addEventListener("mousemove", onMove);
      document.addEventListener("mouseout", onOut);
    }

    const focusers = els.map((w, i) => {
      const onFocus = () => turnOn(i);
      const onBlur = () => {
        if (mouse && !phone && !over) turnOff();
      };
      w.addEventListener("focus", onFocus);
      w.addEventListener("blur", onBlur);
      return () => {
        w.removeEventListener("focus", onFocus);
        w.removeEventListener("blur", onBlur);
      };
    });

    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      resize.disconnect();
      seen.disconnect();
      document.removeEventListener("mousemove", onMove);
      document.removeEventListener("mouseout", onOut);
      focusers.forEach((off) => off());
      created.forEach((el) => el.remove());
      els.forEach((w) => w.removeAttribute("data-on"));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemKey]);

  return (
    <section ref={sectionRef} aria-label={ariaLabel} className={cn("relative w-full overflow-x-clip py-[12svh]", className)}>
      <div ref={boxRef} className="relative w-full">
        <ul className="m-0 flex list-none flex-col items-center p-0 text-center font-heading text-[11vw] leading-[1.25] tracking-[-0.03em] lg:text-[5.556vw] min-[1081px]:text-[4.5vw]">
          {items.map((item, i) => (
            <li
              key={item.label}
              style={{ transitionDelay: inView ? `${100 + i * 60}ms` : "0ms" }}
              className={cn(
                "transition-[opacity,transform] duration-[450ms] ease-out motion-reduce:transition-none max-lg:pb-[calc(var(--strip-h,0px)+var(--strip-g,0px)*2)]",
                inView ? "translate-y-0 opacity-100" : "translate-y-[1.25vw] opacity-0",
              )}
            >
              {item.href ? (
                <a ref={(el) => { wordRefs.current[i] = el; }} href={item.href} className="inline-block cursor-pointer px-2 text-foreground opacity-[0.12] outline-none transition-opacity duration-[450ms] data-[on]:opacity-100 focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-[0.15em]">
                  {item.label}
                </a>
              ) : (
                <p ref={(el) => { wordRefs.current[i] = el; }} tabIndex={0} className="m-0 inline-block px-2 text-foreground opacity-[0.12] outline-none transition-opacity duration-[450ms] data-[on]:opacity-100 focus-visible:underline focus-visible:decoration-2 focus-visible:underline-offset-[0.15em]">
                  {item.label}
                </p>
              )}
            </li>
          ))}
        </ul>
        <div
          ref={stripRef}
          aria-hidden="true"
          className={cn(
            "pointer-events-none absolute inset-0 z-10 transition-opacity delay-500 duration-[600ms] motion-reduce:transition-none",
            inView ? "opacity-100" : "opacity-0",
          )}
        />
      </div>
    </section>
  );
};

export default PartingStripList;
