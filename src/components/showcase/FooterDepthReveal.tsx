"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(ScrollTrigger);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type FooterLink = { label: string; href: string };

type FooterDepthRevealProps = {
  children: ReactNode;
  heading: string;
  buttonLabel: string;
  buttonHref?: string;
  links: FooterLink[];
  secondaryLinks?: FooterLink[];
  closingWords: string[];
  closingImage: string;
  closingHref?: string;
  closingLabel?: string;
  ariaLabel?: string;
  className?: string;
};

const FooterDepthReveal = ({
  children,
  heading,
  buttonLabel,
  buttonHref = "#",
  links,
  secondaryLinks = [],
  closingWords,
  closingImage,
  closingHref = "#",
  closingLabel,
  ariaLabel = "Footer",
  className,
}: FooterDepthRevealProps) => {
  const pageRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const marqueeRef = useRef<HTMLAnchorElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const page = pageRef.current;
    const footer = footerRef.current;
    const frame = frameRef.current;
    const marquee = marqueeRef.current;
    const track = trackRef.current;
    const copy = track?.querySelector<HTMLElement>("[data-marquee-copy]");
    if (!page || !footer || !frame || !marquee || !track || !copy) return;

    const words = gsap.utils.toArray<HTMLElement>("[data-marquee-word]", marquee);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      gsap.set(words, { yPercent: 0 });
      return;
    }

    const bands = gsap.utils.toArray<HTMLElement>("[data-depth]", footer);
    const wordsPerCopy = copy.querySelectorAll("[data-marquee-word]").length;
    const listeners = new AbortController();
    let cancelled = false;

    const range = () => Math.min(footer.offsetHeight, window.innerHeight * 0.9);
    const inset = () => {
      const gutter = parseFloat(getComputedStyle(frame).paddingLeft);
      return (page.offsetWidth - gutter * 2) / page.offsetWidth;
    };

    let exit: gsap.core.Timeline;
    const effects = gsap.context(() => {
      exit = gsap
        .timeline({
          defaults: { ease: "none" },
          scrollTrigger: {
            trigger: footer,
            start: "top bottom",
            end: () => `+=${range()}`,
            scrub: true,
            invalidateOnRefresh: true,
          },
        })
        .fromTo(
          page,
          { scale: 1, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 },
          { scale: inset, borderBottomLeftRadius: 32, borderBottomRightRadius: 32 },
          0,
        )
        .fromTo(bands, { y: (_i, band: HTMLElement) => -footer.offsetHeight * 0.3 * Number(band.dataset.depth) }, { y: 0 }, 0);

      gsap.set(words, { yPercent: 110 });
      ScrollTrigger.create({
        trigger: footer,
        start: () => `top bottom-=${Math.round(range() * 0.3)}`,
        onEnter: () =>
          gsap.to(words, {
            yPercent: 0,
            duration: 1.3,
            ease: "power3.out",
            delay: (index: number) => (index % wordsPerCopy) * 0.06,
            overwrite: true,
          }),
        onLeaveBack: () => gsap.to(words, { yPercent: 110, duration: 0.6, ease: "power3.in", overwrite: true }),
      });
    });

    const place = gsap.quickSetter(track, "x", "px");
    let width = copy.offsetWidth;
    let x = 0;
    let push = 0;
    let pace = 1;
    let calm = 1;

    const drift = (_time: number, delta: number) => {
      if (!width) return;
      const seconds = Math.min(delta, 100) / 1000;
      const ease = 1 - Math.exp(-seconds * 5);
      const scroll = gsap.utils.clamp(-3000, 3000, exit.scrollTrigger?.getVelocity() ?? 0);
      push += (scroll * 0.4 - push) * ease;
      pace += (calm - pace) * ease;
      x = gsap.utils.wrap(-width, 0, x - ((width / 20) * pace + push) * seconds);
      place(x);
    };
    gsap.ticker.add(drift);

    marquee.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType === "mouse") calm = 0.15;
      },
      { signal: listeners.signal },
    );
    marquee.addEventListener(
      "pointerleave",
      () => {
        calm = 1;
      },
      { signal: listeners.signal },
    );

    const observer = new ResizeObserver(() => {
      width = copy.offsetWidth;
    });
    observer.observe(copy);

    document.fonts.ready.then(() => {
      if (!cancelled) ScrollTrigger.refresh();
    });

    return () => {
      cancelled = true;
      gsap.ticker.remove(drift);
      listeners.abort();
      observer.disconnect();
      effects.revert();
      gsap.set(track, { clearProps: "transform" });
    };
  }, []);

  return (
    <div className={cn("relative bg-card", className)}>
      <div ref={pageRef} className="relative z-[2] origin-[50%_100%] overflow-clip bg-background will-change-transform">
        {children}
      </div>
      <footer
        ref={footerRef}
        aria-label={ariaLabel}
        className="relative z-[1] overflow-hidden bg-card text-card-foreground [--content-width:90rem] [--gutter:1.25rem] min-[600px]:[--gutter:2rem] min-[880px]:[--gutter:3.5rem]"
      >
        <div
          ref={frameRef}
          className="mx-auto max-w-[calc(var(--content-width)+var(--gutter)*2)] px-[var(--gutter)] pb-[6rem] pt-[3.5rem] min-[600px]:pb-[10rem] min-[600px]:pt-[4.5rem] min-[880px]:pb-[14rem]"
        >
          <div data-depth="1" className="grid grid-cols-12 items-start gap-x-4 gap-y-16 min-[880px]:gap-y-10">
            <div className="col-span-12 flex flex-col items-start gap-7 min-[880px]:col-[1/8]">
              <h2 className="m-0 max-w-[16em] text-balance text-[clamp(1.25rem,2.4vw,1.75rem)] leading-[1.1]">{heading}</h2>
              <a
                href={buttonHref}
                className="group relative inline-flex h-[3.25rem] flex-none items-stretch text-[1.0625rem] leading-[1.35] text-background no-underline transition-[scale] duration-[250ms] ease-[cubic-bezier(0.55,0.085,0.68,0.53)] before:absolute before:-inset-5 before:content-[''] active:scale-[0.98] [--arrow-width:3.875rem]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-0 left-0 top-0 w-[calc(100%-var(--arrow-width))] rounded-[3.75rem] bg-foreground transition-[width] duration-[330ms] ease-[cubic-bezier(0.86,0,0.07,1)] group-hover:w-full"
                />
                <p className="relative left-0 m-0 flex items-center whitespace-nowrap px-6 transition-[left] duration-[440ms] ease-[cubic-bezier(0.68,-0.54,0.27,1.54)] group-hover:left-1">
                  {buttonLabel}
                </p>
                <div
                  aria-hidden="true"
                  className="relative z-[1] flex w-[var(--arrow-width)] flex-none overflow-hidden rounded-[3rem] bg-accent text-accent-foreground transition-[margin,border-radius] duration-[440ms] ease-[cubic-bezier(0.68,-0.54,0.27,1.54)] group-hover:rounded-[3.75rem] group-hover:[margin:0.25rem_0.25rem_0.25rem_-0.25rem]"
                >
                  <div className="relative grid w-full place-items-center transition-[translate] duration-[660ms] ease-[cubic-bezier(0.77,0,0.175,1)] group-hover:translate-x-[calc(100%+12px)]">
                    <svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <path d="M1 7h11.5M7.5 2l5 5-5 5" />
                    </svg>
                  </div>
                  <div className="absolute right-[calc(100%+12px)] top-0 grid h-full w-full place-items-center transition-[translate] duration-[660ms] ease-[cubic-bezier(0.77,0,0.175,1)] group-hover:translate-x-[calc(100%+12px)]">
                    <svg viewBox="0 0 14 14" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <path d="M1 7h11.5M7.5 2l5 5-5 5" />
                    </svg>
                  </div>
                </div>
              </a>
            </div>
            <nav
              aria-label="Footer links"
              className="col-span-12 grid grid-cols-2 gap-x-4 [--link-gap:0.75rem] [--link-size:clamp(1.5rem,1vw+1.1rem,1.75rem)] [--small-link-size:clamp(1rem,0.6vw+0.75rem,1.25rem)] min-[880px]:col-[8/13] min-[880px]:grid-cols-[5fr_3fr] min-[1200px]:col-[9/13]"
            >
              <ul className="m-0 my-[calc(var(--link-gap)/-2)] list-none justify-self-start p-0 [&:has(a:hover)_a:not(:hover)_p]:opacity-40">
                {links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="group/link relative block py-[calc(var(--link-gap)/2)] text-[length:var(--link-size)] leading-[1.15] text-inherit no-underline outline-none before:absolute before:left-0 before:top-1/2 before:h-[2px] before:w-[calc(var(--link-size)*0.45)] before:origin-left before:-translate-y-1/2 before:scale-x-0 before:bg-current before:content-[''] before:[transition:scale_500ms_cubic-bezier(0.19,1,0.22,1)] hover:before:scale-x-100 focus-visible:before:scale-x-100"
                    >
                      <p className="m-0 inline-block rounded-[2px] [transition:translate_500ms_cubic-bezier(0.19,1,0.22,1),opacity_200ms_ease] group-hover/link:translate-x-[calc(var(--link-size)*0.7)] group-focus-visible/link:translate-x-[calc(var(--link-size)*0.7)] group-focus-visible/link:outline group-focus-visible/link:outline-1 group-focus-visible/link:outline-offset-4">
                        {link.label}
                      </p>
                    </a>
                  </li>
                ))}
              </ul>
              <ul className="m-0 my-[calc(var(--link-gap)/-2)] list-none justify-self-start p-0 [&:has(a:hover)_a:not(:hover)_p]:opacity-40">
                {secondaryLinks.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      className="group/link relative block py-[calc(var(--link-gap)/2)] text-[length:var(--link-size)] leading-[1.15] text-inherit no-underline outline-none before:absolute before:left-0 before:top-[calc(50%+(var(--link-size)-var(--small-link-size))*0.36)] before:h-px before:w-[calc(var(--link-size)*0.45)] before:origin-left before:-translate-y-1/2 before:scale-x-0 before:bg-current before:content-[''] before:[transition:scale_500ms_cubic-bezier(0.19,1,0.22,1)] hover:before:scale-x-100 focus-visible:before:scale-x-100"
                    >
                      <p className="m-0 inline-block rounded-[2px] text-[length:var(--small-link-size)] leading-none [transition:translate_500ms_cubic-bezier(0.19,1,0.22,1),opacity_200ms_ease] group-hover/link:translate-x-[calc(var(--link-size)*0.7)] group-focus-visible/link:translate-x-[calc(var(--link-size)*0.7)] group-focus-visible/link:outline group-focus-visible/link:outline-1 group-focus-visible/link:outline-offset-4">
                        {link.label}
                      </p>
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </div>
        <div data-depth="0.45" className="pb-4 min-[600px]:pb-6 min-[880px]:pb-10">
          <a
            ref={marqueeRef}
            href={closingHref}
            aria-label={closingLabel ?? closingWords.join(" ")}
            draggable={false}
            className="font-heading relative block select-none overflow-hidden whitespace-nowrap pt-[0.06em] text-[clamp(4.875rem,13vw,11rem)] uppercase leading-[0.9] text-inherit no-underline"
          >
            <div ref={trackRef} aria-hidden="true" className="flex w-max will-change-transform">
              {Array.from({ length: 4 }, (_, copyIndex) => (
                <div key={copyIndex} data-marquee-copy className="flex flex-none items-center gap-[0.24em] pr-[0.24em]">
                  {closingWords.map((word) => (
                    <div key={word} className="-mx-[0.06em] -my-[0.15em] block overflow-hidden">
                      <p data-marquee-word className="m-0 block px-[0.06em] py-[0.15em] will-change-transform">
                        {word}
                      </p>
                    </div>
                  ))}
                  <div className="-mx-[0.06em] -my-[0.15em] block overflow-hidden">
                    <div data-marquee-word className="block px-[0.06em] py-[0.15em] will-change-transform">
                      <img
                        src={closingImage}
                        alt=""
                        width={800}
                        height={500}
                        loading="eager"
                        draggable={false}
                        className="inline-block aspect-[16/10] h-[0.72em] w-auto max-w-none rounded-[0.08em] object-cover align-baseline supports-[height:1cap]:h-[1cap]"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </a>
        </div>
      </footer>
    </div>
  );
};

export default FooterDepthReveal;
