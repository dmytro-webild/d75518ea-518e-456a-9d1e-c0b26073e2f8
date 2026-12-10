import { Outlet } from "react-router-dom";
import NavbarFullscreenStatic from "@/components/navbars/NavbarFullscreenStatic";
import FooterBasic from "@/components/sections/footer/FooterBasic";
import CashOfferModal from "@/components/CashOfferModal";

export default function Layout() {
  return (
    <div className="relative isolate min-h-svh flex flex-col bg-background text-foreground">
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
