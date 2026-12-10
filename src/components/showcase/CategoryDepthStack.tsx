import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { animate, motion, useInView, useMotionValue, useReducedMotion, useTransform, type MotionValue, type Variants } from "motion/react";


type DepthStackUseCase = { label: string; imageSrc: string; imageAlt?: string };

type DepthStackItem = {
  label: string;
  title?: string;
  imageSrc: string;
  imageAlt?: string;
  useCases?: DepthStackUseCase[];
};

type CategoryDepthStackProps = {
  items: DepthStackItem[];
  title?: string;
  className?: string;
  ariaLabel?: string;
};

const EASE_OUT_CUBIC = [0.33, 1, 0.68, 1] as const;
const EASE_IN_CUBIC = [0.32, 0, 0.67, 0] as const;
const EASE_OUT_EXPO = [0.16, 1, 0.3, 1] as const;
const EDGE = 0.075;

const mod = (n: number, m: number) => ((n % m) + m) % m;
const seeded = (n: number) => 30 + mod(Math.sin(n * 12.9898) * 43758.5453, 1) * 40;

const CORNERS = [
  "absolute top-10 left-10 h-[45%] w-[calc(50%-15.5rem)]",
  "absolute top-10 right-10 h-[45%] w-[calc(50%-15.5rem)]",
  "absolute bottom-10 left-10 h-[45%] w-[calc(50%-15.5rem)]",
  "absolute bottom-10 right-10 h-[45%] w-[calc(50%-15.5rem)]",
];

const groupVariants: Variants = {
  show: { transition: { delayChildren: 0.5, staggerChildren: 0.1 } },
  hide: { transition: { staggerChildren: 0.06, staggerDirection: -1 } },
};

const tileVariants: Variants = {
  show: { scale: 1, opacity: 1, transition: { duration: 0.6, ease: EASE_OUT_CUBIC } },
  hide: { scale: 0.7, opacity: 0, transition: { duration: 0.3, ease: EASE_IN_CUBIC } },
};

type StackCardProps = {
  item: DepthStackItem;
  index: number;
  count: number;
  position: MotionValue<number>;
  entered: boolean;
  reduce: boolean;
  onSelect: (slot: number) => void;
};

const StackCard = ({ item, index, count, position, entered, reduce, onSelect }: StackCardProps) => {
  const slot = useMotionValue(index);
  const lift = useMotionValue(0);
  const stretch = useMotionValue(1);
  const opacity = useMotionValue(0);
  const rel = useTransform([slot, position], ([s, p]: number[]) => s - p);
  const y = useTransform(() => `${-6 * rel.get() + lift.get()}rem`);
  const z = useTransform(() => `${-5 * rel.get()}rem`);
  const zIndex = useTransform(rel, (r) => count - Math.round(r));
  const pointerEvents = useTransform(opacity, (o) => (o > 0.01 ? "auto" : "none"));

  useEffect(() => {
    if (!entered) return;
    opacity.set(0);
    const timer = window.setTimeout(() => {
      const spring = reduce ? { duration: 0 } : { type: "spring" as const, stiffness: 100, damping: 15 };
      const r = rel.get();
      animate(lift, [50, 0], spring);
      animate(stretch, [1.3, 1], spring);
      animate(opacity, r > count - 1 || r < 0 ? 0 : 1, { duration: reduce ? 0 : 0.2 });
    }, reduce ? 0 : 75 * index);
    return () => window.clearTimeout(timer);
  }, [entered, reduce, index, count, rel, lift, stretch, opacity]);

  useEffect(() => {
    let below = false;
    let above = false;
    const t = (d: number) => ({ duration: reduce ? 0 : d, ease: EASE_OUT_EXPO });
    const leave = (to: number, fadeAt: number) =>
      Promise.all([
        animate(lift, to, { duration: reduce ? 0 : 0.5 }),
        animate(stretch, [1, 1.3], { duration: reduce ? 0 : 0.5 }),
        animate(opacity, 0, { duration: reduce ? 0 : 0.5 - fadeAt, delay: reduce ? 0 : fadeAt }),
      ]);
    const arrive = (from: number) => {
      animate(lift, [from, 0], t(1));
      animate(stretch, [1.2, 1], t(1));
      animate(opacity, 1, { duration: reduce ? 0 : 0.2 });
    };
    return rel.on("change", (r) => {
      if (r < -EDGE && !below) {
        below = true;
        leave(50, 0.25).then(() => {
          if (!below) return;
          below = false;
          above = true;
          slot.set(slot.get() + count);
        });
      }
      if (r > count - 1 + EDGE && !above) {
        above = true;
        leave(-50, 0.3).then(() => {
          if (!above) return;
          above = false;
          below = true;
          slot.set(slot.get() - count);
        });
      }
      if (r >= -EDGE && r <= count - 1 + EDGE) {
        if (below) {
          below = false;
          arrive(50);
        }
        if (above) {
          above = false;
          arrive(-50);
        }
      }
    });
  }, [rel, slot, lift, stretch, opacity, count, reduce]);

  return (
    <motion.div
      className={`flex w-[min(90vw,25rem)] cursor-pointer flex-col overflow-hidden rounded-lg bg-card p-3 pb-4 text-card-foreground shadow-[0_1px_2px_rgba(0,0,0,0.1)] lg:w-[25rem] ${index > 0 ? "absolute top-0 left-0" : "relative"}`}
      style={{ y, z, scaleY: stretch, opacity, zIndex, pointerEvents }}
      onClick={() => onSelect(slot.get())}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-lg">
        <img src={item.imageSrc} alt={item.imageAlt ?? ""} draggable={false} decoding="async" className="absolute inset-0 h-full w-full object-cover" />
      </div>
      <div className="mt-4 flex w-full flex-col gap-2 pl-2 lg:pr-8">
        <h3 className="text-balance text-[clamp(2rem,6vw,2.5rem)]">{item.title ?? item.label}</h3>
      </div>
    </motion.div>
  );
};

