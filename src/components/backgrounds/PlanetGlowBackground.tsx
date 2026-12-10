"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { frameBudget } from "@/components/kit/frameBudget";
import { softPointer } from "@/components/kit/softPointer";
import { resolveColor } from "@/components/showcase/resolveColor";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type PlanetGlowBackgroundProps = {
  className?: string;
  color?: string;
  highlight?: string;
  speed?: number;
  position?: "side" | "center";
};

const VERTEX = `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform vec2 uSize;
uniform float uRatio;
uniform float uTime;
uniform vec3 uCircle;
uniform vec2 uArc;
uniform float uCenter;
uniform vec3 uColor;
uniform vec3 uHighlight;
uniform vec3 uPointer;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float bell(float x) {
  return exp(-x * x);
}

float wisps(vec2 q) {
  q += 0.9 * vec2(noise(q * 0.8 + vec2(7.0, uTime * 0.06)), noise(q * 0.9 + vec2(uTime * 0.05, 31.0)));
  return smoothstep(0.28, 0.76, noise(q) * 0.66 + noise(q * 2.2 + 13.0) * 0.34);
}

float dust(float along, float d, float cell, float speed, float seed) {
  float column = floor(along / cell);
  float pace = speed * (0.6 + 0.8 * hash(vec2(column, seed)));
  float climb = (d - uTime * pace) / cell + hash(vec2(seed, column)) * 40.0;
  vec2 id = vec2(column, floor(climb)) + seed;
  float pick = hash(id);
  float shine = hash(id + 5.3);
  float size = mix(0.45, 1.25, shine * shine);
  vec2 spot = vec2(0.5 + 0.3 * sin(uTime * (0.25 + 0.4 * pick) + shine * 6.283), 0.2 + 0.6 * hash(id + 11.7));
  vec2 gap = (vec2(fract(along / cell), fract(climb)) - spot) * cell;
  gap.x *= 1.0 + d / uCircle.z;
  float soft = 0.55 / uRatio;
  float twinkle = pick > 0.3 ? 1.0 : 0.6 + 0.4 * sin(uTime * (1.2 + shine * 1.6) + shine * 40.0);
  return smoothstep(size + soft, size - soft, length(gap)) * step(pick, 0.62) * (0.3 + 0.7 * shine) * twinkle;
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uRatio - gl_FragCoord.y) / uRatio;
  vec2 away = p - uCircle.xy;
  float d = length(away) - uCircle.z;
  float angle = atan(away.x, -away.y) - uArc.x;
  float s = angle / uArc.y;
  float along = angle * uCircle.z;
  float unit = sqrt(uSize.x * uSize.y);

  float sun = 0.64 + 0.18 * sin(uTime * 0.32);
  float heat = bell((s - sun) / (s < sun ? 0.34 : 0.62));
  if (uCenter > 0.5) {
    heat = bell(s / (0.56 + 0.12 * sin(uTime * 0.32)));
    s = 1.0 - s * s * 0.8;
  }
  vec2 mouse = uPointer.xy * uSize - uCircle.xy;
  float near = uPointer.z * bell(length(away - mouse) / (unit * 0.15));
  float pull = uPointer.z * bell((angle + uArc.x - atan(mouse.x, -mouse.y)) * uCircle.z / (unit * 0.2)) * exp(-abs(length(mouse) - uCircle.z) / (unit * 0.35));
  heat += 0.45 * pull;
  float outside = smoothstep(-0.75, 0.75, d);
  float out01 = max(d, 0.0) / unit;
  float wisp = d > -1.0 ? wisps(vec2(along / unit * 3.4 - uTime * 0.11, out01 * 5.0 - uTime * 0.17)) : 0.5;

  float spread = smoothstep(0.3, 1.25, s);
  float width = 0.012 + spread * spread * (0.3 + 0.05 * sin(uTime * 0.31 + 1.0)) * mix(1.0, 0.25, uCenter) * (0.8 + 0.4 * wisp);
  float veil = smoothstep(width * 1.25, width * 0.35, out01) * spread * (0.78 + 0.3 * wisp);
  float air = exp(-out01 / (0.035 + 0.05 * pull + mix(0.2, 0.09, uCenter) * spread)) * (0.16 + 0.75 * heat) * (0.6 + 0.8 * wisp);
  float haze = exp(-out01 / 0.45) * 0.2 * smoothstep(-0.1, 0.9, s);
  float stream = wisp * exp(-out01 / 0.17) * (0.1 + 0.5 * heat) * smoothstep(0.0, 0.03, out01);
  float halo = exp(-abs(d) / (unit * 0.007)) * heat;
  float core = exp(-d * d / 1.9) * (0.1 + heat * 1.5);
  float inner = bell((d + 5.0 + 3.0 * spread) / 1.1) * heat * 0.5;

  vec3 light = uColor * (air * 1.25 + haze + veil * 0.7 + stream * 0.6) * outside;
  light += uHighlight * veil * outside * 0.65 * smoothstep(width * 1.1, 0.0, out01);
  light += mix(uColor, uHighlight, heat) * (halo * 0.8 + inner);
  light += mix(uHighlight, vec3(1.0), 0.55) * core;
  light = 1.0 - exp(-light * 1.35);

  float reach = smoothstep(0.0, 8.0, d) * (exp(-out01 / 0.13) * (0.12 + 1.1 * heat) + 0.45 * near);
  if (reach > 0.02) {
    float specks = dust(along, d, 15.0, 9.0, 3.0) * 0.7 + dust(along, d, 24.0, 15.0, 19.0) + dust(along, d, 41.0, 22.0, 47.0);
    light = mix(light, mix(uHighlight, vec3(1.0), 0.6), min(1.0, specks * reach * 1.5));
  }

  float body = (1.0 - outside) * 0.5;
  float alpha = max(max(light.r, max(light.g, light.b)), body);
  float grain = (hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 71.7) - 1.0) / 255.0;
  alpha = clamp(alpha + grain, 0.0, 1.0);
  gl_FragColor = vec4(clamp(light + grain, 0.0, alpha), alpha);
}`;

