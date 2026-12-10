import { useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import useMenuDialog from "@/components/kit/useMenuDialog";

type MenuLink = { label: string; href: string; current?: boolean };
type MenuAction = { label: string; href: string };

export type SegmentedBarMenuProps = {
  logoText: string;
  logoHref?: string;
  links: MenuLink[];
  secondaryAction?: MenuAction;
  primaryAction?: MenuAction;
  menuLabel?: string;
  className?: string;
  ariaLabel?: string;
};

const BASE = "var(--card)";
const SOFT_TONE = "var(--secondary)";
const DEEP_TONE = "var(--muted)";
const PRIMARY_TONES: [string, string] = ["color-mix(in oklab, var(--primary) 84%, var(--primary-foreground))", "color-mix(in oklab, var(--primary) 70%, var(--primary-foreground))"];
const ROLL = "cubic-bezier(.76,0,.24,1)";
const SOFT = "cubic-bezier(.22,1,.36,1)";

const BLOB_EASE = { out: "cubic-bezier(.33,1,.68,1)", inOut: "cubic-bezier(.65,0,.35,1)" };
const BLOB_TOTAL = 0.7;
const BLOB_OUT = 1.8;
const BLOB_STEPS = [
  { g: 0, d: 0, t: 0.42, e: "out", x: -0.25, y: -0.2, s: 0.9 },
  { g: 0, d: 0.05, t: 0.42, e: "out", x: 0.2, y: -0.25, s: 0.9 },
  { g: 0, d: 0.04, t: 0.42, e: "out", x: 0.25, y: 0.2, s: 0.9 },
  { g: 0, d: 0.09, t: 0.42, e: "out", x: -0.2, y: 0.25, s: 0.9 },
  { g: 0, d: 0.06, t: 0.55, e: "inOut", x: 0, y: 0, s: 2.3 },
  { g: 1, d: 0.14, t: 0.42, e: "out", x: -0.25, y: -0.2, s: 0.9 },
  { g: 1, d: 0.19, t: 0.42, e: "out", x: 0.2, y: -0.25, s: 0.9 },
  { g: 1, d: 0.18, t: 0.42, e: "out", x: 0.25, y: 0.2, s: 0.9 },
  { g: 1, d: 0.23, t: 0.42, e: "out", x: -0.2, y: 0.25, s: 0.9 },
  { g: 1, d: 0.2, t: 0.5, e: "inOut", x: 0, y: 0, s: 2.3 },
] as const;

const Blob = ({ colors }: { colors: [string, string] }) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const layer = ref.current;
    const host = layer?.parentElement;
    if (!layer || !host) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const dots = Array.from(layer.children) as HTMLElement[];
    let runs: Animation[] = [];

    const enter = (x: number, y: number) => {
      if (still.matches) return;
      if (runs.length) {
        runs.forEach((run) => {
          run.updatePlaybackRate(1);
          run.play();
        });
        return;
      }
      const w = host.offsetWidth;
      const h = host.offsetHeight;
      const diag = Math.hypot(w, h);
      dots.forEach((dot, i) => {
        const step = BLOB_STEPS[i];
        const size = diag * step.s;
        dot.style.width = `${size}px`;
        dot.style.height = `${size}px`;
        dot.style.left = `${x + step.x * w - size / 2}px`;
        dot.style.top = `${y + step.y * h - size / 2}px`;
      });
      runs = dots.map((dot, i) => {
        const step = BLOB_STEPS[i];
        return dot.animate([{ transform: "scale(0)" }, { transform: "scale(1)" }], {
          duration: step.t * 1000,
          delay: step.d * 1000,
          endDelay: (BLOB_TOTAL - step.d - step.t) * 1000,
          easing: BLOB_EASE[step.e],
          fill: "both",
        });
      });
    };

    const leave = () => {
      if (!runs.length) return;
      const current = runs;
      current.forEach((run) => {
        run.updatePlaybackRate(-BLOB_OUT);
        run.play();
      });
      Promise.all(current.map((run) => run.finished))
        .then(() => {
          if (runs !== current || current[0].playbackRate > 0) return;
          current.forEach((run) => run.cancel());
          runs = [];
        })
        .catch(() => {});
    };

    const onEnter = (e: MouseEvent) => {
      if (!fine.matches) return;
      const rect = host.getBoundingClientRect();
      let x = e.clientX - rect.left;
      let y = e.clientY - rect.top;
      const edges = [x, rect.width - x, y, rect.height - y];
      const near = edges.indexOf(Math.min(...edges));
      if (near === 0) x = 0;
      if (near === 1) x = rect.width;
      if (near === 2) y = 0;
      if (near === 3) y = rect.height;
      enter(x, y);
    };
    const onLeave = () => {
      if (fine.matches && host.matches(":focus-visible")) return;
      leave();
    };
    const onFocus = () => {
      if (host.matches(":focus-visible")) enter(host.offsetWidth / 2, host.offsetHeight);
    };
    const onBlur = () => {
      if (!host.matches(":hover")) leave();
    };

    host.addEventListener("mouseenter", onEnter);
    host.addEventListener("mouseleave", onLeave);
    host.addEventListener("focusin", onFocus);
    host.addEventListener("focusout", onBlur);
    return () => {
      host.removeEventListener("mouseenter", onEnter);
      host.removeEventListener("mouseleave", onLeave);
      host.removeEventListener("focusin", onFocus);
      host.removeEventListener("focusout", onBlur);
      runs.forEach((run) => run.cancel());
    };
  }, []);

  return (
    <div ref={ref} aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {BLOB_STEPS.map((step, i) => (
        <div key={i} className="absolute scale-0 rounded-full" style={{ background: colors[step.g] }} />
      ))}
    </div>
  );
};