type SatelliteGroupProps = { item: DepthStackItem; index: number; show: boolean };

const SatelliteGroup = ({ item, index, show }: SatelliteGroupProps) => {
  const sizes = index % 2 === 0 ? ["small", "large", "large", "small"] : ["large", "small", "small", "large"];
  return (
    <motion.div className={`absolute inset-0 ${show ? "pointer-events-auto" : "pointer-events-none"}`} variants={groupVariants} initial="hide" animate={show ? "show" : "hide"} aria-hidden={!show}>
      {item.useCases?.slice(0, 4).map((useCase, i) => (
        <div key={useCase.label} className={CORNERS[i]}>
          <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${seeded(index * 7 + i * 2 + 1)}%`, top: `${seeded(index * 7 + i * 2 + 2)}%` }}>
            <motion.div variants={tileVariants} className={sizes[i] === "small" ? "w-32 xl:w-40" : "w-40 xl:w-52 2xl:w-60"}>
              <div className="relative rounded-md bg-card p-1.5 shadow-[0_1px_2px_rgba(0,0,0,0.1)]">
                <img src={useCase.imageSrc} alt={useCase.imageAlt ?? ""} draggable={false} decoding="async" className="aspect-square w-full rounded-sm object-cover" />
              </div>
            </motion.div>
          </div>
        </div>
      ))}
    </motion.div>
  );
};

const CategoryDepthStack = ({ items, title, className = "", ariaLabel = "Who we work with" }: CategoryDepthStackProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const reduce = useReducedMotion() ?? false;
  const entered = useInView(sectionRef, { once: true, amount: 0.3 });
  const [pos, setPos] = useState(0);
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null);
  const position = useMotionValue(0);
  const count = items.length;
  const active = count > 0 ? mod(pos, count) : 0;

  useEffect(() => {
    const controls = animate(position, pos, reduce ? { duration: 0 } : { duration: 0.7, ease: "circOut" });
    return () => controls.stop();
  }, [pos, position, reduce]);

  useLayoutEffect(() => {
    const place = () => {
      const tab = tabRefs.current[active];
      const strip = stripRef.current;
      if (!tab || !strip) return;
      setIndicator({ left: tab.offsetLeft, width: tab.offsetWidth });
      if (strip.scrollWidth > strip.clientWidth) strip.scrollTo({ left: tab.offsetLeft + tab.offsetWidth / 2 - strip.clientWidth / 2, behavior: reduce ? "auto" : "smooth" });
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active, reduce]);

  if (count === 0) return null;

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel}
      className={`relative flex min-h-svh flex-col items-center justify-center overflow-hidden bg-background px-5 pt-56 pb-24 lg:px-8 ${className}`}
    >
      {title ? <h2 className="sr-only">{title}</h2> : null}
      <div className="relative z-20 block [perspective:30rem]">
        {items.map((item, i) => (
          <StackCard key={item.label} item={item} index={i} count={count} position={position} entered={entered} reduce={reduce} onSelect={setPos} />
        ))}
      </div>
      <div className="pointer-events-none absolute inset-0 z-10 hidden lg:block">
        {items.map((item, i) => (item.useCases?.length ? <SatelliteGroup key={item.label} item={item} index={i} show={i === active && entered} /> : null))}
      </div>
      <div ref={stripRef} className="relative z-30 mt-10 inline-flex max-w-full overflow-x-auto rounded-lg bg-card [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        <div role="tablist" aria-label={ariaLabel} className="relative inline-flex items-center gap-2 p-2">
          {indicator ? (
            <div aria-hidden="true" className="pointer-events-none absolute top-2 bottom-2 left-0 rounded-md bg-accent transition-[transform,width] duration-400 ease-[cubic-bezier(0.65,0,0.35,1)]" style={{ transform: `translate3d(${indicator.left}px,0,0)`, width: indicator.width }} />
          ) : null}
          {items.map((item, i) => (
            <button
              key={item.label}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              aria-selected={i === active}
              onClick={() => setPos(pos + i - active)}
              className={`relative shrink-0 cursor-pointer rounded-md px-3 py-1.5 text-sm whitespace-nowrap transition-colors delay-100 duration-300 ${i === active ? "text-accent-foreground" : "text-foreground"}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};

export default CategoryDepthStack;
