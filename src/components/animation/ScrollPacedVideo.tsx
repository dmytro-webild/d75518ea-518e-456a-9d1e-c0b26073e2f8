"use client";

import { useRef, useState, useEffect } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { animate, motion, AnimatePresence, useMotionValue, useReducedMotion, useScroll, useTransform, type MotionStyle, type MotionValue } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { primeVideo } from "@/components/kit/videoPlayback";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

gsap.registerPlugin(ScrollTrigger);

interface ScrollPacedVideoProps {
  videoSrc?: string;
  titles?: string[];
  children?: React.ReactNode;
  scrollLength?: string;
  stillOnReducedMotion?: boolean;
  className?: string;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

const ZoomWord = ({ word, index, total, enter, leave, origin, reduce }: { word: string; index: number; total: number; enter: MotionValue<number>; leave: MotionValue<number>; origin?: string; reduce: boolean }) => {
  const gap = total > 1 ? Math.min(0.08, 0.5 / (total - 1)) : 0;
  const length = 1 - (total - 1) * gap;
  const grown = useTransform(enter, (v) => clamp01((v - index * gap) / length));
  const gone = useTransform(leave, (v) => clamp01((v - (total - 1 - index) * gap) / length) ** 2);
  const scale = useTransform(() => (reduce ? 1 : grown.get() * (1 + gone.get())));
  const opacity = useTransform(() => grown.get() * (1 - gone.get()));
  const filter = useTransform(() => {
    const blur = 8 * (1 - grown.get() + gone.get());
    return reduce || blur < 0.05 ? "none" : `blur(${blur}px)`;
  });
  const color = useTransform(grown, (v) => (v < 0.999 ? "var(--accent)" : "#ffffff"));
  return (
    <motion.div data-word className="inline-block whitespace-nowrap will-change-transform" style={{ scale, opacity, filter, color, transformOrigin: origin } as MotionStyle}>
      {word}
    </motion.div>
  );
};

const ZoomTitle = ({ text, index, count, progress, reduce }: { text: string; index: number; count: number; progress: MotionValue<number>; reduce: boolean }) => {
  const ref = useRef<HTMLHeadingElement>(null);
  const [origins, setOrigins] = useState<string[]>([]);
  const words = text.split(/\s+/).filter(Boolean);
  const intro = useMotionValue(reduce ? 1 : 0);
  const enter = useTransform(() => (index === 0 ? intro.get() : clamp01((progress.get() * count - index + 0.05) / 0.4)));
  const leave = useTransform(progress, (v) => (index === count - 1 ? 0 : clamp01((v * count - index - 0.6) / 0.4)));

  useEffect(() => {
    if (index !== 0 || reduce) return;
    const controls = animate(intro, 1, { duration: 0.8, ease: [0.22, 0.6, 0.36, 1] });
    return () => controls.stop();
  }, [index, intro, reduce]);

  useEffect(() => {
    const box = ref.current;
    if (!box) return;
    const measure = () =>
      setOrigins(Array.from(box.querySelectorAll<HTMLElement>("[data-word]"), (word) => `${box.offsetWidth / 2 - word.offsetLeft}px ${box.offsetHeight / 2 - word.offsetTop}px`));
    measure();
    document.fonts.ready.then(measure);
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [text]);

  return (
    <div className="absolute inset-0 flex items-center justify-center px-[6vw]">
      <h2 ref={ref} aria-label={text} className="relative max-w-[13em] text-center text-[clamp(2.5rem,6.5vw,6.5rem)] leading-[1.02] tracking-[-0.02em] text-balance text-white">
        {words.map((word, w) => (
          <div key={w} aria-hidden="true" className="inline">
            {w > 0 && " "}
            <ZoomWord word={word} index={w} total={words.length} enter={enter} leave={leave} origin={origins[w]} reduce={reduce} />
          </div>
        ))}
      </h2>
    </div>
  );
};

const ScrollPacedVideo = ({
  videoSrc,
  titles = [],
  children,
  scrollLength = "300vh",
  stillOnReducedMotion = false,
  className = "",
}: ScrollPacedVideoProps) => {
  const reduceMotion = useReducedMotion();
  const still = stillOnReducedMotion && !!reduceMotion;
  const sectionRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const showLoader = !isLoaded;
  const shownTitles = still ? titles.slice(0, 1) : titles;
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start start", "end end"] });

  useEffect(() => {
    const video = videoRef.current;
    if (!video) {
      setIsLoaded(true);
      return;
    }
    primeVideo(video);

    const onReady = () => setIsLoaded(true);
    if (video.readyState >= 2) setIsLoaded(true);
    else video.addEventListener("loadeddata", onReady, { once: true });

    const timeout = setTimeout(() => setIsLoaded(true), 8000);
    return () => {
      video.removeEventListener("loadeddata", onReady);
      clearTimeout(timeout);
    };
  }, []);

  useGSAP(
    () => {
      if (!isLoaded || still) return;
      const video = videoRef.current;
      let progress = 0;

      const seek = () => {
        if (!video || !video.duration || video.seeking) return;
        const time = video.duration * progress;
        if (Math.abs(video.currentTime - time) > 0.02) video.currentTime = time;
      };

      ScrollTrigger.create({
        trigger: sectionRef.current,
        start: "top top",
        end: "bottom bottom",
        onUpdate: (self) => {
          progress = self.progress;
          seek();
        },
      });

      video?.addEventListener("seeked", seek);
      video?.addEventListener("loadedmetadata", seek);
      return () => {
        video?.removeEventListener("seeked", seek);
        video?.removeEventListener("loadedmetadata", seek);
      };
    },
    { scope: sectionRef, dependencies: [isLoaded, still], revertOnUpdate: true }
  );

  return (
    <>
      <AnimatePresence>
        {showLoader && (
          <motion.div
            className="fixed inset-0 z-1001 flex items-center justify-center bg-background"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeOut" }}
          >
            <div className="size-8 animate-spin rounded-full border-2 border-muted border-t-foreground" />
          </motion.div>
        )}
      </AnimatePresence>

      <div ref={sectionRef} className="relative" style={{ height: still ? "100svh" : scrollLength }}>
        <div className={cn("sticky top-0 overflow-hidden w-full h-svh", className)}>
          {videoSrc ? (
            <video
              ref={videoRef}
              src={videoSrc}
              muted
              playsInline
              preload="auto"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <img
              src="https://images.pexels.com/photos/39219673/pexels-photo-39219673.jpeg?auto=compress&cs=tinysrgb&w=1200"
              alt=""
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          {shownTitles.length > 0 && (
            <div className="absolute inset-0 z-10 bg-black/40">
              {!showLoader &&
                shownTitles.map((text, i) => <ZoomTitle key={text} text={text} index={i} count={shownTitles.length} progress={scrollYProgress} reduce={!!reduceMotion} />)}
            </div>
          )}
          <motion.div
            className="relative z-10 h-full"
            initial={{ opacity: 0, y: 30 }}
            animate={!showLoader ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            {children}
          </motion.div>
        </div>
      </div>
    </>
  );
};

export default ScrollPacedVideo;
