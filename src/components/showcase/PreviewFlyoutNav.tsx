"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

type FlyoutItem = { title: string; description?: string; href: string; imageSrc?: string };
type FlyoutMenu = { key: string; label: string; kind: "mega" | "simple" | "featured"; items: FlyoutItem[] };
type FlyoutEntry = FlyoutMenu | { key: string; label: string; kind: "link"; href: string };

type PreviewFlyoutNavProps = {
  logoText: string;
  logoHref?: string;
  entries: FlyoutEntry[];
  cta?: { label: string; href: string };
  className?: string;
  ariaLabel?: string;
};

type Pill = { x: number; y: number; w: number; h: number; visible: boolean; instant: boolean };

const IDLE: Pill = { x: 0, y: 0, w: 0, h: 0, visible: false, instant: true };

const usePill = () => {
  const [pill, setPill] = useState<Pill>(IDLE);
  const slide = useRef(false);
  const activate = useCallback((item: HTMLElement, container: HTMLElement) => {
    const c = container.getBoundingClientRect();
    const r = item.getBoundingClientRect();
    setPill({ x: r.left - c.left, y: r.top - c.top, w: r.width, h: r.height, visible: true, instant: !slide.current });
    slide.current = true;
  }, []);
  const reset = useCallback(() => {
    slide.current = false;
    setPill((value) => ({ ...value, visible: false }));
  }, []);
  return { pill, activate, reset };
};

const pillStyle = (pill: Pill): CSSProperties => ({
  width: pill.w,
  height: pill.h,
  transform: `translate3d(${pill.x}px, ${pill.y}px, 0)`,
  opacity: pill.visible ? 1 : 0,
  transition: pill.instant ? "opacity 150ms ease" : "transform 200ms cubic-bezier(0.215,0.61,0.355,1), width 200ms cubic-bezier(0.215,0.61,0.355,1), height 200ms cubic-bezier(0.215,0.61,0.355,1), opacity 150ms ease",
});

