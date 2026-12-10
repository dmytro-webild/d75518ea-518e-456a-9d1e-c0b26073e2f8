"use client";

import { useRef } from "react";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { useGSAP } from "@gsap/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

gsap.registerPlugin(SplitText);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Action = { text: string; href: string };

export type StagedOpenHeroProps = {
  tag?: string;
  title: string;
  labels: [string, string, string];
  description: string;
  primaryButton: Action;
  secondaryButton?: Action;
  image: { src: string; alt: string };
  ariaLabel?: string;
  className?: string;
};

const WORD_IN = { y: 0, opacity: 1, duration: 0.5, ease: "power1.inOut", stagger: 0.02 };
const WORD_OUT = { y: 10, opacity: 0 };
const FADE_IN = { y: 0, autoAlpha: 1, duration: 0.6, ease: "power2.out" };

const StagedOpenHero = ({
  tag,
  title,
  labels,
  description,
  primaryButton,
  secondaryButton,
  image,
  ariaLabel = "Hero",
  className,
}: StagedOpenHeroProps) => {
  const ref = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        gsap.set(root.querySelectorAll("[data-label]"), { autoAlpha: 0 });
        return;
      }

      const splits = Array.from(root.querySelectorAll<HTMLElement>("[data-split]")).map((el) => SplitText.create(el, { type: "words" }));
      const words = (key: string) =>
        splits.filter((s) => (s.elements[0] as HTMLElement).dataset.split === key).flatMap((s) => s.words);

      const photo = root.querySelector("[data-photo]");
      const portrait = window.innerWidth < window.innerHeight;
      gsap.set(splits.flatMap((s) => s.words), WORD_OUT);
      gsap.set(root.querySelectorAll("[data-fade]"), { autoAlpha: 0, y: 12 });
      gsap.set(root.querySelector("[data-backdrop]"), { autoAlpha: 0 });
      const mid = portrait ? "inset(25% 13% 25% 13%)" : "inset(25% 40% 25% 40%)";
      gsap.set(photo, { clipPath: "inset(50% 50% 50% 50%)", scale: 1.1 });

      const tl = gsap
        .timeline({ delay: 0.3, paused: true })
        .addLabel("pre")
        .fromTo(photo, { clipPath: "inset(50% 50% 50% 50%)" }, { clipPath: mid, duration: 2, ease: "power3.inOut" }, "pre")
        .addLabel("start")
        .to(words("label"), WORD_IN, "start")
        .fromTo(photo, { clipPath: mid, scale: 1.1 }, { clipPath: "inset(0% 0% 0% 0%)", scale: 1, duration: 2, ease: "power3.inOut", immediateRender: false }, "start+=0.4")
        .to(words("label"), { ...WORD_OUT, duration: 0.5, ease: "power1.inOut", stagger: 0.02 }, "start+=1.5")
        .to(root.querySelector("[data-backdrop]"), { autoAlpha: 1, duration: 0.8 }, "start+=1.6")
        .to(root.querySelector("[data-fade='tag']"), FADE_IN, "start+=1.9")
        .to(words("title"), { ...WORD_IN, stagger: 0.04 }, "start+=2")
        .to(words("copy"), { ...WORD_IN, stagger: 0.01 }, "start+=2.4")
        .to(root.querySelector("[data-fade='buttons']"), FADE_IN, "start+=2.6");

      const io = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) return;
          io.disconnect();
          tl.play();
        },
        { threshold: 0.5 },
      );
      io.observe(root);

      return () => {
        io.disconnect();
        splits.forEach((s) => s.revert());
      };
    },
    { scope: ref },
  );

  return (
    <section ref={ref} aria-label={ariaLabel} className={cn("relative h-svh min-h-[34rem] w-full overflow-hidden bg-background text-foreground", className)}>
      <div className="absolute inset-0">
        <img data-photo src={image.src} alt={image.alt} className="absolute inset-0 h-full w-full object-cover will-change-[clip-path,transform]" />
      </div>
      <div aria-hidden="true" className="absolute inset-0 bg-black/50" />

      <div aria-hidden="true" className="pointer-events-none absolute inset-0 mx-auto flex w-[90vw] items-center justify-between text-[3vw] text-white lg:w-[96.4vw] lg:text-[0.95rem]">
        {labels.map((label) => (
          <p key={label} data-label data-split="label" className="leading-none">{label}</p>
        ))}
      </div>

      <div data-backdrop aria-hidden="true" className="absolute bottom-0 left-0 z-10 h-[max(90vw,90svh)] w-[max(180vw,170svh)] -translate-x-1/2 translate-y-1/2 bg-black/35 backdrop-blur-md mask-[radial-gradient(closest-side,black_45%,transparent)]" />

      <div className="relative z-10 flex h-full flex-col justify-end pb-10 text-white lg:pb-16">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-col items-start gap-3 lg:max-w-65/100">
            {tag ? (
              <p data-fade="tag" className="mb-1 flex items-center gap-2 text-sm uppercase text-white">
                <span aria-hidden="true" className="relative flex size-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-accent opacity-70" />
                  <span className="relative size-2 rounded-full bg-accent" />
                </span>
                {tag}
              </p>
            ) : null}
            <h1 data-split="title" className="text-balance text-4xl font-semibold leading-[1.15] text-white lg:max-w-8/10 lg:text-6xl 2xl:text-7xl">
              {title}
            </h1>
            <p data-split="copy" className="text-balance text-base leading-snug text-white/85 lg:max-w-8/10 lg:text-lg 2xl:text-xl">{description}</p>
            <div data-fade="buttons" className="mt-2 flex flex-wrap gap-3 lg:mt-3">
              <a href={primaryButton.href} className="btn-primary flex h-10 cursor-pointer items-center justify-center rounded-lg bg-primary px-6 text-sm text-primary-foreground">
                {primaryButton.text}
              </a>
              {secondaryButton ? (
                <a href={secondaryButton.href} className="btn-secondary flex h-10 cursor-pointer items-center justify-center rounded-lg bg-white/10! px-6 text-sm text-white backdrop-blur-sm">
                  {secondaryButton.text}
                </a>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default StagedOpenHero;
