"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import useMenuDialog from "@/components/kit/useMenuDialog";

gsap.registerPlugin(CustomEase);

type PageShiftDrawerMenuProps = {
  links: { label: string; href: string }[];
  socials?: { label: string; href: string }[];
  eyebrow?: string;
  menuLabel?: string;
  openLabel?: string;
  closeLabel?: string;
  children: ReactNode;
  className?: string;
  ariaLabel?: string;
};

const PageShiftDrawerMenu = ({ links, socials = [], eyebrow = "Navigation", menuLabel = "Menu", openLabel = "Open navigation", closeLabel = "Close navigation", children, className = "", ariaLabel = "Main navigation" }: PageShiftDrawerMenuProps) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const dividerRef = useRef<HTMLDivElement>(null);
  const tlRef = useRef<gsap.core.Timeline | null>(null);
  const openRef = useRef(false);

  const change = (value: boolean) => {
    if (openRef.current === value) return;
    openRef.current = value;
    setOpen(value);
    const tl = tlRef.current;
    if (value) {
      setActive(true);
      tl?.play();
    } else if (!tl || tl.progress() === 0) {
      setActive(false);
    } else {
      tl.reverse();
    }
  };
  useMenuDialog(open, rootRef, () => change(false), false);

  useEffect(() => {
    const root = rootRef.current;
    const page = pageRef.current;
    const drawer = drawerRef.current;
    const divider = dividerRef.current;
    if (!root || !page || !drawer || !divider) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ease = CustomEase.create("page-shift-drawer", "M0,0 C0.595,0 0.005,1 1,1");
    const entries = Array.from(drawer.querySelectorAll("[data-entry]"));
    const scale = 0.96;
    let width = root.clientWidth;
    let height = root.clientHeight;
    let frame = 0;

    const build = () => {
      const progress = tlRef.current?.progress() ?? 0;
      const moving = Boolean(tlRef.current && !tlRef.current.paused() && (openRef.current ? progress < 1 : progress > 0));
      tlRef.current?.kill();
      const bounds = root.getBoundingClientRect();
      const gap = parseFloat(getComputedStyle(root).getPropertyValue("--drawer-gap")) || 0;
      const inset = (bounds.width * (1 - scale)) / 2;
      const x = drawer.getBoundingClientRect().left - bounds.right - gap + inset;
      const tl = gsap.timeline({
        paused: true,
        defaults: { duration: reduce ? 0.01 : 1.16, ease },
        onReverseComplete: () => {
          setActive(false);
          drawer.scrollTop = 0;
        },
      });
      tl.fromTo(page, { x: 0, y: 0, scale: 1, borderRadius: 0 }, { x, y: 0, scale, borderRadius: 16, force3D: true }, 0);
      tl.fromTo(entries, { x: 16, y: 10, opacity: 0 }, { x: 0, y: 0, opacity: 1, duration: reduce ? 0.01 : 0.68, stagger: reduce ? 0 : 0.045 }, reduce ? 0 : 0.15);
      tl.fromTo(divider, { scaleX: 0 }, { scaleX: 1, duration: reduce ? 0.01 : 0.68 }, reduce ? 0 : 0.15);
      tl.progress(progress, true).pause();
      if (moving) {
        if (openRef.current) tl.play();
        else tl.reverse();
      }
      tlRef.current = tl;
    };

    const observer = new ResizeObserver(() => {
      if (width === root.clientWidth && height === root.clientHeight) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        width = root.clientWidth;
        height = root.clientHeight;
        build();
      });
    });
    observer.observe(root);
    gsap.set(page, { force3D: true, willChange: "transform" });
    build();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
      tlRef.current?.kill();
      tlRef.current = null;
      gsap.killTweensOf([page, divider, ...entries]);
      gsap.set([page, divider, ...entries], { clearProps: "all" });
    };
  }, []);

  return (
    <div
      ref={rootRef}
      data-active={active ? "" : undefined}
      className={`group/rv relative isolate h-svh overflow-hidden bg-background text-foreground [--drawer-gap:0px] [--drawer-width:100%] min-[880px]:[--drawer-gap:16px] min-[880px]:[--drawer-width:28.125rem] ${className}`}
    >
      <button
        type="button"
        aria-controls="page-shift-drawer"
        aria-expanded={open}
        aria-label={open ? closeLabel : openLabel}
        onClick={() => change(!open)}
        className="group/tg absolute right-4 top-4 z-[5] h-11 w-[6.25rem] cursor-pointer overflow-hidden rounded-full bg-foreground text-background transition-[width,background-color,color] duration-[600ms,400ms,400ms] ease-[cubic-bezier(0.165,0.84,0.44,1),ease-in-out,ease-in-out] aria-expanded:w-11 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground min-[880px]:right-6 min-[880px]:top-6"
      >
        <div aria-hidden="true" className="absolute left-4 top-1/2 -translate-y-1/2 text-[1rem] leading-none transition-opacity duration-[350ms] ease-in-out group-aria-expanded/tg:opacity-0 group-aria-expanded/tg:duration-200">
          <div className="h-[1em] overflow-hidden">
            <div className="transition-transform duration-[600ms] ease-[cubic-bezier(0.165,0.84,0.44,1)] [@media(hover:hover)]:group-hover/tg:-translate-y-[1em]">
              <p className="h-[1em]">{menuLabel}</p>
              <p className="h-[1em]">{menuLabel}</p>
            </div>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="absolute right-3 top-1/2 grid size-5 -translate-y-1/2 rotate-45 place-items-center transition-transform duration-[600ms] ease-[cubic-bezier(0.165,0.84,0.44,1)] group-aria-expanded/tg:rotate-0 [@media(hover:hover)]:group-hover/tg:rotate-[135deg] [@media(hover:hover)]:group-aria-expanded/tg:group-hover/tg:rotate-90"
        >
          <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block size-[1.125rem]">
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </div>
      </button>

      <nav
        ref={drawerRef}
        id="page-shift-drawer"
        aria-label={ariaLabel}
        aria-hidden={!open}
        inert={!open}
        className="invisible absolute inset-y-0 right-0 z-[1] w-[var(--drawer-width)] overflow-y-auto overflow-x-hidden overscroll-contain bg-background group-data-[active]/rv:visible"
      >
        <div className="flex min-h-full flex-col justify-center pb-[14.5rem] pl-5 pr-8 pt-[5.5rem] min-[880px]:pb-[19.5rem] min-[880px]:pl-6 min-[880px]:pr-10 min-[880px]:pt-24">
          <p data-entry className="mb-6 text-[1rem] leading-normal text-foreground/55">{eyebrow}</p>
          <ul className="m-0 list-none p-0">
            {links.map((link) => (
              <li key={link.label} className="overflow-hidden">
                <a
                  data-entry
                  href={link.href}
                  onClick={() => change(false)}
                  className="group/l relative inline-block rounded-[2px] text-[2.375rem] leading-[1.15] transition-colors duration-200 before:absolute before:left-0 before:top-1/2 before:h-0.5 before:w-[0.45em] before:origin-left before:-translate-y-1/2 before:scale-x-0 before:bg-current before:transition-transform before:duration-500 before:ease-[cubic-bezier(0.19,1,0.22,1)] before:content-[''] hover:text-foreground/55 hover:before:scale-x-100 focus-visible:text-foreground/55 focus-visible:outline-none focus-visible:before:scale-x-100 min-[480px]:text-[2.625rem] min-[880px]:text-[3rem]"
                >
                  <p className="rounded-[2px] py-1.5 transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover/l:translate-x-[0.7em] group-focus-visible/l:translate-x-[0.7em] group-focus-visible/l:outline group-focus-visible/l:outline-1 group-focus-visible/l:-outline-offset-2">{link.label}</p>
                </a>
              </li>
            ))}
          </ul>
          <div ref={dividerRef} aria-hidden="true" className="mt-7 h-px shrink-0 origin-right bg-foreground/15" />
          <div className="flex flex-col items-start gap-3 pt-6 text-[1.0625rem] leading-normal">
            {socials.map((social) => (
              <a
                key={social.label}
                data-entry
                href={social.href}
                onClick={() => change(false)}
                className="group/l relative inline-block transition-colors duration-200 before:absolute before:left-0 before:top-1/2 before:h-px before:w-[0.8em] before:origin-left before:-translate-y-1/2 before:scale-x-0 before:bg-current before:transition-transform before:duration-500 before:ease-[cubic-bezier(0.19,1,0.22,1)] before:content-[''] hover:text-foreground/55 hover:before:scale-x-100 focus-visible:text-foreground/55 focus-visible:outline-none focus-visible:before:scale-x-100"
              >
                <p className="rounded-[2px] transition-transform duration-500 ease-[cubic-bezier(0.19,1,0.22,1)] group-hover/l:translate-x-[1.05em] group-focus-visible/l:translate-x-[1.05em] group-focus-visible/l:outline group-focus-visible/l:outline-1 group-focus-visible/l:-outline-offset-2">{social.label}</p>
              </a>
            ))}
          </div>
        </div>
      </nav>

      <div ref={pageRef} className="absolute inset-0 z-[2] origin-center overflow-hidden bg-background">
        <div inert={open} aria-hidden={open || undefined} className="relative h-full overflow-y-auto overflow-x-hidden overscroll-contain group-data-[active]/rv:overflow-y-hidden">
          {children}
        </div>
        <button
          type="button"
          tabIndex={-1}
          aria-label={closeLabel}
          disabled={!open}
          onClick={() => change(false)}
          className="absolute inset-0 z-[1] size-full cursor-pointer disabled:pointer-events-none"
        />
      </div>
    </div>
  );
};

export default PageShiftDrawerMenu;
