"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { frameBudget } from "@/components/kit/frameBudget";
import { resolveColor } from "./resolveColor";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type LaserFlowProps = {
  children: ReactNode;
  color?: string;
  beam?: number;
  fog?: number;
  followPointer?: boolean;
  ariaLabel?: string;
  className?: string;
  surfaceClassName?: string;
};

const VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = `
varying vec2 vUv;
uniform vec2 uSize;
uniform vec4 uBox;
uniform float uRadius;
uniform float uBeam;
uniform float uTime;
uniform vec2 uPointer;
uniform float uHover;
uniform float uFog;
uniform float uPixel;
uniform float uHead;
uniform float uFront;
uniform float uFlash;
uniform vec3 uColor;
uniform vec3 uDeep;
uniform sampler2D uNoise;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;
  vec2 q = p - uBox.xy;
  vec2 inner = uBox.zw - uRadius;
  vec2 k = abs(q) - inner;
  float d = length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - uRadius;
  float away = max(d, 0.0);
  float top = uBox.y - uBox.w;
  float height = max(top - p.y, 0.0);

  vec2 m = p - uPointer;
  float near = exp(-dot(m, m) / 22000.0) * uHover;

  float dx = p.x - uBeam;
  float ax = abs(dx);
  float side = dx < 0.0 ? -1.0 : 1.0;
  float past = max(side * q.x - inner.x, 0.0);
  float below = past > 0.0 ? max(q.y + inner.y, 0.0) : 0.0;
  float turn = past > 0.0 ? atan(past, max(-q.y - inner.y, 0.0)) : 0.0;
  float fall = below + (uRadius + 0.5 * away) * turn;
  float s = min(ax, abs(uBox.x + side * inner.x - uBeam)) + fall;

  float outside = smoothstep(-uPixel, uPixel, d);
  float above = smoothstep(-uPixel, uPixel, top - p.y);

  float lead = 1.0 - smoothstep(uHead - 70.0, uHead, p.y);
  float shown = 1.0 - smoothstep(uFront - 500.0, uFront, s);
  float energy = (0.88 * exp(-s / 230.0) + 0.12 * exp(-s / 1100.0)) * shown * (1.0 + uFlash);
  float sheet = 3600.0 / (s + 9.0) + 36.0 * (1.0 - exp(-fall * fall / 22000.0));
  float layer = away / sheet;
  float phase = (s - away) * 0.0035 - uTime * 0.22;
  float lane = log(layer * (1.0 + near * (0.14 + 0.04 * sin(s * 0.018 - uTime * 1.8))) + 0.03) * 0.85 + side * 0.31;
  float gap = (layer + 0.03) / max(0.85 * layer * length(vec2(1.0 / max(away, 0.5), 1.0 / (s + 9.0))), 0.0001);
  float zoom = log2(max(gap, 0.01) / 5.0);
  float count = exp2(floor(zoom) + 1.0);
  float strand = floor(lane * count + 0.5);
  float reach = abs(lane * count - strand) * gap / count;
  float hair = max(0.55, 0.8 * uPixel);
  float fresh = mix(1.0, fract(zoom), mod(abs(strand), 2.0));
  float streak = smoothstep(0.5, 0.78, texture2D(uNoise, vec2(hash(vec2(strand / count * 64.0, 4.7)), phase * 0.1)).g);
  float thread = exp(-reach * reach / (hair * hair)) * fresh * streak;
  float ripple = 0.78 + 0.44 * texture2D(uNoise, vec2(layer * 0.22 + side * 0.17, phase * 0.5)).r;

  vec3 col = vec3(0.0);
  vec3 hot = mix(uColor, vec3(1.0), 0.45);

  float body = exp(-pow(layer, 1.35) * 1.5) * energy * ripple;
  col += uColor * body * 5.5;
  col += mix(uColor, hot, exp(-fall / 130.0)) * exp(-layer * 5.0) * energy * 5.0;
  col += uDeep * exp(-layer * 0.55) * energy * 0.9;

  float lines = shown * thread *smoothstep(0.25, 0.8, layer) * exp(-layer * 0.8);
  col += hot * lines * (exp(-s / 230.0 - fall / 90.0) * (1.0 + 1.4 * near) + 0.3 * near) * 2.6;

  float breathe = 1.0 + 0.07 * sin(uTime * 1.6);
  float column = 20.0 * exp(-ax / 2.6) + 2.4 * exp(-ax / 11.0) * breathe;
  col += (hot * column + uDeep * 0.75 * exp(-ax / 46.0)) * above * lead;

  col += hot * exp(-away * away / 2.2) * energy * 7.0;

  col += (hot * exp(-away * away / 5.0) * 1.6 + uColor * exp(-away / 16.0) * 0.5) * near;

  vec2 drift = vec2(p.x - uBox.x, top - p.y) / 620.0 - vec2(m.x, -m.y) * near / 1500.0;
  float warp = texture2D(uNoise, drift * 0.8 + vec2(uTime * 0.006, -uTime * 0.01)).r - 0.5;
  float cloud = texture2D(uNoise, drift * vec2(0.75, 1.15) + warp * 0.34 + vec2(-uTime * 0.004, uTime * 0.014)).r;
  float smoke = smoothstep(0.36, 0.86, cloud);
  float wisp = texture2D(uNoise, drift * 1.9 + warp * 0.5 + vec2(uTime * 0.02, uTime * 0.03)).r;
  col += mix(uDeep, uColor, 0.25) * smoothstep(0.3, 0.8, wisp) * near * 0.5 * smoothstep(0.0, 40.0, away);
  float lit = exp(-ax / 70.0) * 1.1 + exp(-length(vec2(dx, (top - p.y) * 1.3)) / 170.0) * 0.8;
  col += mix(uDeep, uColor, exp(-ax / 40.0)) * smoke * lit * uFog * shown * smoothstep(0.0, 60.0, away);

  vec2 fallCell = vec2(dx / 9.0, (p.y - uTime * 46.0) / 22.0);
  vec2 cell = floor(fallCell);
  vec2 spot = vec2(hash(cell + 3.1), hash(cell + 7.7)) * 0.7 + 0.15;
  float speck = length((fract(fallCell) - spot) * vec2(9.0, 22.0));
  float sparkle = step(0.7, hash(cell + 1.9)) * (0.5 + 0.5 * sin(uTime * 4.0 + hash(cell) * 6.28));
  col += hot * exp(-speck * speck / 0.7) * sparkle * exp(-ax / 30.0) * above * lead * 2.4;

  vec2 dust = (p + vec2(sin(uTime * 0.5 + p.y * 0.01) * 8.0, uTime * 11.0)) / 19.0;
  vec2 grain = floor(dust);
  vec2 mote = (fract(dust) - vec2(hash(grain + 5.3), hash(grain + 9.1)) * 0.7 - 0.15) * 19.0;
  float twinkle = step(0.62, hash(grain + 2.7)) * (0.55 + 0.45 * sin(uTime * 3.0 + hash(grain) * 6.28));
  col += hot * exp(-dot(mote, mote) / 0.8) * twinkle * near * 1.5;

  col *= outside;

  float depth = max(p.y - top, 0.0);
  float reflection = exp(-depth / 46.0) * exp(-ax / 130.0) * 0.5 + exp(-length(vec2(dx, depth)) / 150.0) * 0.16;
  col += uColor * reflection * (1.0 - outside) * min(uFront / 300.0, 1.0) * (1.0 + uFlash);

  vec3 light = 1.0 - exp(-col);
  light += (hash(gl_FragCoord.xy) - 0.5) / 160.0 * smoothstep(0.0, 0.04, max(light.r, max(light.g, light.b)));
  light = max(light, 0.0);
  gl_FragColor = vec4(light, max(light.r, max(light.g, light.b)));
}`;

