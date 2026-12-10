import HeroVideoScroll from "@/components/sections/hero/HeroVideoScroll";
import AboutTextFill from "@/components/sections/about/AboutTextFill";
import FeaturesMediaColumns from "@/components/sections/features/FeaturesMediaColumns";
import ContactParallaxCard from "@/components/sections/contact/ContactParallaxCard";

export default function HomePage() {
  return (
    <>
      <div id="hero" data-webild-section="HeroVideoScroll" data-webild-section-id="HeroVideoScroll-1" data-section="hero">
        <HeroVideoScroll
          textAnimation="fade"
          videoSrc="https://storage.googleapis.com/webild/default/templates/luxury-real-estate/hero.mp4"
          tag="Le Cercle Premium Real Estate"
          title="Live Where the Sun Meets the Sea"
          description="Exclusive beachfront villas and luxury apartments on the Costa del Sol. Your Mediterranean dream, delivered turnkey."
          primaryButton={{
            text: "View Properties",
            href: "#properties"
          }}
          secondaryButton={{
            text: "Book a Tour",
            href: "#contact"
          }}
        />
      </div>

      <div id="about" data-webild-section="AboutTextFill" data-webild-section-id="AboutTextFill-1" data-section="about">
        <AboutTextFill
          textAnimation="fade"
          title="For those who travel like it's an art form."
          imageSrc="https://storage.googleapis.com/webild/default/templates/luxury-real-estate/statement-1600.webp"
        />
      </div>

      <div id="properties" data-webild-section="FeaturesMediaColumns" data-webild-section-id="FeaturesMediaColumns-1" data-section="properties">
        <FeaturesMediaColumns
          textAnimation="fade"
          tag="Properties"
          title="Our Villas"
          description="Handpicked residences in Marbella's most coveted locations, each designed for effortless Mediterranean living."
          items={[
            {
              title: "Villa Serena",
              description: "A sunlit 5-bedroom retreat with infinity pool, panoramic sea views, and private garden terraces.",
              imageSrc: "https://storage.googleapis.com/webild/default/templates/luxury-real-estate/villa-serena-1600.webp"
            },
            {
              title: "Casa del Sol",
              description: "Contemporary beachfront living with floor-to-ceiling glass, rooftop lounge, and direct beach access.",
              imageSrc: "https://storage.googleapis.com/webild/default/templates/luxury-real-estate/casa-del-sol-1600.webp"
            },
            {
              title: "Villa Andalucía",
              description: "Traditional charm meets modern luxury — courtyard, olive grove, and a heated outdoor pool.",
              imageSrc: "https://storage.googleapis.com/webild/default/templates/luxury-real-estate/villa-andalucia-1600.webp"
            },
            {
              title: "The Meridian",
              description: "Sleek 4-bedroom penthouse villa with smart home technology and sweeping coastal views.",
              imageSrc: "https://storage.googleapis.com/webild/default/templates/luxury-real-estate/the-meridian-1600.webp"
            },
            {
              title: "Villa Blanca",
              description: "Minimalist white-washed estate with private cinema, spa suite, and landscaped Mediterranean gardens.",
              imageSrc: "https://storage.googleapis.com/webild/default/templates/luxury-real-estate/villa-blanca-1600.webp"
            },
            {
              title: "Casa Dorada",
              description: "Golden-hour perfection — west-facing terraces, wine cellar, and an open-plan chef's kitchen.",
              imageSrc: "https://storage.googleapis.com/webild/default/templates/luxury-real-estate/casa-dorada-1600.webp"
            }
          ]}
        />
      </div>

      <div id="contact" data-webild-section="ContactParallaxCard" data-webild-section-id="ContactParallaxCard-1" data-section="contact">
        <ContactParallaxCard
          title="Get In Touch"
          imageSrc="https://storage.googleapis.com/webild/default/templates/luxury-real-estate/cta-bg-1600.webp"
          inputs={[
            {
              name: "name",
              type: "text",
              placeholder: "Your name"
            },
            {
              name: "email",
              type: "email",
              placeholder: "Your email"
            }
          ]}
          textarea={{
            name: "message",
            placeholder: "Tell us about your dream property...",
            rows: 4
          }}
          buttonText="Send Message"
          footerText="Prefer to talk? Book a private tour."
          footerLink={{
            text: "Email Us",
            href: "mailto:hello@lecercle.com",
            imageSrc: "https://storage.googleapis.com/webild/default/templates/luxury-real-estate/avatar-1600.webp"
          }}
        />
      </div>
    </>
  );
}
