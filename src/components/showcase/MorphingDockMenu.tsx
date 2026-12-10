"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import useMenuDialog from "@/components/kit/useMenuDialog";

gsap.registerPlugin(CustomEase);

type MorphingDockMenuProps = {
  pages: { label: string; href: string }[];
  socials?: { label: string; href: string }[];
  homeHref?: string;
  openLabel?: string;
  closeLabel?: string;
  className?: string;
  ariaLabel?: string;
};

const PANEL_OPEN_STOPS: [number, number][] = [
  [0, 0],
  [0.0105, 0.005],
  [0.021, 0.02],
  [0.047, 0.081],
  [0.157, 0.467],
  [0.189, 0.563],
  [0.221, 0.645],
  [0.253, 0.717],
  [0.285, 0.778],
  [0.32, 0.829],
  [0.358, 0.872],
  [0.401, 0.909],
  [0.449, 0.938],
  [0.503, 0.961],
  [0.565, 0.977],
  [0.636, 0.987],
  [0.723, 0.994],
  [1, 1],
];

const panelOpenEase = (progress: number) => {
  const p = Math.min(Math.max(progress, 0), 1);
  for (let i = 1; i < PANEL_OPEN_STOPS.length; i += 1) {
    const [endP, endV] = PANEL_OPEN_STOPS[i];
    if (p > endP) continue;
    const [startP, startV] = PANEL_OPEN_STOPS[i - 1];
    return startV + ((endV - startV) * (p - startP)) / (endP - startP);
  }
  return 1;
};

