"use client";

import { useLayoutEffect, useRef, type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode, type Ref } from "react";

type RevealProps = Omit<HTMLAttributes<HTMLElement>, "children"> & {
  as?: ElementType;
  variant?: "up" | "fade" | "blur";
  delay?: number;
  words?: string;
  wordClassName?: string;
  stagger?: number;
  distance?: number;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
};

const EASE = "cubic-bezier(0.33, 1, 0.68, 1)";
const SHOW_AFTER = 1500;
const KILL_AFTER = 3000;
const ARMED = "reveal-armed";
const CSS = `html.${ARMED} [data-reveal]:not([data-reveal-words]),html.${ARMED} [data-reveal] [data-reveal-word]{transition:opacity .8s ${EASE},transform .8s ${EASE},filter .8s ${EASE};transition-delay:var(--reveal-delay,0s)}html.${ARMED} [data-reveal="pending"]:not([data-reveal-words]),html.${ARMED} [data-reveal="pending"] [data-reveal-word]{opacity:0;transform:translate3d(0,var(--reveal-y,16px),0);filter:var(--reveal-blur,none)}`;

let scheduled = false;
let killed = false;

const arm = () => {
  if (killed || typeof window === "undefined" || typeof IntersectionObserver === "undefined") return false;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return false;
  if (!document.getElementById("kit-reveal-css")) {
    const style = document.createElement("style");
    style.id = "kit-reveal-css";
    style.textContent = CSS;
    document.head.appendChild(style);
  }
  const root = document.documentElement;
  root.classList.add(ARMED);
  if (!scheduled) {
    scheduled = true;
    window.setTimeout(() => {
      killed = true;
      root.classList.remove(ARMED);
    }, KILL_AFTER);
  }
  return true;
};

const Reveal = ({ as = "div", variant = "up", delay = 0, words, wordClassName, stagger = 0.06, distance = 16, children, className, style, ref, ...rest }: RevealProps) => {
  const node = useRef<HTMLElement | null>(null);
  const Tag = as;

  useLayoutEffect(() => {
    const el = node.current;
    if (!el || !arm()) return;
    el.dataset.reveal = "pending";
    let timer = 0;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) show();
    }, { rootMargin: "0px 0px -10% 0px" });
    const show = () => {
      el.dataset.reveal = "shown";
      io.disconnect();
      window.clearTimeout(timer);
    };
    timer = window.setTimeout(show, SHOW_AFTER);
    io.observe(el);
    return show;
  }, []);

  const setRef = (el: HTMLElement | null) => {
    node.current = el;
    if (typeof ref === "function") ref(el);
    else if (ref) ref.current = el;
  };

  const vars = {
    "--reveal-y": variant === "up" ? `${distance}px` : "0px",
    "--reveal-blur": variant === "blur" ? "blur(8px)" : "none",
    ...(words === undefined ? { "--reveal-delay": `${delay}s` } : {}),
    ...style,
  } as CSSProperties;

  if (words !== undefined) {
    const list = words.split(/\s+/).filter(Boolean);
    return (
      <Tag ref={setRef} data-reveal-words="" aria-label={words} className={className} style={vars} {...rest}>
        {list.map((word, i) => (
          <div
            key={`${word}-${i}`}
            data-reveal-word=""
            aria-hidden="true"
            style={{ "--reveal-delay": `${delay + i * stagger}s` } as CSSProperties}
            className={`inline-block${i < list.length - 1 ? " mr-[0.25em]" : ""}${wordClassName ? ` ${wordClassName}` : ""}`}
          >
            {word}
          </div>
        ))}
      </Tag>
    );
  }

  return (
    <Tag ref={setRef} className={className} style={vars} {...rest}>
      {children}
    </Tag>
  );
};

export default Reveal;