const PreviewFlyoutNav = ({ logoText, logoHref = "#", entries, cta, className = "", ariaLabel = "Main navigation" }: PreviewFlyoutNavProps) => {
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [frame, setFrame] = useState({ w: 0, h: 0, x: 0 });
  const [instant, setInstant] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [preview, setPreview] = useState({ current: 0, prev: -1 });
  const navRef = useRef<HTMLElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const simpleRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const triggerRefs = useRef<Record<string, HTMLElement | null>>({});
  const panelRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const mobileRef = useRef(false);
  const activeRef = useRef<string | null>(null);
  const navPill = usePill();
  const megaPill = usePill();
  const simplePill = usePill();

  const menus = entries.filter((entry): entry is FlyoutMenu => entry.kind !== "link");
  const activeIndex = activeKey ? entries.findIndex((entry) => entry.key === activeKey) : -1;

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 879.98px)");
    const sync = () => {
      mobileRef.current = mq.matches;
      setMobile(mq.matches);
      setActiveKey(null);
      activeRef.current = null;
      setMobileOpen(false);
      setExpanded(null);
    };
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 130);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onDown = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setMobileOpen(false);
        setExpanded(null);
      }
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [mobileOpen]);

  const close = useCallback(() => {
    if (activeRef.current === null) return;
    activeRef.current = null;
    setActiveKey(null);
    megaPill.reset();
    simplePill.reset();
    setPreview({ current: 0, prev: -1 });
  }, [megaPill, simplePill]);

  const open = (key: string, focusFirst = false) => {
    if (activeRef.current === key) return;
    const trigger = triggerRefs.current[key];
    const panel = panelRefs.current[key];
    const nav = navRef.current;
    if (!trigger || !panel || !nav) return;
    const from = activeRef.current;
    setFrame({ w: panel.offsetWidth, h: panel.offsetHeight, x: trigger.getBoundingClientRect().left - nav.getBoundingClientRect().left });
    if (from === null) {
      setInstant(true);
      requestAnimationFrame(() => requestAnimationFrame(() => setInstant(false)));
      megaPill.reset();
      simplePill.reset();
      setPreview({ current: 0, prev: -1 });
    } else {
      megaPill.reset();
      simplePill.reset();
      setPreview({ current: 0, prev: -1 });
    }
    activeRef.current = key;
    setActiveKey(key);
    if (focusFirst) requestAnimationFrame(() => panel.querySelector<HTMLElement>("a[href]")?.focus());
  };

  const choosePreview = (index: number) => setPreview((value) => (value.current === index ? value : { current: index, prev: value.current }));

  return (
    <header
      ref={headerRef}
      data-scrolled={scrolled}
      data-mobile={mobileOpen}
      className={`group/nv fixed inset-x-0 top-0 z-[100] flex w-full justify-center px-4 py-4 text-[0.9375rem] text-foreground [--ease-dropdown:linear(0,0.005,0.02_2.1%,0.081_4.7%,0.467_15.7%,0.563,0.645,0.717,0.778_28.5%,0.829_32%,0.872_35.8%,0.909_40.1%,0.938_44.9%,0.961_50.3%,0.977_56.5%,0.987_63.6%,0.994_72.3%,1)] data-[mobile=true]:z-[200] min-[880px]:px-0 ${className}`}
    >
      <div className="relative w-full max-w-none transition-[max-width] duration-[800ms] ease-[var(--ease-dropdown)] min-[880px]:max-w-[64rem] min-[880px]:group-data-[scrolled=true]/nv:max-w-[45rem]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[1.75rem] bg-background/70 opacity-100 shadow-[0_4px_4px_0_rgba(0,0,0,0.04),0_0_1px_0_rgba(0,0,0,0.62)] backdrop-blur-[10px] transition-opacity duration-[350ms] ease-[cubic-bezier(0.215,0.61,0.355,1)] min-[880px]:opacity-0 min-[880px]:group-data-[scrolled=true]/nv:opacity-100" />
        <div className="relative z-[1] flex min-h-9 w-full items-center gap-2.5 overflow-visible py-1.5 pl-4 pr-3 min-[880px]:grid min-[880px]:grid-cols-[1fr_auto_1fr] min-[880px]:gap-0">
          <a href={logoHref} className="mr-auto flex items-center gap-2 justify-self-start rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground min-[880px]:mr-0">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="block size-[1.375rem]">
              <circle cx="12" cy="12" r="9" />
              <path d="M7 15.5 15.5 7M9.5 18.5 18.5 9.5" />
            </svg>
            <p className="text-[1rem] font-medium tracking-[-0.01em]">{logoText}</p>
          </a>

          <nav
            ref={navRef}
            aria-label={ariaLabel}
            onPointerLeave={() => {
              if (mobileRef.current) return;
              close();
              navPill.reset();
            }}
            onBlur={(event) => {
              if (!navRef.current?.contains(event.relatedTarget as Node)) {
                close();
                navPill.reset();
              }
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape") return;
              if (activeRef.current) {
                const trigger = triggerRefs.current[activeRef.current];
                close();
                trigger?.focus();
              } else if (mobileRef.current && mobileOpen) {
                setMobileOpen(false);
                setExpanded(null);
                toggleRef.current?.focus();
              }
            }}
            className="invisible absolute inset-x-0 top-[calc(100%+4px)] z-50 flex max-h-[calc(100dvh-6.875rem)] flex-col overflow-y-auto overflow-x-hidden overscroll-contain rounded-3xl bg-background/70 p-1 opacity-0 shadow-[0_4px_4px_0_rgba(0,0,0,0.04),0_0_1px_0_rgba(0,0,0,0.62)] backdrop-blur-[10px] [clip-path:inset(-1px_0_100%_0_round_24px)] transition-[clip-path,opacity,visibility] duration-[550ms,250ms,0ms] [transition-delay:0s,0s,550ms] ease-[var(--ease-dropdown),cubic-bezier(0.25,0.46,0.45,0.94),linear] group-data-[mobile=true]/nv:visible group-data-[mobile=true]/nv:opacity-100 group-data-[mobile=true]/nv:[clip-path:inset(0_0_0_0_round_24px)] group-data-[mobile=true]/nv:[transition-delay:0s] min-[880px]:visible min-[880px]:relative min-[880px]:inset-auto min-[880px]:max-h-none min-[880px]:flex-row min-[880px]:justify-self-center min-[880px]:overflow-visible min-[880px]:rounded-full min-[880px]:bg-transparent min-[880px]:px-2 min-[880px]:py-0 min-[880px]:opacity-100 min-[880px]:shadow-none min-[880px]:backdrop-blur-none min-[880px]:[clip-path:none] min-[880px]:transition-none min-[880px]:[&:has([data-nav-item]:is(:hover,:focus-visible,[aria-expanded=true]))_[data-nav-item]:not(:is(:hover,:focus-visible,[aria-expanded=true]))]:opacity-55"
          >
            <ul ref={listRef} className="relative z-[2] m-0 flex w-full list-none flex-col items-stretch gap-0.5 p-0 min-[880px]:w-auto min-[880px]:flex-row min-[880px]:items-center min-[880px]:gap-0 min-[880px]:p-[0.1875rem]">
              {entries.map((entry) => {
                const menu = entry.kind === "link" ? null : entry;
                const itemClass = "flex w-full cursor-pointer items-center justify-between rounded-3xl px-[1.125rem] py-4 text-left text-[1.0625rem] transition-[background-color,opacity] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground min-[880px]:inline-flex min-[880px]:w-auto min-[880px]:justify-start min-[880px]:gap-2 min-[880px]:rounded-full min-[880px]:px-3 min-[880px]:py-1 min-[880px]:text-[0.9375rem] min-[880px]:transition-opacity min-[880px]:duration-150";
                return (
                  <li key={entry.key} className="relative z-[1] block">
                    {menu ? (
                      <>
                        <button
                          type="button"
                          data-nav-item
                          ref={(node) => {
                            triggerRefs.current[menu.key] = node;
                          }}
                          aria-expanded={mobile ? expanded === menu.key : activeKey === menu.key}
                          aria-haspopup="true"
                          onPointerEnter={(event) => {
                            if (mobileRef.current) return;
                            navPill.activate(event.currentTarget, navRef.current!);
                            open(menu.key);
                          }}
                          onFocus={(event) => {
                            if (!mobileRef.current) navPill.activate(event.currentTarget, navRef.current!);
                          }}
                          onKeyDown={(event) => {
                            if (!["Enter", " ", "ArrowDown"].includes(event.key)) return;
                            event.preventDefault();
                            if (mobileRef.current) setExpanded((value) => (value === menu.key ? null : menu.key));
                            else open(menu.key, true);
                          }}
                          onClick={(event) => {
                            if (!mobileRef.current) return;
                            event.preventDefault();
                            setExpanded((value) => (value === menu.key ? null : menu.key));
                          }}
                          className={`group/ch ${itemClass} ${mobile && expanded === menu.key ? "bg-foreground/[0.06]" : ""}`}
                        >
                          <p>{menu.label}</p>
                          <svg aria-hidden="true" viewBox="0 0 12 12" className={`block size-[0.6875rem] transition-transform duration-150 ease-out min-[880px]:size-[0.5625rem] ${(mobile ? expanded === menu.key : activeKey === menu.key) ? "rotate-180" : ""} min-[880px]:group-hover/ch:rotate-180`}>
                            <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        </button>
                        <div className={`grid transition-[grid-template-rows] duration-[450ms] ease-[var(--ease-dropdown)] min-[880px]:hidden ${expanded === menu.key ? "grid-rows-[1fr]" : "grid-rows-[0fr]"}`}>
                          <div className="min-h-0 overflow-hidden">
                            <div inert={expanded !== menu.key} className="flex flex-col pb-2.5 pt-0.5">
                              {menu.items.map((item) => (
                                <a
                                  key={item.title}
                                  href={item.href}
                                  onClick={() => {
                                    setMobileOpen(false);
                                    setExpanded(null);
                                  }}
                                  className="flex flex-col gap-1 rounded-3xl px-[1.0625rem] py-[0.6875rem] transition-colors duration-200 hover:bg-foreground/5 focus-visible:bg-foreground/5"
                                >
                                  <p className="leading-[1.2]">{item.title}</p>
                                  {item.description && <p className="text-[0.8125rem] leading-[1.35] text-foreground/55">{item.description}</p>}
                                </a>
                              ))}
                            </div>
                          </div>
                        </div>
                      </>
                    ) : entry.kind === "link" ? (
                      <a
                        data-nav-item
                        href={entry.href}
                        ref={(node) => {
                          triggerRefs.current[entry.key] = node;
                        }}
                        onPointerEnter={(event) => {
                          if (mobileRef.current) return;
                          navPill.activate(event.currentTarget, navRef.current!);
                          close();
                        }}
                        onFocus={(event) => {
                          if (mobileRef.current) return;
                          navPill.activate(event.currentTarget, navRef.current!);
                          close();
                        }}
                        onClick={() => setMobileOpen(false)}
                        className={itemClass}
                      >
                        <p>{entry.label}</p>
                      </a>
                    ) : null}
                  </li>
                );
              })}
            </ul>

            <div aria-hidden="true" style={pillStyle(navPill.pill)} className="pointer-events-none absolute left-0 top-0 z-[1] hidden rounded-full bg-foreground/10 min-[880px]:block" />

            <div
              style={{ transition: activeKey ? "visibility 0ms" : "visibility 0ms linear 180ms" }}
              className={`absolute -left-1 right-0 top-[calc(100%+10px)] z-10 hidden min-[880px]:block ${activeKey ? "pointer-events-auto visible" : "pointer-events-none invisible"}`}
            >
              <div aria-hidden="true" className={`pointer-events-auto absolute -top-3 left-0 h-3 w-full ${activeKey ? "" : "hidden"}`} />
              <div
                aria-hidden="true"
                style={{
                  width: frame.w,
                  height: frame.h,
                  transform: `translate3d(${frame.x}px, ${activeKey ? 0 : -4}px, 0) scale(${activeKey ? 1 : 0.98})`,
                  transition: instant
                    ? "background-color 180ms cubic-bezier(0.25,0.46,0.45,0.94), backdrop-filter 180ms cubic-bezier(0.25,0.46,0.45,0.94)"
                    : "transform 500ms var(--ease-dropdown), width 500ms var(--ease-dropdown), height 500ms var(--ease-dropdown), background-color 180ms cubic-bezier(0.25,0.46,0.45,0.94), backdrop-filter 180ms cubic-bezier(0.25,0.46,0.45,0.94)",
                }}
                className={`absolute left-0 top-0 z-0 rounded-2xl will-change-[width,height,transform] ${activeKey ? "bg-background/70 backdrop-blur-[10px]" : "bg-background/0 backdrop-blur-0"}`}
              />
              <div
                style={{
                  width: frame.w,
                  height: frame.h,
                  transform: `translate3d(${frame.x}px, ${activeKey ? 0 : -4}px, 0) scale(${activeKey ? 1 : 0.98})`,
                  transition: instant ? "none" : "transform 500ms var(--ease-dropdown), width 500ms var(--ease-dropdown), height 500ms var(--ease-dropdown)",
                }}
                className="absolute left-0 top-0 z-[1] overflow-hidden rounded-2xl"
              >
                {menus.map((menu) => {
                  const index = entries.findIndex((entry) => entry.key === menu.key);
                  const isActive = activeKey === menu.key;
                  const shift = isActive || activeIndex === -1 ? 0 : index < activeIndex ? -200 : 200;
                  return (
                    <div
                      key={menu.key}
                      ref={(node) => {
                        panelRefs.current[menu.key] = node;
                      }}
                      inert={!isActive}
                      aria-hidden={!isActive}
                      style={{
                        opacity: isActive ? 1 : 0,
                        transform: `translate3d(${shift}px, 0, 0)`,
                        transition: "transform 500ms var(--ease-dropdown), opacity 180ms cubic-bezier(0.25,0.46,0.45,0.94)",
                      }}
                      className="absolute left-0 top-0 w-max"
                    >
                      {menu.kind === "mega" && (
                        <div className="relative flex w-[40rem] items-stretch">
                          <div ref={sidebarRef} className="relative flex-[0_0_35%] py-1 pl-1">
                            <div aria-hidden="true" style={pillStyle(megaPill.pill)} className="pointer-events-none absolute left-0 top-0 z-0 rounded-[0.8125rem] bg-foreground/15" />
                            <ul className="relative z-[1] m-0 flex list-none flex-col p-0">
                              {menu.items.map((item, itemIndex) => (
                                <li key={item.title}>
                                  <a
                                    href={item.href}
                                    onPointerEnter={(event) => {
                                      megaPill.activate(event.currentTarget, sidebarRef.current!);
                                      choosePreview(itemIndex);
                                    }}
                                    onFocus={(event) => {
                                      megaPill.activate(event.currentTarget, sidebarRef.current!);
                                      choosePreview(itemIndex);
                                    }}
                                    className="relative z-[1] flex w-full flex-col items-start gap-1 rounded-[0.8125rem] p-3 text-left focus-visible:outline-2 focus-visible:outline-foreground"
                                  >
                                    <p className="leading-[1.2]">{item.title}</p>
                                    <p className="text-[0.8125rem] leading-[1.35] text-foreground/55">{item.description}</p>
                                  </a>
                                </li>
                              ))}
                            </ul>
                          </div>
                          <div className="relative m-1 flex-1 rounded-[0.8125rem] bg-black">
                            {menu.items.map((item, itemIndex) => (
                              <div
                                key={item.title}
                                style={{ zIndex: preview.current === itemIndex ? 2 : preview.prev === itemIndex ? 1 : 0 }}
                                className={`pointer-events-none absolute inset-0 overflow-hidden rounded-[0.8125rem] transition-opacity duration-200 ease-[cubic-bezier(0.25,0.46,0.45,0.94)] ${preview.current === itemIndex || preview.prev === itemIndex ? "opacity-100" : "opacity-0"}`}
                              >
                                <img src={item.imageSrc} alt="" className={`size-full object-cover opacity-95 transition-transform duration-[600ms] ease-[cubic-bezier(0.215,0.61,0.355,1)] ${preview.current === itemIndex ? "scale-100" : "scale-110"}`} />
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {menu.kind === "simple" && (
                        <div ref={simpleRef} className="relative w-max min-w-[12.5rem] p-1">
                          <div aria-hidden="true" style={pillStyle(simplePill.pill)} className="pointer-events-none absolute left-0 top-0 z-0 rounded-[0.8125rem] bg-foreground/15" />
                          <ul className="relative z-[1] m-0 flex list-none flex-col p-0">
                            {menu.items.map((item) => (
                              <li key={item.title}>
                                <a
                                  href={item.href}
                                  onPointerEnter={(event) => simplePill.activate(event.currentTarget, simpleRef.current!)}
                                  onFocus={(event) => simplePill.activate(event.currentTarget, simpleRef.current!)}
                                  className="relative z-[1] block w-full rounded-[0.8125rem] p-3 text-left focus-visible:outline-2 focus-visible:outline-foreground"
                                >
                                  <p className="whitespace-nowrap leading-[1.2]">{item.title}</p>
                                </a>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {menu.kind === "featured" && (
                        <div className="relative flex gap-1 p-1">
                          {menu.items.map((item) => (
                            <a key={item.title} href={item.href} className="group/fc relative isolate flex h-[17.5rem] w-[12.5rem] flex-col justify-end overflow-hidden rounded-[0.8125rem] bg-black/70 p-4 text-white after:absolute after:inset-0 after:z-[1] after:bg-[linear-gradient(to_top,rgba(0,0,0,0.85)_0%,rgba(0,0,0,0.5)_33%,rgba(0,0,0,0)_62%)] after:content-[''] focus-visible:outline-2 focus-visible:outline-foreground">
                              <img src={item.imageSrc} alt="" className="absolute inset-0 z-0 size-full scale-[1.06] object-cover opacity-90 transition-transform duration-500 ease-[cubic-bezier(0.215,0.61,0.355,1)] group-hover/fc:scale-100" />
                              <div className="relative z-[2] flex flex-col gap-1">
                                <p className="leading-[1.2]">{item.title}</p>
                                <p className="text-[0.8125rem] leading-[1.35] text-white/55">{item.description}</p>
                              </div>
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </nav>

          {cta && (
            <a href={cta.href} className="inline-flex items-center gap-2 justify-self-end rounded-full bg-foreground px-2.5 py-1 text-[0.8125rem] text-background transition-[opacity,transform] duration-300 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground min-[880px]:gap-3 min-[880px]:px-3 min-[880px]:text-[0.875rem] [@media(hover:hover)]:hover:opacity-80">
              <p>{cta.label}</p>
            </a>
          )}

          <button
            ref={toggleRef}
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => {
              if (mobileOpen) setExpanded(null);
              setMobileOpen((value) => !value);
            }}
            className="inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-foreground focus-visible:outline-2 focus-visible:outline-foreground min-[880px]:hidden"
          >
            <div aria-hidden="true" className="relative h-2.5 w-4">
              <div className={`absolute left-0 top-1/2 h-[1.5px] w-full origin-center rounded-full bg-current transition-transform duration-[350ms] ease-[cubic-bezier(0.215,0.61,0.355,1)] ${mobileOpen ? "-translate-y-1/2 rotate-45" : "-translate-y-[calc(50%+3.25px)]"}`} />
              <div className={`absolute left-0 top-1/2 h-[1.5px] w-full origin-center rounded-full bg-current transition-transform duration-[350ms] ease-[cubic-bezier(0.215,0.61,0.355,1)] ${mobileOpen ? "-translate-y-1/2 -rotate-45" : "translate-y-[calc(-50%+3.25px)]"}`} />
            </div>
          </button>
        </div>
      </div>
    </header>
  );
};

export default PreviewFlyoutNav;