const MorphingDockMenu = ({ pages, socials = [], homeHref = "#", openLabel = "Menu", closeLabel = "Close", className = "", ariaLabel = "Primary navigation" }: MorphingDockMenuProps) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const logoRef = useRef<HTMLAnchorElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const ctrlRef = useRef<{ open: () => void; close: () => void; toggle: () => void }>({ open: () => {}, close: () => {}, toggle: () => {} });

  useMenuDialog(open, dockRef, () => ctrlRef.current.close(), false);

  useEffect(() => {
    const root = rootRef.current;
    const dock = dockRef.current;
    const panel = panelRef.current;
    const surface = surfaceRef.current;
    const content = contentRef.current;
    const divider = dividerRef.current;
    const track = trackRef.current;
    const logo = logoRef.current;
    const toggle = toggleRef.current;
    if (!root || !dock || !panel || !surface || !content || !divider || !track || !logo || !toggle) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const pageLinks = gsap.utils.toArray<HTMLElement>("[data-page-word]", root);
    const socialLinks = gsap.utils.toArray<HTMLElement>("[data-social-word]", root);
    const allLinks = [...pageLinks, ...socialLinks];
    const animated = [dock, surface, content, ...allLinks, divider, track, logo, toggle];
    const dockEase = CustomEase.create("morphing-dock-ease", "0.2,0,0,1");
    const panelCloseEase = CustomEase.create("morphing-dock-close", "0.645,0.045,0.355,1");
    const contentFadeEase = CustomEase.create("morphing-dock-content", "0.25,0.46,0.45,0.94");
    const linkEase = CustomEase.create("morphing-dock-link", "0.19,1,0.22,1");
    const controlInset = 12;
    const controlRise = 12;
    let activeTimeline: gsap.core.Timeline | null = null;
    let resizeFrame = 0;
    let isOpen = false;

    const getGeometry = () => {
      const styles = getComputedStyle(root);
      const read = (property: string) => Number.parseFloat(styles.getPropertyValue(property)) || 0;
      const available = window.innerWidth - read("--dock-gutter");
      return {
        closedWidth: Math.min(read("--closed-width"), available),
        openWidth: Math.min(read("--open-width"), available),
        barHeight: read("--bar-height"),
        panelHeight: panel.getBoundingClientRect().height,
      };
    };

    const setClosedVisuals = () => {
      const g = getGeometry();
      gsap.set(dock, { width: g.closedWidth });
      gsap.set(surface, { height: g.barHeight });
      gsap.set(content, { autoAlpha: 0 });
      gsap.set(allLinks, { yPercent: 105 });
      gsap.set(divider, { scaleX: 0, transformOrigin: "left center" });
      gsap.set(track, { y: 0 });
      gsap.set([logo, toggle], { x: 0, y: 0 });
    };

    const setOpenVisuals = () => {
      const g = getGeometry();
      gsap.set(dock, { width: g.openWidth });
      gsap.set(surface, { height: g.panelHeight });
      gsap.set(content, { autoAlpha: 1 });
      gsap.set(allLinks, { yPercent: 0 });
      gsap.set(divider, { scaleX: 1, transformOrigin: "left center" });
      gsap.set(track, { y: "-1em" });
      gsap.set(logo, { x: controlInset, y: -controlRise });
      gsap.set(toggle, { x: -controlInset, y: -controlRise });
    };

    const createOpeningAnimation = () => {
      const g = getGeometry();
      activeTimeline?.kill();
      const timeline = gsap.timeline({ paused: true, defaults: { overwrite: "auto" } });
      timeline.addLabel("open", 0);
      timeline.addLabel("expand", 0.12);
      timeline.to(dock, { width: g.openWidth, duration: 0.65, ease: dockEase }, "open");
      timeline.to(surface, { height: g.panelHeight, duration: 0.65, ease: panelOpenEase }, "expand");
      timeline.set(content, { autoAlpha: 1 }, "expand");
      timeline.to(track, { y: "-1em", duration: 0.6, ease: linkEase }, "expand");
      timeline.to([logo, toggle], { x: (index: number) => (index === 0 ? controlInset : -controlInset), y: -controlRise, duration: 0.65, ease: panelOpenEase }, "expand");
      timeline.to(pageLinks, { yPercent: 0, duration: 1, ease: linkEase, stagger: 0.06 }, "expand+=0.25");
      timeline.to(socialLinks, { yPercent: 0, duration: 1, ease: linkEase, stagger: 0.06 }, "expand+=0.31");
      timeline.to(divider, { scaleX: 1, duration: 1.2, ease: panelOpenEase }, "expand+=0.31");
      if (reduce) timeline.timeScale(100);
      activeTimeline = timeline;
      return timeline;
    };

    const createClosingAnimation = () => {
      const g = getGeometry();
      activeTimeline?.kill();
      const timeline = gsap.timeline({ paused: true, defaults: { overwrite: "auto" } });
      timeline.addLabel("close", 0);
      timeline.to(content, { autoAlpha: 0, duration: 0.3, ease: contentFadeEase }, "close");
      timeline.to(dock, { width: g.closedWidth, duration: 0.52, ease: dockEase }, "close");
      timeline.to(surface, { height: g.barHeight, duration: 0.52, ease: panelCloseEase }, "close");
      timeline.to(track, { y: 0, duration: 0.6, ease: linkEase }, "close");
      timeline.to([logo, toggle], { x: 0, y: 0, duration: 0.52, ease: panelCloseEase }, "close");
      timeline.set(allLinks, { yPercent: 105 }, "close+=0.3");
      timeline.set(divider, { scaleX: 0 }, "close+=0.3");
      if (reduce) timeline.timeScale(100);
      activeTimeline = timeline;
      return timeline;
    };

    const open = () => {
      if (isOpen) return;
      isOpen = true;
      setOpen(true);
      createOpeningAnimation().play(0);
    };

    const close = () => {
      if (!isOpen) return;
      isOpen = false;
      setOpen(false);
      createClosingAnimation().play(0);
    };

    const syncVisuals = () => {
      activeTimeline?.kill();
      activeTimeline = null;
      if (isOpen) setOpenVisuals();
      else setClosedVisuals();
    };

    const onResize = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(syncVisuals);
    };

    ctrlRef.current = { open, close, toggle: () => (isOpen ? close() : open()) };
    window.addEventListener("resize", onResize);
    setClosedVisuals();

    return () => {
      window.removeEventListener("resize", onResize);
      cancelAnimationFrame(resizeFrame);
      activeTimeline?.kill();
      gsap.killTweensOf(animated);
      gsap.set(animated, { clearProps: "all" });
      ctrlRef.current = { open: () => {}, close: () => {}, toggle: () => {} };
    };
  }, []);

  return (
    <div
      ref={rootRef}
      data-open={open}
      className={`group/dock pointer-events-none fixed inset-0 z-20 text-foreground [--bar-height:54px] [--closed-width:250px] [--dock-gutter:24px] [--open-width:560px] [--panel-height:540px] [--panel-radius:28px] min-[880px]:[--closed-width:320px] min-[880px]:[--dock-gutter:32px] min-[880px]:[--open-width:500px] min-[880px]:[--panel-height:min(566px,calc(100dvh-96px))] min-[880px]:[--panel-radius:32px] ${className}`}
    >
      <button
        type="button"
        tabIndex={-1}
        aria-label="Close menu"
        onClick={() => ctrlRef.current.close()}
        className="invisible pointer-events-none fixed inset-0 z-[1] cursor-default bg-transparent group-data-[open=true]/dock:visible group-data-[open=true]/dock:pointer-events-auto"
      />

      <nav ref={dockRef} aria-label={ariaLabel} className="pointer-events-none fixed bottom-4 left-1/2 z-[2] h-[var(--bar-height)] w-[min(var(--closed-width),calc(100vw-var(--dock-gutter)))] -translate-x-1/2 will-change-[width] min-[880px]:bottom-8">
        <div ref={panelRef} id="morphing-dock-panel" aria-hidden={!open} inert={!open} className="pointer-events-none absolute inset-x-0 bottom-0 h-[var(--panel-height)] group-data-[open=true]/dock:pointer-events-auto">
          <div ref={surfaceRef} className="absolute inset-x-0 bottom-0 h-[var(--bar-height)] overflow-hidden rounded-[var(--panel-radius)] bg-background/90 text-foreground backdrop-blur-[1.125rem] will-change-[height]">
            <div ref={contentRef} className="pointer-events-none invisible absolute inset-0 px-8 pb-[calc(var(--bar-height)+1.75rem)] pt-[4.5rem] opacity-0 group-data-[open=true]/dock:pointer-events-auto min-[880px]:px-11 min-[880px]:pb-[calc(var(--bar-height)+2rem)] min-[880px]:pt-[3.75rem]">
              <ul className="m-0 list-none p-0 text-[2.5rem] leading-[1.2] min-[880px]:text-[2.75rem][&:has(a:focus-visible)_a:not(:focus-visible)_p]:opacity-[0.32] [&:has(a:hover)_a:not(:hover)_p]:opacity-[0.32]">
                {pages.map((page) => (
                  <li key={page.label} className="overflow-hidden">
                    <a
                      data-page-word
                      href={page.href}
                      onClick={() => ctrlRef.current.close()}
                      className="group/w pointer-events-auto relative inline-block align-top leading-[inherit] before:absolute before:left-0 before:top-1/2 before:h-0.5 before:w-[0.45em] before:origin-left before:-translate-y-1/2 before:scale-x-0 before:bg-current before:transition-transform before:duration-500 before:ease-[cubic-bezier(0.19,1,0.22,1)] before:content-[''] hover:before:scale-x-100 focus-visible:before:scale-x-100"
                    >
                      <p className="block transition-[transform,opacity] duration-[500ms,300ms] ease-[cubic-bezier(0.19,1,0.22,1),cubic-bezier(0.25,0.46,0.45,0.94)] group-hover/w:translate-x-[0.7em] group-focus-visible/w:translate-x-[0.7em]">{page.label}</p>
                    </a>
                  </li>
                ))}
              </ul>
              <div ref={dividerRef} aria-hidden="true" className="mt-7 block h-px w-full origin-left bg-foreground/25 min-[880px]:mt-10" />
              <ul className="m-0 mt-7 list-none p-0 text-[1.0625rem] leading-[1.45] min-[880px]:mt-8 min-[880px]:text-[1.125rem][&:has(a:focus-visible)_a:not(:focus-visible)_p]:opacity-[0.32] [&:has(a:hover)_a:not(:hover)_p]:opacity-[0.32]">
                {socials.map((social) => (
                  <li key={social.label} className="overflow-hidden">
                    <a
                      data-social-word
                      href={social.href}
                      onClick={() => ctrlRef.current.close()}
                      className="group/w pointer-events-auto relative inline-block align-top leading-[inherit] before:absolute before:left-0 before:top-1/2 before:h-0.5 before:w-[0.45em] before:origin-left before:-translate-y-1/2 before:scale-x-0 before:bg-current before:transition-transform before:duration-500 before:ease-[cubic-bezier(0.19,1,0.22,1)] before:content-[''] hover:before:scale-x-100 focus-visible:before:scale-x-100"
                    >
                      <p className="block transition-[transform,opacity] duration-[500ms,300ms] ease-[cubic-bezier(0.19,1,0.22,1),cubic-bezier(0.25,0.46,0.45,0.94)] group-hover/w:translate-x-[0.7em] group-focus-visible/w:translate-x-[0.7em]">{social.label}</p>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        <div className="pointer-events-auto absolute inset-x-0 bottom-0 z-[2] flex h-[var(--bar-height)] items-center justify-between overflow-visible rounded-full py-1 pl-5 pr-1 text-foreground">
          <a ref={logoRef} href={homeHref} aria-label="Home" className="block h-[1.375rem] w-[1.625rem] text-current will-change-transform min-[880px]:h-[1.4375rem] min-[880px]:w-7">
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="block size-full">
              <circle cx="12" cy="12" r="9" />
              <path d="M7 15.5 15.5 7M9.5 18.5 18.5 9.5" />
            </svg>
          </a>
          <button
            ref={toggleRef}
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="morphing-dock-panel"
            onClick={() => ctrlRef.current.toggle()}
            className="grid h-full cursor-pointer place-items-center rounded-full bg-foreground px-5 text-background transition-colors duration-300 ease-in-out will-change-transform [@media(hover:hover)]:hover:bg-foreground/80"
          >
            <div aria-hidden="true" className="block h-[1em] overflow-hidden leading-none">
              <div ref={trackRef} className="flex flex-col will-change-transform">
                <p className="block h-[1em] flex-none basis-[1em]">{openLabel}</p>
                <p className="block h-[1em] flex-none basis-[1em]">{closeLabel}</p>
              </div>
            </div>
          </button>
        </div>
      </nav>
    </div>
  );
};

export default MorphingDockMenu;
