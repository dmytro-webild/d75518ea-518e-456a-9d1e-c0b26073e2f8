"use client";

import { Fragment, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { motion, MotionConfig } from "motion/react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { frameBudget } from "@/components/kit/frameBudget";
import { resolveColor } from "./resolveColor";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Action = { text: string; href: string };

export type GlowTrailHeroProps = {
  title: string;
  accentText?: string;
  description: string;
  primaryButton: Action;
  secondaryButton?: Action;
  accent?: string;
  ariaLabel?: string;
  className?: string;
};

const EASE = [0.25, 0.46, 0.45, 0.94] as const;
const GAP = 26;

const VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const SIMULATE = `
varying vec2 vUv;
uniform sampler2D uPrev;
uniform float uDt;
uniform float uTime;
uniform float uAspect;
uniform vec2 uFrom;
uniform vec2 uTo;
uniform float uAmount;
uniform float uRadius;

vec2 swirl(vec2 p, float t) {
  float a = p.x * 1.7 + t * 0.31;
  float b = p.y * 1.3 - t * 0.23;
  float c = p.x * 3.1 - p.y * 2.3 + t * 0.47;
  return vec2(1.3 * sin(a) * cos(b) - 1.15 * cos(c), -1.7 * cos(a) * sin(b) - 1.55 * cos(c));
}

void main() {
  vec2 asp = vec2(uAspect, 1.0);
  vec2 flow = swirl(vUv * asp * 2.4, uTime) * 0.02 + vec2(0.0, 0.01);
  float steps = uDt * 60.0;
  float ink = texture2D(uPrev, vUv - flow * uDt / asp).r;
  ink = max(ink * pow(0.982, steps) - 0.0008 * steps, 0.0);
  vec2 p = vUv * asp;
  vec2 a = uFrom * asp;
  vec2 ab = uTo * asp - a;
  float h = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
  float d = length(p - a - ab * h);
  ink += exp(-d * d / (uRadius * uRadius)) * uAmount;
  gl_FragColor = vec4(min(ink, 2.0), 0.0, 0.0, 1.0);
}`;

const DISPLAY = `
varying vec2 vUv;
uniform sampler2D uInk;
uniform vec2 uTexel;
uniform vec2 uSize;
uniform float uRatio;
uniform float uGap;
uniform vec3 uColor;
uniform vec3 uDot;
uniform float uTime;
uniform float uBands;
uniform vec2 uPointer;
uniform float uPull;
uniform float uStreak;
uniform float uStreakBand;
uniform float uSeed;

float ink(vec2 o) {
  return texture2D(uInk, vUv + o * uTexel).r;
}

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

float squeeze(float x) {
  return mix(1.0, 0.8, smoothstep(-0.2, 0.5, x));
}

void main() {
  vec2 css = gl_FragCoord.xy / uRatio;
  float H = uSize.y;
  float asp = uSize.x / H;
  vec2 p = css / H;
  float aa = 0.75 / (H * uRatio);

  float c = ink(vec2(0.0)) * 0.4
    + (ink(vec2(1.5, 0.0)) + ink(vec2(-1.5, 0.0)) + ink(vec2(0.0, 1.5)) + ink(vec2(0.0, -1.5))) * 0.15;
  float wide = (ink(vec2(4.0, 4.0)) + ink(vec2(-4.0, 4.0)) + ink(vec2(4.0, -4.0)) + ink(vec2(-4.0, -4.0))
    + ink(vec2(6.0, 0.0)) + ink(vec2(-6.0, 0.0)) + ink(vec2(0.0, 6.0)) + ink(vec2(0.0, -6.0))) * 0.125;
  float core = smoothstep(0.0, 1.0, 1.0 - exp(-c * 1.1));
  float halo = smoothstep(0.0, 1.0, 1.0 - exp(-wide * 0.8));

  vec2 cell = mod(css, uGap) - uGap * 0.5;
  float lit = smoothstep(0.02, 0.6, halo * 0.6 + core * 0.6);
  float rd = 0.95 + lit * 0.35;
  float px = 0.6 / uRatio;
  float dotMask = 1.0 - smoothstep(rd - px, rd + px, length(cell));
  vec3 soft = mix(uColor, vec3(1.0), 0.55);
  vec3 col = mix(uDot * 0.13, soft * 0.95, lit) * dotMask;
  float alpha = 0.0;

  vec2 center = vec2(asp * 0.7, 0.04);
  vec2 q = p - center;
  float th = atan(q.y, q.x);
  th += th < -1.6 ? 6.28318 : 0.0;
  float r = length(vec2(q.x / squeeze(q.x), q.y));
  vec2 pq = uPointer - center;
  float pth = atan(pq.y, pq.x);
  pth += pth < -1.6 ? 6.28318 : 0.0;
  float pr = length(vec2(pq.x / squeeze(pq.x), pq.y));
  float light = smoothstep(2.95, 1.75, th) * smoothstep(-0.7, 0.2, th);
  float top = smoothstep(0.15, 1.3, th);
  vec3 deep = uColor * 0.22;
  vec3 silver = vec3(0.86, 0.83, 0.8);
  float sth = mix(2.9, -0.5, uStreak);

  for (int k = 0; k < 7; k++) {
    float fi = uBands - 1.0 - float(k);
    if (fi < 0.0) break;
    float t6 = fi / 6.0;
    float base = 0.64 + fi * 0.068 - fi * fi * 0.0025;
    float w = mix(0.09, 0.035, t6);
    float wob = (0.016 * sin(th * 3.0 + uTime * 0.33 + fi * 0.7) + 0.01 * sin(th * 5.3 - uTime * 0.47 + fi * 1.9)) * (1.0 - fi * 0.09);
    float near = exp(-(th - pth) * (th - pth) / 0.12) * exp(-(base - pr) * (base - pr) / 0.035);
    float edge = base + wob + (pr - base) * 0.5 * near * uPull;
    float d = r - edge;
    if (d > 0.03 || d < -w - 0.01) continue;
    float s = clamp(-d / w, 0.0, 1.0);
    float cover = smoothstep(aa, -aa, d) * smoothstep(-w, -w * 0.8, d) * light;
    float warmth = mix(1.0, 0.1, sqrt(t6));
    vec3 body = mix(uColor * 0.62, deep * 0.35, pow(s, 0.6)) * warmth * (0.25 + 0.75 * light);
    col = mix(col, body, cover);
    alpha = mix(alpha, 1.0, cover);
    float rw = mix(0.0055, 0.004, t6);
    float rim = exp(-pow((d + rw * 0.7) / rw, 2.0)) * smoothstep(-aa * 3.0, 0.0, -d);
    vec3 rimCol = mix(uColor * 0.85, silver * 0.92, top) * light * mix(0.7, 1.0, t6);
    col += rimCol * rim;
    alpha = max(alpha, rim * light);
    if (abs(fi - uStreakBand) < 0.5 && uStreak > 0.0 && uStreak < 1.0) {
      float x = th - sth;
      float trail = x < 0.0 ? exp(-x * x / 0.0006) : exp(-x / 0.4);
      vec3 streak = mix(uColor * 1.4, vec3(1.0, 0.97, 0.88), exp(-max(x, 0.0) * 9.0));
      float strike = exp(-pow((d + rw * 0.7) / (rw * 0.9), 2.0));
      col += streak * strike * trail * 1.6 * sin(uStreak * 3.14159);
    }
  }

  col += uColor * (halo * 0.22 + core * 0.3) + soft * core * core * 0.2;
  float n = hash(gl_FragCoord.xy + uSeed) + hash(gl_FragCoord.xy * 1.37 + uSeed + 7.1) - 1.0;
  col = max(col + n / 255.0, 0.0);
  gl_FragColor = vec4(col, clamp(max(alpha, max(col.r, max(col.g, col.b))), 0.0, 1.0));
}`;

const wander = (t: number, aspect: number) => [0.66 + Math.sin(t * 0.47) * 0.2 + Math.sin(t * 1.3) * 0.04, 0.6 + Math.sin(t * 0.71 + 1.3) * 0.18 * Math.min(1, aspect)];

const GlowTrailHero = ({ title, accentText, description, primaryButton, secondaryButton, accent = "var(--accent)", ariaLabel = "Hero", className }: GlowTrailHeroProps) => {
  const stageRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const host = hostRef.current;
    if (!stage || !host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
    } catch {
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const budget = frameBudget();
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
    host.appendChild(renderer.domElement);

    const toVec = (value: string) => {
      const [r, g, b] = resolveColor(stage, value);
      return new THREE.Vector3(r, g, b).divideScalar(255);
    };

    const target = () =>
      new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false });
    let read = target();
    let write = target();

    const sim = {
      uPrev: { value: read.texture },
      uDt: { value: 0 },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uFrom: { value: new THREE.Vector2() },
      uTo: { value: new THREE.Vector2() },
      uAmount: { value: 0 },
      uRadius: { value: 0.04 },
    };
    const show = {
      uInk: { value: read.texture },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uSize: { value: new THREE.Vector2(1, 1) },
      uRatio: { value: 1 },
      uGap: { value: GAP },
      uColor: { value: toVec(accent) },
      uDot: { value: toVec("var(--foreground)") },
      uTime: { value: 4 },
      uBands: { value: 7 },
      uPointer: { value: new THREE.Vector2(0.9, 0.9) },
      uPull: { value: 0 },
      uStreak: { value: -1 },
      uStreakBand: { value: 0 },
      uSeed: { value: 0 },
    };
    const simMaterial = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: SIMULATE, uniforms: sim, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const showMaterial = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: DISPLAY, uniforms: show, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(geometry, simMaterial);
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    const camera = new THREE.Camera();

    const size = { w: 1, h: 1 };
    const pointer = { x: 0.66, y: 0.6, at: -1e4 };
    const head = { x: 0.66, y: 0.6 };
    const aim = new THREE.Vector2(0.9, 0.9);
    let idle = 0;
    let frame = 0;
    let last = 0;

    const draw = () => {
      quad.material = showMaterial;
      show.uInk.value = read.texture;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
    };

    const step = (dt: number) => {
      const live = performance.now() - pointer.at < 2500;
      const aspect = sim.uAspect.value;
      sim.uTime.value += dt;
      let share = 1;
      let tx = pointer.x;
      let ty = pointer.y;
      if (live) idle = 0;
      else {
        share = 0.5 * Math.min(1, (idle += dt) / 1.5);
        [tx, ty] = wander(sim.uTime.value, aspect);
      }
      const follow = 1 - Math.exp(-dt * (live ? 16 : 60));
      const fx = head.x;
      const fy = head.y;
      head.x += (tx - head.x) * follow;
      head.y += (ty - head.y) * follow;
      const moved = Math.hypot((head.x - fx) * size.w, (head.y - fy) * size.h);
      sim.uFrom.value.set(fx, fy);
      sim.uTo.value.set(head.x, head.y);
      sim.uAmount.value = Math.min(0.7, moved * 0.03) * share;
      sim.uDt.value = dt;
      sim.uPrev.value = read.texture;
      quad.material = simMaterial;
      renderer.setRenderTarget(write);
      renderer.render(scene, camera);
      [read, write] = [write, read];
      aim.set(head.x * aspect, head.y);
      show.uPointer.value.lerp(aim, 1 - Math.exp(-dt * 2.4));
      show.uPull.value += ((live ? 1 : 0.45) - show.uPull.value) * (1 - Math.exp(-dt * (live ? 2 : 0.6)));
    };

    const still = () => {
      idle = 2;
      for (let i = 0; i < 150; i++) step(1 / 60);
    };

    const resize = () => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      size.w = rect.width;
      size.h = rect.height;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * budget.scale());
      renderer.setSize(rect.width, rect.height, false);
      const scale = Math.min(0.34, 520 / Math.max(rect.width, rect.height));
      const sw = Math.max(48, Math.round(rect.width * scale));
      const sh = Math.max(48, Math.round(rect.height * scale));
      sim.uAspect.value = rect.width / rect.height;
      sim.uRadius.value = Math.min(0.05, 24 / rect.height);
      show.uSize.value.set(rect.width, rect.height);
      show.uBands.value = rect.width < 768 ? 4 : 7;
      if (read.width !== sw || read.height !== sh) {
        read.setSize(sw, sh);
        write.setSize(sw, sh);
        for (const t of [read, write]) {
          renderer.setRenderTarget(t);
          renderer.clear();
        }
        if (reduce) still();
      }
      show.uTexel.value.set(1 / sw, 1 / sh);
      show.uRatio.value = renderer.getPixelRatio();
      draw();
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const ms = last ? now - last : 16;
      last = now;
      if (budget.measure(ms)) resize();
      const dt = Math.min(ms, 50) / 1000;
      show.uTime.value += dt;
      const cycle = Math.floor(show.uTime.value / 6);
      show.uStreak.value = (show.uTime.value - cycle * 6) / 2.6;
      show.uStreakBand.value = (cycle * 3) % show.uBands.value;
      show.uSeed.value = (show.uSeed.value + 17.31) % 1000;
      step(dt);
      draw();
    };

    const sync = (visible: boolean) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !reduce) frame = requestAnimationFrame(tick);
    };

    const resizer = new ResizeObserver(resize);
    resizer.observe(host);
    const view = new IntersectionObserver(([entry]) => sync(entry.isIntersecting));
    view.observe(host);
    resize();

    const move = (event: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (x < 0 || y < 0 || x > rect.width || y > rect.height) return;
      pointer.x = x / rect.width;
      pointer.y = 1 - y / rect.height;
      pointer.at = performance.now();
    };
    if (!reduce) {
      window.addEventListener("pointermove", move, { passive: true });
      window.addEventListener("pointerdown", move, { passive: true });
    }

    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      view.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      geometry.dispose();
      simMaterial.dispose();
      showMaterial.dispose();
      read.dispose();
      write.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [accent]);

  const cut = accentText ? title.indexOf(accentText) : -1;
  const words = title.split(" ").reduce<{ word: string; accent: boolean }[]>((list, word) => {
    const at = list.reduce((sum, item) => sum + item.word.length + 1, 0);
    list.push({ word, accent: cut >= 0 && at >= cut && at < cut + (accentText?.length ?? 0) });
    return list;
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <section ref={stageRef} aria-label={ariaLabel} className={cn("relative isolate h-svh min-h-[34rem] w-full touch-pan-y overflow-hidden bg-background text-foreground", className)}>
        <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10" />
        <div aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 -z-10 h-[max(90vw,90svh)] w-[max(180vw,170svh)] -translate-x-1/2 translate-y-1/2 bg-background/70 mask-[radial-gradient(circle,black_25%,transparent_65%)]" />
        <div className="relative flex h-full flex-col justify-end pb-10 lg:pb-16">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6">
            <div className="flex flex-col items-start gap-3 lg:max-w-65/100">
              <h1 aria-label={title} className="text-4xl leading-[1.15] font-semibold text-balance text-foreground lg:max-w-8/10 lg:text-6xl 2xl:text-7xl">
                {words.map(({ word, accent: lift }, i) => (
                  <Fragment key={i}>
                    {i > 0 && " "}
                    <div aria-hidden="true" className="-mb-[0.1em] inline-block overflow-hidden pb-[0.1em] align-top">
                      <motion.div
                        initial={{ y: "110%" }}
                        animate={{ y: 0 }}
                        transition={{ duration: 0.8, delay: 0.2 + i * 0.06, ease: EASE }}
                        style={lift ? { color: accent } : undefined}
                        className="inline-block"
                      >
                        {word}
                      </motion.div>
                    </div>
                  </Fragment>
                ))}
              </h1>
              <motion.p
                initial={{ y: 16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.7, delay: 0.3 + words.length * 0.06, ease: EASE }}
                className="text-base leading-snug text-balance text-foreground/80 lg:max-w-8/10 lg:text-lg 2xl:text-xl"
              >
                {description}
              </motion.p>
              <motion.div
                initial={{ y: 16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.7, delay: 0.42 + words.length * 0.06, ease: EASE }}
                className="mt-2 flex flex-wrap gap-3 lg:mt-3"
              >
                <a href={primaryButton.href} className="btn-primary flex h-10 cursor-pointer items-center justify-center rounded-lg bg-primary px-6 text-sm text-primary-foreground">
                  {primaryButton.text}
                </a>
                {secondaryButton && (
                  <a href={secondaryButton.href} className="btn-secondary flex h-10 cursor-pointer items-center justify-center rounded-lg bg-foreground/10! px-6 text-sm text-foreground backdrop-blur-sm">
                    {secondaryButton.text}
                  </a>
                )}
              </motion.div>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  );
};

export default GlowTrailHero;
