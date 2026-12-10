"use client";

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface SlideArrowButtonProps {
  text?: string;
  href?: string;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
}

const Arrow = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className="h-[1.1em] w-[1.1em]">
    <path d="M8 4.5v15l11-7.5z" fill="currentColor" />
  </svg>
);

const SlideArrowButton = ({ text = "Our story", href, onClick, className, ariaLabel }: SlideArrowButtonProps) => {
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href } : { type: "button" as const })}
      onClick={onClick}
      aria-label={ariaLabel ?? text}
      className={cn(
        "group inline-flex cursor-pointer overflow-hidden rounded-[1.1em] bg-foreground text-[clamp(1rem,1.3vw,1.25rem)] text-background no-underline outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2",
        className,
      )}
    >
      <div className="ml-[-3.25em] flex items-center py-[0.4em] pr-[0.4em] transition-transform duration-500 ease-[cubic-bezier(0.6,0,0,1)] motion-reduce:transition-none min-[880px]:group-hover:translate-x-[3.65em] min-[880px]:group-focus-visible:translate-x-[3.65em]">
        <div aria-hidden="true" className="flex h-[3.25em] w-[3.25em] flex-none items-center justify-center rounded-[0.8em] bg-card text-card-foreground">
          <Arrow />
        </div>
        <p className="m-0 px-[1.6em] text-[1em] font-medium leading-none">{text}</p>
        <div aria-hidden="true" className="flex h-[3.25em] w-[3.25em] flex-none items-center justify-center rounded-[0.8em] bg-card text-card-foreground">
          <Arrow />
        </div>
      </div>
    </Tag>
  );
};

export default SlideArrowButton;
