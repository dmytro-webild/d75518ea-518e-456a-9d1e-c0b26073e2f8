"use client";

import { useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { frameBudget } from "@/components/kit/frameBudget";
import { resolveColor } from "./resolveColor";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type WarpGradientPalette = "dusk" | "glacier" | "lilac" | "bloom" | "graphite";
export type WarpGradientVariant = "grain" | "swell" | "breath" | "settle";

type WarpGradientBackgroundProps = {
  children?: ReactNode;
  palette?: WarpGradientPalette;
  variant?: WarpGradientVariant;
  colors?: [string, string, string, string];
  speed?: number;
  pointerStrength?: number;
  ariaLabel?: string;
  className?: string;
};

const PALETTES: Record<WarpGradientPalette, [string, string, string, string]> = {
  dusk: ["oklch(0.3 0.08 280)", "oklch(0.8 0.08 320)", "oklch(0.55 0.13 345)", "oklch(0.94 0.03 295)"],
  glacier: ["oklch(0.3 0.07 255)", "oklch(0.83 0.06 215)", "oklch(0.58 0.09 210)", "oklch(0.96 0.02 235)"],
  lilac: ["oklch(0.32 0.08 305)", "oklch(0.82 0.07 310)", "oklch(0.6 0.12 280)", "oklch(0.95 0.025 345)"],
  bloom: ["oklch(0.36 0.17 275)", "oklch(0.79 0.11 330)", "oklch(0.62 0.2 345)", "oklch(0.93 0.05 300)"],
  graphite: ["oklch(0.23 0.006 260)", "oklch(0.8 0.008 250)", "oklch(0.46 0.012 250)", "oklch(0.96 0.004 250)"],
};

const SETTINGS = {
  seed: 32,
  amplitude: 2.1,
  softness: 0.75,
  blend: 0.55,
  pointerEase: 0.068,
  density: 1,
  grain: 0,
  breath: 0,
  breathPeriod: 14,
  calm: 1,
  calmEase: 0.03,
  styleEase: 0.04,
  colorEase: 0.05,
};

const VARIANTS: Record<WarpGradientVariant, Partial<typeof SETTINGS>> = {
  grain: { grain: 0.04 },
  swell: { density: 0.6, amplitude: 1.8 },
  breath: { breath: 0.35 },
  settle: { calm: 0.35, pointerEase: 0.035 },
};

const GLIDING = ["amplitude", "density", "grain", "breath", "calm"] as const;

const VERTEX = `
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

const FRAGMENT = `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform float uAmplitude;
uniform float uSoftness;
uniform float uSeed;
uniform float uBlend;
uniform float uDensity;
uniform float uGrain;
uniform float uGrainFrame;
uniform float uPointerStrength;
uniform vec2 uPointer;
uniform vec3 uColor0;
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform vec3 uColor3;

mat2 rotate(float angle) {
  float s = sin(angle), c = cos(angle);
  return mat2(c, -s, s, c);
}

vec2 hash(vec2 p) {
  vec2 k1 = vec2(2127.1 + uSeed * 13.37, 81.17 + uSeed * 7.31);
  vec2 k2 = vec2(1269.5 + uSeed * 11.13, 283.37 + uSeed * 5.79);
  p = vec2(dot(p, k1), dot(p, k2));
  return fract(sin(p) * (43758.5453 + uSeed * 1.618));
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return 0.5 + 0.5 * mix(
    mix(dot(-1.0 + 2.0 * hash(i), f),
        dot(-1.0 + 2.0 * hash(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
    mix(dot(-1.0 + 2.0 * hash(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
        dot(-1.0 + 2.0 * hash(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
    u.y);
}

vec2 waveWarp(vec2 uv, float t) {
  float fx = 0.9 * (1.0 + 0.5 * sin(uSeed * 2.17 + 0.9));
  float fy = 6.0 * uDensity * (1.0 + 0.5 * sin(uSeed * 3.11 + 6.0));
  float phaseX = fract(sin(uSeed * 7.19) * 437.58) * 6.2832;
  float phaseY = fract(cos(uSeed * 3.41) * 291.37) * 6.2832;
  mat2 direction = rotate(radians(105.0 + sin(uSeed * 2.73) * 30.0));
  vec2 ruv = direction * uv;
  float harmonic = sin(uSeed * 1.23) * 0.5;
  float a = fy * ruv.y - sin(ruv.x * fx + ruv.y - t + phaseX);
  a += harmonic * sin(ruv.x * fx * 2.0 + ruv.y * 0.5 + t * 0.7 + phaseY);
  a = smoothstep(cos(a) * uSoftness, sin(a) * uSoftness + 3.0,
                 cos(a - fy * ruv.y) - sin(a - fx * ruv.x));
  a *= uAmplitude;
  return cos(a) * uv + sin(a) * vec2(-uv.y, uv.x);
}

void main() {
  vec2 uv = gl_FragCoord.xy / uResolution;
  float ratio = uResolution.x / uResolution.y;
  float t = uTime;
  vec2 pointerShift = (uPointer - vec2(0.5)) * uPointerStrength * 0.18;

  vec2 swirl = uv - 0.5;
  vec2 seedShift = vec2(sin(uSeed * 4.37), cos(uSeed * 5.91)) * 100.0;
  float degree = noise(vec2(t * 0.1, swirl.x * swirl.y) + seedShift);
  swirl.y *= 1.0 / ratio;
  swirl *= rotate(radians((degree - 0.5) * 720.0 + 180.0));
  swirl.y *= ratio;

  vec2 wave = (gl_FragCoord.xy * 2.0 - uResolution) / (uResolution.x + uResolution.y) * 2.0;
  wave *= rotate(fract(sin(uSeed * 5.63) * 173.29) * 6.2832);
  vec2 warped = waveWarp(wave + pointerShift, t) * 0.5 + 0.5;
  vec2 p = mix(swirl + pointerShift * 0.5, warped - 0.5, uBlend);

  float angle1 = -5.0 + sin(uSeed * 1.83) * 20.0;
  float angle2 = 10.0 + cos(uSeed * 2.47) * 20.0;
  vec3 layer1 = mix(uColor0, uColor2, smoothstep(-0.3, 0.3, (p * rotate(radians(angle1))).x));
  vec3 layer2 = mix(uColor3, uColor1, smoothstep(-0.3, 0.3, (p * rotate(radians(angle2))).x));
  vec3 color = mix(layer1, layer2, smoothstep(0.3, -0.3, p.y));
  color = mix(color, color * color + 0.5 * sqrt(color), 0.3);

  float grain = fract(sin(dot(gl_FragCoord.xy + uGrainFrame * vec2(0.71, 1.13), vec2(12.9898, 78.233))) * 43758.5453);
  color += (grain - 0.5) * uGrain;

  gl_FragColor = vec4(color, 1.0);
}
`;

type Lab = [number, number, number];

const toOklab = (rgb: number[]): Lab => {
  const [r, g, b] = rgb.map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
};

const fromOklab = ([lightness, a, b]: Lab): Lab => {
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707622693 * s,
  ].map((c) => Math.min(1, Math.max(0, c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055))) as Lab;
};

const readColors = (host: HTMLElement, colors: string[]) =>
  colors.map((value) => {
    const [r, g, b] = resolveColor(host, value);
    return toOklab([r / 255, g / 255, b / 255]);
  });

const fallback = ([c1, c2, c3, c4]: string[]) =>
  `radial-gradient(ellipse 90% 90% at 15% 85%, ${c1}, transparent), radial-gradient(ellipse 90% 90% at 85% 15%, ${c2}, transparent), radial-gradient(ellipse 75% 75% at 78% 78%, ${c3}, transparent), radial-gradient(ellipse 75% 75% at 22% 22%, ${c4}, transparent), ${c1}`;

const WarpGradientBackground = ({
  children,
  palette = "glacier",
  variant = "grain",
  colors,
  speed = 0.9,
  pointerStrength = 1.4,
  ariaLabel,
  className,
}: WarpGradientBackgroundProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const tones = colors ?? PALETTES[palette];
  const toneKey = tones.join("|");
  const targetRef = useRef({ settings: { ...SETTINGS, ...VARIANTS[variant] }, colors: tones as string[] });

  useEffect(() => {
    targetRef.current = { settings: { ...SETTINGS, ...VARIANTS[variant] }, colors: toneKey.split("|") };
  }, [variant, toneKey]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const host = hostRef.current;
    if (!root || !host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, depth: false, stencil: false });
    } catch {
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const budget = frameBudget();
    renderer.setClearColor(0x000000, 0);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block;border-radius:inherit";
    host.appendChild(renderer.domElement);

    const uniforms = {
      uResolution: { value: new THREE.Vector2(1, 1) },
      uTime: { value: 0 },
      uAmplitude: { value: 0 },
      uSoftness: { value: SETTINGS.softness },
      uSeed: { value: SETTINGS.seed },
      uBlend: { value: SETTINGS.blend },
      uDensity: { value: 1 },
      uGrain: { value: 0 },
      uGrainFrame: { value: 0 },
      uPointerStrength: { value: pointerStrength },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uColor0: { value: new THREE.Vector3() },
      uColor1: { value: new THREE.Vector3() },
      uColor2: { value: new THREE.Vector3() },
      uColor3: { value: new THREE.Vector3() },
    };
    const colorUniforms = [uniforms.uColor0, uniforms.uColor1, uniforms.uColor2, uniforms.uColor3];
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const scene = new THREE.Scene();
    const quad = new THREE.Mesh(geometry, material);
    quad.frustumCulled = false;
    scene.add(quad);
    const camera = new THREE.Camera();

    const current = { ...targetRef.current.settings };
    let colorKey = targetRef.current.colors.join("|");
    const paletteNow = readColors(root, targetRef.current.colors);
    let paletteTarget = paletteNow.map((c) => [...c] as Lab);
    const pointer = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5, hovering: false };
    let clock = 0;
    let seconds = 0;
    let pace = 1;
    let last = 0;
    let frame = 0;
    let intersecting = false;

    const draw = () => {
      const breathing = current.breath * Math.sin((seconds / SETTINGS.breathPeriod) * Math.PI * 2);
      const canvas = renderer.domElement;
      uniforms.uResolution.value.set(canvas.width, canvas.height);
      uniforms.uTime.value = clock;
      uniforms.uPointer.value.set(pointer.x, pointer.y);
      uniforms.uAmplitude.value = current.amplitude + breathing;
      uniforms.uDensity.value = current.density;
      uniforms.uGrain.value = current.grain;
      uniforms.uGrainFrame.value = Math.floor(seconds * 24) % 64;
      paletteNow.forEach((color, index) => colorUniforms[index].value.fromArray(fromOklab(color)));
      renderer.render(scene, camera);
    };

    const resize = () => {
      const width = host.clientWidth;
      const height = host.clientHeight;
      if (!width || !height) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * budget.scale());
      renderer.setSize(width, height, false);
      draw();
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const ms = last ? now - last : 0;
      last = now;
      if (budget.measure(ms)) resize();
      const delta = Math.min(ms / 1000, 1 / 20);
      const target = targetRef.current;
      const key = target.colors.join("|");
      if (key !== colorKey) {
        colorKey = key;
        paletteTarget = readColors(root, target.colors);
      }
      for (const name of GLIDING) current[name] += (target.settings[name] - current[name]) * SETTINGS.styleEase;
      pace += ((pointer.hovering ? current.calm : 1) - pace) * SETTINGS.calmEase;
      clock += delta * speed * pace;
      seconds += delta;
      pointer.x += (pointer.targetX - pointer.x) * target.settings.pointerEase;
      pointer.y += (pointer.targetY - pointer.y) * target.settings.pointerEase;
      paletteNow.forEach((color, index) =>
        color.forEach((value, channel) => {
          color[channel] = value + (paletteTarget[index][channel] - value) * SETTINGS.colorEase;
        }),
      );
      draw();
    };

    const sync = () => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
      if (intersecting && !document.hidden && !reduce) frame = requestAnimationFrame(tick);
    };

    const onMove = (event: PointerEvent) => {
      const bounds = root.getBoundingClientRect();
      if (!bounds.width || !bounds.height) return;
      pointer.targetX = (event.clientX - bounds.left) / bounds.width;
      pointer.targetY = 1 - (event.clientY - bounds.top) / bounds.height;
      pointer.hovering = true;
    };
    const onLeave = () => {
      pointer.targetX = 0.5;
      pointer.targetY = 0.5;
      pointer.hovering = false;
    };

    if (!reduce) {
      root.addEventListener("pointermove", onMove, { passive: true });
      root.addEventListener("pointerleave", onLeave, { passive: true });
    }
    document.addEventListener("visibilitychange", sync);
    const resizer = new ResizeObserver(resize);
    resizer.observe(host);
    const view = new IntersectionObserver(([entry]) => {
      intersecting = entry.isIntersecting;
      sync();
    });
    view.observe(host);
    resize();

    return () => {
      cancelAnimationFrame(frame);
      resizer.disconnect();
      view.disconnect();
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      document.removeEventListener("visibilitychange", sync);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [speed, pointerStrength]);

  return (
    <div ref={rootRef} aria-label={ariaLabel} className={cn("relative isolate", className)} style={{ background: fallback(tones) }}>
      <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 rounded-[inherit]" />
      {children}
    </div>
  );
};

export default WarpGradientBackground;
