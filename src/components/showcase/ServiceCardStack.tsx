"use client";

import { useRef, type CSSProperties } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type ServiceItem = {
  title: string;
  description: string;
  tags?: string[];
  imageSrc?: string;
  imageAlt?: string;
};

export type ServiceCardStackProps = {
  items: ServiceItem[];
  title?: string;
  imageSrc?: string;
  ariaLabel?: string;
  className?: string;
};

const TONES = ["bg-card text-card-foreground", "bg-primary text-primary-foreground"];

const ServiceCardStack = ({ items, title = "Our services", imageSrc, ariaLabel, className }: ServiceCardStackProps) => {
  const ref = useRef<HTMLElement>(null);
  const total = items.length;
  const photos = items.map((item) => item.imageSrc ?? imageSrc).filter((src, i, all): src is string => !!src && all.indexOf(src) === i);
  const photoKey = photos.join("|");

  useGSAP(
    () => {
      const section = ref.current;
      const track = section?.querySelector<HTMLElement>("[data-track]");
      if (!section || !track) return;
      const mm = gsap.matchMedia();
      mm.add({ wide: "(min-width: 880px)", reduce: "(prefers-reduced-motion: reduce)" }, (ctx) => {
        const { wide, reduce } = ctx.conditions ?? {};
        if (!wide || total < 2) return;
        const cards = gsap.utils.toArray<HTMLElement>("[data-card]", section);
        const layers = gsap.utils.toArray<HTMLElement>("[data-photo]", section);
        const photoOf = (i: number) => layers[photos.indexOf(items[i].imageSrc ?? imageSrc ?? "")];
        const scroll = { trigger: track, start: "top top", end: "bottom bottom", scrub: true };

        gsap.set(cards.slice(1), reduce ? { autoAlpha: 0 } : { yPercent: 115 });
        gsap.set(layers.slice(1), { autoAlpha: 0 });
        gsap.fromTo("[data-fill]", { scaleX: 0.1 }, { scaleX: 1, ease: "none", scrollTrigger: scroll });

        const tl = gsap.timeline({ defaults: { duration: 0.5, ease: "power1.out" }, scrollTrigger: scroll });
        for (let i = 1; i < total; i++) {
          const at = (i - 1) * 0.5;
          if (reduce) tl.to(cards[i], { autoAlpha: 1, duration: 0.2 }, at + 0.15);
          else tl.to(cards[i - 1], { scale: 0.8 }, at).to(cards[i], { yPercent: 0, ease: "none" }, at);
          const next = photoOf(i);
          if (next && next !== photoOf(i - 1)) tl.to(next, { autoAlpha: 1, duration: 0.3, ease: "power1.inOut" }, at + 0.1);
        }
      });
      return () => mm.revert();
    },
    { scope: ref, dependencies: [total, photoKey] },
  );

  if (!total) return null;

  return (
    <section ref={ref} aria-label={ariaLabel ?? title} style={{ "--count": total } as CSSProperties} className={cn("relative w-full px-[1rem] lg:px-[2rem]", className)}>
      <div data-track className="relative lg:h-[calc((var(--count)-1)*80svh+100svh)]">
        <div className="py-[4rem] lg:sticky lg:top-0 lg:flex lg:h-svh lg:items-center lg:justify-center lg:py-0">
          <div className="mx-auto grid w-full max-w-[30rem] gap-[0.5rem] [--size:min(calc((100vw-4.5rem)/2),calc(100svh-7rem),44rem)] lg:w-auto lg:max-w-none lg:grid-cols-[var(--size)_var(--size)]">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[1rem] bg-muted text-white lg:aspect-auto lg:size-(--size)">
              {photos.map((src) => (
                <img key={src} data-photo src={src} alt="" aria-hidden="true" draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
              ))}
              <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black/60" />
              <div aria-hidden="true" className="absolute inset-x-[2.75rem] bottom-[2.75rem] hidden h-[2px] bg-white/25 lg:block">
                <div data-fill className="absolute inset-0 origin-left scale-x-[0.1] bg-white" />
              </div>
            </div>
            <div className="relative flex flex-col gap-[0.75rem] lg:block lg:size-(--size)">
              {items.map((item, i) => (
                <article
                  key={i}
                  data-card
                  style={{ "--i": i } as CSSProperties}
                  className={cn("sticky top-[calc(5rem+var(--i)*0.75rem)] flex aspect-square w-full flex-col rounded-[1rem] p-[1.5rem] will-change-transform lg:absolute lg:inset-0 lg:top-0 lg:aspect-auto lg:p-[2.75rem]", TONES[i % 2])}
                >
                  <div className="flex flex-1 flex-col justify-center gap-[1rem]">
                    <h3 className="text-balance text-[clamp(1.75rem,3.2vw,3.5rem)] leading-[1.05] [overflow-wrap:anywhere]">{item.title}</h3>
                    <p className="max-w-[28em] text-balance text-[clamp(0.95rem,1.1vw,1.15rem)] leading-[1.45] opacity-80">{item.description}</p>
                    {item.tags?.length ? (
                      <div className="flex flex-wrap gap-[0.5rem]">
                        {item.tags.map((tag) => (
                          <p key={tag} className="rounded-full border border-current/25 px-[0.8rem] py-[0.35rem] text-[0.8rem] leading-none opacity-80">
                            {tag}
                          </p>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ServiceCardStack;
