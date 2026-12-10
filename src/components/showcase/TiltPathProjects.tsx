"use client";

import { useEffect, useRef, useState } from "react";

type TiltPathProject = { title: string; meta?: string; imageSrc: string; imageAlt?: string; videoSrc?: string; href?: string };

type TiltPathProjectsProps = {
  items?: TiltPathProject[];
  title?: string;
  linkText?: string;
  linkHref?: string;
  className?: string;
  ariaLabel?: string;
};

const MEDIA = "https://storage.googleapis.com/webild/default/templates/web-design-studio";

const DEFAULT_ITEMS: TiltPathProject[] = [
  { title: "Keel", meta: "Product design, 2026", imageSrc: `${MEDIA}/poster/saas-product.jpg`, videoSrc: `${MEDIA}/reel/saas-product.mp4`, href: "#" },
  { title: "Night shift studio", meta: "Interior photography, 2025", imageSrc: "https://images.pexels.com/photos/1714208/pexels-photo-1714208.jpeg?auto=compress&cs=tinysrgb&w=2000", href: "#" },
  { title: "Blue hour", meta: "City guide app, 2025", imageSrc: "https://images.pexels.com/photos/2246476/pexels-photo-2246476.jpeg?auto=compress&cs=tinysrgb&w=2000", href: "#" },
  { title: "Alpine light", meta: "Print campaign, 2024", imageSrc: "https://images.pexels.com/photos/1287145/pexels-photo-1287145.jpeg?auto=compress&cs=tinysrgb&w=2000", href: "#" },
];

const ASPECT = 16 / 9;
const PACE = 1.6;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const TiltPathProjects = ({
  items = DEFAULT_ITEMS,
  title = "Selected work",
  linkText = "",
  linkHref = "#",
  className = "",
  ariaLabel = "Selected work",
}: TiltPathProjectsProps) => {
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const faceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const shadeRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [reduce, setReduce] = useState(false);

  useEffect(() => {
    const reduceQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = () => setReduce(reduceQuery.matches);
    sync();
    reduceQuery.addEventListener("change", sync);
    return () => reduceQuery.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const track = trackRef.current;
    const stage = stageRef.current;
    const body = bodyRef.current;
    if (!track || !stage || !body || !items.length) return;
    const n = items.length;
    const step = (2 * Math.PI) / Math.max(n, 3);
    let apothem = 0;
    let run = 1;
    let stickyTop = 0;

    const update = () => {
      const progress = clamp01((stickyTop - track.getBoundingClientRect().top) / run);
      const rot = progress * (n - 1) * step;
      body.style.transform = `translateZ(${(-apothem).toFixed(2)}px) rotateX(${rot.toFixed(5)}rad)`;
      faceRefs.current.forEach((face, index) => {
        if (!face) return;
        const facing = Math.cos(rot - index * step);
        const shade = shadeRefs.current[index];
        if (shade) shade.style.opacity = clamp01((1 - facing) * 1.15).toFixed(3);
        face.style.pointerEvents = facing > Math.cos(step / 2) ? "auto" : "none";
      });
    };

    const resize = () => {
      const w = stage.clientWidth || window.innerWidth;
      const h = stage.clientHeight || window.innerHeight;
      const portrait = h > w;
      const faceW = Math.min((portrait ? 0.94 : 0.86) * w, 0.5 * h * ASPECT);
      body.style.width = `${faceW.toFixed(1)}px`;
      let faceH = 0;
      for (const face of faceRefs.current) {
        if (!face) continue;
        face.style.height = "";
        faceH = Math.max(faceH, face.offsetHeight);
      }
      apothem = faceH / (2 * Math.tan(step / 2));
      body.style.height = `${faceH}px`;
      faceRefs.current.forEach((face, index) => {
        if (!face) return;
        face.style.height = `${faceH}px`;
        face.style.transform = `rotateX(${(-index * step).toFixed(5)}rad) translateZ(${apothem.toFixed(2)}px)`;
      });
      stage.style.perspective = `${Math.round(Math.max(h * 1.6, faceH * 3))}px`;
      run = Math.max(1, (n - 1) * faceH * PACE);
      stickyTop = parseFloat(getComputedStyle(stage).top) || 0;
      track.style.height = `${Math.round(run + h)}px`;
      update();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(stage);
    window.addEventListener("scroll", update, { passive: true });
    resize();
    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("scroll", update);
      track.style.height = "";
    };
  }, [items]);

  return (
    <section aria-label={ariaLabel} className={`relative w-full bg-background text-foreground ${className}`}>
      <div className="mx-auto flex w-full max-w-[90rem] flex-col items-start gap-5 px-5 pt-[18vw] pb-[6vw] lg:flex-row lg:items-end lg:justify-between lg:px-[4vw] lg:pt-[10vw] lg:pb-[2vw]">
        <h2 className="max-w-[14ch] text-[clamp(3rem,7vw,7rem)] leading-[1.02] text-balance">{title}</h2>
        {linkText ? (
          <a href={linkHref} className="cursor-pointer rounded-[var(--radius-button)] border border-foreground/25 px-5 py-2 text-[0.9375rem] transition-colors duration-300 hover:bg-foreground hover:text-background">
            {linkText}
          </a>
        ) : null}
      </div>
      <div ref={trackRef} className="relative h-[300vh] w-full">
        <div ref={stageRef} className="sticky top-0 flex h-svh w-full items-center justify-center overflow-hidden [contain:paint] [perspective-origin:50%_50%] portrait:top-[22svh] portrait:h-[56svh]">
          <div ref={bodyRef} className="relative shrink-0 [transform-style:preserve-3d]">
            {items.map((item, index) => {
              const content = (
                <>
                  <div className="relative aspect-video w-full overflow-hidden bg-card [isolation:isolate]">
                    {item.videoSrc && !reduce ? (
                      <video
                        data-media
                        src={item.videoSrc}
                        poster={item.imageSrc}
                        autoPlay
                        muted
                        loop
                        playsInline
                        preload="metadata"
                        aria-label={item.imageAlt || item.title}
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
                      />
                    ) : (
                      <img
                        data-media
                        src={item.imageSrc}
                        alt={item.imageAlt || item.title}
                        decoding="async"
                        loading={index < 2 ? "eager" : "lazy"}
                        draggable={false}
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 ease-[cubic-bezier(0.2,0.8,0.2,1)]"
                      />
                    )}
                  </div>
                  <div className="flex flex-col gap-1 px-4 py-3 lg:flex-row lg:items-baseline lg:justify-between lg:gap-6 lg:px-6 lg:py-5">
                    <h3 className="text-[1.125rem] leading-[1.2] tracking-[-0.01em] text-balance lg:text-[1.625rem]">{item.title}</h3>
                    {item.meta ? <p className="text-[0.875rem] leading-[1.4] text-foreground/60 lg:text-[1rem]">{item.meta}</p> : null}
                  </div>
                </>
              );
              return (
                <div
                  key={`${item.title}-${index}`}
                  ref={(el) => {
                    faceRefs.current[index] = el;
                  }}
                  className="absolute inset-x-0 top-0 [backface-visibility:hidden] [perspective:1600px]"
                >
                  <div className="h-full bg-card">
                    {item.href ? (
                      <a href={item.href} className="block h-full cursor-pointer">
                        {content}
                      </a>
                    ) : (
                      content
                    )}
                  </div>
                  <div
                    ref={(el) => {
                      shadeRefs.current[index] = el;
                    }}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-black opacity-0"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default TiltPathProjects;
