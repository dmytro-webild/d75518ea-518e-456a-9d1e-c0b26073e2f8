"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Matter from "matter-js";
import FitText from "@/components/library/osmo/utilities/FitText";

export type FallingObjectItem = { label?: string; icon?: ReactNode; imageSrc?: string };

type FallingObjectsProps = {
  lines: ReactNode[];
  items: FallingObjectItem[];
  replayEvery?: number;
  size?: "md" | "lg";
  ariaLabel?: string;
  className?: string;
};

const TONES = ["bg-primary text-primary-foreground", "bg-accent text-accent-foreground", "bg-card text-card-foreground", "bg-foreground text-background"];
const STEP_MIN = 1000 / 120;
const STEP_MAX = 1000 / 60;

const seeded = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};

const SIZES = {
  md: { text: "text-[clamp(1rem,2.2vw,2rem)]", label: "h-[clamp(3.5rem,8vw,7.5rem)] px-[1.1em]", icon: "size-[clamp(3.5rem,8vw,7.5rem)] text-[clamp(1.5rem,3.2vw,3rem)]" },
  lg: { text: "text-[clamp(1.25rem,2.75vw,2.75rem)]", label: "h-[clamp(4.5rem,10vw,9.5rem)] px-[1.1em]", icon: "size-[clamp(4.5rem,10vw,9.5rem)] text-[clamp(2rem,4vw,3.75rem)]" },
};

