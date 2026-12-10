"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CustomEase } from "gsap/CustomEase";
import { useGSAP } from "@gsap/react";
import BlurReveal from "@/components/kit/BlurReveal";
import { EASE_OUT } from "@/components/kit/SplitReveal";
import { introSignal } from "@/components/kit/introSignal";

gsap.registerPlugin(ScrollTrigger, CustomEase, useGSAP);
const EASE = CustomEase.create("aviation-ease", "0.25,0.1,0.25,1");

type Link = { text: string; href: string };

type NavbarRisingLogoProps = {
  brand?: string;
  links?: Link[];
  sideLinks?: Link[];
  button?: Link;
  className?: string;
};

const fit = (min: number, vw: number, max: number) => () => `${Math.min(max, Math.max(min, (innerWidth * vw) / 100))}px`;

export default function NavbarRisingLogo({
  brand = "Altavento",
  links = [
    { text: "About", href: "#about" },
    { text: "Our Fleet", href: "#fleet" },
    { text: "The Cabin", href: "#cabin" },
    { text: "Global", href: "#global" },
  ],
  sideLinks = [
    { text: "Savannah, GA", href: "#contact" },
    { text: "Contact us", href: "#contact" },
  ],
  button = { text: "Book Your Flight", href: "#contact" },
  className = "",
}: NavbarRisingLogoProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLAnchorElement>(null);
  const [shown, setShown] = useState(false);
  const [settled, setSettled] = useState(false);

  useEffect(() => {
    if (!introSignal.isClaimed()) {
      setShown(true);
      return;
    }
    return introSignal.onReveal(() => setShown(true));
  }, []);

  useEffect(() => {
    if (!shown) return;
    const t = window.setTimeout(() => setSettled(true), 1800);
    return () => window.clearTimeout(t);
  }, [shown]);

  useGSAP(
    () => {
      const root = rootRef.current;
      const header = headerRef.current;
      const logo = logoRef.current;
      if (!root || !header || !logo) return;
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      let active = 0;
      document.querySelectorAll<HTMLElement>('[data-nav-tone="light"]').forEach((sec) => {
        ScrollTrigger.create({
          trigger: sec,
          start: "top -9vh",
          end: "bottom 40px",
          onToggle: (self) => {
            active += self.isActive ? 1 : -1;
            if (active > 0) root.dataset.tone = "light";
            else delete root.dataset.tone;
          },
        });
      });

      if (reduce) {
        header.style.setProperty("--nav-gutter", fit(20, 8.33, 160)());
        return;
      }

      gsap.fromTo(
        header,
        { "--nav-gutter": fit(20, 2.5, 36) },
        {
          "--nav-gutter": fit(20, 8.33, 160),
          ease: "power2.inOut",
          scrollTrigger: { start: 0, end: () => innerHeight * 0.6, scrub: true, invalidateOnRefresh: true },
        },
      );

      const anchor = document.querySelector<HTMLElement>("[data-logo-anchor]");
      const trigger = anchor?.closest<HTMLElement>("[data-section]");
      if (!anchor || !trigger) return;
      const startY = () => {
        const winY = anchor.offsetTop + anchor.offsetHeight / 2;
        const box = logo.getBoundingClientRect();
        return winY - (box.top - (gsap.getProperty(logo, "y") as number) + box.height / 2);
      };
      gsap.fromTo(
        logo,
        { y: startY, scale: 1.25 },
        { y: 0, scale: 1, ease: EASE, scrollTrigger: { trigger, start: "top top", end: "bottom bottom", scrub: true, invalidateOnRefresh: true } },
      );
    },
    { scope: rootRef },
  );

  const cta = (
    <>
      <a href={button.href} className="btn-primary">
        {button.text}
      </a>
      <a href={button.href} aria-label={button.text} className="btn-primary w-10 px-0">
        <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true">
          <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5z" fill="currentColor" />
        </svg>
      </a>
    </>
  );

  return (
    <div ref={rootRef} className={`group/nav ${className}`}>
      <header
        ref={headerRef}
        style={{ left: "calc(var(--nav-gutter, var(--gutter-tight)) - 14px)", right: "calc(var(--nav-gutter, var(--gutter-tight)) - 14px)" }}
        className="fixed top-3 z-[100] text-deep-foreground transition-colors duration-500 group-data-[tone=light]/nav:text-foreground"
      >
        <BlurReveal y={0} blurAmount={36} duration={1} ease={EASE_OUT} delay={0.7} show={shown} className="grid h-[50px] grid-cols-[1fr_auto_1fr] items-center px-[14px]">
          <nav aria-label="Primary" className="invisible flex gap-1 min-[420px]:visible">
            {links.map((link, i) => (
              <a
                key={link.text}
                href={link.href}
                className={`rounded-full px-[10px] py-[6px] text-[length:var(--text-small)] tracking-[0.2em] uppercase transition-[background-color] duration-300 hover:bg-deep-foreground/12 md:tracking-[0.22em] ${i === 0 ? "-ml-[10px]" : "hidden lg:block"}`}
              >
                {link.text}
              </a>
            ))}
          </nav>
          <div>
            <a ref={logoRef} href="#hero" aria-label={brand} className="block text-[length:var(--text-logo)] font-light tracking-[var(--logo-tracking)] whitespace-nowrap uppercase will-change-transform">
              {brand}
            </a>
          </div>
          <div className="flex justify-end gap-1">
            {sideLinks.map((link, i) => (
              <a
                key={link.text}
                href={link.href}
                className={`rounded-full px-[10px] py-[6px] text-[length:var(--text-small)] tracking-[0.2em] whitespace-nowrap uppercase transition-[background-color] duration-300 hover:bg-deep-foreground/12 md:tracking-[0.22em] ${i === sideLinks.length - 1 ? "-mr-[10px]" : "hidden lg:block"}`}
              >
                {link.text}
              </a>
            ))}
          </div>
        </BlurReveal>
      </header>
      {settled ? (
        <div className="fixed bottom-[18px] left-1/2 z-[100] flex -translate-x-1/2 gap-[6px]">{cta}</div>
      ) : (
        <BlurReveal y={0} blurAmount={36} duration={1} ease={EASE_OUT} delay={0.7} show={shown} className="fixed bottom-[18px] left-1/2 z-[100] flex -translate-x-1/2 gap-[6px]">
          {cta}
        </BlurReveal>
      )}
    </div>
  );
}
