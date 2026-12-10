"use client";

import { useState, useEffect } from "react";
import { ArrowUpRight, Phone, DollarSign } from "lucide-react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

interface NavbarFullscreenStaticProps {
  logo?: string;
  navItems?: { name: string; href: string }[];
  ctaButton?: { text: string; href: string };
  phone?: string;
}

const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string, onClose: () => void) => {
  if (href.startsWith("#")) {
    e.preventDefault();
    const element = document.getElementById(href.slice(1));
    onClose();
    window.setTimeout(() => element?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    return;
  }
  if (href.startsWith("/#") && window.location.pathname === "/") {
    e.preventDefault();
    const element = document.getElementById(href.slice(2));
    onClose();
    window.setTimeout(() => element?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    return;
  }
  onClose();
};

const DEFAULT_NAV_ITEMS = [
  { name: "Get Cash Offer", href: "#cash-offer" },
  { name: "About Mel & Service", href: "#about" },
  { name: "How We Buy", href: "#process" },
  { name: "Contact Mel", href: "#contact" },
];
const DEFAULT_CTA = { text: "Get My Cash Offer", href: "#cash-offer" };

const NavbarFullscreenStatic = ({
  logo = "We Buy Homes Cash",
  navItems = DEFAULT_NAV_ITEMS,
  ctaButton = DEFAULT_CTA,
  phone = "470-628-7800",
}: NavbarFullscreenStaticProps) => {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && menuOpen) setMenuOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  useEffect(() => {
    if (menuOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [menuOpen]);

  return (
    <nav data-section="navbar" className="absolute inset-0 z-1000 pointer-events-none">
      <div className="absolute z-10 top-5 left-1/2 -translate-x-1/2 flex items-center justify-between w-full max-w-6xl px-6 pointer-events-auto">
        <a
          href="/"
          className={cn("text-xl md:text-2xl font-serif font-bold tracking-tight", menuOpen ? "text-background" : "text-white")}
        >
          {logo}
        </a>

        <div className="flex items-center gap-3 md:gap-4">
          <a
            href={`tel:${phone.replace(/\D/g, "")}`}
            className={cn(
              "hidden sm:flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-bold transition-all border shadow-md",
              menuOpen
                ? "text-white border-white/30 hover:bg-white/10"
                : "text-white bg-slate-900/80 border-white/30 hover:bg-slate-900 backdrop-blur-md"
            )}
          >
            <Phone className="w-4 h-4 text-blue-300" />
            <span>CALL OR TEXT MEL: {phone}</span>
          </a>

          <a
            href={ctaButton.href}
            className="flex items-center gap-1.5 justify-center h-10 px-5 text-sm font-bold rounded-lg cursor-pointer btn-primary bg-blue-600 text-white shadow-lg hover:bg-blue-700"
          >
            <DollarSign className="w-4 h-4 text-white" />
            <span>{ctaButton.text}</span>
          </a>

          <div
            className="relative flex items-center justify-center size-10 rounded-lg cursor-pointer bg-blue-600 text-white shadow-md hover:bg-blue-700 transition-colors"
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span
              className={cn(
                "absolute w-4 h-0.5 bg-white transition-all duration-300",
                menuOpen ? "rotate-45" : "-translate-y-1"
              )}
            />
            <span
              className={cn(
                "absolute w-4 h-0.5 bg-white transition-all duration-300",
                menuOpen ? "-rotate-45" : "translate-y-1"
              )}
            />
          </div>
        </div>
      </div>

      <div
        className="fixed inset-0 flex flex-col items-center justify-center bg-slate-950 pointer-events-auto transition-[clip-path] duration-700 ease-[cubic-bezier(0.9,0,0.1,1)]"
        style={{
          clipPath: menuOpen
            ? "polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%)"
            : "polygon(0% 0%, 100% 0%, 100% 0%, 0% 0%)"
        }}
      >
        <div className="flex flex-col items-center">
          <a
            href={`tel:${phone.replace(/\D/g, "")}`}
            className="mb-8 px-6 py-3.5 rounded-full bg-blue-600 border border-blue-400 text-white text-xl md:text-2xl font-bold flex items-center gap-2.5 hover:bg-blue-700 transition-all shadow-2xl"
          >
            <Phone className="w-6 h-6 text-white" />
            <span>CALL OR TEXT MEL: {phone}</span>
          </a>

          {navItems.map((item, index) => (
            <div key={item.name} className="overflow-hidden">
              <a
                href={item.href}
                onClick={(e) => handleNavClick(e, item.href, () => setMenuOpen(false))}
                className="group flex items-center gap-4 py-3"
                style={{
                  transform: menuOpen ? "translateY(0%)" : "translateY(100%)",
                  transition: "transform 0.5s cubic-bezier(0.7, 0, 0.3, 1)",
                  transitionDelay: menuOpen
                    ? `${0.3 + index * 0.05}s`
                    : `${(navItems.length - 1 - index) * 0.05}s`
                }}
              >
                <span className="text-4xl md:text-7xl font-serif font-bold text-white group-hover:ml-4 transition-[margin] duration-300">
                  {item.name}
                </span>
                <ArrowUpRight
                  className="h-10 md:h-16 w-auto text-blue-400 group-hover:rotate-45 group-hover:mr-4 transition-all duration-300"
                  strokeWidth={1.5}
                />
              </a>
              {index < navItems.length - 1 && (
                <div className="h-px bg-white/20" />
              )}
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
};

export default NavbarFullscreenStatic;
