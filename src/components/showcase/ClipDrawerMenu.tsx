import { useRef, useState, type CSSProperties } from "react";
import useMenuDialog from "@/components/kit/useMenuDialog";

type DrawerLink = { label: string; href: string; children?: { label: string; href: string }[] };

type ClipDrawerMenuProps = {
  eyebrow?: string;
  links: DrawerLink[];
  socials?: { label: string; href: string }[];
  cta?: { label: string; href: string };
  menuLabel?: string;
  closeLabel?: string;
  className?: string;
  ariaLabel?: string;
};

const delay = (index: number) => ({ "--d": `${0.25 + index * 0.05}s` }) as CSSProperties;

const ClipDrawerMenu = ({ eyebrow = "Navigation", links, socials = [], cta, menuLabel = "Menu", closeLabel = "Close navigation", className = "", ariaLabel = "Main menu" }: ClipDrawerMenuProps) => {
  const [open, setOpen] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const close = () => setOpen(false);
  useMenuDialog(open, panelRef, close, false);

  return (
    <div
      data-open={open}
      className={`group/dr pointer-events-none fixed inset-0 z-30 text-foreground [--e:cubic-bezier(0.165,0.84,0.44,1)] motion-reduce:**:transition-none! motion-reduce:**:before:transition-none! ${className}`}
    >
      <button
        type="button"
        aria-controls="clip-drawer-panel"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="group/tg pointer-events-auto absolute right-3 top-3 z-[2] h-11 w-[6.25rem] cursor-pointer overflow-hidden rounded-full bg-card text-foreground transition-[width,color,background-color] duration-[600ms,400ms,400ms] ease-[var(--e)] group-data-[open=true]/dr:w-11 group-data-[open=true]/dr:bg-foreground group-data-[open=true]/dr:text-card min-[880px]:right-4 min-[880px]:top-4"
      >
        <div className="absolute left-4 top-1/2 -translate-y-1/2 text-[1rem] leading-none transition-opacity duration-200 ease-[var(--e)] group-data-[open=true]/dr:opacity-0">
          <div className="h-[1em] overflow-hidden">
            <div className="transition-transform duration-[600ms] ease-[var(--e)] [@media(hover:hover)]:group-hover/tg:-translate-y-[1em]">
              <p className="leading-none">{menuLabel}</p>
              <p aria-hidden="true" className="leading-none">{menuLabel}</p>
            </div>
          </div>
        </div>
        <div
          aria-hidden="true"
          className="absolute right-3 top-1/2 grid size-5 -translate-y-1/2 rotate-45 place-items-center transition-transform duration-[600ms] ease-[var(--e)] group-data-[open=true]/dr:rotate-0 [@media(hover:hover)]:group-hover/tg:rotate-[135deg] [@media(hover:hover)]:group-data-[open=true]/dr:group-hover/tg:rotate-90"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block size-[1.125rem]">
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </div>
      </button>

      <div className="pointer-events-none absolute inset-0 group-data-[open=true]/dr:pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label={closeLabel}
          onClick={close}
          className="pointer-events-none absolute inset-0 cursor-pointer bg-foreground/50 opacity-0 backdrop-blur-[0.625rem] transition-opacity duration-[600ms] ease-in-out group-data-[open=true]/dr:pointer-events-auto group-data-[open=true]/dr:opacity-100"
        />

        <aside
          ref={panelRef}
          id="clip-drawer-panel"
          role="dialog"
          aria-modal="true"
          aria-label={ariaLabel}
          aria-hidden={!open}
          inert={!open}
          className="pointer-events-none absolute inset-1 flex w-[calc(100%-0.5rem)] max-w-none flex-col rounded-3xl bg-card px-4 pb-5 pt-[6.25rem] will-change-[clip-path] [clip-path:inset(0_-1px_0_100%_round_24px)] transition-[clip-path] duration-[600ms] ease-[var(--e)] group-data-[open=true]/dr:pointer-events-auto group-data-[open=true]/dr:[clip-path:inset(0_round_24px)] min-[880px]:inset-auto min-[880px]:bottom-2 min-[880px]:right-2 min-[880px]:top-2 min-[880px]:w-[35rem] min-[880px]:max-w-full min-[880px]:pb-[1.375rem] min-[880px]:pl-7 min-[880px]:pr-5 min-[880px]:pt-40"
        >
          <div className="relative mb-8 min-h-[1.2em] w-full overflow-hidden">
            <div
              style={delay(0)}
              className="relative z-[2] flex w-full translate-y-full overflow-hidden transition-transform duration-[800ms] ease-[var(--e)] group-data-[open=true]/dr:translate-y-0 group-data-[open=true]/dr:[transition-delay:var(--d)]"
            >
              <p className="text-[0.875rem] text-muted-foreground min-[880px]:text-[1rem]">{eyebrow}</p>
            </div>
          </div>

          <nav aria-label={ariaLabel} className="flex flex-col">
            {links.map((link, index) =>
              link.children ? (
                <div
                  key={link.label}
                  className="group/item group/svc relative -ml-2 w-full overflow-hidden rounded-[1.25rem] px-2 before:absolute before:inset-0 before:-z-[1] before:translate-y-[101%] before:rounded-[1.25rem] before:bg-foreground before:transition-transform before:duration-[800ms] before:ease-[var(--e)] before:content-[''] [@media(hover:hover)]:group-data-[open=true]/dr:hover:before:translate-y-0"
                >
                  <div
                    style={delay(index)}
                    className="relative z-[2] flex w-full translate-y-full overflow-hidden transition-transform duration-[800ms] ease-[var(--e)] group-data-[open=true]/dr:translate-y-0 group-data-[open=true]/dr:[transition-delay:var(--d)]"
                  >
                    <div className="w-full">
                      <button type="button" className="-mb-1 flex w-full cursor-pointer items-center justify-between text-left text-[2.5rem] leading-[1.1] min-[880px]:text-[3.25rem]">
                        <p className="block pb-[3px] [text-shadow:0_1em_0_var(--card)] transition-transform duration-[800ms] ease-[var(--e)] [@media(hover:hover)]:group-data-[open=true]/dr:group-hover/item:-translate-y-[1em]">{link.label}</p>
                        <div aria-hidden="true" className="text-[1.75rem] leading-none transition-transform duration-[600ms] ease-[var(--e)] group-hover/svc:translate-y-0.5 group-hover/svc:-rotate-180 group-has-[:focus-visible]/svc:translate-y-0.5 group-has-[:focus-visible]/svc:-rotate-180 [@media(hover:hover)]:group-data-[open=true]/dr:group-hover/item:text-card">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block size-[1em]">
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </div>
                      </button>
                      <div className="pointer-events-none invisible relative z-[1] grid grid-rows-[0fr] overflow-hidden opacity-0 [transition:grid-template-rows_0.6s_var(--e),opacity_0.2s_ease,visibility_0s_linear_0.6s] group-hover/svc:pointer-events-auto group-hover/svc:visible group-hover/svc:grid-rows-[1fr] group-hover/svc:opacity-100 group-hover/svc:[transition:grid-template-rows_0.6s_var(--e),opacity_0.2s_ease,visibility_0s_linear] group-has-[:focus-visible]/svc:pointer-events-auto group-has-[:focus-visible]/svc:visible group-has-[:focus-visible]/svc:grid-rows-[1fr] group-has-[:focus-visible]/svc:opacity-100 group-has-[:focus-visible]/svc:[transition:grid-template-rows_0.6s_var(--e),opacity_0.2s_ease,visibility_0s_linear]">
                        <div className="min-h-0 overflow-hidden">
                          <div className="flex -translate-y-1.5 flex-wrap gap-1 pb-2.5 pl-1 pt-1 opacity-0 transition-[opacity,transform] duration-[250ms,600ms] ease-[ease,var(--e)] group-hover/svc:translate-y-0 group-hover/svc:opacity-100 group-hover/svc:delay-[120ms] group-has-[:focus-visible]/svc:translate-y-0 group-has-[:focus-visible]/svc:opacity-100 group-has-[:focus-visible]/svc:delay-[120ms]">
                            {link.children.map((child) => (
                              <a
                                key={child.label}
                                href={child.href}
                                onClick={close}
                                className="inline-flex max-w-full items-center rounded-xl bg-card/10 px-3 py-[0.1875rem] text-[1.125rem] leading-[1.2] text-card/75 transition-colors duration-300 ease-in-out hover:text-card"
                              >
                                <p>{child.label}</p>
                              </a>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={close}
                  className="group/item relative -ml-2 -mb-1 flex w-full items-center justify-between overflow-hidden rounded-[1.25rem] px-2 text-[2.5rem] leading-[1.1] before:absolute before:inset-0 before:-z-[1] before:translate-y-[101%] before:rounded-[1.25rem] before:bg-foreground before:transition-transform before:duration-[800ms] before:ease-[var(--e)] before:content-[''] min-[880px]:text-[3.25rem] [@media(hover:hover)]:group-data-[open=true]/dr:hover:before:translate-y-0"
                >
                  <div
                    style={delay(index)}
                    className="relative z-[2] flex w-full translate-y-full overflow-hidden transition-transform duration-[800ms] ease-[var(--e)] group-data-[open=true]/dr:translate-y-0 group-data-[open=true]/dr:[transition-delay:var(--d)]"
                  >
                    <p className="block pb-[3px] [text-shadow:0_1em_0_var(--card)] transition-transform duration-[800ms] ease-[var(--e)] [@media(hover:hover)]:group-data-[open=true]/dr:group-hover/item:-translate-y-[1em]">{link.label}</p>
                  </div>
                </a>
              )
            )}
          </nav>

          <div aria-hidden="true" className="my-10 h-px w-full origin-right scale-x-0 bg-foreground/15 transition-transform duration-[1200ms] ease-[var(--e)] group-data-[open=true]/dr:scale-x-100 group-data-[open=true]/dr:delay-200" />

          <div className="flex h-full flex-col justify-between gap-6">
            <div className="flex h-full flex-col gap-2">
              {socials.map((social, index) => (
                <a
                  key={social.label}
                  href={social.href}
                  onClick={close}
                  className="group/item relative -ml-2 w-max overflow-hidden rounded-[0.875rem] px-2 text-[1.25rem] leading-[1.1] before:absolute before:inset-0 before:-z-[1] before:translate-y-[101%] before:rounded-[0.875rem] before:bg-foreground before:transition-transform before:duration-[800ms] before:ease-[var(--e)] before:content-[''] min-[880px]:text-[1.5rem] [@media(hover:hover)]:group-data-[open=true]/dr:hover:before:translate-y-0"
                >
                  <div
                    style={delay(index)}
                    className="relative z-[2] flex w-full translate-y-full overflow-hidden transition-transform duration-[800ms] ease-[var(--e)] group-data-[open=true]/dr:translate-y-0 group-data-[open=true]/dr:[transition-delay:var(--d)]"
                  >
                    <p className="block pb-[3px] [text-shadow:0_1em_0_var(--card)] transition-transform duration-[800ms] ease-[var(--e)] [@media(hover:hover)]:group-data-[open=true]/dr:group-hover/item:-translate-y-[1em]">{social.label}</p>
                  </div>
                </a>
              ))}
            </div>

            {cta && (
              <div className="flex w-full items-center justify-between">
                <div className="w-full overflow-hidden">
                  <div
                    style={delay(0)}
                    className="relative z-[2] block w-full translate-y-full overflow-hidden transition-transform duration-[800ms] ease-[var(--e)] group-data-[open=true]/dr:translate-y-0 group-data-[open=true]/dr:[transition-delay:var(--d)]"
                  >
                    <a href={cta.href} onClick={close} className="group/btn relative flex h-12 w-full items-center text-[1rem] leading-none text-card">
                      <div className="relative z-[1] flex h-12 w-full items-center justify-center whitespace-nowrap rounded-[1.25rem] bg-foreground px-7 transition-all duration-[600ms] ease-[var(--e)] [@media(hover:hover)]:group-hover/btn:w-[calc(100%-3.25rem)]">
                        <div className="h-[1.1em] overflow-hidden">
                          <p className="leading-[1.1] [text-shadow:0_1.12em_0_currentColor] transition-transform duration-[600ms] ease-[var(--e)] [@media(hover:hover)]:group-hover/btn:-translate-y-[1.12em]">{cta.label}</p>
                        </div>
                      </div>
                      <div className="absolute right-0 flex h-12 w-12 origin-left scale-0 items-center justify-center rounded-[1.25rem] bg-foreground transition-all duration-[600ms] ease-[var(--e)] [@media(hover:hover)]:group-hover/btn:scale-100">
                        <div aria-hidden="true" className="grid size-full -translate-x-full -rotate-90 place-items-center transition-all duration-300 delay-100 ease-[var(--e)] [@media(hover:hover)]:group-hover/btn:translate-x-0">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block size-[1.125rem]">
                            <path d="m6 9 6 6 6-6" />
                          </svg>
                        </div>
                      </div>
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};

export default ClipDrawerMenu;
