import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";

type StoryItem = {
  title: string;
  author: string;
  imageSrc: string;
  imageAlt?: string;
  imagePosition?: string;
};

type TiltingStoryCardsProps = {
  items: StoryItem[];
  className?: string;
  ariaLabel?: string;
};

const DESKTOP = "(min-width: 880px)";

const useDesktop = () => {
  const [desktop, setDesktop] = useState(() => typeof window !== "undefined" && window.matchMedia(DESKTOP).matches);
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP);
    const sync = () => setDesktop(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);
  return desktop;
};

const StoryCard = ({ item, first, animate }: { item: StoryItem; first: boolean; animate: boolean }) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({ target: rootRef, offset: ["start end", "end start"] });
  const rotate = useTransform(scrollYProgress, [0, 0.5, 1], first ? [3.13, 0, 3.44] : [-5.25, 0, 3.44]);
  const rotateX = useTransform(scrollYProgress, [0, 0.5, 1], first ? [0, 0, 20] : [-20, 0, 20]);
  const scale = useTransform(scrollYProgress, [0, 0.4, 0.6, 1], [0.8, 1, 1, 0.8]);
  const clipPath = useTransform(scrollYProgress, [0, 0.25], ["inset(0% 50% 0% 0% round 2.25rem)", "inset(0% 0% 0% 0% round 2.25rem)"]);
  const x = useTransform(scrollYProgress, [0, 0.25], ["25%", "0%"]);
  const copyOpacity = useTransform(scrollYProgress, [0.2, 0.3], [0, 1]);

  return (
    <div ref={rootRef} className="mx-auto w-full max-w-[64rem] lg:w-[min(76%,64rem)]">
      <motion.div style={animate ? { scale } : undefined} className="will-change-transform [perspective:1200px]">
        <motion.div
          style={animate ? { rotate, rotateX, ...(first ? { clipPath, x } : {}) } : undefined}
          className="grid grid-cols-1 gap-[1rem] rounded-[1.75rem] border border-border bg-card p-[0.75rem] shadow-[0_30px_80px_-50px_rgba(35,32,27,0.35)] will-change-transform lg:grid-cols-2 lg:gap-[2rem] lg:rounded-[2.25rem] lg:p-[1rem]"
        >
          <div className="relative aspect-square overflow-hidden rounded-[1.25rem] bg-muted lg:rounded-[1.5rem]">
            <img
              src={item.imageSrc}
              alt={item.imageAlt ?? ""}
              loading="lazy"
              draggable={false}
              decoding="async"
              className="absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: item.imagePosition ?? "50% 50%" }}
            />
          </div>
          <motion.div style={animate && first ? { opacity: copyOpacity } : undefined} className="flex flex-col justify-end gap-[0.5rem] px-[0.75rem] pb-[0.75rem] lg:p-[2rem] lg:pl-0">
            <h3 className="font-heading text-[clamp(1.6rem,2.4vw,2.25rem)] leading-[1.1] text-pretty text-card-foreground">{item.title}</h3>
            <p className="text-[0.95rem] font-medium text-muted-foreground">{item.author}</p>
          </motion.div>
        </motion.div>
      </motion.div>
    </div>
  );
};

const TiltingStoryCards = ({ items, className = "", ariaLabel = "Stories" }: TiltingStoryCardsProps) => {
  const desktop = useDesktop();
  const reduced = useReducedMotion();
  const animate = desktop && !reduced;

  if (!items.length) return null;

  return (
    <section aria-label={ariaLabel} className={`relative w-full bg-background ${className}`}>
      <div className="relative flex flex-col gap-[1.5rem] px-[1.25rem] py-[20svh] lg:gap-[5rem] lg:px-[2.5rem] lg:py-[30svh]">
        {items.map((item, i) => (
          <StoryCard key={item.title} item={item} first={i === 0} animate={animate} />
        ))}
      </div>
    </section>
  );
};

export default TiltingStoryCards;