const Roll = ({ children }: { children: ReactNode }) => (
  <div className="relative z-[1] overflow-hidden">
    <div className="flex items-center justify-center transition-transform delay-[60ms] duration-[600ms] ease-[cubic-bezier(.76,0,.24,1)] group-hover/bar:-translate-y-full group-focus-visible/bar:-translate-y-full motion-reduce:transition-none">{children}</div>
    <div aria-hidden="true" className="absolute inset-0 flex translate-y-full items-center justify-center transition-transform delay-[60ms] duration-[600ms] ease-[cubic-bezier(.76,0,.24,1)] group-hover/bar:translate-y-0 group-focus-visible/bar:translate-y-0 motion-reduce:transition-none">{children}</div>
  </div>
);

const SegmentedBarMenu = ({
  logoText,
  logoHref = "#",
  links,
  secondaryAction,
  primaryAction,
  menuLabel = "Menu",
  className = "",
  ariaLabel = "Main",
}: SegmentedBarMenuProps) => {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [authWidth, setAuthWidth] = useState<number>();
  const panelRef = useRef<HTMLElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const authRef = useRef<HTMLDivElement>(null);
  const lockUntil = useRef(0);
  const panelId = `menu${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const close = () => setOpen(false);
  useMenuDialog(open, panelRef, close);

  const toggle = () => {
    const now = performance.now();
    if (now < lockUntil.current) return;
    const next = !open;
    lockUntil.current = now + (next ? 900 : 950);
    setOpen(next);
  };

  useLayoutEffect(() => {
    const inner = authRef.current;
    if (!inner) return;
    const ro = new ResizeObserver(() => setAuthWidth(inner.offsetWidth));
    ro.observe(inner);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    const bar = barRef.current;
    if (!bar || reduce) return;
    const items = Array.from(bar.querySelectorAll<HTMLElement>("[data-segment]"));
    const runs = items.map((item, i) =>
      item.animate([{ clipPath: "inset(100% 0 0 0)" }, { clipPath: "inset(0 0 0 0)" }], { duration: 600, delay: 400 + i * 80, easing: ROLL, fill: "backwards" }),
    );
    return () => runs.forEach((run) => run.cancel());
  }, [reduce]);

  if (links.length === 0) return null;

  const width = (delayed: boolean) => (reduce ? "none" : `width .45s ${ROLL} ${delayed ? ".5s" : "0s"}, margin .45s ${ROLL} ${delayed ? ".5s" : "0s"}`);
  const rise = (i: number, from: string): CSSProperties => ({
    opacity: open ? 1 : 0,
    transform: open ? "translateY(0)" : `translateY(${from})`,
    transition: reduce ? "none" : open ? `opacity .6s ${0.7 + i * 0.06}s, transform .9s ${SOFT} ${0.7 + i * 0.06}s` : "opacity .25s, transform 0s .5s",
  });
  const stroke = (angle: number): CSSProperties => ({
    top: open ? "2.5px" : angle > 0 ? "0px" : "5px",
    transform: open ? `rotate(${angle}deg)` : "rotate(0deg)",
    transition: reduce ? "none" : `top .35s ${ROLL}, transform .35s ${ROLL}`,
  });

  return (
    <header className={`pointer-events-none fixed inset-x-0 top-0 z-50 text-foreground [--u:1.488vw] min-[1080px]:[--u:1vw] ${className}`}>
      <div
        aria-hidden="true"
        onClick={close}
        className="fixed inset-0 cursor-pointer bg-black/55"
        style={{
          opacity: open ? 1 : 0,
          visibility: open ? "visible" : "hidden",
          pointerEvents: open ? "auto" : "none",
          transition: reduce ? "none" : open ? "opacity .5s, visibility 0s" : "opacity .5s .2s, visibility 0s .7s",
        }}
      />

      <div ref={barRef} className="pointer-events-auto absolute inset-x-3 top-3 lg:inset-x-auto lg:left-1/2 lg:top-[calc(var(--u)*1.25)] lg:-translate-x-1/2">
        <div className="flex gap-[2px]">
          <a
            href={logoHref}
            data-segment
            onClick={() => open && close()}
            className="group/bar relative flex h-[3.25rem] w-[38%] cursor-pointer shrink-0 items-center justify-center overflow-hidden rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-foreground lg:h-[calc(var(--u)*4)] lg:w-[calc(var(--u)*8.5625)] lg:rounded-[calc(var(--u)*0.125)]"
            style={{ background: BASE }}
          >
            <Blob colors={[SOFT_TONE, DEEP_TONE]} />
            <Roll>
              <p className="whitespace-nowrap text-[1.35rem] font-semibold leading-none tracking-[-0.06em] lg:text-[calc(var(--u)*1.75)]">{logoText}</p>
            </Roll>
          </a>

          <button
            type="button"
            data-segment
            aria-expanded={open}
            aria-controls={panelId}
            onClick={toggle}
            className={`group/bar relative flex h-[3.25rem] flex-1 cursor-pointer items-center justify-center overflow-hidden rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-foreground lg:h-[calc(var(--u)*4)] lg:flex-none lg:rounded-[calc(var(--u)*0.125)] ${open ? "lg:w-[calc(var(--u)*38.3125-2px)]" : "lg:w-[calc(var(--u)*8.5625)]"}`}
            style={{ background: BASE, transition: width(!open) }}
          >
            <Blob colors={[SOFT_TONE, DEEP_TONE]} />
            <Roll>
              <div aria-hidden="true" className="relative mr-[0.6rem] h-[7px] w-[18px] shrink-0 lg:mr-[calc(var(--u)*0.6875)]">
                <div className="absolute left-0 h-[2px] w-full rounded-[1px] bg-current" style={stroke(45)} />
                <div className="absolute left-0 h-[2px] w-full rounded-[1px] bg-current" style={stroke(-45)} />
              </div>
              <p className="whitespace-nowrap text-[0.875rem] font-medium leading-none lg:text-[calc(var(--u)*0.9375)]">{menuLabel}</p>
            </Roll>
          </button>

          {(secondaryAction || primaryAction) && (
            <div
              inert={open}
              className="hidden overflow-hidden lg:block"
              style={{ width: open ? 0 : authWidth, marginLeft: open ? -2 : 0, transition: width(!open) }}
            >
              <div ref={authRef} className="flex w-max gap-[2px]">
                {secondaryAction && (
                  <a
                    href={secondaryAction.href}
                    data-segment
                    className="group/bar relative flex h-[calc(var(--u)*4)] cursor-pointer items-center overflow-hidden rounded-[calc(var(--u)*0.125)] px-[calc(var(--u)*1.5)] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground"
                    style={{ background: SOFT_TONE }}
                  >
                    <Blob colors={[DEEP_TONE, BASE]} />
                    <Roll>
                      <p className="whitespace-nowrap text-[calc(var(--u)*0.9375)] font-medium leading-none">{secondaryAction.label}</p>
                    </Roll>
                  </a>
                )}
                {primaryAction && (
                  <a
                    href={primaryAction.href}
                    data-segment
                    className="group/bar relative flex h-[calc(var(--u)*4)] cursor-pointer items-center overflow-hidden rounded-[calc(var(--u)*0.125)] bg-primary px-[calc(var(--u)*1.25)] text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground"
                  >
                    <Blob colors={PRIMARY_TONES} />
                    <Roll>
                      <p className="whitespace-nowrap text-[calc(var(--u)*0.9375)] font-medium leading-none">{primaryAction.label}</p>
                    </Roll>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        <nav
          ref={panelRef}
          id={panelId}
          aria-label={ariaLabel}
          className="absolute left-1/2 top-[calc(100%+2px)] text-left max-h-[calc(100dvh-5.5rem)] w-full -translate-x-1/2 overflow-y-auto overscroll-contain rounded-[2px] lg:max-h-none lg:w-[calc(var(--u)*46.875)] lg:overflow-visible lg:rounded-[calc(var(--u)*0.125)]"
          style={{
            background: BASE,
            clipPath: open ? "inset(0 0 0 0)" : "inset(0 0 100% 0)",
            visibility: open ? "visible" : "hidden",
            transition: reduce ? "none" : open ? `clip-path .7s ${ROLL} .45s, visibility 0s` : `clip-path .5s ${ROLL}, visibility 0s .5s`,
          }}
        >
          <div className="p-5 lg:p-[calc(var(--u)*2.5)]">
            <div>
              <div className="w-full">
                <ul>
                  {links.map((link, i) => (
                    <li
                      key={`${i}-${link.href}`}
                      className="flex h-[3.5rem] items-center border-b border-foreground/10 py-[0.4rem] lg:h-[calc(var(--u)*3.9)] lg:py-[calc(var(--u)*0.35)]"
                      style={rise(i, "40%")}
                    >
                      <a
                        href={link.href}
                        aria-current={link.current ? "page" : undefined}
                        onClick={close}
                        className="group/link relative isolate inline-flex h-full cursor-pointer items-center pr-[0.9rem] outline-none transition-[padding] duration-700 ease-[cubic-bezier(.22,1,.36,1)] hover:pl-2 focus-visible:pl-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground motion-reduce:transition-none lg:pr-[calc(var(--u)*1.1)] lg:hover:pl-[calc(var(--u)*0.625)] lg:focus-visible:pl-[calc(var(--u)*0.625)]"
                      >
                        <div
                          aria-hidden="true"
                          className="absolute inset-0 -z-10 origin-left scale-x-0 transition-transform duration-700 ease-[cubic-bezier(.22,1,.36,1)] group-hover/link:scale-x-100 group-focus-visible/link:scale-x-100 motion-reduce:transition-none"
                          style={{ background: SOFT_TONE }}
                        />
                        <p className="whitespace-nowrap text-[1.75rem] font-medium leading-none tracking-[-0.03em] lg:text-[calc(var(--u)*2.1875)]">{link.label}</p>
                        <svg
                          viewBox="0 0 20 20"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                          className="ml-3 size-5 shrink-0 -translate-x-[40%] opacity-0 transition-[opacity,transform] duration-[450ms,700ms] ease-[ease,cubic-bezier(.22,1,.36,1)] group-hover/link:translate-x-0 group-hover/link:opacity-100 group-focus-visible/link:translate-x-0 group-focus-visible/link:opacity-100 motion-reduce:transition-none lg:ml-[calc(var(--u)*0.75)] lg:size-[calc(var(--u)*1.25)]"
                        >
                          <path d="M4 10h12M11 5l5 5-5 5" />
                        </svg>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

            </div>

            {(secondaryAction || primaryAction) && (
              <div className="mt-5 lg:mt-[calc(var(--u)*1.75)]" style={rise(links.length, "40%")}>
                {(secondaryAction || primaryAction) && (
                  <div className="grid grid-cols-2 gap-[2px]">
                    {secondaryAction && (
                      <a
                        href={secondaryAction.href}
                        onClick={close}
                        className="group/bar relative flex h-[3.25rem] cursor-pointer items-center justify-center overflow-hidden rounded-[2px] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground lg:h-[calc(var(--u)*4)]"
                        style={{ background: SOFT_TONE }}
                      >
                        <Blob colors={[DEEP_TONE, BASE]} />
                        <Roll>
                          <p className="whitespace-nowrap text-[0.875rem] font-medium leading-none lg:text-[calc(var(--u)*0.9375)]">{secondaryAction.label}</p>
                        </Roll>
                      </a>
                    )}
                    {primaryAction && (
                      <a
                        href={primaryAction.href}
                        onClick={close}
                        className={`group/bar relative flex h-[3.25rem] cursor-pointer items-center justify-center overflow-hidden rounded-[2px] bg-primary text-primary-foreground outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground lg:h-[calc(var(--u)*4)] ${secondaryAction ? "" : "col-span-2"}`}
                      >
                        <Blob colors={PRIMARY_TONES} />
                        <Roll>
                          <p className="whitespace-nowrap text-[0.875rem] font-medium leading-none lg:text-[calc(var(--u)*0.9375)]">{primaryAction.label}</p>
                        </Roll>
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </nav>
      </div>
    </header>
  );
};

export default SegmentedBarMenu;
