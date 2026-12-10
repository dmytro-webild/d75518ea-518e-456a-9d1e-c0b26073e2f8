"use client";

import type { CSSProperties } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface DotArrowFillButtonProps {
  text?: string;
  href?: string;
  onClick?: () => void;
  ink?: string;
  paper?: string;
  accent?: string;
  className?: string;
  ariaLabel?: string;
}

const DOTS: [number, number][] = [
  [0, 2],
  [1, 2],
  [2, 2],
  [3, 2],
  [2, 0],
  [3, 1],
  [4, 2],
  [3, 3],
  [2, 4],
];

const ARROWS = [0, 1, 2, 3, 4, 5, 6];

const DotArrowFillButton = ({
  text = "Book a call",
  href,
  onClick,
  ink = "var(--foreground)",
  paper = "var(--background)",
  accent = "var(--card)",
  className,
  ariaLabel,
}: DotArrowFillButtonProps) => {
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href } : { type: "button" as const })}
      onClick={onClick}
      aria-label={ariaLabel ?? text}
      style={{ "--daf-ink": ink, "--daf-paper": paper, "--daf-accent": accent } as CSSProperties}
      className={cn(
        "group relative inline-flex cursor-pointer items-center overflow-hidden rounded-[0.9em] border-2 border-[var(--daf-ink)] bg-[var(--daf-ink)] text-[clamp(1.125rem,1.6vw,1.5rem)] text-[var(--daf-paper)] no-underline shadow-[0_1.2em_1.6em_-0.9em_rgba(16,21,31,0.45)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--daf-accent)] focus-visible:ring-offset-2",
        className,
      )}
    >
      <style>{`@keyframes daf-pulse{0%,100%{opacity:.18}50%{opacity:1}}`}</style>
      <div
        aria-hidden="true"
        className="absolute left-0 top-0 z-[1] h-full w-[3em] overflow-hidden rounded-[0.7em] bg-[var(--daf-accent)] shadow-[inset_0_-0.12em_0_rgba(0,0,0,0.12)] transition-[width] duration-[450ms] ease-[cubic-bezier(0.6,0.6,0,1)] group-hover:w-full group-focus-visible:w-full motion-reduce:transition-none"
      >
        <div className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 gap-[0.3em]">
          {ARROWS.map((a) => (
            <div
              key={a}
              className={cn(
                "relative h-[1.1em] w-[1.1em] flex-none transition-opacity duration-[450ms] motion-reduce:transition-none",
                a === 3 ? "opacity-100" : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100",
              )}
              style={{ transitionDelay: a === 3 ? "0ms" : `${Math.abs(a - 3) * 50}ms` }}
            >
              {DOTS.map(([x, y]) => (
                <div
                  key={`${x}-${y}`}
                  className="absolute h-[0.17em] w-[0.17em] rounded-full bg-[var(--daf-ink)] motion-reduce:!animate-none"
                  style={{
                    left: `${x * 0.23}em`,
                    top: `${y * 0.23}em`,
                    animation: `daf-pulse 1.5s linear infinite`,
                    animationDelay: `${-(a * 0.214 + x * 0.1)}s`,
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
      <p className="m-0 whitespace-nowrap py-[1.05em] pl-[4.3em] pr-[1.6em] text-[1em] font-medium leading-none transition-opacity duration-[450ms] ease-[cubic-bezier(0.6,0.6,0,1)] group-hover:opacity-0 group-focus-visible:opacity-0 motion-reduce:transition-none">
        {text}
      </p>
    </Tag>
  );
};

export default DotArrowFillButton;
