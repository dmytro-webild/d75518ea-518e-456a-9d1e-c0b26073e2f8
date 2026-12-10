"use client";

import type { MouseEvent } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface DirectionalListItem {
  award: string;
  client: string;
  year: string;
  href?: string;
}

interface DirectionalListHoverProps {
  items?: DirectionalListItem[];
  headers?: [string, string, string];
  type?: "x" | "y" | "all";
  hideHeaders?: boolean;
  className?: string;
  rowClassName?: string;
}

const defaultItems: DirectionalListItem[] = [
  { award: "Site of the Day", client: "FlowFest", year: "2025", href: "#" },
  { award: "Product Honors", client: "Osmo", year: "2025", href: "#" },
  { award: "Site of the Day", client: "Docusign Brand", year: "2024", href: "#" },
  { award: "Site of the Day", client: "Aanstekelijk", year: "2023", href: "#" },
];

const directionMap: Record<string, string> = {
  top: "translateY(-100%)",
  bottom: "translateY(100%)",
  left: "translateX(-100%)",
  right: "translateX(100%)",
};

const getDirection = (e: MouseEvent<HTMLElement>, type: "x" | "y" | "all") => {
  const { left, top, width: w, height: h } = e.currentTarget.getBoundingClientRect();
  const x = e.clientX - left;
  const y = e.clientY - top;
  if (type === "y") return y < h / 2 ? "top" : "bottom";
  if (type === "x") return x < w / 2 ? "left" : "right";
  const d: [string, number][] = [
    ["top", y],
    ["right", w - x],
    ["bottom", h - y],
    ["left", x],
  ];
  return d.reduce((a, b) => (a[1] < b[1] ? a : b))[0];
};

const DirectionalListHover = ({ items = defaultItems, headers = ["Award", "Client", "Year"], type = "y", hideHeaders = false, className, rowClassName }: DirectionalListHoverProps) => {
  const enter = (e: MouseEvent<HTMLAnchorElement>) => {
    const tile = e.currentTarget.firstElementChild as HTMLElement | null;
    if (!tile) return;
    const dir = getDirection(e, type);
    tile.style.transition = "none";
    tile.style.transform = directionMap[dir] ?? "translate(0, 0)";
    tile.getBoundingClientRect();
    tile.style.transition = "";
    tile.style.transform = "translate(0%, 0%)";
  };

  const leave = (e: MouseEvent<HTMLAnchorElement>) => {
    const tile = e.currentTarget.firstElementChild as HTMLElement | null;
    if (!tile) return;
    tile.style.transform = directionMap[getDirection(e, type)] ?? "translate(0, 0)";
  };

  return (
    <div className={cn("relative flex w-full max-w-[50em] flex-col text-sm text-foreground md:text-base", className)}>
      <div className={cn("relative flex w-full items-center justify-between gap-[1em] px-[1.5em] pb-[1.5em]", hideHeaders && "hidden")}>
        <div className="relative min-w-[30%]">
          <p className="m-0 text-[0.75em] leading-none tracking-[0.1em] text-primary uppercase">{headers[0]}</p>
        </div>
        <div className="relative flex-1">
          <p className="m-0 text-[0.75em] leading-none tracking-[0.1em] text-primary uppercase">{headers[1]}</p>
        </div>
        <div className="relative min-w-[3em] flex-none">
          <p className="m-0 text-[0.75em] leading-none tracking-[0.1em] text-primary uppercase">{headers[2]}</p>
        </div>
      </div>
      <div className="flex flex-col">
        {items.map((item, i) => (
          <a
            key={i}
            href={item.href ?? "#"}
            onMouseEnter={enter}
            onMouseLeave={leave}
            className={cn("group relative -mt-px flex items-center justify-between gap-[1em] overflow-hidden px-[1.5em] py-[2.25em] text-inherit no-underline", rowClassName)}
          >
            <div className="absolute inset-0 bg-primary will-change-transform [transform:translateY(-100%)] [transition:transform_0.5s_cubic-bezier(0.16,1,0.3,1)] motion-reduce:[transition:none]" />
            <div className="absolute inset-x-0 top-0 z-[2] h-px bg-current opacity-30" />
            <div className="relative min-w-[30%]">
              <p className="m-0 leading-none transition-colors duration-500 group-hover:text-primary-foreground">{item.award}</p>
            </div>
            <div className="relative flex-1">
              <p className="m-0 leading-none transition-colors duration-500 group-hover:text-primary-foreground">{item.client}</p>
            </div>
            <div className="relative min-w-[3em] flex-none">
              <p className="m-0 leading-none transition-colors duration-500 group-hover:text-primary-foreground">{item.year}</p>
            </div>
          </a>
        ))}
      </div>
      <div className="absolute inset-x-0 bottom-0 z-[2] h-px bg-current opacity-30" />
    </div>
  );
};

export default DirectionalListHover;
