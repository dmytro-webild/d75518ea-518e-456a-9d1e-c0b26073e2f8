"use client";

import { useState } from "react";
import { Equal, Headphones, Search, ShoppingBag, X } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type NavLink = { text: string; href: string };

type NavbarProductBarProps = {
  brand?: string;
  logoPath?: string;
  links?: NavLink[];
  menuLinks?: NavLink[];
  button?: NavLink;
  className?: string;
};

const NavbarProductBar = ({
  brand = "Product",
  logoPath,
  links = [
    { text: "Overview", href: "#hero" },
    { text: "Specs", href: "#buy" },
  ],
  menuLinks = links,
  button = { text: "Buy", href: "#buy" },
  className,
}: NavbarProductBarProps) => {
  const [open, setOpen] = useState(false);

  return (
    <header className={className}>
      <div className="fixed inset-x-0 top-0 z-50 bg-muted/80 backdrop-blur-[20px] backdrop-saturate-[1.8]">
        <nav aria-label="Main" className="mx-auto flex h-11 w-[min(100%-2.5rem,61.25rem)] items-center justify-between">
          <a href="#hero" aria-label={brand} className="flex h-full items-center text-foreground/80 transition-colors hover:text-foreground">
            {logoPath ? <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4.5 fill-current"><path d={logoPath} /></svg> : <Headphones aria-hidden="true" className="size-4.5" />}
          </a>
          {links.map((link) => (
            <a key={link.text} href={link.href} className="hidden text-[0.875rem] leading-none text-foreground/80 transition-colors hover:text-foreground lg:block">{link.text}</a>
          ))}
          <div className="flex h-full items-center gap-3 lg:gap-6">
            <a href="#highlights" aria-label="Search" className="flex size-9 items-center justify-center text-foreground/80 transition-colors hover:text-foreground"><Search aria-hidden="true" strokeWidth={1.75} className="size-4" /></a>
            <a href={button.href} aria-label={button.text} className="flex size-9 items-center justify-center text-foreground/80 transition-colors hover:text-foreground"><ShoppingBag aria-hidden="true" strokeWidth={1.75} className="size-4" /></a>
            <button type="button" aria-label="Open menu" aria-expanded={open} onClick={() => setOpen(true)} className="flex size-9 cursor-pointer items-center justify-center lg:hidden"><Equal aria-hidden="true" strokeWidth={1.5} className="size-5" /></button>
          </div>
        </nav>
      </div>

      <div className={cn("fixed inset-0 z-[60] bg-muted transition-[opacity,visibility] duration-300 lg:hidden", open ? "opacity-100" : "invisible opacity-0")}>
        <div className="flex h-11 items-center justify-end px-5"><button type="button" aria-label="Close menu" onClick={() => setOpen(false)} className="flex size-9 cursor-pointer items-center justify-center"><X aria-hidden="true" strokeWidth={1.5} className="size-5" /></button></div>
        <nav aria-label="Menu" className="flex flex-col gap-4 px-10 pt-4">
          {menuLinks.map((link) => (
            <a key={link.text} href={link.href} onClick={() => setOpen(false)} className="type-section">{link.text}</a>
          ))}
        </nav>
      </div>
    </header>
  );
};

export default NavbarProductBar;
