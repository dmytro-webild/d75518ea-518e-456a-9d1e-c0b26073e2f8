"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import useMenuDialog from "@/components/kit/useMenuDialog";
import PebbleTexture from "@/components/kit/PebbleTexture";
import { localMediaSrc } from "@/components/kit/mediaSrc";

type NavItem = { name: string; href: string };
type Social = { label: string; href: string; icon?: "instagram" | "tiktok" | "x" | "twitch" | "youtube" };
type LegalLink = { text: string; href: string };
type SoundSrc = { hover?: string; click?: string; toggleOn?: string; toggleOff?: string };

type NavbarSlantMenuProps = {
  brand?: string;
  navItems?: NavItem[];
  socials?: Social[];
  copyright?: string;
  note?: string;
  legalLinks?: LegalLink[];
  credit?: string;
  menuText?: string;
  closeText?: string;
  sound?: boolean;
  soundSrc?: SoundSrc;
  soundOffText?: string;
  soundOnText?: string;
  emblem?: string[];
  menuButtonClassName?: string;
};

const REVEAL = [0.16, 1, 0.3, 1] as const;
const BUCKET = "https://storage.googleapis.com/webild/default/templates/jettas/";

const SocialIcon = ({ icon }: { icon?: Social["icon"] }) => {
  if (icon === "tiktok")
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-full">
        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.59c.27 0 .53.04.78.12V9.77a5.68 5.68 0 1 0 4.9 5.63V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.28 4.28 0 0 1-3.24-1.48Z" />
      </svg>
    );
  if (icon === "x")
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-full">
        <path d="M17.75 3h3.07l-6.7 7.66L22 21h-6.17l-4.83-6.32L5.47 21H2.4l7.17-8.2L2 3h6.33l4.37 5.77L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.1 14.43Z" />
      </svg>
    );
  if (icon === "twitch")
    return (
      <svg viewBox="0 0 24 24" fill="currentColor" className="size-full">
        <path d="M4.3 2 3 5.4v13.7h4.7V22h2.6l2.9-2.9h3.9l5-5V2H4.3Zm15.4 11.2-2.9 2.9h-4.7l-2.5 2.5v-2.5H5.6V3.9h14.1v9.3ZM16.8 7v5.1H15V7h1.8Zm-4.9 0v5.1h-1.8V7h1.8Z" />
      </svg>
    );
  if (icon === "youtube")
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" className="size-full">
        <rect x="3" y="6" width="18" height="12" rx="3" />
        <path d="M10 9.5v5l4.5-2.5z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="size-full">
      <rect x="3" y="3" width="18" height="18" rx="5" />
      <circle cx="12" cy="12" r="4.2" />
      <circle cx="17.3" cy="6.7" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
};

const EMBLEM = [
  "M27.9271 35.2244L28.9161 42.818L18.486 35.4071L7.90283 42.9264L8.88835 35.3355L18.4858 28.5164L27.9271 35.2244Z",
  "M15.4903 23.3423L0 34.2789L1.75369 20.6774L7.34806 16.7187L6.74483 23.1164L10.9979 20.1124L13.1327 3.79814L18.5 0L15.4903 23.3423Z",
  "M23.8673 3.79814L26.0021 20.1124L30.2552 23.1164L29.6519 16.7187L35.2463 20.6774L37 34.2789L21.5097 23.3423L18.5 0L23.8673 3.79814Z",
];

const Emblem = ({ className, paths }: { className: string; paths: string[] }) => (
  <svg viewBox="0 0 37 43" fill="currentColor" aria-hidden="true" className={className}>
    {paths.map((d, i) => (
      <path key={i} d={d} fillRule="evenodd" />
    ))}
  </svg>
);

