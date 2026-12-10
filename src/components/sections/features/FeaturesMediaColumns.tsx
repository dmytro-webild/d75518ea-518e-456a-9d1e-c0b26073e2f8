import WordByWordReveal from "@/components/animation/WordByWordReveal";
import ParallaxImage from "@/components/animation/ParallaxImage";
import AppearOnScroll from "@/components/animation/AppearOnScroll";
import { DollarSign, Phone } from "lucide-react";

type FeatureItem = {
  title: string;
  description: string;
} & ({ imageSrc: string; videoSrc?: never } | { videoSrc: string; imageSrc?: never });

type FeaturesMediaColumnsProps = {
  tag?: string;
  title: string;
  description?: string;
  primaryButton?: { text: string; href: string };
  secondaryButton?: { text: string; href: string };
  items: FeatureItem[];
  textAnimation: "slide-up" | "fade-blur" | "fade";
};

const FeaturesMediaColumns = ({
  tag,
  title,
  description,
  primaryButton,
  secondaryButton,
  items,
  textAnimation,
}: FeaturesMediaColumnsProps) => {
  return (
    <section aria-label="Features section" className="py-20">
      <div className="flex flex-col gap-10 md:gap-12">
        <div className="flex flex-col items-center w-full max-w-6xl px-6 mx-auto gap-3 text-center">
          {tag && (
            <AppearOnScroll variant="fade">
              <div className="px-4 py-1.5 text-xs font-semibold uppercase tracking-wider card rounded-full w-fit bg-accent/15 text-accent border border-accent/30">
                <p>{tag}</p>
              </div>
            </AppearOnScroll>
          )}

          <WordByWordReveal
            text={title}
            variant={textAnimation}
            tag="h2"
            className="md:max-w-8/10 text-3xl md:text-5xl 2xl:text-6xl leading-[1.15] font-serif font-bold text-foreground text-center text-balance"
          />

          {description && (
            <WordByWordReveal
              text={description}
              variant={textAnimation}
              tag="p"
              className="md:max-w-7/10 text-base md:text-xl leading-relaxed text-center text-foreground/80 text-balance"
            />
          )}

          {(primaryButton || secondaryButton) && (
            <AppearOnScroll variant="slide-up" delay={0.15}>
              <div className="flex flex-wrap justify-center gap-4 mt-2">
                {primaryButton && (
                  <a
                    href={primaryButton.href}
                    className="flex items-center gap-2 h-12 px-7 text-sm font-bold rounded-xl cursor-pointer btn-primary bg-primary text-primary-foreground shadow-lg hover:opacity-95"
                  >
                    <DollarSign className="w-4 h-4 text-accent" />
                    <span>{primaryButton.text}</span>
                  </a>
                )}
                {secondaryButton && (
                  <a
                    href={secondaryButton.href}
                    className="flex items-center gap-2 h-12 px-6 text-sm font-bold rounded-xl cursor-pointer btn-secondary bg-accent text-accent-foreground shadow-lg hover:opacity-95"
                  >
                    <Phone className="w-4 h-4" />
                    <span>{secondaryButton.text}</span>
                  </a>
                )}
              </div>
            </AppearOnScroll>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 w-full max-w-6xl px-6 mx-auto">
          {items.map((item, index) => (
            <AppearOnScroll key={item.title} variant="slide-up" delay={index * 0.08} className="h-full">
              <div className="flex flex-col gap-4 h-full bg-card rounded-2xl p-4 border border-foreground/10 shadow-lg hover:shadow-xl transition-all">
                <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-secondary text-secondary-foreground border border-foreground/10">
                  <ParallaxImage src={item.imageSrc} videoSrc={item.videoSrc} />
                </div>
                <div className="flex flex-col gap-2 p-1">
                  <h3 className="text-xl font-serif font-bold leading-tight text-foreground">{item.title}</h3>
                  <p className="text-sm text-foreground/80 leading-relaxed font-normal">{item.description}</p>
                </div>
              </div>
            </AppearOnScroll>
          ))}
        </div>
      </div>
    </section>
  );
};

export default FeaturesMediaColumns;
