"use client";

import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useSpring, useTransform, type MotionValue } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Stat = { value: string; label: string };

type WordFillStatCardsProps = {
  text: string;
  stats: Stat[];
  ariaLabel?: string;
  className?: string;
};

const WORDS_END = 0.88;
const CARD_SPAN = 0.3;
const CARD_FIRST = 0.12;
const CARD_LAST = 0.6;
const RISE = [460, 390, 350, 350];
const TILT_FROM = [-4, 12, 0, 0];
const TILT_TO = [8, -8, 8, -4];
const SPRING = { stiffness: 500, damping: 60, mass: 1 };

const Word = ({ word, index, total, progress }: { word: string; index: number; total: number; progress: MotionValue<number> }) => {
  const opacity = useTransform(progress, [(index / total) * WORDS_END, ((index + 1) / total) * WORDS_END], [0, 1]);
  return <motion.div style={{ opacity }} className="inline">{word} </motion.div>;
};

const Card = ({ stat, index, total, progress, still }: { stat: Stat; index: number; total: number; progress: MotionValue<number>; still: boolean }) => {
  const start = total > 1 ? CARD_FIRST + ((CARD_LAST - CARD_FIRST) * index) / (total - 1) : CARD_FIRST;
  const range = [start, start + CARD_SPAN];
  const k = index % 4;
  const y = useSpring(useTransform(progress, range, [RISE[k], 0]), SPRING);
  const rotate = useSpring(useTransform(progress, range, [TILT_FROM[k], TILT_TO[k]]), SPRING);
  const opacity = useSpring(useTransform(progress, range, [0, 1]), SPRING);

  return (
    <motion.div
      style={still ? { rotate: TILT_TO[k] } : { y, rotate, opacity }}
      className="col-start-1 row-start-1 flex min-w-[9.5rem] flex-col items-center justify-center rounded-[1.25rem] bg-foreground px-7 py-6 text-background shadow-[0_10px_30px_rgba(0,0,0,0.25)] will-change-transform lg:col-auto lg:row-auto lg:-mx-1 lg:min-w-[10rem] lg:px-8 lg:py-7"
    >
      <p className="font-heading flex items-start text-[clamp(4.5rem,8vw,7.5rem)] font-extrabold leading-[0.9] tracking-[-0.04em]">
        {stat.value}
      </p>
      <p className="font-body mt-3 text-base opacity-75">{stat.label}</p>
    </motion.div>
  );
};

const WordFillStatCards = ({ text, stats, ariaLabel = "Key figures", className }: WordFillStatCardsProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const still = !!useReducedMotion();
  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ["start center", "end end"] });
  const words = text.split(/\s+/).filter(Boolean);

  return (
    <section ref={sectionRef} aria-label={ariaLabel} className={cn("relative min-h-[240svh] w-full lg:min-h-[220svh]", className)}>
      <div className="sticky top-0 flex min-h-svh w-full flex-col items-center justify-center gap-8 px-4 py-[3rem] lg:h-svh lg:gap-[3rem] lg:px-8">
        <div className="flex w-full max-w-[68rem] flex-col items-center text-center">
          <div className="grid w-full">
            <p className="font-heading col-start-1 row-start-1 text-[2rem] leading-[1.25] tracking-[-0.02em] opacity-30 lg:text-[clamp(2.5rem,3.4vw,3rem)] lg:leading-[1.15]">{text}</p>
            <div aria-hidden="true" className="font-heading col-start-1 row-start-1 text-[2rem] leading-[1.25] tracking-[-0.02em] lg:text-[clamp(2.5rem,3.4vw,3rem)] lg:leading-[1.15]">
              {still ? text : words.map((word, i) => <Word key={i} word={word} index={i} total={words.length} progress={scrollYProgress} />)}
            </div>
          </div>
        </div>
        <div className="grid place-items-center lg:flex lg:items-center lg:justify-center">
          {stats.map((stat, i) => (
            <Card key={i} stat={stat} index={i} total={stats.length} progress={scrollYProgress} still={still} />
          ))}
        </div>
      </div>
    </section>
  );
};

export default WordFillStatCards;
