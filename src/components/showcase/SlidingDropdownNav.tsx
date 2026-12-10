import { useEffect, useRef, useState } from "react";
import { ChevronDown, Menu, X } from "lucide-react";

type DropdownItem = { label: string; title: string; href: string };
type NavLink = { label: string; href?: string; items?: DropdownItem[]; columns?: number };
type Action = { label: string; href: string };

type SlidingDropdownNavProps = {
  logoText: string;
  logoHref?: string;
  links: NavLink[];
  secondaryAction?: Action;
  primaryAction?: Action;
  className?: string;
  ariaLabel?: string;
};

const EASE = "cubic-bezier(.455,.03,.515,.955)";

const SlidingDropdownNav = ({ logoText, logoHref = "#", links, secondaryAction, primaryAction, className = "", ariaLabel = "Main navigation" }: SlidingDropdownNavProps) => {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(0);
  const [sizes, setSizes] = useState<{ w: number; h: number }[]>([]);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [expanded, setExpanded] = useState(-1);
  const rootRef = useRef<HTMLElement>(null);
  const contentRefs = useRef<(HTMLDivElement | null)[]>([]);
  const triggerRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const [left, setLeft] = useState(20);
  const timer = useRef<number>(0);

  const menus = links.map((link, index) => ({ link, index })).filter((entry) => entry.link.items);

  useEffect(() => {
    const nodes = contentRefs.current.filter(Boolean) as HTMLDivElement[];
    const measure = () => {
      setSizes(contentRefs.current.map((node) => ({ w: node ? node.offsetWidth : 0, h: node ? node.offsetHeight : 0 })));
    };
    measure();
    const observer = new ResizeObserver(measure);
    nodes.forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, [links]);

  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onResize = () => setOpen(false);
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const cancelClose = () => window.clearTimeout(timer.current);
  const scheduleClose = () => {
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setOpen(false), 150);
  };
  const openMenu = (index: number) => {
    cancelClose();
    const trigger = triggerRefs.current[index];
    const nav = trigger?.offsetParent as HTMLElement | null;
    if (trigger && nav) {
      const w = sizes[index]?.w || 0;
      const min = 20;
      const max = Math.max(min, nav.clientWidth - 20 - w);
      setLeft(Math.min(max, Math.max(min, trigger.offsetLeft + trigger.offsetWidth / 2 - w / 2)));
    }
    setShown(index);
    setOpen(true);
  };

  const size = sizes[shown] || { w: 0, h: 0 };

  return (
    <header ref={rootRef} className={`fixed inset-x-0 top-0 z-50 border-b border-foreground/[0.06] bg-background/60 text-foreground backdrop-blur-md ${className}`}>
      <nav aria-label={ariaLabel} className="relative mx-auto flex h-16 w-full max-w-[1200px] items-center justify-between px-5">
        <a href={logoHref} className="flex items-center gap-2.5 text-[18px] font-medium tracking-[-0.02em] text-foreground">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <circle cx="12" cy="12" r="9" />
            <path d="M7 15.5 15.5 7M9.5 18.5 18.5 9.5" />
          </svg>
          {logoText}
        </a>

        <div className="hidden items-center gap-1 lg:flex">
          {links.map((link, index) =>
            link.items ? (
              <button
                key={link.label}
                type="button"
                ref={(node) => {
                  triggerRefs.current[index] = node;
                }}
                aria-expanded={open && shown === index}
                aria-controls={`sdn-panel-${index}`}
                onPointerEnter={(event) => event.pointerType === "mouse" && openMenu(index)}
                onPointerLeave={(event) => event.pointerType === "mouse" && scheduleClose()}
                onClick={(event) => (event.detail === 0 && open && shown === index ? setOpen(false) : openMenu(index))}
                onKeyDown={(event) => {
                  if (event.key === "ArrowDown") {
                    event.preventDefault();
                    openMenu(index);
                    window.setTimeout(() => document.querySelector<HTMLElement>(`#sdn-panel-${index} a`)?.focus(), 0);
                  }
                }}
                className={`flex cursor-pointer items-center gap-1 rounded-full px-3 py-1.5 text-[13px] transition-[color,background-color] duration-100 ease-out motion-reduce:transition-none ${open && shown === index ? "bg-foreground/10 text-foreground" : "text-foreground/60 hover:bg-foreground/10 hover:text-foreground"}`}
              >
                {link.label}
                <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className={`h-[0.75em] w-[0.75em] shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none ${open && shown === index ? "rotate-180" : ""}`}>
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
            ) : (
              <a
                key={link.label}
                href={link.href}
                onPointerEnter={(event) => {
                  if (event.pointerType === "mouse") {
                    cancelClose();
                    setOpen(false);
                  }
                }}
                className="rounded-full px-3 py-1.5 text-[13px] text-foreground/60 transition-[color,background-color] duration-100 ease-out hover:bg-foreground/10 hover:text-foreground motion-reduce:transition-none"
              >
                {link.label}
              </a>
            )
          )}
        </div>

        <div className="flex items-center gap-2">
          {secondaryAction && (
            <a href={secondaryAction.href} className="hidden px-3 py-1.5 text-[13px] text-foreground/60 transition-colors hover:text-foreground sm:block">
              {secondaryAction.label}
            </a>
          )}
          {primaryAction && (
            <a href={primaryAction.href} className="rounded-full bg-foreground px-3.5 py-1.5 text-[13px] font-medium text-background transition-colors hover:bg-foreground/85">
              {primaryAction.label}
            </a>
          )}
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((value) => !value)}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-foreground/80 hover:bg-foreground/10 lg:hidden"
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>

        <div
          onPointerEnter={cancelClose}
          onPointerLeave={(event) => event.pointerType === "mouse" && scheduleClose()}
          style={{ transitionTimingFunction: "ease", left, transitionProperty: "opacity, transform, visibility, left" }}
          className={`absolute top-full -mt-4 hidden origin-top pt-6 duration-[180ms] motion-reduce:transition-none lg:block ${open ? "visible scale-100 opacity-100" : "pointer-events-none invisible scale-[0.98] opacity-0"}`}
        >
          <div
            style={{ width: size.w, height: size.h, transition: "width 220ms ease, height 220ms ease" }}
            className="relative overflow-hidden rounded-xl bg-card/90 shadow-[0_24px_60px_rgba(0,0,0,0.25)] ring-1 ring-foreground/10 backdrop-blur-xl motion-reduce:!transition-none"
          >
            {menus.map(({ link, index }) => {
              const active = shown === index;
              const shift = index < shown ? -48 : index > shown ? 48 : 0;
              return (
                <div
                  key={link.label}
                  id={`sdn-panel-${index}`}
                  ref={(node) => {
                    contentRefs.current[index] = node;
                  }}
                  aria-hidden={!active}
                  style={{
                    transform: `translateX(${shift}px)`,
                    opacity: active ? 1 : 0,
                    transition: `transform 180ms ${EASE}, opacity 180ms ${EASE}`,
                    gridTemplateColumns: `repeat(${link.columns || 3}, 13.5rem)`,
                  }}
                  className={`absolute left-0 top-0 grid w-max gap-1 p-2 motion-reduce:!transition-none ${active ? "" : "pointer-events-none"}`}
                >
                  {link.items!.map((item) => (
                    <a key={item.title} href={item.href} tabIndex={active ? 0 : -1} className="flex flex-col gap-1 rounded-lg px-3 py-3 transition-colors duration-[120ms] hover:bg-foreground/[0.07]">
                      <p className="text-[12px] text-foreground/40">{item.label}</p>
                      <p className="text-[13px] leading-snug text-foreground/90">{item.title}</p>
                    </a>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </nav>

      {mobileOpen && (
        <div className="max-h-[calc(100svh-4rem)] overflow-y-auto border-t border-foreground/[0.06] bg-background/90 px-5 pb-6 pt-2 lg:hidden">
          {links.map((link, index) =>
            link.items ? (
              <div key={link.label} className="border-b border-foreground/[0.06]">
                <button type="button" aria-expanded={expanded === index} onClick={() => setExpanded(expanded === index ? -1 : index)} className="flex w-full cursor-pointer items-center justify-between py-4 text-left text-[16px] text-foreground">
                  {link.label}
                  <ChevronDown size={16} className={`text-foreground/50 transition-transform duration-200 ${expanded === index ? "rotate-180" : ""}`} />
                </button>
                {expanded === index && (
                  <div className="flex flex-col pb-3">
                    {link.items.map((item) => (
                      <a key={item.title} href={item.href} className="flex flex-col gap-0.5 rounded-lg px-2 py-2.5">
                        <p className="text-[12px] text-foreground/40">{item.label}</p>
                        <p className="text-[14px] text-foreground/90">{item.title}</p>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <a key={link.label} href={link.href} className="block border-b border-foreground/[0.06] py-4 text-[16px] text-foreground">
                {link.label}
              </a>
            )
          )}
          {secondaryAction && (
            <a href={secondaryAction.href} className="block py-4 text-[16px] text-foreground/60">
              {secondaryAction.label}
            </a>
          )}
        </div>
      )}
    </header>
  );
};

export default SlidingDropdownNav;
