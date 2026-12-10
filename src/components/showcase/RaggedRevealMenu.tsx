import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type FocusEvent as ReactFocusEvent, type PointerEvent as ReactPointerEvent } from "react";
import useMenuDialog from "@/components/kit/useMenuDialog";

type MenuLink = { label: string; href: string };
type MenuFeature = { label: string; meta?: string; href: string; imageSrc: string; imageAlt?: string };

type RaggedRevealMenuProps = {
  logoText: string;
  logoHref?: string;
  links: MenuLink[];
  moreLabel?: string;
  moreLinks?: MenuLink[];
  feature?: MenuFeature;
  leafColors?: string[];
  openLabel?: string;
  closeLabel?: string;
  className?: string;
  ariaLabel?: string;
};

const EXPO = "cubic-bezier(.16,1,.3,1)";
const CORE = 0.44;
const STEP = 1.5;
const LEAVES = ["#6f7dff", "#4a57c9", "#9aa7e0", "#2f3a8f", "#a98bff", "#5d6bb0"];

let maskUrl = "";
let maskReady: Promise<void> | null = null;

const prepareMask = () => {
  if (maskReady) return maskReady;
  maskReady = new Promise<void>((resolve) => {
    const size = 512;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    if (!ctx) return resolve();
    const mid = size / 2;
    const base = size * CORE;
    const seeds = Array.from({ length: 4 }, () => Math.random() * Math.PI * 2);
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    for (let i = 0; i <= 720; i++) {
      const a = (i / 720) * Math.PI * 2;
      const n = Math.sin(a * 5 + seeds[0]) * 0.018 + Math.sin(a * 13 + seeds[1]) * 0.012 + Math.sin(a * 31 + seeds[2]) * 0.008 + (Math.random() - 0.5) * 0.024;
      const r = base * (1 + n);
      if (i === 0) ctx.moveTo(mid + Math.cos(a) * r, mid + Math.sin(a) * r);
      else ctx.lineTo(mid + Math.cos(a) * r, mid + Math.sin(a) * r);
    }
    ctx.fill();
    for (let i = 0; i < 1600; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = base * (0.995 + Math.random() ** 2 * 0.06);
      ctx.beginPath();
      ctx.arc(mid + Math.cos(a) * r, mid + Math.sin(a) * r, size * (0.0006 + Math.random() * 0.0022), 0, Math.PI * 2);
      ctx.fill();
    }
    canvas.toBlob((blob) => {
      if (!blob) return resolve();
      maskUrl = URL.createObjectURL(blob);
      const img = new Image();
      img.src = maskUrl;
      img
        .decode()
        .catch(() => {})
        .then(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
    });
  });
  return maskReady;
};

const setMask = (el: HTMLElement, image: string, position: string, size: string, subtract = false) => {
  el.style.setProperty("-webkit-mask-image", image);
  el.style.setProperty("mask-image", image);
  el.style.setProperty("-webkit-mask-repeat", "no-repeat");
  el.style.setProperty("mask-repeat", "no-repeat");
  el.style.setProperty("-webkit-mask-position", position);
  el.style.setProperty("mask-position", position);
  el.style.setProperty("-webkit-mask-size", size);
  el.style.setProperty("mask-size", size);
  if (subtract) {
    el.style.setProperty("-webkit-mask-composite", "source-out");
    el.style.setProperty("mask-composite", "subtract");
  }
};

const clearMask = (el: HTMLElement) => {
  ["-webkit-mask-image", "mask-image", "-webkit-mask-repeat", "mask-repeat", "-webkit-mask-position", "mask-position", "-webkit-mask-size", "mask-size", "-webkit-mask-composite", "mask-composite"].forEach((p) =>
    el.style.removeProperty(p),
  );
};

const runReveal = (panel: HTMLElement, rim: HTMLElement, origin: { x: number; y: number }, open: boolean, done: () => void) => {
  const box = panel.getBoundingClientRect();
  const cx = origin.x - box.left;
  const cy = origin.y - box.top;
  const reach = Math.max(Math.hypot(cx, cy), Math.hypot(box.width - cx, cy), Math.hypot(cx, box.height - cy), Math.hypot(box.width - cx, box.height - cy)) * 1.08;
  let alive = true;

  if (window.matchMedia("(pointer: coarse)").matches) {
    const dur = open ? 820 : 460;
    const circle = (r: number) => `circle(${r.toFixed(1)}px at ${cx.toFixed(1)}px ${cy.toFixed(1)}px)`;
    clearMask(panel);
    panel.style.transition = "none";
    panel.style.clipPath = circle(open ? 0 : reach);
    void panel.offsetWidth;
    panel.style.transition = `clip-path ${dur}ms ${open ? "cubic-bezier(0.33,0.9,0.36,1)" : "cubic-bezier(0.55,0,0.75,0.2)"}`;
    panel.style.clipPath = circle(open ? reach : 0);
    const timer = window.setTimeout(() => {
      if (!alive) return;
      alive = false;
      panel.style.removeProperty("transition");
      if (open) panel.style.removeProperty("clip-path");
      done();
    }, dur + 40);
    return () => {
      alive = false;
      clearTimeout(timer);
      panel.style.removeProperty("transition");
    };
  }

  panel.style.removeProperty("clip-path");
  Object.assign(rim.style, {
    display: "block",
    opacity: "0",
    left: `${box.left}px`,
    top: `${box.top}px`,
    width: `${box.width}px`,
    height: `${box.height}px`,
    borderRadius: getComputedStyle(panel).borderRadius,
  });
  const at = (s: number) => `${cx - s / 2}px ${cy - s / 2}px`;
  const px = (s: number) => `${Math.max(0.01, s)}px ${Math.max(0.01, s)}px`;
  const paint = (p: number) => {
    const s = ((reach * p) / CORE) * 1.04;
    const url = `url(${maskUrl})`;
    setMask(panel, url, at(s), px(s));
    setMask(rim, `${url}, ${url}`, `${at(s + 26)}, ${at(s)}`, `${px(s + 26)}, ${px(s)}`, true);
  };
  const dur = open ? 1050 : 600;
  let raf = 0;
  let start = 0;
  const stop = () => {
    cancelAnimationFrame(raf);
    rim.style.display = "none";
    clearMask(rim);
  };
  if (maskUrl) paint(open ? 0 : 1);
  else panel.style.setProperty("visibility", open ? "hidden" : "visible");
  const tick = (now: number) => {
    if (!alive) return;
    start ||= now;
    const t = Math.min(1, (now - start) / dur);
    paint(open ? 1 - (1 - t) ** 2.4 : (1 - t) ** 1.7);
    rim.style.opacity = String(0.75 * (open ? (1 - t) ** 0.7 : (1 - t) ** 0.4 * Math.min(1, t * 6)));
    if (t < 1) {
      raf = requestAnimationFrame(tick);
      return;
    }
    alive = false;
    stop();
    if (open) clearMask(panel);
    done();
  };
  prepareMask().then(() => {
    if (!alive) return;
    panel.style.removeProperty("visibility");
    paint(open ? 0 : 1);
    raf = requestAnimationFrame(tick);
  });
  return () => {
    alive = false;
    stop();
  };
};

const sprout = (el: HTMLElement, colors: string[]) => {
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nodes: Text[] = [];
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) if ((n.textContent ?? "").trim()) nodes.push(n as Text);
  const host = nodes[0]?.parentElement;
  if (!host) return () => {};
  const style = getComputedStyle(host);
  const fs = parseFloat(style.fontSize);
  const box = el.getBoundingClientRect();
  const padX = Math.ceil(fs * 0.5);
  const padTop = Math.ceil(fs * 1.1);
  const w = Math.ceil(box.width + padX * 2);
  const h = Math.ceil(box.height + padTop + padX);
  const probe = document.createElement("i");
  probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
  host.appendChild(probe);
  const baseline = probe.getBoundingClientRect().bottom - box.top + padTop;
  probe.remove();

  const glyphs: [string, number][] = [];
  const range = document.createRange();
  for (const node of nodes) {
    const text = node.textContent ?? "";
    for (let i = 0; i < text.length; i++) {
      if (/\s/.test(text[i])) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      glyphs.push([text[i], range.getBoundingClientRect().left - box.left + padX]);
    }
  }

  const cols = Math.ceil(w / STEP);
  const rows = Math.ceil(h / STEP);
  const sample = document.createElement("canvas");
  sample.width = cols;
  sample.height = rows;
  const sctx = sample.getContext("2d", { willReadFrequently: true });
  if (!sctx) return () => {};
  sctx.scale(1 / STEP, 1 / STEP);
  sctx.font = `${style.fontStyle} ${style.fontWeight} ${fs}px ${style.fontFamily}`;
  sctx.fillStyle = "#fff";
  glyphs.forEach(([ch, x]) => sctx.fillText(ch, x, baseline));
  const data = sctx.getImageData(0, 0, cols, rows).data;
  const ink = (i: number) => i >= 0 && data[i * 4 + 3] > 120;
  const tops: [number, number][] = [];
  for (let y = 3; y < rows; y++) {
    for (let x = 1; x < cols - 1; x++) {
      const i = y * cols + x;
      if (ink(i) && !ink(i - cols) && !ink(i - 2 * cols) && !ink(i - 3 * cols)) tops.push([x * STEP + STEP / 2, y * STEP + 0.5]);
    }
  }
  if (!tops.length) return () => {};
  const xs = tops.map((t) => t[0]);
  const spread = Math.max(...xs) - Math.min(...xs);
  const count = Math.max(7, Math.round(spread / (fs * 0.22)));
  const leaves = Array.from({ length: count }, () => {
    const [x, y] = tops[Math.floor(Math.random() * tops.length)];
    const travel = y - fs * (0.05 + Math.random() * 0.35);
    return {
      x,
      y,
      delay: Math.random() * 0.9,
      size: fs * (0.06 + Math.random() * 0.05),
      turn: (Math.random() - 0.5) * 1.6,
      phase: Math.random() * 6.28,
      dur: travel / (fs * (1.5 + Math.random() * 0.6)),
      color: colors[Math.floor(Math.random() * colors.length)],
    };
  }).sort((a, b) => a.y - b.y);

  const canvas = document.createElement("canvas");
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr);
  canvas.height = Math.round(h * dpr);
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = `position:absolute;left:${-padX}px;top:${-padTop}px;width:${w}px;height:${h}px;pointer-events:none;z-index:1`;
  el.appendChild(canvas);
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => canvas.remove();

  const drawLeaf = (x: number, y: number, r: number, angle: number, color: string, squash: number) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(1, squash);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.8, 0, 0, r);
    ctx.quadraticCurveTo(-r * 0.8, 0, 0, -r);
    ctx.fill();
    ctx.shadowColor = "transparent";
    ctx.strokeStyle = "rgba(10,14,32,.3)";
    ctx.lineWidth = Math.max(0.5, r * 0.08);
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.8);
    ctx.lineTo(0, r * 0.95);
    ctx.stroke();
    ctx.restore();
  };

  let clock = still ? 99 : 0;
  let fade = 1;
  let leaving = false;
  let raf = 0;
  let last = 0;
  let gone = false;

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    let busy = false;
    for (const l of leaves) {
      const p = Math.min(1, Math.max(0, (clock - l.delay) / l.dur));
      if (p <= 0) {
        busy = true;
        continue;
      }
      if (p < 1) busy = true;
      const from = fs * 0.05;
      const to = l.y - l.size * 0.35;
      const eased = (p < 0.15 ? (p * p) / 0.3 : p - 0.075) / 0.925;
      const y = from + (to - from) * eased;
      const sway = Math.min(1, (1 - p) / 0.25);
      const x = l.x + Math.sin(p * 7 + l.phase) * fs * 0.14 * sway;
      const settle = Math.min(1, Math.max(0, (clock - l.delay - l.dur) / 0.18));
      if (p >= 1 && settle < 1) busy = true;
      ctx.save();
      ctx.globalAlpha = fade * Math.min(1, p / 0.12);
      ctx.shadowColor = "rgba(12,16,32,.3)";
      ctx.shadowBlur = 2;
      ctx.shadowOffsetY = 1;
      const wobble = Math.sin(p * 6 + l.phase);
      drawLeaf(x, y, l.size, l.turn + wobble * 1.1 * sway, l.color, 1 - 0.25 * settle - 0.15 * (1 - sway) * Math.abs(wobble));
      ctx.restore();
    }
    return busy;
  };

  const loop = (now: number) => {
    raf = 0;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
    last = now;
    if (leaving) fade = Math.max(0, fade - dt / 0.28);
    else clock += dt;
    const busy = draw();
    if (leaving && fade <= 0) {
      canvas.remove();
      gone = true;
      return;
    }
    if (busy || leaving) raf = requestAnimationFrame(loop);
  };

  if (still) draw();
  else raf = requestAnimationFrame(loop);

  return () => {
    if (gone) return;
    if (still) {
      canvas.remove();
      gone = true;
      return;
    }
    leaving = true;
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(loop);
    }
  };
};