const IMPACT = 0.5;
const REVEAL = 2.9;
const NOISE_SIZE = 256;

const buildNoise = () => {
  const layer = (cells: number) => {
    const grid = Float32Array.from({ length: cells * cells }, () => Math.random());
    return (x: number, y: number) => {
      const gx = (x / NOISE_SIZE) * cells;
      const gy = (y / NOISE_SIZE) * cells;
      const ix = Math.floor(gx);
      const iy = Math.floor(gy);
      const fx = (gx - ix) ** 2 * (3 - 2 * (gx - ix));
      const fy = (gy - iy) ** 2 * (3 - 2 * (gy - iy));
      const at = (cx: number, cy: number) => grid[(cy % cells) * cells + (cx % cells)];
      const upper = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * fx;
      const lower = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * fx;
      return upper + (lower - upper) * fy;
    };
  };
  const octaves = [4, 8, 16, 32, 64].map(layer);
  const fine = layer(64);
  const data = new Uint16Array(NOISE_SIZE * NOISE_SIZE * 4);
  for (let y = 0; y < NOISE_SIZE; y++) {
    for (let x = 0; x < NOISE_SIZE; x++) {
      const cloud = octaves.reduce((sum, octave, i) => sum + octave(x, y) * 0.516 * 0.5 ** i, 0);
      const i = (y * NOISE_SIZE + x) * 4;
      data[i] = THREE.DataUtils.toHalfFloat(cloud);
      data[i + 1] = THREE.DataUtils.toHalfFloat(fine(x, y));
    }
  }
  const texture = new THREE.DataTexture(data, NOISE_SIZE, NOISE_SIZE, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

const LaserFlow = ({ children, color = "var(--accent)", beam = 0.7, fog = 1, followPointer = false, ariaLabel, className, surfaceClassName }: LaserFlowProps) => {
  const stageRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const host = hostRef.current;
    const surface = surfaceRef.current;
    if (!stage || !host || !surface) return;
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

    const [r, g, b] = resolveColor(stage, color);
    const main = new THREE.Vector3(r, g, b).divideScalar(255);
    const hsl = { h: 0, s: 0, l: 0 };
    const deepColor = new THREE.Color().setRGB(main.x, main.y, main.z, THREE.LinearSRGBColorSpace);
    deepColor.getHSL(hsl, THREE.LinearSRGBColorSpace);
    deepColor.setHSL((hsl.h + 0.89) % 1, hsl.s * 0.85, hsl.l * 0.8, THREE.LinearSRGBColorSpace);

    const noise = buildNoise();
    const uniforms = {
      uSize: { value: new THREE.Vector2(1, 1) },
      uBox: { value: new THREE.Vector4() },
      uRadius: { value: 0 },
      uBeam: { value: 0 },
      uTime: { value: 8 },
      uPointer: { value: new THREE.Vector2() },
      uHover: { value: 0 },
      uFog: { value: fog },
      uPixel: { value: 1 },
      uHead: { value: 0 },
      uFront: { value: 0 },
      uFlash: { value: 0 },
      uColor: { value: main },
      uDeep: { value: new THREE.Vector3(deepColor.r, deepColor.g, deepColor.b) },
      uNoise: { value: noise },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(geometry, material);
    quad.frustumCulled = false;
    scene.add(quad);
    const camera = new THREE.Camera();

    const box = { left: 0, width: 1, radius: 0, unit: 1 };
    const target = new THREE.Vector2();
    let moved = -1e4;
    let frame = 0;
    let last = 0;
    let age = reduce ? REVEAL : -0.7;
    let seen = false;
    let sway = 0;
    let swayTo = 0;

    const draw = () => {
      const edge = Math.min(0.5, (box.radius + 8) / box.width);
      uniforms.uBeam.value = (box.left + box.width * Math.min(1 - edge, Math.max(edge, beam + sway))) / box.unit;
      const drop = Math.min(1, Math.max(0, age / IMPACT));
      const open = Math.max(0, (age - IMPACT) / (REVEAL - IMPACT));
      const spread = open * open * (3 - 2 * open);
      uniforms.uHead.value = drop * drop * (uniforms.uBox.value.y - uniforms.uBox.value.w + 140);
      uniforms.uFront.value = spread * 2600;
      uniforms.uFlash.value = age >= IMPACT && open < 1 ? Math.exp(-open * 7) * (1 - open) * 1.4 : 0;
      renderer.render(scene, camera);
    };

    const resize = () => {
      const area = host.getBoundingClientRect();
      const rect = surface.getBoundingClientRect();
      if (!area.width || !area.height || !rect.width) return;
      const unit = Math.min(1.6, Math.max(0.55, Math.min(area.width / 1100, area.height / 800)));
      const ratio = Math.min(window.devicePixelRatio, 1.5) * budget.scale();
      box.left = rect.left - area.left;
      box.width = rect.width;
      box.unit = unit;
      const corners = getComputedStyle(surface);
      box.radius = Math.min(parseFloat(corners.borderTopLeftRadius) || 0, rect.width / 2, rect.height / 2);
      const height = rect.height + (parseFloat(corners.borderBottomLeftRadius) ? 0 : box.radius);
      renderer.setPixelRatio(ratio);
      renderer.setSize(area.width, area.height, false);
      uniforms.uSize.value.set(area.width / unit, area.height / unit);
      uniforms.uBox.value.set((box.left + rect.width / 2) / unit, (rect.top - area.top + height / 2) / unit, rect.width / 2 / unit, height / 2 / unit);
      uniforms.uRadius.value = box.radius / unit;
      uniforms.uPixel.value = 0.6 / (ratio * unit);
      draw();
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const ms = last ? now - last : 0;
      last = now;
      if (budget.measure(ms)) resize();
      const dt = Math.min(ms, 50) / 1000;
      uniforms.uTime.value += dt;
      sway += (swayTo - sway) * (1 - Math.exp(-dt * 4));
      if (seen) age =Math.min(REVEAL, age + dt);
      uniforms.uPointer.value.lerp(target, 1 - Math.exp(-dt * 6));
      const hover = performance.now() - moved < 140 ? 1 : 0;
      uniforms.uHover.value += (hover - uniforms.uHover.value) * (1 - Math.exp(-dt * (hover ? 5 : 2.6)));
      draw();
    };

    const sync = (visible: boolean) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (visible && !reduce) frame = requestAnimationFrame(tick);
    };

    const resizer = new ResizeObserver(resize);
    resizer.observe(host);
    resizer.observe(surface);
    const view = new IntersectionObserver(
      ([entry]) => {
        seen ||= entry.intersectionRatio > 0.3;
        sync(entry.isIntersecting);
      },
      { threshold: [0, 0.31] },
    );
    view.observe(host);

    const onMove = (event: PointerEvent) => {
      const area = host.getBoundingClientRect();
      target.set(event.clientX - area.left, event.clientY - area.top).divideScalar(box.unit);
      if (uniforms.uHover.value < 0.02) uniforms.uPointer.value.copy(target);
      swayTo = ((event.clientX - area.left - box.left) / box.width - beam) * 0.07;
      moved = performance.now();
    };
    const onLeave = () => {
      swayTo = 0;
    };
    if (followPointer && !reduce) {
      stage.addEventListener("pointermove", onMove);
      stage.addEventListener("pointerleave", onLeave);
    }

    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      view.disconnect();
      stage.removeEventListener("pointermove", onMove);
      stage.removeEventListener("pointerleave", onLeave);
      geometry.dispose();
      material.dispose();
      noise.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();    };
  }, [color, beam, fog, followPointer]);

  return (
    <section ref={stageRef} data-demo-stage aria-label={ariaLabel} className={cn("relative isolate w-full overflow-hidden", className)}>
      <div ref={surfaceRef} className={cn("relative overflow-hidden", surfaceClassName)}>
        {children}
      </div>
      <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
    </section>
  );
};

export default LaserFlow;
