import AppearOnScroll from "@/components/animation/AppearOnScroll";
import { Phone, DollarSign, ShieldCheck, MapPin } from "lucide-react";

type FooterLink = {
  label: string;
  href?: string;
  onClick?: () => void;
};

type FooterColumn = {
  title: string;
  items: FooterLink[];
};

const FooterLinkItem = ({ label, href, onClick }: FooterLink) => {
  return (
    <a
      href={href}
      onClick={onClick}
      className="text-base hover:text-accent transition-colors cursor-pointer"
    >
      {label}
    </a>
  );
};

const FooterBasic = ({
  columns,
  leftText,
  rightText,
}: {
  columns: FooterColumn[];
  leftText: string;
  rightText: string;
}) => {
  return (
    <footer
      data-section="footer"
      aria-label="Site footer"
      className="w-full pt-16 pb-24 bg-foreground text-background"
    >
      <div className="w-full max-w-6xl px-6 mx-auto">
        {/* Prominent Call & Cash Offer CTA Banner */}
        <div className="bg-background/10 border border-background/20 rounded-2xl p-6 md:p-8 mb-12 flex flex-col md:flex-row items-center justify-between gap-6 backdrop-blur-md">
          <div className="space-y-2 text-center md:text-left">
            <span className="text-xs font-semibold uppercase tracking-wider text-accent flex items-center justify-center md:justify-start gap-1.5">
              <MapPin className="w-4 h-4 text-accent" /> Serving North Georgia Homeowners
            </span>
            <h3 className="text-2xl md:text-3xl font-serif font-bold text-background">
              Ready to Sell Your Home for Cash?
            </h3>
            <p className="text-sm text-background/80 max-w-xl">
              Any condition. No repairs, no cleaning, no listing fees, and no obligation. Choose your closing date.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto">
            <a
              href="tel:470-628-7800"
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-accent text-accent-foreground text-base font-bold shadow-lg hover:opacity-95 transition-all text-center"
            >
              <Phone className="w-5 h-5" />
              <span>CALL OR TEXT MEL: 470-628-7800</span>
            </a>

            <a
              href="#cash-offer"
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-background text-foreground text-base font-bold shadow-lg hover:bg-background/90 transition-all text-center"
            >
              <DollarSign className="w-5 h-5 text-accent" />
              <span>Get My Cash Offer</span>
            </a>
          </div>
        </div>

        <div className="pt-6 border-t border-background/15">
          <div className="w-full flex flex-wrap justify-between gap-y-10 mb-10">
            {columns.map((column, index) => (
              <AppearOnScroll key={column.title} variant="slide-up" delay={index * 0.08} className="w-1/2 md:w-auto">
                <div className="flex flex-col items-start gap-3">
                  <h3 className="text-xs uppercase tracking-wider text-accent font-semibold">{column.title}</h3>
                  {column.items.map((item) => (
                    <FooterLinkItem key={item.label} label={item.label} href={item.href} onClick={item.onClick} />
                  ))}
                </div>
              </AppearOnScroll>
            ))}
          </div>

          {/* Detailed Disclosures Box */}
          <div className="my-8 p-6 rounded-xl bg-background/5 border border-background/15 text-xs text-background/70 space-y-3 leading-relaxed">
            <div className="flex items-center gap-2 text-accent font-bold text-sm">
              <ShieldCheck className="w-4 h-4" />
              <span>Property Acquisition & Investor Disclosure</span>
            </div>
            <p>
              <strong>We Buy Homes Cash</strong> is a residential property acquisition company serving North Georgia. We are direct property buyers and investors, <strong>not a licensed real estate listing service or brokerage</strong>. We do not list homes on the MLS for a commission.
            </p>
            <p>
              Properties acquired by <em>We Buy Homes Cash</em> may be purchased directly by us for cash, assigned to real estate investor partners, or acquired in partnership with investment entities through legal contract assignments.
            </p>
            <p>
              By contacting Mel or submitting a Cash Offer Application, you consent to receive telephone calls, automated calls, and text messages (SMS) at the phone number provided. Message & data rates may apply.
            </p>
          </div>

          <div className="w-full h-px bg-background/20" />

          <div className="w-full flex flex-col md:flex-row items-center justify-between pt-6 gap-4 text-xs text-background/60">
            <span>{leftText}</span>
            <div className="flex items-center gap-4">
              <a href="tel:470-628-7800" className="hover:text-accent font-bold">
                CALL OR TEXT MEL: 470-628-7800
              </a>
              <span>•</span>
              <span>{rightText}</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default FooterBasic;