const NavbarSlantMenu = ({
  brand = "Justin Jefferson",
  navItems = [
    { name: "Home", href: "#hero" },
    { name: "On-Field", href: "#gallery" },
    { name: "Off-Field", href: "#about" },
    { name: "Foundation", href: "#cta" },
    { name: "Partnerships", href: "#services" },
    { name: "Journal", href: "#testimonial" },
    { name: "Inquiries", href: "#footer" },
  ],
  socials = [
    { label: "Instagram", href: "#", icon: "instagram" },
    { label: "TikTok", href: "#", icon: "tiktok" },
    { label: "X", href: "#", icon: "x" },
    { label: "Twitch", href: "#", icon: "twitch" },
  ],
  copyright = "© Justin Jefferson",
  note = "An Assemble Project",
  legalLinks = [
    { text: "Privacy", href: "#" },
    { text: "Terms", href: "#" },
  ],
  credit = "Site by LayerTwo",
  menuText = "Menu",
  closeText = "Close",
  sound = true,
  soundSrc = {
    hover: `${BUCKET}sfx-hover-800.m4a`,
    click: `${BUCKET}sfx-click-800.m4a`,
    toggleOn: `${BUCKET}sfx-toggle-on-800.m4a`,
    toggleOff: `${BUCKET}sfx-toggle-off-800.m4a`,
  },
  soundOffText = "Turn sound off",
  soundOnText = "Turn sound on",
  emblem = EMBLEM,
  menuButtonClassName = "",
}: NavbarSlantMenuProps) => {
  const reduce = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(true);
  const panelRef = useRef<HTMLDivElement>(null);
  const soundOnRef = useRef(true);
  const unlocked = useRef(false);
  const audio = useRef<Record<string, HTMLAudioElement>>({});
  useMenuDialog(open, panelRef, () => setOpen(false));

  const play = (key: keyof SoundSrc, force = false) => {
    if (!sound || !unlocked.current || (!soundOnRef.current && !force)) return;
    const src = soundSrc[key];
    if (!src) return;
    const el = audio.current[key] ?? (audio.current[key] = new Audio(localMediaSrc(src)));
    el.volume = 0.5;
    el.currentTime = 0;
    el.play().catch(() => undefined);
  };
  const playRef = useRef(play);
  useEffect(() => {
    playRef.current = play;
  });

  useEffect(() => {
    if (!sound) return;
    let last: Element | null = null;
    const unlock = () => {
      unlocked.current = true;
    };
    const onOver = (e: PointerEvent) => {
      const target = e.target instanceof Element ? e.target.closest("a,button") : null;
      if (target === last) return;
      last = target;
      if (target && !target.hasAttribute("data-sound-toggle")) playRef.current("hover");
    };
    const onClick = (e: MouseEvent) => {
      unlocked.current = true;
      const target = e.target instanceof Element ? e.target.closest("a,button") : null;
      if (target && !target.hasAttribute("data-sound-toggle")) playRef.current("click");
    };
    document.addEventListener("pointerdown", unlock, true);
    document.addEventListener("keydown", unlock, true);
    document.addEventListener("pointerover", onOver);
    document.addEventListener("click", onClick, true);
    return () => {
      document.removeEventListener("pointerdown", unlock, true);
      document.removeEventListener("keydown", unlock, true);
      document.removeEventListener("pointerover", onOver);
      document.removeEventListener("click", onClick, true);
    };
  }, [sound]);

  const toggleSound = () => {
    const next = !soundOnRef.current;
    soundOnRef.current = next;
    setSoundOn(next);
    play(next ? "toggleOn" : "toggleOff", true);
  };

  return (
    <>
      <nav aria-label="Main" className="pointer-events-none fixed inset-x-0 top-0 z-[80] flex items-center justify-between px-[clamp(1.5rem,3.3vw,3rem)] pt-[clamp(1.25rem,2vw,1.75rem)] text-primary mix-blend-difference">
        <a href="#hero" aria-label={brand} className="pointer-events-auto">
          <Emblem paths={emblem} className="h-[clamp(2.25rem,3.3vw,3rem)] w-auto" />
        </a>

        <button
          type="button"
          aria-expanded={open}
          aria-label={open ? closeText : menuText}
          onClick={() => setOpen((value) => !value)}
          className={`pointer-events-auto relative flex size-[2.75rem] items-center justify-center lg:size-[3rem] ${menuButtonClassName}`.trim()}
        >
          <div aria-hidden="true" className={`absolute h-[0.25rem] w-[1.75rem] rounded-[1px] bg-current transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${open ? "w-[1.25rem] rotate-45" : "-translate-y-[0.3rem] translate-x-[0.15rem] -skew-x-[35deg]"}`} />
          <div aria-hidden="true" className={`absolute h-[0.25rem] w-[1.75rem] rounded-[1px] bg-current transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] ${open ? "w-[1.25rem] -rotate-45" : "translate-y-[0.3rem] -translate-x-[0.15rem] -skew-x-[35deg]"}`} />
        </button>
      </nav>

      <AnimatePresence>
        {open && (
          <motion.div
            key="menu"
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-label={menuText}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.4, 0, 0.2, 1] }}
            className="fixed inset-0 z-[70] flex flex-col overflow-y-auto bg-background text-foreground"
          >
            <PebbleTexture blend="overlay" opacity={0.35} />
            <div className="relative flex flex-1 flex-col items-center justify-center px-[var(--gutter)] pb-[2rem] pt-[6rem]">
              <ul className="flex max-w-[78rem] flex-col items-center gap-y-[0.25rem] lg:flex-row lg:flex-wrap lg:justify-center lg:gap-x-[clamp(2rem,4.2vw,4rem)] lg:gap-y-[0.5rem]">
                {navItems.map((item, i) => (
                  <motion.li
                    key={`${i}-${item.href}`}
                    initial={reduce ? false : { opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.7, ease: REVEAL, delay: 0.04 + i * 0.03 }}
                  >
                    <a
                      href={item.href}
                      onClick={() => setOpen(false)}
                      className={`block pb-[0.08em] font-[family-name:var(--font-heading)] text-[length:clamp(2.75rem,6.5vw,7rem)] font-[800] uppercase leading-[1.05] transition-colors duration-300 hover:text-foreground focus-visible:text-foreground ${i === 0 ? "text-foreground" : "text-foreground/50"}`}
                    >
                      {item.name}
                    </a>
                  </motion.li>
                ))}
              </ul>
              {socials.length > 0 && (
                <motion.div
                  initial={reduce ? false : { opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.7, ease: REVEAL, delay: 0.1 + navItems.length * 0.03 }}
                  className="mt-[clamp(2.5rem,5vw,4.5rem)] flex items-center gap-[clamp(1.75rem,2.6vw,2.5rem)]"
                >
                  {socials.map((social, i) => (
                    <a key={`${i}-${social.label}`} href={social.href} aria-label={social.label} className="size-[clamp(2rem,3.2vw,2.875rem)] text-foreground/60 transition-colors duration-300 hover:text-foreground">
                      <SocialIcon icon={social.icon} />
                    </a>
                  ))}
                </motion.div>
              )}
            </div>
            <div className="relative grid grid-cols-1 justify-items-center gap-[0.75rem] px-[clamp(1.5rem,3.3vw,3rem)] pb-[clamp(1.5rem,2.6vw,2.5rem)] text-[length:var(--text-small)] text-foreground/60 lg:grid-cols-3 lg:items-end">
              <div className="flex gap-[1.25rem] lg:justify-self-start">
                <p>{copyright}</p>
                <p>{note}</p>
              </div>
              <div className="flex gap-[1.25rem]">
                {legalLinks.map((link, i) => (
                  <a key={`${i}-${link.text}`} href={link.href} className="transition-colors duration-300 hover:text-foreground">
                    {link.text}
                  </a>
                ))}
              </div>
              <p className="lg:justify-self-end">{credit}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {sound && (
        <button
          type="button"
          data-sound-toggle=""
          aria-pressed={soundOn}
          aria-label={soundOn ? soundOffText : soundOnText}
          onClick={toggleSound}
          className="fixed bottom-[1.5rem] right-[1.5rem] z-[75] flex size-[2.5rem] items-center justify-center rounded-full bg-foreground/25 text-foreground backdrop-blur-md"
        >
          <div aria-hidden="true" className="flex h-[0.75rem] items-end gap-[2px]">
            {[0, 1, 2, 3].map((bar) => (
              <motion.div
                key={bar}
                className="w-[2px] rounded-[1px] bg-current"
                initial={false}
                animate={soundOn && !reduce ? { height: ["18%", "95%"] } : { height: soundOn ? "60%" : "25%" }}
                transition={soundOn && !reduce ? { duration: 0.85, ease: "easeInOut", repeat: Infinity, repeatType: "reverse", delay: bar * 0.18 } : { duration: 0.2 }}
              />
            ))}
          </div>
        </button>
      )}
    </>
  );
};

export default NavbarSlantMenu;
