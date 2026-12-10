import HeroVideoScroll from "@/components/sections/hero/HeroVideoScroll";
import AboutTextFill from "@/components/sections/about/AboutTextFill";
import FeaturesMediaColumns from "@/components/sections/features/FeaturesMediaColumns";
import ContactParallaxCard from "@/components/sections/contact/ContactParallaxCard";
import CashOfferMultistepForm from "@/components/CashOfferMultistepForm";
import AppearOnScroll from "@/components/animation/AppearOnScroll";

export default function HomePage() {
  return (
    <>
      <div id="hero" data-webild-section="HeroVideoScroll" data-webild-section-id="HeroVideoScroll-1" data-section="hero">
        <HeroVideoScroll
          textAnimation="fade"
          imageSrc="https://storage.googleapis.com/webild/users/user_3NIO0t3so4nHvV2JUcceYcp38MW/uploaded-1796938180394-zbu6zg9d.png"
          tag="North Georgia Property Acquisition Company"
          title="We Buy Homes for Cash."
          description="Any Condition. Flexible Closing. No Obligation."
          primaryButton={{
            text: "Get My Cash Offer",
            href: "#cash-offer"
          }}
          secondaryButton={{
            text: "CALL OR TEXT MEL: 470-628-7800",
            href: "tel:470-628-7800"
          }}
        />
      </div>

      {/* Interactive Multistep Cash Offer Application Section */}
      <section id="cash-offer" data-webild-section="CashOfferSection" data-section="cash-offer" className="py-16 bg-secondary/30">
        <div className="max-w-6xl mx-auto px-6 mb-8 text-center">
          <AppearOnScroll variant="fade">
            <div className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider card rounded-full w-fit mx-auto mb-3 bg-accent/20 text-accent border border-accent/40">
              Interactive 10-Step Cash Offer Application
            </div>
            <h2 className="text-3xl md:text-5xl font-serif font-bold text-foreground mb-3">
              Get Your Instant North Georgia Cash Offer
            </h2>
            <p className="text-base md:text-lg text-foreground/80 max-w-2xl mx-auto">
              Fill out the details below. Mel will review your property information and contact you promptly with a fair cash offer.
            </p>
          </AppearOnScroll>
        </div>

        <div className="max-w-5xl mx-auto px-4">
          <CashOfferMultistepForm compact={false} />
        </div>
      </section>

      <div id="about" data-webild-section="AboutTextFill" data-webild-section-id="AboutTextFill-1" data-section="about">
        <AboutTextFill
          textAnimation="fade"
          tag="North Georgia Residential Property Acquisitions"
          title="Fair cash offers for North Georgia homeowners, on your terms."
          description="We Buy Homes Cash is a residential property acquisition company serving Fulton, Gwinnett, Cobb, DeKalb, Cherokee, Forsyth, Hall, Paulding, Bartow, and surrounding North Georgia counties. We are direct property buyers, not a real estate listing agency."
          imageSrc="https://storage.googleapis.com/webild/users/user_3NIO0t3so4nHvV2JUcceYcp38MW/uploaded-1796938180397-rlo1xag6.png"
          primaryButton={{
            text: "Get My Cash Offer",
            href: "#cash-offer"
          }}
          secondaryButton={{
            text: "CALL OR TEXT MEL: 470-628-7800",
            href: "tel:470-628-7800"
          }}
        />
      </div>

      <div id="properties" data-webild-section="FeaturesMediaColumns" data-webild-section-id="FeaturesMediaColumns-1" data-section="properties">
        <FeaturesMediaColumns
          textAnimation="fade"
          tag="How We Help Homeowners"
          title="Properties & Situations We Buy"
          description="We purchase residential properties in ANY condition across North Georgia with flexible terms and zero listing fees."
          items={[
            {
              title: "Any Condition — No Repairs Needed",
              description: "Roof leaks, outdated interiors, foundation issues, or deferred maintenance. You don't have to clean or fix a single thing.",
              imageSrc: "https://img.b2bpic.net/free-photo/ruined-building-russian-s-war-ukraine_23-2149437823.jpg"
            },
            {
              title: "Inherited & Probate Properties",
              description: "Navigating estate sales or probate? We assist heirs and legal representatives with fast cash sales and flexible timelines.",
              imageSrc: "https://storage.googleapis.com/webild/default/templates/luxury-real-estate/casa-del-sol-1600.webp"
            },
            {
              title: "Foreclosure & Debt Relief",
              description: "Behind on mortgage payments or facing tax auctions? We move fast to help resolve debt and preserve equity.",
              imageSrc: "https://img.b2bpic.net/free-photo/couple-managing-budget-together-kitchen_273609-4833.jpg"
            },
            {
              title: "Tired Landlord & Tenant Solutions",
              description: "Tired of managing bad tenants, eviction hassles, or non-paying renters? We buy tenant-occupied homes as-is.",
              imageSrc: "https://img.b2bpic.net/free-photo/desperate-frustrated-adult-worrying-about-eviction-notice-letter-feeling-sad-about-financial-crisis-anxious-man-with-chronic-depression-having-pay-taxes-reading-bank-warning-paper_482257-41135.jpg"
            },
            {
              title: "Flexible Closing Timeline",
              description: "Need to close in 7 days or need 60 days to move? You choose the exact closing date that fits your personal schedule.",
              imageSrc: "https://img.b2bpic.net/free-photo/giving-keys-apartment-owner_1098-19811.jpg"
            },
            {
              title: "Direct Buyer Disclosures",
              description: "We are direct property acquirers. We disclose all investor partnerships and contract assignment options up front.",
              imageSrc: "https://img.b2bpic.net/free-photo/senior-businessman-with-arms-crossed-outside-modern-office-building_1139-1083.jpg"
            }
          ]}
        />
      </div>

      <div id="contact" data-webild-section="ContactParallaxCard" data-webild-section-id="ContactParallaxCard-1" data-section="contact">
        <ContactParallaxCard
          title="Contact Mel Direct"
          imageSrc="https://img.b2bpic.net/free-photo/research-analyst-having-conversation-phone-call-office-talking-manager-about-business-project-with-charts-graphs-sales-consultant-using-smartphone-chat-about-statistics_482257-46097.jpg"
          inputs={[
            {
              name: "name",
              type: "text",
              placeholder: "Your full name",
              required: true
            },
            {
              name: "phone",
              type: "tel",
              placeholder: "Your phone number (Call/Text)",
              required: true
            }
          ]}
          textarea={{
            name: "message",
            placeholder: "Tell Mel about your North Georgia property or situation...",
            rows: 4
          }}
          buttonText="Submit Inquiry to Mel"
          footerText="Prefer to call or text right now?"
          footerLink={{
            text: "CALL OR TEXT MEL: 470-628-7800",
            href: "tel:470-628-7800",
            imageSrc: "https://storage.googleapis.com/webild/default/templates/luxury-real-estate/avatar-1600.webp"
          }}
        />
      </div>
    </>
  );
}
