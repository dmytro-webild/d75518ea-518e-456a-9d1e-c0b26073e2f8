import { useEffect, useId, useRef, useState } from "react";
import gsap from "gsap";
import useMenuDialog from "@/components/kit/useMenuDialog";

type MenuLink = { label: string; href: string };

type NewsItem = {
  source: string;
  date: string;
  year?: string;
  text: string;
  tag: string;
  imageSrc: string;
  imageAlt: string;
  href: string;
};

type ScatterNewsMenuProps = {
  links: MenuLink[];
  socials?: MenuLink[];
  socialsTitle?: string;
  news?: NewsItem[];
  more?: MenuLink;
  className?: string;
  ariaLabel?: string;
};

const SCOOP = {
  WebkitMask:
    "radial-gradient(circle at 0 0, transparent 7px, #000 7.5px) 0 0 / 51% 51% no-repeat, radial-gradient(circle at 100% 0, transparent 7px, #000 7.5px) 100% 0 / 51% 51% no-repeat, radial-gradient(circle at 0 100%, transparent 7px, #000 7.5px) 0 100% / 51% 51% no-repeat, radial-gradient(circle at 100% 100%, transparent 7px, #000 7.5px) 100% 100% / 51% 51% no-repeat",
  mask: "radial-gradient(circle at 0 0, transparent 7px, #000 7.5px) 0 0 / 51% 51% no-repeat, radial-gradient(circle at 100% 0, transparent 7px, #000 7.5px) 100% 0 / 51% 51% no-repeat, radial-gradient(circle at 0 100%, transparent 7px, #000 7.5px) 0 100% / 51% 51% no-repeat, radial-gradient(circle at 100% 100%, transparent 7px, #000 7.5px) 100% 100% / 51% 51% no-repeat",
};

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const wide = () => window.matchMedia("(min-width: 880px)").matches;
const rand = gsap.utils.random;

const Arrow = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 16 12" fill="none" aria-hidden="true" className={className}>
    <path d="M9.5 1 14.5 6l-5 5M1 6h13.2" stroke="currentColor" strokeWidth="1.5" />
  </svg>
);

