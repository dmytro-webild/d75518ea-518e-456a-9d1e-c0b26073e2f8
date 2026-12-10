import { useRef, useState, useEffect } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { motion, AnimatePresence } from "motion/react";
import WordByWordReveal from "@/components/animation/WordByWordReveal";
import AvatarGroup from "@/components/display/AvatarGroup";
import { primeVideo } from "@/components/kit/videoPlayback";
import { Phone, DollarSign, ShieldCheck } from "lucide-react";

gsap.registerPlugin(ScrollTrigger);

type HeroVideoScrollProps = {
  videoSrc?: string;
  imageSrc?: string;
  tag: string;
  title: string;
  description: string;
  primaryButton: { text: string; href: string };
  secondaryButton?: { text: string; href: string };
  avatarsSrc?: string[];
  avatarsLabel?: string;
  textAnimation: "slide-up" | "fade-blur" | "fade";
};

const HeroVideoScroll = ({
  videoSrc,
  imageSrc,
  tag,
  title,
  description,
  primaryButton,
  secondaryButton,
  avatarsSrc,
  avatarsLabel,
  textAnimation,
}: HeroVideoScrollProps) => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const [showLoader, setShowLoader] = useState(true);

  useEffect(() => {
    if (imageSrc) {
      setIsVideoLoaded(true);
      return;
    }
    const video = videoRef.current;
    if (!video) return;
    primeVideo(video);

    const handleCanPlayThrough = () => {
      setIsVideoLoaded(true);
    };

    if (video.readyState >= 2) {
      setIsVideoLoaded(true);
    } else {
      video.addEventListener("loadeddata", handleCanPlayThrough, { once: true });
    }

    const timeout = setTimeout(() => {
      setIsVideoLoaded(true);
    }, 8000);

    return () => {
      video.removeEventListener("loadeddata", handleCanPlayThrough);
      clearTimeout(timeout);
    };
  }, [imageSrc]);

  useGSAP(
    () => {
      if (!isVideoLoaded) return;

      const video = videoRef.current;
      if (!video) return;

      const setupScrollTrigger = () => {
        ScrollTrigger.create({
          trigger: sectionRef.current,
          start: "top top",
          end: "bottom bottom",
          scrub: 0.5,
          onUpdate: (self) => {
            if (video.duration) {
              video.currentTime = video.duration * self.progress;
            }
          },
        });
      };

      if (video.readyState >= 1) {
        setupScrollTrigger();
      } else {
        video.addEventListener("loadedmetadata", setupScrollTrigger, {
          once: true,
        });
      }
    },
    { scope: sectionRef, dependencies: [isVideoLoaded] }
  );

  return (
    <>
      <AnimatePresence>
        {showLoader && (
          <motion.div
            className="fixed inset-0 z-1001 flex flex-col items-center justify-center bg-slate-950"
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, ease: [0.76, 0, 0.24, 1] }}
          >
            <motion.div
              className="flex flex-col items-center gap-6"
              animate={isVideoLoaded ? { opacity: 0, y: -20 } : { opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              onAnimationComplete={() => {
                if (isVideoLoaded) setShowLoader(false);
              }}
            >
              <div className="relative">
                <span className="text-base md:text-lg 2xl:text-xl font-serif font-bold tracking-tight text-white/30">
                  {tag}
                </span>
                <motion.span
                  className="absolute inset-0 text-base md:text-lg 2xl:text-xl font-serif font-bold tracking-tight text-white"
                  initial={{ clipPath: "inset(0% 100% 0% 0%)" }}
                  animate={{ clipPath: "inset(0% 0% 0% 0%)" }}
                  transition={{ duration: 2, ease: [0.76, 0, 0.24, 1] }}
                >
                  {tag}
                </motion.span>
              </div>

              <div className="w-48 h-1 bg-white/20 rounded-full overflow-hidden">
                <motion.div
                  className="h-full bg-blue-500 rounded-full"
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: isVideoLoaded ? 1 : 0.9 }}
                  style={{ originX: 0 }}
                  transition={{
                    duration: isVideoLoaded ? 0.3 : 3,
                    ease: [0.76, 0, 0.24, 1]
                  }}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div ref={sectionRef} className={imageSrc ? "relative min-h-svh flex flex-col justify-between overflow-hidden mb-20" : "relative h-[300vh] mb-20"}>
        <section
          aria-label="Hero section"
          className={imageSrc ? "relative overflow-hidden flex flex-col justify-between w-full min-h-svh pb-16" : "sticky top-0 overflow-hidden flex flex-col justify-between w-full h-svh"}
        >
          {imageSrc ? (
            <img
              src={imageSrc}
              alt="We Buy Homes Cash North Georgia"
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <video
              ref={videoRef}
              src={videoSrc}
              muted
              playsInline
              preload="auto"
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}

          <div
            className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-900/50 to-slate-900/30"
            aria-hidden="true"
          />

          <motion.div
            className="relative z-10 w-full max-w-6xl px-6 mx-auto pt-28 md:pt-36"
            initial={{ opacity: 0, y: 30 }}
            animate={!showLoader ? { opacity: 1, y: 0 } : { opacity: 0, y: 30 }}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <div className="flex flex-col gap-4 w-full md:w-8/10 lg:w-7/10 xl:w-6/10">
              <div className="px-3.5 py-1.5 mb-1 text-xs md:text-sm card rounded-md w-fit bg-blue-900/80 text-blue-200 font-bold tracking-wide border border-blue-400/40 backdrop-blur-md">
                <p>{tag}</p>
              </div>

              <WordByWordReveal
                text={title}
                variant={textAnimation}
                tag="h1"
                className="text-4xl md:text-6xl lg:text-7xl leading-[1.1] font-serif font-bold text-white text-balance"
              />

              <WordByWordReveal
                text={description}
                variant={textAnimation}
                tag="p"
                className="text-lg md:text-2xl text-blue-200 font-bold leading-snug text-balance"
              />

              <p className="text-sm md:text-base text-slate-100 leading-relaxed font-medium">
                Residential property acquisition company serving North Georgia. Direct buyers — not a real estate listing agency. No commissions, no repairs, no cleaning required.
              </p>

              {/* Call to action buttons */}
              <div className="flex flex-wrap items-center gap-3 mt-3">
                <a
                  href={primaryButton.href}
                  className="flex items-center gap-2 h-12 px-7 text-base font-bold rounded-xl cursor-pointer bg-blue-600 text-white shadow-xl hover:bg-blue-700 transition-all border border-blue-400/30"
                >
                  <DollarSign className="w-5 h-5 text-white" />
                  <span>{primaryButton.text}</span>
                </a>

                {secondaryButton && (
                  <a
                    href={secondaryButton.href}
                    className="flex items-center gap-2 h-12 px-6 text-base font-bold rounded-xl cursor-pointer bg-white text-blue-900 border border-white shadow-xl hover:bg-blue-50 transition-all"
                  >
                    <Phone className="w-5 h-5 text-blue-700" />
                    <span>{secondaryButton.text}</span>
                  </a>
                )}
              </div>

              <div className="flex items-center gap-2 text-xs text-blue-200 font-semibold pt-2">
                <ShieldCheck className="w-4 h-4 text-blue-400" />
                <span>Investor partnerships & contract assignment options available</span>
              </div>

              {avatarsSrc && avatarsSrc.length > 0 && (
                <div className="mt-3 md:mt-4">
                  <AvatarGroup avatarsSrc={avatarsSrc} size="lg" label={avatarsLabel} labelClassName="text-primary-foreground" />
                </div>
              )}
            </div>
          </motion.div>
        </section>
      </div>
    </>
  );
};

export default HeroVideoScroll;
