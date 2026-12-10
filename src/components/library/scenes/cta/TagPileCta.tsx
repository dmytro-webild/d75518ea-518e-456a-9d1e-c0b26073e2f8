"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Matter from "matter-js";
import { motion, useReducedMotion } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

const expoOut = [0.16, 1, 0.3, 1] as const;

export type TagPileCtaItem = {
  title: string;
  icon?: ReactNode;
};

export type TagPileCtaProps = {
  tag?: string;
  title?: string;
  description?: string;
  items?: TagPileCtaItem[];
  primaryButton?: { text: string; href: string };
  secondaryButton?: { text: string; href: string };
  ariaLabel?: string;
  className?: string;
  containerClassName?: string;
  tagClassName?: string;
  boxClassName?: string;
};

const defaultItems: TagPileCtaItem[] = [
  { title: "Friendly" },
  { title: "On time" },
  { title: "Fair prices" },
  { title: "Local" },
  { title: "Trusted" },
  { title: "Careful" },
  { title: "Honest advice" },
  { title: "Quick replies" },
  { title: "Since day one" },
  { title: "Quality first" },
];

const seeded = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const TagPileCta = ({
  tag = "Why people choose us",
  title = "Plenty of good reasons to say hello",
  description = "Pick one up and throw it around. Then tell us what you need.",
  items = defaultItems,
  primaryButton = { text: "Get in touch", href: "#" },
  secondaryButton = { text: "Read reviews", href: "#" },
  ariaLabel = "Call to action",
  className,
  containerClassName,
  tagClassName,
  boxClassName,
}: TagPileCtaProps) => {
  const reduce = useReducedMotion() ?? false;
  const boxRef = useRef<HTMLDivElement>(null);
  const tagRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      return;
    }
    const box = boxRef.current;
    const els = tagRefs.current.slice(0, items.length).filter((el): el is HTMLDivElement => !!el);
    if (!box || !els.length) return;
    const { Engine, Bodies, Body, Composite, Constraint, Sleeping } = Matter;
    const engine = Engine.create({ enableSleeping: true });
    engine.gravity.y = 1.4;
    let width = box.clientWidth;
    let height = box.clientHeight;
    let walls: Matter.Body[] = [];
    let frame = 0;
    let visible = false;
    let pageVisible = document.visibilityState === "visible";
    let started = false;
    let spawned = 0;
    let clock = 0;
    let last = 0;
    let acc = 0;
    let grab: { index: number; id: number; constraint: Matter.Constraint } | null = null;
    const sizes = els.map((el) => ({ w: el.offsetWidth, h: el.offsetHeight }));
    const bodies: (Matter.Body | null)[] = els.map(() => null);

    const buildWalls = () => {
      if (walls.length) Composite.remove(engine.world, walls);
      const t = 200;
      walls = [
        Bodies.rectangle(width / 2, height + t / 2, width * 3, t, { isStatic: true }),
        Bodies.rectangle(-t / 2, height / 2 - height, t, height * 4, { isStatic: true }),
        Bodies.rectangle(width + t / 2, height / 2 - height, t, height * 4, { isStatic: true }),
      ];
      Composite.add(engine.world, walls);
    };

    const spawn = (index: number) => {
      sizes[index] = { w: els[index].offsetWidth, h: els[index].offsetHeight };
      const { w, h } = sizes[index];
      const x = w / 2 + seeded(index + 7) * Math.max(width - w, 1);
      const body = Bodies.rectangle(x, -h * (1 + (index % 3)), w, h, {
        chamfer: { radius: h / 2 },
        restitution: 0.35,
        friction: 0.4,
        frictionAir: 0.012,
        angle: (seeded(index + 19) - 0.5) * 1.1,
      });
      Body.setVelocity(body, { x: (seeded(index + 3) - 0.5) * 4, y: 2 });
      bodies[index] = body;
      Composite.add(engine.world, body);
      els[index].style.opacity = "1";
    };

    const place = () => {
      bodies.forEach((body, index) => {
        if (!body) return;
        const { w, h } = sizes[index];
        els[index].style.transform = `translate3d(${body.position.x - w / 2}px, ${body.position.y - h / 2}px, 0) rotate(${body.angle}rad)`;
      });
    };

    const tick = (now: number) => {
      frame = 0;
      const dt = Math.min(now - (last || now), 50);
      last = now;
      if (started) {
        clock += dt;
        while (spawned < els.length && clock >= spawned * 110) spawn(spawned++);
      }
      acc += dt;
      while (acc >= 1000 / 60) {
        Engine.update(engine, 1000 / 60);
        acc -= 1000 / 60;
      }
      place();
      const settled = !grab && spawned === els.length && bodies.every((b) => !b || b.isSleeping);
      if (settled || !visible || !pageVisible) {
        last = 0;
        return;
      }
      frame = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!frame && visible && pageVisible) frame = requestAnimationFrame(tick);
    };

    const local = (event: PointerEvent) => {
      const rect = box.getBoundingClientRect();
      return { x: event.clientX - rect.left, y: event.clientY - rect.top };
    };

    const onDown = (event: PointerEvent) => {
      const index = els.indexOf(event.currentTarget as HTMLDivElement);
      const body = bodies[index];
      if (!body || grab) return;
      const point = local(event);
      Sleeping.set(body, false);
      const constraint = Constraint.create({
        pointA: point,
        bodyB: body,
        pointB: { x: point.x - body.position.x, y: point.y - body.position.y },
        stiffness: 0.18,
        damping: 0.08,
        length: 0,
      });
      Composite.add(engine.world, constraint);
      grab = { index, id: event.pointerId, constraint };
      els[index].setPointerCapture(event.pointerId);
      wake();
    };

    const onMove = (event: PointerEvent) => {
      if (!grab || event.pointerId !== grab.id) return;
      grab.constraint.pointA = local(event);
      const body = bodies[grab.index];
      if (body) Sleeping.set(body, false);
      wake();
    };

    const onUp = (event: PointerEvent) => {
      if (!grab || event.pointerId !== grab.id) return;
      Composite.remove(engine.world, grab.constraint);
      grab = null;
      wake();
    };

    els.forEach((el) => {
      el.addEventListener("pointerdown", onDown);
      el.addEventListener("pointermove", onMove);
      el.addEventListener("pointerup", onUp);
      el.addEventListener("pointercancel", onUp);
    });

    const io = new IntersectionObserver(
      ([entry]) => {
        visible = entry.isIntersecting;
        if (visible && entry.intersectionRatio >= 0.3) started = true;
        if (visible) wake();
      },
      { threshold: [0, 0.3] },
    );
    io.observe(box);

    const onVisibility = () => {
      pageVisible = document.visibilityState === "visible";
      if (pageVisible) wake();
    };
    document.addEventListener("visibilitychange", onVisibility);

    const ro = new ResizeObserver(() => {
      const nextWidth = box.clientWidth;
      const nextHeight = box.clientHeight;
      if (nextWidth === width && nextHeight === height) return;
      width = nextWidth;
      height = nextHeight;
      buildWalls();
      bodies.forEach((body, index) => {
        if (!body) return;
        const { w } = sizes[index];
        Body.setPosition(body, { x: Math.min(Math.max(body.position.x, w / 2), width - w / 2), y: Math.min(body.position.y, height - 20) });
        Sleeping.set(body, false);
      });
      wake();
    });
    ro.observe(box);

    buildWalls();

    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      els.forEach((el) => {
        el.removeEventListener("pointerdown", onDown);
        el.removeEventListener("pointermove", onMove);
        el.removeEventListener("pointerup", onUp);
        el.removeEventListener("pointercancel", onUp);
        el.style.opacity = "";
        el.style.transform = "";
      });
      Composite.clear(engine.world, false);
      Engine.clear(engine);
    };
  }, [items]);

  return (
    <section aria-label={ariaLabel} className={cn("relative flex min-h-svh flex-col overflow-hidden bg-background text-foreground", className)}>
      <div className={cn("relative z-10 mx-auto flex w-full max-w-[64rem] flex-col items-center gap-5 px-[clamp(16px,4vw,48px)] pt-[clamp(64px,12svh,128px)] text-center", containerClassName)}>
        <motion.p initial={reduce ? false : { opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 1, ease: expoOut }} className={cn("text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground", tagClassName)}>
          {tag}
        </motion.p>
        <motion.h2 initial={reduce ? false : { opacity: 0, y: 32 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 1.2, ease: expoOut, delay: 0.08 }} className="text-[clamp(2.5rem,6.5vw,6rem)] font-medium leading-[1.05] tracking-tight text-balance">
          {title}
        </motion.h2>
        {description && (
          <motion.p initial={reduce ? false : { opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 1.1, ease: expoOut, delay: 0.16 }} className="max-w-[30em] text-lg leading-[1.45] text-muted-foreground">
            {description}
          </motion.p>
        )}
        <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.5 }} transition={{ duration: 1.1, ease: expoOut, delay: 0.22 }} className="flex flex-wrap justify-center gap-3">
          {primaryButton && (
            <a href={primaryButton.href} className="inline-flex items-center rounded-full bg-primary px-6 py-3 text-primary-foreground transition-opacity duration-[var(--dur-fast,0.4s)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary">
              {primaryButton.text}
            </a>
          )}
          {secondaryButton && (
            <a href={secondaryButton.href} className="inline-flex items-center rounded-full border border-border px-6 py-3 transition-colors duration-[var(--dur-fast,0.4s)] hover:bg-card focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-foreground">
              {secondaryButton.text}
            </a>
          )}
        </motion.div>
      </div>
      <ul className="sr-only">
        {items.map((item, i) => item.title && <li key={i}>{item.title}</li>)}
      </ul>
      <div
        ref={boxRef}
        aria-hidden="true"
        className={cn("relative mt-[clamp(24px,4svh,48px)] min-h-[clamp(280px,48svh,520px)] w-full flex-1", boxClassName, still &&"flex flex-wrap content-end items-end justify-center gap-2 p-4")}
      >
        {items.map((item, index) => (
          <div
            key={`${item.title}-${index}`}
            ref={(el) => {
              tagRefs.current[index] = el;
            }}
            className={cn(
              "flex select-none items-center justify-center whitespace-nowrap rounded-full px-[clamp(18px,2vw,32px)] py-[clamp(10px,1.2vw,18px)] text-[clamp(1rem,2vw,1.75rem)] font-medium",
              !still && "absolute left-0 top-0 cursor-grab touch-none opacity-0 will-change-transform active:cursor-grabbing",
              index % 3 === 0 && "bg-primary text-primary-foreground",
              index % 3 === 1 && "bg-foreground text-background",
              index % 3 === 2 && "border border-border bg-card text-card-foreground",
              item.icon && item.title && "gap-[0.4em]",
              item.icon && !item.title && "aspect-square px-[clamp(10px,1.2vw,18px)]",
            )}
          >
            {item.icon}
            {item.title}
          </div>
        ))}
      </div>
    </section>
  );
};

export default TagPileCta;
