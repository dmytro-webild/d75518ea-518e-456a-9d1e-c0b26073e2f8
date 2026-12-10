import AppearOnScroll from "@/components/animation/AppearOnScroll";
import WordByWordReveal from "@/components/animation/WordByWordReveal";
import TextColorFillOnScroll from "@/components/animation/TextColorFillOnScroll";
import ParallaxImage from "@/components/animation/ParallaxImage";
import { Phone, DollarSign, ShieldCheck, MapPin } from "lucide-react";

type AboutTextFillProps = {
  tag?: string;
  title: string;
  description?: string;
  primaryButton?: { text: string; href: string };
  secondaryButton?: { text: string; href: string };
  textAnimation: "slide-up" | "fade-blur" | "fade";
} & ({ imageSrc: string; videoSrc?: never } | { videoSrc: string; imageSrc?: never });

const AboutTextFill = ({
  tag = "About We Buy Homes Cash",
  title,
  description,
  primaryButton,
  secondaryButton,
  imageSrc,
  videoSrc,
  textAnimation,
}: AboutTextFillProps) => {
  return (
    <section id="about" aria-label="About section" className="py-20">
      <div className="flex flex-col gap-8 md:gap-10 mx-auto w-full max-w-6xl px-6">
        <div className="flex flex-col items-center gap-4 text-center">
          {tag && (
            <AppearOnScroll variant="fade">
              <div className="px-4 py-1.5 text-xs font-bold uppercase tracking-wider card rounded-full w-fit bg-blue-100 text-blue-800 border border-blue-300">
                <p>{tag}</p>
              </div>
            </AppearOnScroll>
          )}

          <TextColorFillOnScroll
            text={title}
            tag="h2"
            className="md:max-w-8/10 mx-auto text-3xl md:text-5xl 2xl:text-6xl leading-[1.15] font-serif font-bold text-center text-balance text-slate-900"
          />

          {description && (
            <WordByWordReveal
              text={description}
              variant={textAnimation}
              tag="p"
              className="md:max-w-7/10 text-base md:text-xl leading-relaxed text-center text-slate-700 text-balance font-medium"
            />
          )}

          {/* North Georgia Acquisition & Disclosure Box */}
          <AppearOnScroll variant="slide-up" delay={0.1} className="w-full max-w-3xl">
            <div className="bg-white rounded-2xl p-6 border border-slate-200 text-left shadow-xl space-y-3">
              <div className="flex items-center gap-2 text-blue-700 font-bold text-sm uppercase tracking-wide">
                <MapPin className="w-4 h-4 text-blue-600" />
                <span>North Georgia Property Acquisitions</span>
              </div>
              <p className="text-sm text-slate-800 leading-relaxed font-medium">
                We are a residential property acquisition company serving North Georgia, <strong>not a real estate listing company</strong>. We buy homes directly for cash in Fulton, Gwinnett, Cobb, DeKalb, Cherokee, Forsyth, Hall, Paulding, Bartow, and surrounding counties.
              </p>
              <div className="pt-2 border-t border-slate-150 flex items-start gap-2 text-xs text-slate-600 font-medium">
                <ShieldCheck className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                <span>
                  <strong>Disclosure:</strong> We work directly with sellers and appropriately disclose potential investor partnerships and contract assignments to ensure seamless cash closings tailored to your timeline.
                </span>
              </div>
            </div>
          </AppearOnScroll>

          {(primaryButton || secondaryButton) && (
            <AppearOnScroll variant="slide-up" delay={0.15}>
              <div className="flex flex-wrap justify-center gap-4 mt-2">
                {primaryButton && (
                  <a
                    href={primaryButton.href}
                    className="flex items-center gap-2 h-12 px-7 text-sm font-bold rounded-xl cursor-pointer bg-blue-600 text-white shadow-lg hover:bg-blue-700 transition-all"
                  >
                    <DollarSign className="w-4 h-4 text-white" />
                    <span>{primaryButton.text}</span>
                  </a>
                )}
                {secondaryButton && (
                  <a
                    href={secondaryButton.href}
                    className="flex items-center gap-2 h-12 px-6 text-sm font-bold rounded-xl cursor-pointer bg-blue-600 text-white shadow-lg hover:bg-blue-700 transition-all"
                  >
                    <Phone className="w-4 h-4 text-white" />
                    <span>{secondaryButton.text}</span>
                  </a>
                )}
              </div>
            </AppearOnScroll>
          )}
        </div>

        <div className="relative overflow-hidden rounded-2xl aspect-square md:aspect-video shadow-2xl border border-foreground/10">
          <ParallaxImage src={imageSrc} videoSrc={videoSrc} />
        </div>
      </div>
    </section>
  );
};

export default AboutTextFill;
