"use client";

import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface RevealCircleButtonProps {
  text?: string;
  href?: string;
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
}

const RevealCircleButton = ({ text = "Discover now", href, onClick, className, ariaLabel }: RevealCircleButtonProps) => {
  const Tag = href ? "a" : "button";
  return (
    <Tag
      {...(href ? { href } : { type: "button" as const })}
      onClick={onClick}
      aria-label={ariaLabel ?? text}
      className={cn(
        "group relative inline-flex h-[3rem] cursor-pointer items-center border-0 bg-transparent p-0 text-[1rem] text-background no-underline outline-none focus-visible:[&>.inner]:ring-2 focus-visible:[&>.inner]:ring-foreground focus-visible:[&>.inner]:ring-offset-2",
        className,
      )}
    >
      <div className="inner relative z-[1] flex h-[3rem] w-full items-center justify-center whitespace-nowrap rounded-full bg-foreground px-[3.75rem] transition-all duration-500 ease-[cubic-bezier(0.165,0.84,0.44,1)] motion-reduce:transition-none [@media(hover:hover)]:group-hover:w-[calc(100%-3.25rem)] group-focus-visible:w-[calc(100%-3.25rem)]">
        <p className="m-0 leading-none">{text}</p>
      </div>
      <div
        aria-hidden="true"
        className="absolute right-0 flex h-[3rem] w-[3rem] origin-left scale-0 items-center justify-center whitespace-nowrap rounded-full bg-foreground transition-all duration-500 ease-[cubic-bezier(0.165,0.84,0.44,1)] motion-reduce:transition-none [@media(hover:hover)]:group-hover:scale-100 group-focus-visible:scale-100 [&>div]:translate-x-[-100%] [&>div]:transition-all [&>div]:duration-300 [&>div]:delay-100 [&>div]:ease-[cubic-bezier(0.165,0.84,0.44,1)] [@media(hover:hover)]:group-hover:[&>div]:translate-x-0 group-focus-visible:[&>div]:translate-x-0"
      >
        <div className="grid h-full w-full place-items-center">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="block size-[1.1rem]">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </div>
      </div>
    </Tag>
  );
};

export default RevealCircleButton;
