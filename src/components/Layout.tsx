import { Outlet } from "react-router-dom";
import NavbarFullscreenStatic from "@/components/navbars/NavbarFullscreenStatic";
import FooterBasic from "@/components/sections/footer/FooterBasic";
import CashOfferModal from "@/components/CashOfferModal";
import { Phone, DollarSign } from "lucide-react";

export default function Layout() {
  return (
    <div className="relative isolate min-h-svh flex flex-col bg-background text-foreground pb-16 md:pb-0">
      <header data-webild-section="Header">
        <NavbarFullscreenStatic
          logo="We Buy Homes Cash"
          phone="470-628-7800"
          navItems={[
            {
              name: "Get Cash Offer",
              href: "#cash-offer"
            },
            {
              name: "About Us & Services",
              href: "#about"
            },
            {
              name: "Properties We Buy",
              href: "#properties"
            },
            {
              name: "Contact Mel",
              href: "#contact"
            }
          ]}
          ctaButton={{
            text: "Get My Cash Offer",
            href: "#cash-offer"
          }}
        />
      </header>

      <main className="flex-grow">
        <Outlet />
      </main>

      <CashOfferModal />

      {/* Floating Sticky Contact Buttons */}
      <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:right-6 z-50 flex flex-col sm:flex-row items-center gap-2 pointer-events-auto">
        <a
          href="tel:470-628-7800"
          className="w-full sm:w-auto flex items-center justify-center gap-2.5 px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-extrabold shadow-2xl border-2 border-blue-400/50 hover:bg-blue-700 hover:scale-105 transition-all cursor-pointer"
        >
          <Phone className="w-4 h-4 animate-bounce text-white" />
          <span>CALL OR TEXT MEL: 470-628-7800</span>
        </a>

        <a
          href="#cash-offer"
          className="hidden sm:flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-slate-900 text-white text-sm font-bold shadow-xl border border-slate-700 hover:scale-105 transition-all cursor-pointer"
        >
          <DollarSign className="w-4 h-4 text-blue-400" />
          <span>Get My Cash Offer</span>
        </a>
      </div>

      <footer data-webild-section="Footer">
        <FooterBasic
          columns={[
            {
              title: "Cash Offers",
              items: [
                {
                  label: "Get My Cash Offer",
                  href: "#cash-offer"
                },
                {
                  label: "How We Buy Homes",
                  href: "#properties"
                },
                {
                  label: "North GA Counties Served",
                  href: "#about"
                }
              ]
            },
            {
              title: "Property Situations",
              items: [
                {
                  label: "Inherited & Probate",
                  href: "#properties"
                },
                {
                  label: "Foreclosure Prevention",
                  href: "#properties"
                },
                {
                  label: "Heavy Repair Homes",
                  href: "#properties"
                },
                {
                  label: "Tired Landlords",
                  href: "#properties"
                }
              ]
            },
            {
              title: "North GA Areas",
              items: [
                {
                  label: "Fulton & Gwinnett",
                  href: "#about"
                },
                {
                  label: "Cobb & DeKalb",
                  href: "#about"
                },
                {
                  label: "Cherokee & Forsyth",
                  href: "#about"
                },
                {
                  label: "Hall & Paulding",
                  href: "#about"
                }
              ]
            },
            {
              title: "Company",
              items: [
                {
                  label: "About We Buy Homes Cash",
                  href: "#about"
                },
                {
                  label: "Call/Text Mel: 470-628-7800",
                  href: "tel:470-628-7800"
                },
                {
                  label: "Contact Direct",
                  href: "#contact"
                }
              ]
            }
          ]}
          leftText="© 2026 We Buy Homes Cash. Residential Property Acquisition Company."
          rightText="North Georgia, USA"
        />
      </footer>
    </div>
  );
}