const dotStyle = (i: number, hover: boolean, open: boolean): CSSProperties => {
  const corner = i === 0 || i === 2 || i === 6 || i === 8;
  const center = i === 4;
  const side = i % 2 === 1;
  const dx = i % 3 === 0 ? 1 : -1;
  const dy = i < 3 ? 1 : -1;
  let transform = "none";
  let opacity = 1;
  if (open) {
    if (side) {
      opacity = 0;
      transform = "scale(0)";
    } else if (!hover && corner) transform = `translate(${dx * 0.125}rem, ${dy * 0.125}rem) scale(1.35)`;
    else if (!hover && center) transform = "scale(1.35)";
  } else if (hover) {
    if (corner) transform = `translate(${dx * 0.4375}rem, ${dy * 0.4375}rem) scale(1.5)`;
    else if (center) transform = "scale(2.1)";
    else {
      opacity = 0.55;
      transform = "scale(.55)";
    }
  }
  return { transform, opacity, transitionDelay: `${i * 12}ms` };
};

const RaggedRevealMenu = ({
  logoText,
  logoHref = "#",
  links,
  moreLabel = "More",
  moreLinks = [],
  feature,
  leafColors = LEAVES,
  openLabel = "Open the menu",
  closeLabel = "Close the menu",
  className = "",
  ariaLabel = "Main",
}: RaggedRevealMenuProps) => {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const goo = `goo-${uid}`;
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const [on, setOn] = useState(false);
  const [hover, setHover] = useState(false);
  const [copyBox, setCopyBox] = useState<CSSProperties>({});
  const headerRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const rimRef = useRef<HTMLDivElement>(null);
  const openRef = useRef(false);
  const imageSrc = feature?.imageSrc;
  const sprouts = useRef(new Map<HTMLElement, () => void>());

  const toggle = (next: boolean) => {
    openRef.current = next;
    setOpen(next);
    if (next) setShown(true);
    else setOn(false);
  };

  useMenuDialog(open, panelRef, () => toggle(false));

  useEffect(() => {
    const idle = window.requestIdleCallback ? window.requestIdleCallback(() => prepareMask()) : window.setTimeout(() => prepareMask(), 200);
    if (imageSrc) {
      const img = new Image();
      img.src = imageSrc;
      img.decode().catch(() => {});
    }
    const map = sprouts.current;
    return () => {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idle);
      else clearTimeout(idle);
      map.forEach((stop) => stop());
    };
  }, [imageSrc]);

  useLayoutEffect(() => {
    if (!shown) return;
    const place = () => {
      const header = headerRef.current?.getBoundingClientRect();
      const panel = panelRef.current?.getBoundingClientRect();
      if (header && panel) setCopyBox({ left: header.left - panel.left, top: header.top - panel.top, width: header.width, height: header.height });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [shown]);

  const firstRun = useRef(true);
  useLayoutEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    const panel = panelRef.current;
    const rim = rimRef.current;
    const trigger = triggerRef.current;
    if (!panel || !rim || !trigger) return;
    let frame = 0;
    if (open) frame = requestAnimationFrame(() => setOn(true));
    const finish = () => {
      if (!openRef.current) setShown(false);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      clearMask(panel);
      if (!open) finish();
      return () => cancelAnimationFrame(frame);
    }
    const r = trigger.getBoundingClientRect();
    const cancel = runReveal(panel, rim, { x: r.left + r.width / 2, y: r.top + r.height / 2 }, open, finish);
    return () => {
      cancelAnimationFrame(frame);
      cancel();
    };
  }, [open]);

  const grow = (e: ReactPointerEvent<HTMLAnchorElement>) => {
    if (e.pointerType !== "mouse") return;
    const el = e.currentTarget;
    sprouts.current.get(el)?.();
    sprouts.current.set(el, sprout(el, leafColors));
  };
  const wilt = (el: HTMLElement) => {
    sprouts.current.get(el)?.();
    sprouts.current.delete(el);
  };

  const linkHandlers = {
    onPointerEnter: grow,
    onPointerLeave: (e: ReactPointerEvent<HTMLAnchorElement>) => e.pointerType === "mouse" && wilt(e.currentTarget),
    onFocus: (e: ReactFocusEvent<HTMLAnchorElement>) => {
      const el = e.currentTarget;
      if (!el.matches(":focus-visible")) return;
      sprouts.current.get(el)?.();
      sprouts.current.set(el, sprout(el, leafColors));
    },
    onBlur: (e: ReactFocusEvent<HTMLAnchorElement>) => wilt(e.currentTarget),
  };

  const stagger = (n: number): CSSProperties => ({
    transitionDelay: on ? `${140 + n * 45}ms` : "0ms",
    transitionDuration: on ? "600ms" : "200ms",
    transitionTimingFunction: on ? EXPO : "ease",
  });

  const fine = () => window.matchMedia("(hover: hover)").matches;

  const dots = (copy: boolean) => (
    <div className="grid grid-cols-[repeat(3,0.25rem)] gap-[0.3125rem]" style={{ filter: `url(#${goo})` }}>
      {Array.from({ length: 9 }, (_, i) => (
        <i
          key={i}
          className="block size-1 rounded-full bg-current transition-[transform,opacity] duration-500 motion-reduce:transition-none"
          style={{ ...dotStyle(i, hover, copy || open), transitionTimingFunction: `${EXPO}, ease`, transitionDuration: "500ms, 300ms" }}
        />
      ))}
    </div>
  );

  return (
    <div className={className}>
      <svg width="0" height="0" className="absolute" aria-hidden="true">
        <filter id={goo}>
          <feGaussianBlur in="SourceGraphic" stdDeviation="1.7" />
          <feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -6" />
        </filter>
      </svg>
      <header ref={headerRef} aria-label={ariaLabel} className="fixed inset-x-0 top-0 z-40 flex h-16 items-center justify-between px-5 text-foreground lg:h-20 lg:px-9">
        <a href={logoHref} className="cursor-pointer font-heading text-[1.375rem] leading-none tracking-[-0.03em]">
          {logoText}
        </a>
        <button
          ref={triggerRef}
          type="button"
          aria-expanded={open}
          aria-controls={`${uid}-panel`}
          aria-label={open ? closeLabel : openLabel}
          onClick={() => toggle(!openRef.current)}
          onPointerEnter={() => fine() && setHover(true)}
          onPointerLeave={() => setHover(false)}
          className="-m-3 cursor-pointer p-3"
        >
          {dots(false)}
        </button>
      </header>

      <div
        aria-hidden="true"
        onClick={() => toggle(false)}
        hidden={!shown}
        className="fixed inset-0 z-[60] cursor-pointer bg-[color-mix(in_oklab,#05070f_62%,transparent)] motion-reduce:transition-none"
        style={{ opacity: on ? 1 : 0, transition: on ? `opacity .5s ${EXPO}` : "opacity .6s linear" }}
      />

      <div
        ref={panelRef}
        id={`${uid}-panel`}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        hidden={!shown}
        onClick={(e) => {
          const r = triggerRef.current?.getBoundingClientRect();
          const hit = r && e.clientX > r.left - 12 && e.clientX < r.right + 12 && e.clientY > r.top - 12 && e.clientY < r.bottom + 12;
          if (hit || (e.target as HTMLElement).closest("a")) toggle(false);
        }}
        onPointerMove={(e) => {
          const r = triggerRef.current?.getBoundingClientRect();
          if (!r || e.pointerType !== "mouse") return;
          const inside = e.clientX > r.left - 12 && e.clientX < r.right + 12 && e.clientY > r.top - 12 && e.clientY < r.bottom + 12;
          if (inside !== hover) setHover(inside);
        }}
        className="fixed top-[max(0.5rem,env(safe-area-inset-top))] right-2 z-[62] max-h-[calc(100dvh-1rem)] w-[min(34rem,calc(100vw-1rem))] overflow-y-auto rounded-xl bg-card px-6 text-left pt-20 pb-8 text-card-foreground lg:top-3 lg:right-8 lg:max-h-[calc(100dvh-1.5rem)] lg:px-8 lg:pt-28"
      >
        <div aria-hidden="true" inert className="pointer-events-none absolute flex items-center justify-between px-5 lg:px-9" style={copyBox}>
          <p className="font-heading text-[1.375rem] leading-none tracking-[-0.03em]">{logoText}</p>
          <div className={hover ? "cursor-pointer" : ""}>{dots(true)}</div>
        </div>

        <nav aria-label={ariaLabel}>
          <ul className="flex flex-col [&:has(a:hover)_a:not(:hover)]:opacity-[0.18]">
            {links.map((link, n) => (
              <li
                key={link.label}
                className={`transition-[opacity,translate] motion-reduce:transition-none ${on ? "translate-y-0 opacity-100" : "translate-y-[0.4em] opacity-0"}`}
                style={stagger(n)}
              >
                <a href={link.href} {...linkHandlers} className="relative inline-block cursor-pointer font-heading text-[clamp(2.25rem,5.5vw,2.75rem)] leading-[1.15] tracking-[-0.02em] transition-opacity duration-[350ms]">
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

          {(moreLinks.length > 0 || feature) && (
            <div
              className={`mt-6 flex flex-col gap-6 border-t border-card-foreground/15 pt-6 transition-[opacity,translate] motion-reduce:transition-none lg:flex-row lg:items-start lg:justify-between ${on ? "translate-y-0 opacity-100" : "translate-y-[0.4em] opacity-0"}`}
              style={stagger(links.length)}
            >
              {moreLinks.length > 0 && (
                <div>
                  <p className="text-[0.8125rem] text-card-foreground/60">{moreLabel}</p>
                  <ul className="mt-3 flex flex-col gap-1 [&:has(a:hover)_a:not(:hover)]:opacity-[0.18]">
                    {moreLinks.map((link) => (
                      <li key={link.label}>
                        <a href={link.href} {...linkHandlers} className="relative inline-block cursor-pointer text-[1.0625rem] leading-snug tracking-[-0.01em] transition-opacity duration-[350ms]">
                          {link.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {feature && (
                <a href={feature.href} className="group relative block w-full cursor-pointer overflow-hidden rounded-lg lg:w-44 lg:shrink-0">
                  <img src={feature.imageSrc} alt={feature.imageAlt ?? ""} className="aspect-[16/10] w-full object-cover transition-transform duration-700 group-hover:scale-105 motion-reduce:transition-none" />
                  <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-full bg-[#0b0e1c]/75 px-2.5 py-1 text-white backdrop-blur-sm">
                    <p className="text-[0.75rem] leading-none">{feature.label}</p>
                    {feature.meta && <p className="text-[0.75rem] leading-none text-white/60">{feature.meta}</p>}
                  </div>
                </a>
              )}
            </div>
          )}
        </nav>
      </div>

      <div ref={rimRef} aria-hidden="true" className="pointer-events-none fixed z-[63] hidden bg-[var(--accent,#7d8bff)]" />
    </div>
  );
};

export default RaggedRevealMenu;