const ScatterNewsMenu = ({ links, socials = [], socialsTitle, news = [], more, className = "", ariaLabel = "Main" }: ScatterNewsMenuProps) => {
  const [open, setOpen] = useState(false);
  const [newsOpen, setNewsOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const newsRef = useRef(false);
  const flying = useRef(false);
  const bodyId = useId();
  const hasNews = news.length > 0 || !!more;

  useEffect(() => {
    newsRef.current = newsOpen;
  }, [newsOpen]);

  useMenuDialog(open, shellRef, () => setOpen(false));

  useEffect(() => {
    const root = rootRef.current;
    const shell = shellRef.current;
    const body = bodyRef.current;
    if (!root || !shell || !body) return;
    const q = gsap.utils.selector(root);
    const k = calm() ? 0 : 1;
    const tl = gsap.timeline({ paused: true });
    if (open) {
      tl.set(body, { scale: 0.95, opacity: 0.5 }, 0)
        .to(body, { scale: 1, opacity: 1, duration: 0.5 * k, ease: "power2.out" }, 0)
        .to(q(".snm-overlay"), { opacity: 1, duration: 0.5 * k }, 0)
        .to(shell, { width: body.offsetWidth, height: body.offsetHeight, duration: 0.5 * k, ease: "power2.inOut" }, 0)
        .set(q(".snm-line"), { scaleX: 0 }, 0)
        .fromTo(q(".snm-link"), { y: "-2rem", opacity: 0 }, { y: 0, opacity: 1, duration: 0.5 * k, stagger: 0.05 * k, ease: "power2.out" }, 0)
        .to(q(".snm-line"), { scaleX: 1, duration: 0.5 * k, stagger: 0.05 * k, ease: "power2.out" }, 0.15 * k)
        .fromTo(q(".snm-social"), { y: "-2rem", opacity: 0 }, { y: 0, opacity: 1, duration: 0.5 * k, stagger: 0.05 * k, ease: "power2.out" }, 0.2 * k);
      if (hasNews && wide()) {
        tl.fromTo(q(".snm-news-btn"), { x: "-1.5rem", opacity: 0 }, { x: 0, opacity: 1, duration: 1 * k, ease: "elastic.out(1.8,1)" }, 0).call(() => setNewsOpen(true), undefined, 0);
      }
    } else {
      const withNews = newsRef.current && wide();
      flying.current = withNews;
      tl.call(() => setNewsOpen(false), undefined, 0)
        .to(shell, { width: 44, height: 44, duration: 0.5 * k, ease: "power2.inOut" }, withNews ? 0.05 * k : 0)
        .to(q(".snm-overlay"), { opacity: 0, duration: 0.5 * k }, 0)
        .to(q(".snm-news-btn"), { opacity: 0, duration: 0.3 * k }, 0.06 * k)
        .to(body, { opacity: 0, duration: 0.4 * k }, 0)
        .to(q(".snm-link, .snm-social"), { y: "-2rem", opacity: 0, duration: 0.4 * k, stagger: 0.05 * k }, 0);
    }
    tl.restart();
    return () => {
      tl.kill();
    };
  }, [open, hasNews]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !hasNews) return;
    const cards = gsap.utils.toArray<HTMLElement>(".snm-card", root);
    gsap.killTweensOf(cards);
    const k = calm() ? 0 : 1;
    const away = flying.current;
    const tl = gsap.timeline({ paused: true });
    if (newsOpen) {
      flying.current = false;
      tl.set(cards, { clearProps: "transform", transformOrigin: "50% 50%" }).fromTo(
        cards,
        { x: "8rem", y: "-2rem", opacity: 0, rotation: () => rand(-8, 8) },
        { x: 0, y: 0, opacity: 1, rotation: 0, duration: 0.55 * k, ease: "power3.out", stagger: 0.05 * k },
      );
    } else {
      tl.to(cards, {
        x: () => (away ? window.innerWidth * 0.3 + rand(40, 220) : rand(-180, 220)),
        y: () => rand(-120, 320),
        rotation: () => rand(-28, 28),
        transformOrigin: () => `${rand(0, 100)}% ${rand(0, 100)}%`,
        opacity: 0,
        duration: (away ? 1 : 0.8) * k,
        ease: away ? "power1.inOut" : "power2.in",
        stagger: { each: (away ? 0.03 : 0.035) * k, from: "random" },
      })
        .set(cards, { x: "8rem", y: "-2rem", rotation: 0, opacity: 0 })
        .call(() => {
          flying.current = false;
        });
    }
    tl.restart();
    return () => {
      tl.kill();
    };
  }, [newsOpen, hasNews]);

  useEffect(() => {
    if (!open) return;
    const fit = () => {
      const shell = shellRef.current;
      const body = bodyRef.current;
      if (shell && body) gsap.set(shell, { width: body.offsetWidth, height: body.offsetHeight });
      if (!wide()) setNewsOpen(false);
    };
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [open]);

  if (!links.length) return null;

  return (
    <div ref={rootRef} className={className}>
      <div
        aria-hidden="true"
        onClick={() => setOpen(false)}
        style={{ pointerEvents: open ? "auto" : "none" }}
        className="snm-overlay fixed inset-0 z-40 cursor-pointer bg-black/70 opacity-0"
      />
      <div className="pointer-events-none fixed right-4 top-4 z-50 flex items-start justify-end gap-4 lg:right-[clamp(1rem,2.5vw,2.25rem)] lg:top-[4dvh]">
        {hasNews && (
          <div
            aria-hidden={!newsOpen}
            inert={!newsOpen || undefined}
            style={{ pointerEvents: newsOpen ? "auto" : "none" }}
            className="hidden h-[92dvh] w-[min(39rem,calc(60vw-4.5rem))] flex-col gap-4 lg:flex xl:w-[min(39rem,calc(72vw-6rem))]"
          >
            {news.map((item) => (
              <a
                key={`${item.source}-${item.date}`}
                href={item.href}
                onClick={() => setOpen(false)}
                style={SCOOP}
                className="snm-card group flex min-h-0 flex-1 basis-0 justify-between gap-4 bg-card/85 p-[0.9rem] text-foreground opacity-0 backdrop-blur will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
              >
                <div className="flex min-w-0 flex-col justify-between pt-1 text-left">
                  <div>
                    <p className="flex flex-wrap items-baseline gap-x-2 text-[1.0625rem] font-semibold leading-tight">
                      {item.source}
                      <Arrow className="w-3.5 self-center transition-transform duration-300 ease-out group-hover:translate-x-1 motion-reduce:transition-none" />
                      {item.date}
                      {item.year && <i className="text-[0.8125rem] font-normal text-foreground/60">({item.year})</i>}
                    </p>
                    <p className="mt-1 max-w-[34ch] text-[0.8125rem] leading-snug text-foreground/75">{item.text}</p>
                  </div>
                  <p className="text-[0.75rem] text-foreground/40">({item.tag})</p>
                </div>
                <div className="aspect-square h-full max-h-[7.5rem] shrink-0 overflow-hidden rounded-[0.75rem]">
                  <img src={item.imageSrc} alt={item.imageAlt} loading="lazy" decoding="async" className="size-full object-cover transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transition-none" />
                </div>
              </a>
            ))}
            {more && (
              <a
                href={more.href}
                onClick={() => setOpen(false)}
                className="snm-card group flex h-[3.25rem] shrink-0 items-center justify-between rounded-[1rem] bg-primary px-4 text-[1rem] leading-none text-primary-foreground opacity-0 will-change-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-foreground/60"
              >
                <p className="origin-left transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transition-none">{more.label}</p>
                <Arrow className="w-4 transition-transform duration-300 ease-out group-hover:translate-x-1 motion-reduce:transition-none" />
              </a>
            )}
          </div>
        )}
        <div ref={shellRef} style={SCOOP} className="pointer-events-auto relative size-11 shrink-0 overflow-clip bg-card/90 text-foreground backdrop-blur">
          <div
            ref={bodyRef}
            id={bodyId}
            aria-hidden={!open}
            inert={!open || undefined}
            className="absolute right-0 top-0 flex h-[92dvh] w-[calc(100vw-2rem)] origin-top-right flex-col justify-between px-[clamp(1.25rem,2.4vw,1.875rem)] pb-[clamp(1.5rem,3vw,2.5rem)] pt-[4.5rem] opacity-0 lg:w-[40vw] xl:w-[28vw]"
          >
            <nav aria-label={ariaLabel}>
              <ul>
                {links.map((link) => (
                  <li key={link.label}>
                    <a
                      href={link.href}
                      onClick={() => setOpen(false)}
                      className="snm-link group flex items-center justify-between py-[0.35em] text-[clamp(2.5rem,3.6vw,3.25rem)] leading-[1.15] tracking-[-0.03em] text-foreground/45 transition-colors duration-300 ease-out hover:text-foreground focus-visible:text-foreground focus-visible:outline-none"
                    >
                      <p className="origin-left transition-transform duration-300 ease-out group-hover:scale-105 motion-reduce:transition-none">{link.label}</p>
                      <Arrow className="w-[clamp(0.9rem,1.1vw,1.1rem)] transition-transform duration-300 ease-out group-hover:translate-x-1 motion-reduce:transition-none" />
                    </a>
                    <div aria-hidden="true" className="snm-line h-px origin-left bg-foreground/10" />
                  </li>
                ))}
              </ul>
            </nav>
            {socials.length > 0 && (
              <div className="text-left">
                {socialsTitle && <p className="snm-social mb-6 text-[0.875rem] text-foreground/60">{socialsTitle}</p>}
                <ul className="flex flex-col gap-1">
                  {socials.map((link) => (
                    <li key={link.label} className="snm-social">
                      <a href={link.href} className="text-[0.875rem] text-foreground transition-opacity duration-300 hover:opacity-60 focus-visible:opacity-60 focus-visible:outline-none">
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {hasNews && (
            <button
              type="button"
              aria-label={newsOpen ? "Hide news" : "Show news"}
              tabIndex={open ? 0 : -1}
              onClick={() => setNewsOpen((value) => !value)}
              className="snm-news-btn absolute left-0 top-0 z-10 hidden size-11 cursor-pointer items-center justify-center text-foreground opacity-0 lg:flex"
            >
              <Arrow className={`w-[35%] transition-transform duration-300 ease-out motion-reduce:transition-none ${newsOpen ? "rotate-0" : "rotate-180"}`} />
            </button>
          )}
          <button
            type="button"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls={bodyId}
            onClick={() => setOpen((value) => !value)}
            className="absolute right-0 top-0 z-10 flex size-11 cursor-pointer items-center justify-center text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-foreground/60"
          >
            <div aria-hidden="true" className="relative h-3 w-4">
              <div
                className={`absolute left-0 h-[1.5px] w-full bg-current transition-transform duration-[400ms] ease-[cubic-bezier(0,0,0,1)] motion-reduce:transition-none ${open ? "top-[5px] rotate-45" : "top-[2px]"}`}
              />
              <div
                className={`absolute left-0 h-[1.5px] w-full bg-current transition-transform duration-[400ms] ease-[cubic-bezier(0,0,0,1)] motion-reduce:transition-none ${open ? "top-[5px] -rotate-45" : "top-[8px]"}`}
              />
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};

export default ScatterNewsMenu;
