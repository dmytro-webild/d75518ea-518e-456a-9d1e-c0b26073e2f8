"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

type FloodSection = { label: string; imageSrc: string; imagePosition?: string; links: { label: string; href: string }[] };

type FloodRevealNavProps = {
  sections: FloodSection[];
  cta?: { label: string; href: string };
  homeHref?: string;
  className?: string;
  ariaLabel?: string;
};

const FloodRevealNav = ({ sections, cta, homeHref = "#", className = "", ariaLabel = "Main navigation" }: FloodRevealNavProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const controller = new AbortController();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const on = (target: EventTarget, type: string, listener: (event: any) => void) => target.addEventListener(type, listener, { signal: controller.signal });
    const body = root.querySelector<HTMLElement>("[data-body]")!;
    const triggers = Array.from(root.querySelectorAll<HTMLElement>("[data-trigger]"));
    const sheets = Array.from(root.querySelectorAll<HTMLElement>("[data-sheet]"));
    const covers = sheets.map((sheet) => sheet.querySelector<HTMLElement>("[data-cover]")!);
    const links = sheets.map((sheet) => sheet.querySelector<HTMLElement>("[data-links]")!);
    const motion = { duration: reduce ? 0 : 0.5, ease: "power3.out", overwrite: true };
    const maskFeather = 64;
    const openDelay = 70;
    const closeDelay = 240;
    let active = -1;
    let stack: HTMLElement[] = [];
    let copies: HTMLElement[] = [];
    let layer = 1;
    let timer: number | undefined;
    let pointer = "";

    root.dataset.open = "false";
    triggers.forEach((trigger) => trigger.setAttribute("aria-expanded", "false"));
    sheets.forEach((sheet) => (sheet.inert = true));
    gsap.set(body, { height: 0 });
    gsap.set(covers, { scale: 1 });
    gsap.set(sheets, { autoAlpha: 0, clearProps: "maskImage,--reveal-radius,zIndex" });
    covers.forEach((cover) => (cover as HTMLImageElement).decode?.().catch(() => {}));

    const wait = (callback: () => void, delay: number) => {
      clearTimeout(timer);
      timer = window.setTimeout(callback, delay);
    };

    const contentHeight = (index: number) => {
      const style = getComputedStyle(sheets[index]);
      return parseFloat(style.paddingTop) + links[index].offsetHeight + parseFloat(style.paddingBottom);
    };

    const openHeight = (index: number) => contentHeight(index) - (root.offsetHeight - body.offsetHeight);

    const circle = (index: number) => {
      const trigger = triggers[index].getBoundingClientRect();
      const sheet = sheets[index].getBoundingClientRect();
      const x = trigger.left + trigger.width / 2 - sheet.left;
      const y = trigger.top + trigger.height / 2 - sheet.top;
      const radius = Math.hypot(Math.max(x, sheet.width - x), Math.max(y, sheet.height - y));
      return {
        mask: `radial-gradient(circle at ${x}px ${y}px, #000 calc(var(--reveal-radius) - ${maskFeather}px), transparent var(--reveal-radius))`,
        radius: radius + maskFeather,
      };
    };

    const leaveCopy = (sheet: HTMLElement) => {
      const copy = sheet.cloneNode(true) as HTMLElement;
      copy.removeAttribute("id");
      copy.setAttribute("aria-hidden", "true");
      copy.inert = true;
      sheet.before(copy);
      copies.push(copy);
      stack[stack.indexOf(sheet)] = copy;
    };

    const removeCopies = () => {
      copies.forEach((copy) => copy.remove());
      copies = [];
    };

    const present = (index: number) => {
      const sheet = sheets[index];
      if (stack.at(-1) === sheet) return;
      const opening = stack.length === 0;
      if (stack.includes(sheet)) leaveCopy(sheet);
      stack.push(sheet);
      gsap.fromTo(covers[index], { scale: 1.12 }, { scale: 1, duration: reduce ? 0 : 1.1, ease: "power3.out", overwrite: true });

      if (opening || reduce) {
        gsap.set(sheet, { zIndex: ++layer, clearProps: "maskImage,--reveal-radius" });
        gsap.fromTo(sheet, { autoAlpha: 0 }, { autoAlpha: 1, ...motion });
        if (reduce) {
          removeCopies();
          stack = [sheet];
        }
        return;
      }

      const { mask, radius } = circle(index);
      gsap.set(sheet, { autoAlpha: 1, zIndex: ++layer, maskImage: mask, "--reveal-radius": "0px" });
      gsap.to(sheet, {
        "--reveal-radius": `${radius}px`,
        duration: 0.72,
        ease: "power3.out",
        overwrite: true,
        onComplete: () => {
          gsap.set(sheet, { clearProps: "maskImage,--reveal-radius" });
          if (stack.at(-1) !== sheet) return;
          removeCopies();
          stack = [sheet];
        },
      });
    };

    const clear = () => {
      removeCopies();
      stack = [];
      gsap.set(sheets, { autoAlpha: 0 });
    };

    const show = (index: number, { restoreFocus = false } = {}) => {
      clearTimeout(timer);
      if (index === active) return;
      const previous = active;
      active = index;
      root.dataset.open = String(index !== -1);
      triggers.forEach((trigger, i) => trigger.setAttribute("aria-expanded", String(i === index)));
      sheets.forEach((sheet, i) => (sheet.inert = i !== index));

      if (index === -1) {
        gsap.to(body, { height: 0, duration: reduce ? 0 : 0.42, ease: "power2.inOut", overwrite: true, onComplete: clear });
        if (restoreFocus) triggers[previous].focus();
        return;
      }

      present(index);
      gsap.to(body, { height: openHeight(index), ...motion });
    };

    triggers.forEach((trigger, index) => {
      on(trigger, "pointerenter", (event: PointerEvent) => {
        if (event.pointerType !== "mouse") return;
        if (active === -1) wait(() => show(index), openDelay);
        else show(index);
      });
      on(trigger, "pointerleave", (event: PointerEvent) => {
        if (event.pointerType === "mouse" && active === -1) clearTimeout(timer);
      });
      on(trigger, "click", () => {
        const hovered = pointer === "mouse";
        pointer = "";
        show(hovered || active !== index ? index : -1);
      });
    });

    on(root, "pointerdown", (event: PointerEvent) => (pointer = event.pointerType));
    on(root, "keydown", () => (pointer = ""));
    on(root, "pointerenter", (event: PointerEvent) => {
      if (event.pointerType === "mouse" && active !== -1) clearTimeout(timer);
    });
    on(root, "pointerleave", (event: PointerEvent) => {
      if (event.pointerType === "mouse" && active !== -1) wait(() => show(-1), closeDelay);
    });
    on(root, "focusout", (event: FocusEvent) => {
      if (active !== -1 && event.relatedTarget && !root.contains(event.relatedTarget as Node)) show(-1);
    });
    root.querySelectorAll("[data-close]").forEach((link) => on(link, "click", () => show(-1)));
    on(document, "pointerdown", (event: PointerEvent) => {
      if (active !== -1 && !root.contains(event.target as Node)) show(-1);
    });
    on(document, "keydown", (event: KeyboardEvent) => {
      if (active === -1 || event.key !== "Escape") return;
      show(-1, { restoreFocus: root.contains(document.activeElement) });
    });

    const resizeSheets = () => {
      const height = Math.max(...sheets.map((_, index) => contentHeight(index)));
      root.style.setProperty("--sheet-height", `${height}px`);
      if (active !== -1) gsap.to(body, { height: openHeight(active), ...motion });
    };

    const resize = new ResizeObserver(resizeSheets);
    links.forEach((list) => resize.observe(list));
    resizeSheets();

    return () => {
      controller.abort();
      resize.disconnect();
      clearTimeout(timer);
      gsap.killTweensOf([body, ...sheets, ...covers]);
      removeCopies();
      root.style.removeProperty("--sheet-height");
    };
  }, [sections]);

  return (
    <header
      ref={rootRef}
      aria-label={ariaLabel}
      data-open="false"
      className={`group/fl fixed left-1/2 top-4 z-[100] w-[calc(100%-2rem)] max-w-none -translate-x-1/2 overflow-hidden rounded-[1.75rem] bg-[var(--surface-2)] text-[var(--text-1)] [--bar-height:2.5rem] [--menu-gap:9rem] [--panel-padding:0.5rem] [--surface-2:var(--card)] [--surface-3:color-mix(in_srgb,var(--foreground)_10%,transparent)] [--text-1:var(--foreground)] [--text-2:color-mix(in_srgb,var(--foreground)_60%,transparent)] [--tone:220ms_linear_180ms] data-[open=true]:[--surface-3:rgb(255_255_255/0.16)] data-[open=true]:[--text-1:rgb(255_255_255)] data-[open=true]:[--text-2:rgb(255_255_255/0.72)] data-[open=true]:[--tone:180ms_linear] min-[880px]:top-6 min-[880px]:w-[calc(100%-3rem)] min-[880px]:max-w-[39.5rem] ${className}`}
    >
      <div className="p-[var(--panel-padding)]">
        <div className="relative z-[1] flex h-[var(--bar-height)] items-center justify-between gap-2">
          <div className="flex flex-1">
            <a href={homeHref} data-close aria-label="Home" className="ml-1 grid size-10 place-items-center rounded-full [transition:color_var(--tone)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="block size-6">
                <circle cx="12" cy="12" r="9" />
                <path d="M7 15.5 15.5 7M9.5 18.5 18.5 9.5" />
              </svg>
            </a>
          </div>
          <div className="flex gap-0.5 max-[879px]:mr-2">
            {sections.map((section, index) => (
              <button
                key={section.label}
                type="button"
                id={`flood-trigger-${index}`}
                aria-expanded="false"
                aria-controls={`flood-section-${index}`}
                data-trigger={index}
                className="group/tr h-10 cursor-pointer rounded-[1.25rem] px-2.5 text-[0.9375rem] leading-[1.2] [transition:background-color_var(--tone)] aria-expanded:bg-[var(--surface-3)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current min-[880px]:px-3.5"
              >
                <div className="relative block overflow-hidden">
                  <p className="block text-[var(--text-2)] [transition:translate_480ms_cubic-bezier(0.4,0,0.22,1),top_480ms_cubic-bezier(0.4,0,0.22,1),color_var(--tone)] group-aria-expanded/tr:-translate-y-full [@media(hover:hover)]:group-hover/tr:-translate-y-full">{section.label}</p>
                  <p aria-hidden="true" className="absolute left-0 top-full block w-full text-[var(--text-1)] [transition:translate_480ms_cubic-bezier(0.4,0,0.22,1),top_480ms_cubic-bezier(0.4,0,0.22,1),color_var(--tone)] group-aria-expanded/tr:top-0 [@media(hover:hover)]:group-hover/tr:top-0">{section.label}</p>
                </div>
              </button>
            ))}
          </div>
          <div className="flex flex-1 justify-end max-[879px]:hidden">
            {cta && (
              <a href={cta.href} data-close className="group/cta inline-flex h-10 items-center rounded-[1.25rem] bg-[var(--surface-3)] px-[1.125rem] text-[0.9375rem] leading-[1.2] [transition:background-color_var(--tone)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-current">
                <div className="relative block overflow-hidden">
                  <p className="block [transition:translate_480ms_cubic-bezier(0.4,0,0.22,1),top_480ms_cubic-bezier(0.4,0,0.22,1),color_var(--tone)] [@media(hover:hover)]:group-hover/cta:-translate-y-full">{cta.label}</p>
                  <p aria-hidden="true" className="absolute left-0 top-full block w-full [transition:translate_480ms_cubic-bezier(0.4,0,0.22,1),top_480ms_cubic-bezier(0.4,0,0.22,1),color_var(--tone)] [@media(hover:hover)]:group-hover/cta:top-0">{cta.label}</p>
                </div>
              </a>
            )}
          </div>
        </div>
        <div data-body className="isolate h-0 opacity-0 transition-opacity delay-[180ms] duration-[240ms] ease-linear group-data-[open=true]/fl:opacity-100 group-data-[open=true]/fl:transition-none">
          {sections.map((section, index) => (
            <nav
              key={section.label}
              id={`flood-section-${index}`}
              aria-labelledby={`flood-trigger-${index}`}
              data-sheet
              inert
              className="invisible absolute left-0 top-0 flex h-[var(--sheet-height,388px)] w-full flex-col overflow-hidden pb-6 pl-3 pr-5 pt-[calc(var(--panel-padding)+var(--bar-height)+var(--menu-gap))] text-white min-[880px]:pl-5"
            >
              <img data-cover src={section.imageSrc} alt="" style={{ objectPosition: section.imagePosition }} className="absolute inset-0 size-full object-cover will-change-transform" />
              <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_80%_85%_at_0%_100%,rgba(0,0,0,0.82)_0%,rgba(0,0,0,0.72)_35%,rgba(0,0,0,0.4)_65%,rgba(0,0,0,0)_100%),linear-gradient(to_bottom,rgba(0,0,0,0.55)_0,rgba(0,0,0,0.4)_48px,rgba(0,0,0,0)_144px),linear-gradient(to_top,rgba(0,0,0,0.55),rgba(0,0,0,0)_70%)]" />
              <div data-links className="relative flex flex-none flex-col [@media(hover:hover)]:[&:has(a:hover)_a:not(:hover)_p]:opacity-40">
                {section.links.map((link, linkIndex) => (
                  <a
                    key={link.label}
                    href={link.href}
                    data-close
                    style={{ "--i": linkIndex + 1 } as React.CSSProperties}
                    className="group/lk relative block overflow-hidden rounded-[0.875rem] px-3 text-[1.75rem] leading-[1.25] opacity-0 transition-opacity duration-[280ms] ease-out before:absolute before:left-3 before:top-1/2 before:h-0.5 before:w-[0.45em] before:origin-left before:-translate-y-1/2 before:scale-x-0 before:bg-current before:transition-transform before:duration-500 before:ease-[cubic-bezier(0.19,1,0.22,1)] before:content-[''] focus-visible:-outline-offset-2 focus-visible:outline-white focus-visible:before:scale-x-100 group-data-[open=true]/fl:opacity-100 group-data-[open=true]/fl:[transition-delay:calc((var(--i)-1)*36ms)] [@media(hover:hover)]:hover:before:scale-x-100"
                  >
                    <p className="block py-1 transition-[transform,opacity] duration-[500ms,200ms] ease-[cubic-bezier(0.19,1,0.22,1),ease] group-focus-visible/lk:translate-x-[0.7em] [@media(hover:hover)]:group-hover/lk:translate-x-[0.7em]">{link.label}</p>
                  </a>
                ))}
              </div>
            </nav>
          ))}
        </div>
      </div>
    </header>
  );
};

export default FloodRevealNav;