const FallingObjects = ({ lines, items, replayEvery = 0, size = "md", ariaLabel = "Section", className = "" }: FallingObjectsProps) => {
  const boxRef = useRef<HTMLDivElement>(null);
  const elRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [still, setStill] = useState(false);

  useEffect(() => {
    const box = boxRef.current;
    const els = elRefs.current.slice(0, items.length).filter((el): el is HTMLDivElement => !!el);
    if (!box || !els.length) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setStill(true);
      return;
    }
    const { Engine, Bodies, Body, Composite, Constraint, Sleeping } = Matter;
    const engine = Engine.create({ enableSleeping: true });
    engine.gravity.y = 2;
    let width = box.clientWidth;
    let height = box.clientHeight;
    let walls: Matter.Body[] = [];
    let raf = 0;
    let last = 0;
    let clock = 0;
    let spawned = 0;
    let visible = false;
    let started = false;
    let pageVisible = document.visibilityState === "visible";
    let rect = { left: 0, top: 0 };
    let grab: { index: number; id: number; constraint: Matter.Constraint } | null = null;
    const sizes = els.map((el) => ({ w: el.offsetWidth, h: el.offsetHeight }));
    const bodies: (Matter.Body | null)[] = els.map(() => null);

    const buildWalls = () => {
      if (walls.length) Composite.remove(engine.world, walls);
      const t = 400;
      walls = [
        Bodies.rectangle(width / 2, height + t / 2, width * 3, t, { isStatic: true }),
        Bodies.rectangle(-t / 2, 0, t, height * 4, { isStatic: true }),
        Bodies.rectangle(width + t / 2, 0, t, height * 4, { isStatic: true }),
      ];
      Composite.add(engine.world, walls);
    };

    const spawn = (i: number) => {
      const { w, h } = sizes[i];
      const x = w / 2 + seeded(i + 7) * Math.max(width - w, 1);
      const opts = { restitution: 0.5, friction: 0.3, frictionAir: 0.01, angle: (seeded(i + 19) - 0.5) * 1.2 };
      const body = w - h < 2 ? Bodies.circle(x, -h, w / 2, opts) : Bodies.rectangle(x, -h, w, h, { ...opts, chamfer: { radius: h / 2, quality: 3 } });
      Body.setVelocity(body, { x: (seeded(i + 3) - 0.5) * 6, y: 4 });
      bodies[i] = body;
      Composite.add(engine.world, body);
      els[i].style.opacity = "1";
    };

    const replay = () => {
      bodies.forEach((b, i) => {
        if (b) Composite.remove(engine.world, b);
        bodies[i] = null;
        els[i].style.opacity = "0";
      });
      spawned = 0;
      clock = 0;
    };

    const tick = (now: number) => {
      raf = 0;
      const dt = Math.min(Math.max(now - (last || now - 16), STEP_MIN), STEP_MAX);
      last = now;
      if (started) {
        clock += dt;
        while (spawned < els.length && clock >= spawned * 100) spawn(spawned++);
      }
      Engine.update(engine, dt);
      bodies.forEach((b, i) => {
        if (!b || b.isSleeping) return;
        els[i].style.transform = `translate3d(${b.position.x - sizes[i].w / 2}px, ${b.position.y - sizes[i].h / 2}px, 0) rotate(${b.angle}rad)`;
      });
      const settled = !grab && spawned === els.length && bodies.every((b) => !b || b.isSleeping);
      if (replayEvery && !grab && clock > els.length * 100 + replayEvery) replay();
      else if (settled && !replayEvery) {
        last = 0;
        return;
      }
      if (!visible || !pageVisible) {
        last = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (!raf && visible && pageVisible) raf = requestAnimationFrame(tick);
    };

    const local = (e: PointerEvent) => ({ x: e.clientX - rect.left, y: e.clientY - rect.top });

    const onDown = (e: PointerEvent) => {
      const index = els.indexOf(e.currentTarget as HTMLDivElement);
      const body = bodies[index];
      if (!body || grab) return;
      const r = box.getBoundingClientRect();
      rect = { left: r.left, top: r.top };
      const p = local(e);
      Sleeping.set(body, false);
      const constraint = Constraint.create({ pointA: p, bodyB: body, pointB: { x: p.x - body.position.x, y: p.y - body.position.y }, stiffness: 0.2, damping: 0.08, length: 0 });
      Composite.add(engine.world, constraint);
      grab = { index, id: e.pointerId, constraint };
      els[index].setPointerCapture(e.pointerId);
      wake();
    };

    const onMove = (e: PointerEvent) => {
      if (!grab || e.pointerId !== grab.id) return;
      grab.constraint.pointA = local(e);
      const body = bodies[grab.index];
      if (body) Sleeping.set(body, false);
      wake();
    };

    const onUp = (e: PointerEvent) => {
      if (!grab || e.pointerId !== grab.id) return;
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
      if (box.clientWidth === width && box.clientHeight === height) return;
      width = box.clientWidth;
      height = box.clientHeight;
      els.forEach((el, i) => (sizes[i] = { w: el.offsetWidth, h: el.offsetHeight }));
      buildWalls();
      bodies.forEach((b, i) => {
        if (!b) return;
        Body.setPosition(b, { x: Math.min(Math.max(b.position.x, sizes[i].w / 2), width - sizes[i].w / 2), y: Math.min(b.position.y, height - sizes[i].h) });
        Sleeping.set(b, false);
      });
      wake();
    });
    ro.observe(box);
    buildWalls();

    return () => {
      cancelAnimationFrame(raf);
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
  }, [items, replayEvery]);

  return (
    <section aria-label={ariaLabel} className={`relative flex h-svh min-h-[32rem] w-full flex-col items-center justify-center overflow-hidden bg-background text-foreground ${className}`}>
      <FitText lines={lines} className="relative z-0 px-[4vw] text-center" lineClassName="font-heading font-normal normal-case leading-[1.05] tracking-[-0.02em]" />
      <ul className="sr-only">
        {items.map((item, i) => item.label && <li key={i}>{item.label}</li>)}
      </ul>
      <div ref={boxRef} aria-hidden="true" className={still ? "absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-end justify-center gap-2 p-4" : "absolute inset-0 z-10"}>
        {items.map((item, i) => (
          <div
            key={i}
            ref={(el) => {
              elRefs.current[i] = el;
            }}
            className={`flex select-none items-center justify-center gap-[0.35em] overflow-hidden whitespace-nowrap rounded-full font-body ${SIZES[size].text} ${TONES[i % TONES.length]} ${item.label ? SIZES[size].label : SIZES[size].icon} ${still ? "" : "absolute left-0 top-0 cursor-grab touch-none opacity-0 will-change-transform active:cursor-grabbing"}`}
          >
            {item.imageSrc ? <img src={item.imageSrc} alt="" draggable={false} className="size-full object-cover" /> : item.icon}
            {item.label && <p>{item.label}</p>}
          </div>
        ))}
      </div>
    </section>
  );
};

export default FallingObjects;
