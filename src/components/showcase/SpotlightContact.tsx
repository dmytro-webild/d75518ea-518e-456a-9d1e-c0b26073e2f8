"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import MarkerText from "@/components/kit/MarkerText";
import "./markerReveal.css";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type SpotlightContactProps = {
  title?: string;
  titleAs?: "h1" | "h2";
  label?: string;
  description?: string;
  email?: string;
  cta?: { text: string; href: string };
  imageSrc?: string;
  imageAlt?: string;
  ariaLabel?: string;
  titleClassName?: string;
};

const DEFAULT_IMAGE = "https://storage.googleapis.com/webild/default/templates/web-design-studio/contact/studio.webp";
const DEFAULT_CTA = { text: "Get in touch", href: "#contact" };

const SPOT_FLOOR = 0.3;
const SPOT_STOPS = [0, 0.05, 0.1, 0.15, 0.2, 0.3, 0.4, 0.5, 0.7, 1];
const SPOT_FOLLOW = 0.16;
const spotFactor = (t: number) => SPOT_FLOOR + (1 - SPOT_FLOOR) * Math.pow(1 - Math.min(1, t), 4);

const SpotlightContact = ({
  title = "Let's talk",
  titleAs = "h2",
  label,
  description = "Tell us what you need. We reply within one working day.",
  email,
  cta = DEFAULT_CTA,
  imageSrc = DEFAULT_IMAGE,
  imageAlt = "A dark room lit by a single spotlight",
  ariaLabel,
  titleClassName,
}: SpotlightContactProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const section = sectionRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!section || !canvas || !ctx) return;

    const room = new Image();
    room.decoding = "async";
    let dirty = true;
    room.onload = () => (dirty = true);
    room.src = imageSrc;

    const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
    let spotOn = finePointer.matches;
    const onPointerType = () => {
      spotOn = finePointer.matches;
      dirty = true;
    };
    finePointer.addEventListener("change", onPointerType);

    let width = 1;
    let height = 1;
    let fill = getComputedStyle(section).backgroundColor || "#000";
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      width = section.clientWidth;
      height = section.clientHeight;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      fill = getComputedStyle(section).backgroundColor || "#000";
      dirty = true;
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(section);

    let visible = false;
    const spot = { x: NaN, y: NaN };
    const aim = { x: NaN, y: NaN };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || !visible) return;
      if (!spotOn) {
        spotOn = true;
        dirty = true;
      }
      const r = section.getBoundingClientRect();
      aim.x = e.clientX - r.left;
      aim.y = e.clientY - r.top;
    };
    window.addEventListener("pointermove", onMove, { passive: true });

    const io = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting));
    io.observe(section);

    let raf = 0;
    let last = performance.now();
    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const ratio = Math.min(3, (now - last) / (1000 / 60));
      last = now;
      if (!visible || document.hidden) return;

      if (Number.isNaN(spot.x)) {
        spot.x = width / 2;
        spot.y = height / 2;
      }
      if (!Number.isNaN(aim.x)) {
        const k = 1 - Math.pow(1 - SPOT_FOLLOW, ratio);
        const dx = (aim.x - spot.x) * k;
        const dy = (aim.y - spot.y) * k;
        spot.x += dx;
        spot.y += dy;
        if (spotOn && Math.abs(dx) + Math.abs(dy) > 0.01) dirty = true;
      }
      if (!dirty) return;
      dirty = false;

      ctx.globalCompositeOperation = "source-over";
      ctx.fillStyle = fill;
      ctx.fillRect(0, 0, width, height);
      if (room.complete && room.naturalWidth > 0) {
        const s = Math.max(width / room.naturalWidth, height / room.naturalHeight);
        const w = room.naturalWidth * s;
        const h = room.naturalHeight * s;
        ctx.drawImage(room, (width - w) / 2, (height - h) / 2, w, h);
      }

      if (spotOn) {
        const reach = height;
        const shade = ctx.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, reach);
        const glint = ctx.createRadialGradient(spot.x, spot.y, 0, spot.x, spot.y, reach);
        for (const t of SPOT_STOPS) {
          const v = Math.round(255 * spotFactor(t));
          shade.addColorStop(t, `rgb(${v},${v},${v})`);
          glint.addColorStop(t, `rgba(255,255,255,${(0.045 * Math.pow(1 - t, 2)).toFixed(4)})`);
        }
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = shade;
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = glint;
        ctx.fillRect(0, 0, width, height);
        ctx.globalCompositeOperation = "source-over";
      }
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onMove);
      finePointer.removeEventListener("change", onPointerType);
      ro.disconnect();
      io.disconnect();
    };
  }, [imageSrc]);

  return (
    <section ref={sectionRef} className="marker-reveal relative h-svh min-h-[40rem] w-full overflow-hidden bg-background text-foreground" aria-label={ariaLabel || title}>
      <canvas ref={canvasRef} role="img" aria-label={imageAlt} className="absolute inset-0 size-full" />
      <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-background/70 to-transparent" />

      <div className="relative z-10 mx-auto flex max-w-4xl flex-col items-center gap-6 px-6 pt-[14vh] text-center">
        {label && <p className="text-xs uppercase tracking-[0.25em] text-foreground/60">{label}</p>}
        <MarkerText as={titleAs} color="var(--foreground)" className={cn("font-(family-name:--font-heading) text-[clamp(3.5rem,9vw,9rem)] leading-[0.9] tracking-tight", titleClassName)}>
          {title}
        </MarkerText>
        {description && <p className="max-w-lg text-base text-foreground/70 md:text-lg">{description}</p>}
        <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
          <a href={cta.href} className="rounded-full bg-primary px-7 py-3.5 text-sm font-medium text-primary-foreground transition-transform duration-300 hover:scale-[1.04]">
            {cta.text}
          </a>
          {email && (
            <a
              href={`mailto:${email}`}
              className="rounded-full border border-foreground/25 px-7 py-3.5 text-sm font-medium text-foreground backdrop-blur-sm transition-colors duration-300 hover:bg-foreground/10"
            >
              {email}
            </a>
          )}
        </div>
      </div>
    </section>
  );
};

export default SpotlightContact;
