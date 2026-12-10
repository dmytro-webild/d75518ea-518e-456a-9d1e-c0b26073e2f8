import WordByWordReveal from "@/components/animation/WordByWordReveal";
import ParallaxImage from "@/components/animation/ParallaxImage";
import AppearOnScroll from "@/components/animation/AppearOnScroll";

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
      <div className="flex flex-col gap-8 md:gap-10">
        <div className="flex flex-col items-center w-full max-w-6xl px-6 mx-auto gap-2">
          {tag && (
            <AppearOnScroll variant="fade">
              <div className="px-3 py-1 mb-1 text-sm card rounded w-fit">
                <p>{tag}</p>
              </div>
            </AppearOnScroll>
          )}

          <WordByWordReveal
            text={title}
            variant={textAnimation}
            tag="h2"
            className="md:max-w-8/10 text-3xl md:text-5xl 2xl:text-6xl leading-[1.15] font-semibold text-center text-balance"
          />

          {description && (
            <WordByWordReveal
              text={description}
              variant={textAnimation}
              tag="p"
              className="md:max-w-7/10 text-base md:text-lg 2xl:text-xl leading-snug text-center text-balance"
            />
          )}

          {(primaryButton || secondaryButton) && (
            <AppearOnScroll variant="slide-up" delay={0.15}>
              <div className="flex flex-wrap justify-center gap-3 mt-2 md:mt-3">
                {primaryButton && <a href={primaryButton.href} className="flex items-center justify-center h-10 px-6 text-sm rounded-lg cursor-pointer btn-primary bg-primary text-primary-foreground">{primaryButton.text}</a>}
                {secondaryButton && <a href={secondaryButton.href} className="flex items-center justify-center h-10 px-6 text-sm rounded-lg cursor-pointer btn-secondary bg-secondary text-secondary-foreground">{secondaryButton.text}</a>}
              </div>
            </AppearOnScroll>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 w-full max-w-6xl px-6 mx-auto">
          {items.map((item, index) => (
            <AppearOnScroll key={item.title} variant="slide-up" delay={index * 0.08} className="h-full">
              <div className="flex flex-col gap-3 xl:gap-3.5 2xl:gap-4 h-full">
                <div className="relative aspect-square rounded overflow-hidden bg-secondary text-secondary-foreground">
                  <ParallaxImage src={item.imageSrc} videoSrc={item.videoSrc} />
                </div>
                <div className="flex flex-col gap-2">
                  <h3 className="text-xl md:text-2xl 2xl:text-3xl font-semibold leading-tight">{item.title}</h3>
                  <p className="text-sm md:text-base 2xl:text-lg leading-snug">{item.description}</p>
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
