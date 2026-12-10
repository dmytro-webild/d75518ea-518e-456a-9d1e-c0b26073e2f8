"use client";

import { useLayoutEffect, useRef } from "react";
import gsap from "gsap";
import { Observer } from "gsap/Observer";

gsap.registerPlugin(Observer);

type LoopingProject = { title: string; imageSrc: string; imageAlt?: string; videoSrc?: string; href?: string };

type LoopingProjectRowProps = {
  items: LoopingProject[];
  className?: string;
  ariaLabel?: string;
};

const DESKTOP = "(min-width: 880px)";
const FRAME = 1000 / 60;
const follow = (k: number, n: number) => 1 - (1 - k) ** n;

const LoopingProjectRow = ({ items, className = "", ariaLabel = "Projects" }: LoopingProjectRowProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const galleryRef = useRef<HTMLDivElement>(null);
  const stepRef = useRef<((dir: number) => void) | null>(null);

  const rows: LoopingProject[] = [];
  while (items.length && rows.length < 6) rows.push(...items);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const gallery = galleryRef.current;
    if (!root || !gallery) return;
    const cards = [...gallery.querySelectorAll<HTMLElement>("[data-card]")];
    if (!cards.length) return;
    const pick = (sel: string) => cards.map((c) => c.querySelector<HTMLElement>(sel)!);
    const wrappers = pick("[data-wrap]");
    const stages = pick("[data-stage]");
    const medias = pick("[data-media]");
    const names = pick("[data-name]");
    const videos = cards.map((c) => c.querySelector("video"));
    const setX = cards.map((c) => gsap.quickSetter(c, "x", "px") as (v: number) => void);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    let target = 0;
    let current = 0;
    let last = 0;
    let scale = 1;
    let cardW = 0;
    let pitch = 0;
    let width = 0;
    let padL = 0;
    let bleed = 2;
    let wrap = (v: number) => v;
    let dragged = false;
    let pressed = false;
    let interactive = false;
    let pauseUntil = 0;
    let hovered = -1;
    const inView = cards.map(() => false);
    const shown = cards.map(() => false);
    const scales = cards.map(() => 1);

    const ctx = gsap.context(() => {}, root);
    let tucked: HTMLElement | null = stages[stages.length - 1];
    ctx.add(() => {
      gsap.set(medias, { scale: 1.15 });
      gsap.set(tucked, { x: -8 });
    });

    const measure = () => {
      const cs = getComputedStyle(gallery);
      const gap = parseFloat(cs.columnGap) || 0;
      cardW = cards[0].offsetWidth;
      pitch = cardW + gap;
      width = gallery.clientWidth;
      padL = parseFloat(cs.paddingLeft) || 0;
      bleed = Math.max(2, gap);
      wrap = gsap.utils.wrap(-pitch, pitch * cards.length - pitch);
    };

    const syncVideo = (i: number) => {
      const v = videos[i];
      if (!v) return;
      if (interactive && shown[i] && !document.hidden) {
        if (v.paused) v.play().catch(() => {});
      } else if (!v.paused) v.pause();
    };
    const syncVideos = () => videos.forEach((_, i) => syncVideo(i));

    const applyScale = (i: number, s: number) => {
      if (scales[i] === s) return;
      scales[i] = s;
      wrappers[i].style.transform = s === 1 ? "" : `scale(${s})`;
    };

    const render = (mode: "move" | "all") => {
      for (let i = 0; i < cards.length; i++) {
        const base = i * pitch;
        const a = wrap(base - current);
        const s = padL + a;
        const vis = s < width + bleed && s + cardW > -bleed;
        if (mode !== "move" || vis || inView[i]) setX[i](a - base);
        inView[i] = vis;
        if (vis) applyScale(i, scale);
        const seen = Math.max(0, Math.min(s + cardW, width) - Math.max(s, 0)) >= cardW * 0.05;
        if (seen !== shown[i]) {
          shown[i] = seen;
          syncVideo(i);
        }
      }
    };

    const tick = (_t: number, dt: number) => {
      const n = Math.min(4, Math.max(0.25, (dt > 0 ? dt : FRAME) / FRAME));
      if (interactive && !reduce && !pressed && hovered < 0 && performance.now() > pauseUntil) {
        const box = root.getBoundingClientRect();
        if (box.bottom > 0 && box.top < window.innerHeight) target += 0.6 * n;
      }
      const diff = target - current;
      if (Math.abs(diff) <= 0.01) current = target;
      else current += diff * follow(0.06, n);
      const moved = current - last;
      const changed = current !== last;
      last = current;
      const prev = scale;
      if (!reduce && (changed || scale !== 1)) {
        const goal = 1 - Math.min(100, Math.abs(moved / n)) * 0.002;
        scale += (goal - scale) * follow(0.06, n);
        if (goal === 1 && Math.abs(1 - scale) <= 1e-4) scale = 1;
      }
      if (changed && tucked) {
        gsap.to(tucked, { x: 0, duration: 0.6, ease: "power2.out" });
        tucked = null;
      }
      if (changed) render("move");
      else if (scale !== prev) cards.forEach((_, i) => inView[i] && applyScale(i, scale));
    };

    const unhover = (i: number) => {
      gsap.to(cards[i], { y: 0, duration: 0.6, ease: "power2.out", overwrite: "auto" });
      gsap.to(medias[i], { y: 0, duration: 0.6, ease: "power2.out", overwrite: "auto" });
    };
    const scrub = () => {
      if (hovered < 0) return;
      const i = hovered;
      hovered = -1;
      unhover(i);
    };

    measure();
    render("all");
    gsap.ticker.add(tick);

    const onDragStart = (e: Event) => e.preventDefault();
    const onClick = (e: Event) => {
      if (!dragged) return;
      dragged = false;
      e.preventDefault();
      e.stopPropagation();
    };
    const onFocus = (e: FocusEvent) => {
      const i = cards.findIndex((c) => c.contains(e.target as Node));
      gallery.scrollLeft = 0;
      if (i < 0) return;
      const a = wrap(i * pitch - target);
      if (a < 0 || padL + a + cardW > width) target += a;
    };
    const onKey = (e: KeyboardEvent) => {
      if (!interactive) return;
      if (e.key === "ArrowRight") target += pitch;
      else if (e.key === "ArrowLeft") target -= pitch;
      else return;
      e.preventDefault();
    };
    gallery.addEventListener("dragstart", onDragStart);
    gallery.addEventListener("click", onClick, true);
    gallery.addEventListener("focusin", onFocus);
    root.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", syncVideos);

    const drag = Observer.create({
      target: gallery,
      type: "touch,pointer",
      dragMinimum: 3,
      onPress: () => {
        dragged = false;
        pressed = true;
      },
      onRelease: () => {
        pressed = false;
      },
      onDrag: (self) => {
        if (!interactive) return;
        dragged = true;
        scrub();
        const d = -self.deltaX;
        target += d;
        current += d;
      },
      onDragEnd: (self) => {
        if (!interactive) return;
        target += -self.velocityX * 0.3;
      },
    });

    const mm = gsap.matchMedia();
    mm.add(`${DESKTOP} and (hover: hover)`, () => {
      const offs = cards.map((card, i) => {
        const roll = gsap.timeline({ paused: true }).to(card.querySelectorAll("[data-roll]"), { yPercent: -100, duration: 0.4, ease: "power2.out" });
        const enter = () => {
          hovered = i;
          if (roll.progress() === 1) roll.restart();
          else roll.play();
          gsap.to(card, { y: -8, duration: 0.6, ease: "power2.out", overwrite: "auto" });
          gsap.to(medias[i], { y: 4, duration: 0.6, ease: "power2.out", overwrite: "auto" });
        };
        const leave = () => {
          if (hovered === i) hovered = -1;
          unhover(i);
        };
        card.addEventListener("mouseenter", enter);
        card.addEventListener("mouseleave", leave);
        return () => {
          card.removeEventListener("mouseenter", enter);
          card.removeEventListener("mouseleave", leave);
          roll.kill();
        };
      });
      return () => offs.forEach((off) => off());
    });

    const ro = new ResizeObserver(() => {
      measure();
      render("all");
    });
    ro.observe(gallery);

    interactive = true;
    syncVideos();

    const step = (dir: number) => {
      pauseUntil = performance.now() + 2500;
      scrub();
      target += dir * pitch * 2.4;
    };
    stepRef.current = step;

    let io: IntersectionObserver | null = null;
    if (!reduce) {
      ctx.add(() => {
        gsap.set(gallery, { autoAlpha: 0, y: 24 });
        gsap.set(names, { yPercent: 100 });
        gsap.set(medias, { scale: 1.3 });
      });
      io = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          io?.disconnect();
          ctx.add(() => {
            gsap.to(gallery, { autoAlpha: 1, y: 0, duration: 0.5, ease: "power2.out" });
            gsap.to(medias, { scale: 1.15, duration: 1.1, ease: "power3.out", stagger: 0.06 });
            gsap.to(names, { yPercent: 0, duration: 0.7, ease: "power2.out", stagger: 0.1, delay: 0.2 });
          });
        },
        { threshold: 0.15 },
      );
      io.observe(root);
    }

    return () => {
      stepRef.current = null;
      io?.disconnect();
      gsap.ticker.remove(tick);
      drag.kill();
      mm.revert();
      ro.disconnect();
      gallery.removeEventListener("dragstart", onDragStart);
      gallery.removeEventListener("click", onClick, true);
      gallery.removeEventListener("focusin", onFocus);
      root.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", syncVideos);
      videos.forEach((v) => v?.pause());
      ctx.revert();
      gsap.set([...cards, ...wrappers, gallery], { clearProps: "all" });
    };
  }, [rows.length]);

  if (!items.length) return null;

  return (
    <section ref={rootRef} aria-label={ariaLabel} className={`relative w-full overflow-hidden bg-background text-foreground ${className}`}>
      <div
        ref={galleryRef}
        className="flex select-none items-end gap-[8px] overflow-hidden px-[8px] py-[8px] [touch-action:pan-y] min-[768px]:px-[16px] min-[768px]:py-[16px]"
      >
        {rows.map((item, i) => (
          <a
            key={`${item.title}-${i}`}
            data-card
            href={item.href ?? "#"}
            draggable={false}
            className="relative w-[83%] shrink-0 origin-bottom will-change-transform min-[768px]:w-[36.6%] min-[880px]:w-[calc(28.74%-8px)] min-[1920px]:w-[calc(28.7%-8px)]"
            style={{ zIndex: rows.length - i }}
          >
            <div data-wrap className="origin-center">
              <div data-stage className="origin-center">
                <div className="mb-[8px] overflow-hidden min-[880px]:mb-[16px]">
                  <div data-name className="relative overflow-hidden">
                    <p data-roll className="text-[13px] leading-[1.15]">
                      {item.title}
                    </p>
                    <p data-roll aria-hidden="true" className="absolute left-0 top-full text-[13px] leading-[1.15]">
                      {item.title}
                    </p>
                  </div>
                </div>
                <div className="aspect-[396/422] overflow-hidden bg-muted">
                  <div data-media className="relative h-full w-full origin-center">
                    <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="block h-full w-full object-cover" />
                    {item.videoSrc && (
                      <video
                        src={item.videoSrc}
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        aria-hidden="true"
                        onPlaying={(e) => {
                          e.currentTarget.style.opacity = "1";
                        }}
                        className="absolute inset-0 block h-full w-full object-cover opacity-0 transition-opacity duration-[250ms] ease-out"
                      />
                    )}
                  </div>
                </div>
              </div>
            </div>
          </a>
        ))}
      </div>
      <div className="flex justify-center gap-[0.75rem] pb-[1.5rem] pt-[0.5rem]">
        <button
          type="button"
          aria-label="Previous project"
          onClick={() => stepRef.current?.(-1)}
          className="flex h-[2.75rem] w-[2.75rem] cursor-pointer items-center justify-center rounded-full border border-[var(--foreground)] bg-[var(--background)] text-[var(--foreground)] transition-colors duration-300 ease-out hover:bg-[var(--foreground)] hover:text-[var(--background)]"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" />
          </svg>
        </button>
        <button
          type="button"
          aria-label="Next project"
          onClick={() => stepRef.current?.(1)}
          className="flex h-[2.75rem] w-[2.75rem] cursor-pointer items-center justify-center rounded-full border border-[var(--foreground)] bg-[var(--background)] text-[var(--foreground)] transition-colors duration-300 ease-out hover:bg-[var(--foreground)] hover:text-[var(--background)]"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </button>
      </div>
    </section>
  );
};

export default LoopingProjectRow;
