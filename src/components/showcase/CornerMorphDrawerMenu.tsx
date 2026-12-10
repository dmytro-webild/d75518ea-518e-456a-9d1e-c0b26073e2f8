import { useRef, useState } from "react";
import useMenuDialog from "@/components/kit/useMenuDialog";

type DrawerLink = { label: string; href: string };

type CornerMorphDrawerMenuProps = {
  brand: string;
  brandHref?: string;
  links: DrawerLink[];
  menuLabel?: string;
  closeLabel?: string;
  className?: string;
  ariaLabel?: string;
};

const QUINT = "cubic-bezier(.22,1,.36,1)";

const CornerMorphDrawerMenu = ({
  brand,
  brandHref = "#",
  links,
  menuLabel = "Menu",
  closeLabel = "Close menu",
  className = "",
  ariaLabel = "Main",
}: CornerMorphDrawerMenuProps) => {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const close = () => setOpen(false);
  useMenuDialog(open, panelRef, close);

  return (
    <div className={className}>
      <header className="pointer-events-none fixed inset-x-0 top-0 z-30 flex h-[72px] items-center justify-between px-5 lg:px-7">
        <a href={brandHref} className="pointer-events-auto cursor-pointer text-[1.125rem] tracking-[-0.01em] text-foreground">
          {brand}
        </a>
        <button
          type="button"
          aria-expanded={open}
          aria-label={menuLabel}
          onClick={() => setOpen(true)}
          className="pointer-events-auto flex h-10 cursor-pointer items-center gap-3 rounded-full px-2 text-foreground"
        >
          <p className="hidden text-[0.8125rem] lg:block">{menuLabel}</p>
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[22px] w-[22px]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="M4 7h16M4 12h16M4 17h16" />
          </svg>
        </button>
      </header>

      <div
        aria-hidden="true"
        onClick={close}
        className="fixed inset-0 z-40 cursor-pointer bg-black/40 backdrop-blur-2xl transition-[opacity,visibility] motion-reduce:duration-[1ms]"
        style={{
          opacity: open ? 1 : 0,
          visibility: open ? "visible" : "hidden",
          transitionDuration: open ? "500ms" : "200ms",
          transitionTimingFunction: QUINT,
        }}
      />

      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel}
        inert={!open}
        className="fixed bottom-4 left-4 right-4 top-4 z-50 overflow-hidden bg-card text-card-foreground transition-[clip-path,visibility] motion-reduce:duration-[1ms] lg:left-auto lg:w-[min(30vw,440px)] lg:min-w-[380px]"
        style={{
          clipPath: open ? "inset(0px 0px 0px 0px round 10px)" : "inset(0px 0px calc(100% - 38px) calc(100% - 38px) round 19px)",
          visibility: open ? "visible" : "hidden",
          transitionDuration: open ? "500ms, 0s" : "200ms, 0s",
          transitionDelay: open ? "0s, 0s" : "0s, 200ms",
          transitionTimingFunction: QUINT,
        }}
      >
        <button
          type="button"
          aria-label={closeLabel}
          onClick={close}
          className="absolute right-[2px] top-[2px] flex h-9 cursor-pointer w-9 items-center justify-center rounded-full text-card-foreground transition-colors hover:bg-foreground/10"
        >
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>

        <nav aria-label={ariaLabel} className="flex h-full flex-col px-7 text-left pb-8 pt-20 lg:px-11">
          <ul className="group/list flex flex-col gap-1">
            {links.map((link, i) => (
              <li
                key={link.label}
                className="transition-[opacity,transform] motion-reduce:!translate-y-0 motion-reduce:duration-[1ms]"
                style={{
                  opacity: open ? 1 : 0,
                  transform: open ? "translateY(0)" : "translateY(1em)",
                  transitionDuration: open ? "600ms" : "150ms",
                  transitionDelay: open ? `${180 + i * 50}ms` : "0ms",
                  transitionTimingFunction: QUINT,
                }}
              >
                <a
                  href={link.href}
                  onClick={close}
                  className="block cursor-pointer py-1 text-[clamp(2rem,3.4vw,2.75rem)] leading-[1.15] tracking-[-0.01em] transition-opacity duration-300 hover:opacity-100 focus-visible:opacity-100 group-hover/list:opacity-30 group-hover/list:hover:opacity-100"
                  style={{ fontFamily: "var(--font-heading)" }}
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>

        </nav>
      </div>
    </div>
  );
};

export default CornerMorphDrawerMenu;