const PlanetGlowBackground = ({ className = "", color = "currentColor", highlight = "color-mix(in srgb, currentColor 45%, white)", speed = 1, position = "side" }: PlanetGlowBackgroundProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, depth: false, powerPreference: "high-performance" });
    } catch {
      return;
    }
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const budget = frameBudget();
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
    root.appendChild(renderer.domElement);

    const toVector = (value: string) => {
      const [r, g, b] = resolveColor(root, value);
      return new THREE.Vector3(r, g, b).divideScalar(255);
    };
    const pointer = softPointer(root);
    const uniforms = {
      uPointer: { value: pointer.value },
      uSize: { value: new THREE.Vector2(1, 1) },
      uRatio: { value: 1 },
      uTime: { value: 4 },
      uCircle: { value: new THREE.Vector3(0, 0, 1) },
      uArc: { value: new THREE.Vector2(0, 1) },
      uCenter: { value: position === "center" ? 1 : 0 },
      uColor: { value: toVector(color) },
      uHighlight: { value: toVector(highlight) },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(geometry, material);
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    const camera = new THREE.Camera();
    let frame = 0;
    let last = 0;

    const resize = () => {
      const width = root.clientWidth;
      const height = root.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5) * budget.scale();
      const reach = width * 0.95;
      const drop = Math.min(height * 0.93, width * 0.62);
      const top = height * 0.07 + (height * 0.93 - drop) * 0.15;
      const chord = Math.hypot(reach, drop);
      const radius = Math.max((chord * chord) / (2 * drop), height * 1.3);
      const depth = Math.sqrt(radius * radius - (chord * chord) / 4) / chord;
      const x = reach / 2 - drop * depth;
      const y = top + drop / 2 + reach * depth;
      const start = Math.atan2(-x, y - top);
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      uniforms.uSize.value.set(width, height);
      uniforms.uRatio.value = ratio;
      uniforms.uCircle.value.set(x, y, radius);
      uniforms.uArc.value.set(start, Math.atan2(reach - x, y - top - drop) - start);
      if (position === "center") {
        const half = width / 2;
        const fall = Math.min(height * 0.26, width * 0.2);
        const globe = (half * half + fall * fall) / (2 * fall);
        uniforms.uCircle.value.set(half, height * 0.54 + globe, globe);
        uniforms.uArc.value.set(0, Math.atan2(half, globe - fall));
      }
      renderer.render(scene, camera);
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const ms = last ? now - last : 0;
      last = now;
      if (budget.measure(ms)) resize();
      uniforms.uTime.value += (Math.min(ms, 50) / 1000) * speed;
      pointer.step(Math.min(ms, 50) / 1000);
      renderer.render(scene, camera);
    };

    const sizes = new ResizeObserver(resize);
    sizes.observe(root);
    const views = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      last = 0;
      if (entry.isIntersecting && !calm) frame = requestAnimationFrame(tick);
    });
    views.observe(root);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      views.disconnect();
      pointer.stop();
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [color, highlight, speed, position]);

  return <div ref={ref} className={cn("inset-0 -z-10 overflow-hidden pointer-events-none select-none text-primary", className)} aria-hidden="true" />;
};

export default PlanetGlowBackground;
