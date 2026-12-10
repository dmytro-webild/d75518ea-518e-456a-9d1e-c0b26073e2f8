"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { mountShaderStage } from "@/components/kit/shaderStage";
import { resolveColor } from "./resolveColor";
import landMask from "./geo/landMask.json";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type DottedGlobeHeroButton = { text: string; href: string };

type DottedGlobeHeroProps = {
  titleLines: string[];
  tag?: string;
  description?: string;
  primaryButton?: DottedGlobeHeroButton;
  secondaryButton?: DottedGlobeHeroButton;
  className?: string;
  ariaLabel?: string;
};

const RAD = Math.PI / 180;
const CELL = 180 / landMask.length;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const TILT = -6 * RAD;

const VERTEX = `
attribute float aKind;
uniform mat3 uTurn;
uniform vec2 uSize;
uniform vec3 uPointer;
uniform float uRadius, uRatio, uReveal;
varying float vAlpha;
void main() {
  vec3 p = uTurn * position;
  vec2 at = vec2(uSize.x * 0.5 + p.x * uRadius, 2.0 + uRadius - p.y * uRadius);
  float reach = uRadius * 0.24;
  vec2 away = at - uPointer.xy;
  float gap = length(away);
  if (aKind > 0.5 && gap < reach && gap > 0.001) at += away / gap * (reach - gap) * 0.45 * uPointer.z;
  float edge = smoothstep(0.0, 0.3, p.z);
  vAlpha = aKind < 0.5 ? edge * 0.28 : (aKind < 1.5 ? 0.58 : 1.0) * edge * uReveal;
  gl_PointSize = (aKind < 1.5 ? 1.5 : 1.9) * uRatio;
  gl_Position = p.z > 0.0 ? vec4(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const DOT_FRAGMENT = `
uniform vec3 uInk;
varying float vAlpha;
void main() {
  float round = 1.0 - smoothstep(0.35, 0.5, length(gl_PointCoord - 0.5));
  float alpha = vAlpha * round;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uInk * alpha, alpha);
}`;

const LINE_FRAGMENT = `
uniform vec3 uInk;
varying float vAlpha;
void main() {
  if (vAlpha < 0.004) discard;
  gl_FragColor = vec4(uInk * vAlpha, vAlpha);
}`;

const PLACE = `
uniform mat3 uTurn;
uniform vec2 uSize;
uniform float uRadius, uRatio, uReveal;
vec3 place(vec3 point, out float edge) {
  vec3 p = uTurn * point;
  edge = smoothstep(0.0, 0.3, p.z) * uReveal;
  vec2 at = vec2(uSize.x * 0.5 + p.x * uRadius, 2.0 + uRadius - p.y * uRadius);
  return vec3(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, p.z);
}`;

const CITY_VERTEX = `${PLACE}
attribute float aCity;
uniform float uLand, uGlow;
varying float vAlpha;
void main() {
  float edge;
  vec3 at = place(position, edge);
  vAlpha = edge * (0.5 + 0.4 * uGlow * (1.0 - step(0.5, abs(aCity - uLand))));
  gl_PointSize = 9.0 * uRatio;
  gl_Position = at.z > 0.0 ? vec4(at.xy, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const CITY_FRAGMENT = `
uniform vec3 uInk;
varying float vAlpha;
void main() {
  float d = length(gl_PointCoord - 0.5);
  float core = 1.0 - smoothstep(0.1, 0.16, d);
  float ring = (1.0 - smoothstep(0.015, 0.05, abs(d - 0.38))) * 0.35;
  float disc = (1.0 - smoothstep(0.36, 0.4, d)) * 0.08;
  float alpha = vAlpha * max(core, ring + disc);
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uInk * alpha, alpha);
}`;

const ARC_VERTEX = `${PLACE}
attribute float aArc, aT;
uniform float uArc, uFlip;
varying float vAlpha, vT;
void main() {
  float edge;
  vec3 at = place(position, edge);
  vT = uFlip > 0.5 ? 1.0 - aT : aT;
  vAlpha = abs(aArc - uArc) < 0.5 ? edge : 0.0;
  gl_Position = at.z > 0.0 && vAlpha > 0.0 ? vec4(at.xy, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const ARC_FRAGMENT = `
uniform vec3 uInk;
uniform float uDraw, uFade;
varying float vAlpha, vT;
void main() {
  float alpha = vAlpha * uFade * 0.5 * (1.0 - smoothstep(uDraw - 0.03, uDraw, vT));
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(uInk * alpha, alpha);
}`;

const CITIES = [
  [40.7, -74],
  [51.5, -0.1],
  [6.5, 3.4],
  [25.2, 55.3],
  [1.35, 103.8],
  [35.7, 139.7],
  [-23.5, -46.6],
];

const CYCLE = 4.4;

const isLand = (lat: number, lng: number) => {
  const row = Math.min(landMask.length - 1, Math.floor((90 - lat) / CELL));
  const column = Math.floor((((lng + 180) % 360) + 360) % 360 / CELL);
  return (parseInt(landMask[row][column >> 2], 16) & (8 >> (column & 3))) > 0;
};

const toPoint = (lat: number, lng: number) => [Math.cos(lat) * Math.sin(lng), Math.sin(lat), Math.cos(lat) * Math.cos(lng)];

const buildDots = () => {
  const position: number[] = [];
  const kind: number[] = [];
  const scatter = (total: number, keep: (lat: number, lng: number) => boolean, value: number) => {
    const step = Math.sqrt((4 * Math.PI) / total) * 0.9;
    const noise = (n: number) => (((Math.sin(n) * 43758.5453) % 1) + 1) % 1 - 0.5;
    for (let i = 0; i < total; i++) {
      const lat = THREE.MathUtils.clamp(Math.asin(1 - (2 * (i + 0.5)) / total) + noise(i * 12.9898) * step, -1.55, 1.55);
      const lng = (i * GOLDEN + (noise(i * 78.233) * step) / Math.cos(lat)) % (Math.PI * 2);
      if (!keep(lat / RAD, lng / RAD - 180)) continue;
      position.push(...toPoint(lat, lng));
      kind.push(value);
    }
  };
  scatter(7000, () => true, 1);
  scatter(42000, (lat, lng) => isLand(lat, lng), 2);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(kind, 1));
  return geometry;
};

const buildLines = () => {
  const position: number[] = [];
  const steps = 120;
  const add = (from: number[], to: number[]) => position.push(...from, ...to);
  for (let lat = -75; lat <= 75; lat += 15) {
    for (let i = 0; i < steps; i++) add(toPoint(lat * RAD, (i / steps) * Math.PI * 2), toPoint(lat * RAD, ((i + 1) / steps) * Math.PI * 2));
  }
  for (let lng = 0; lng < 360; lng += 15) {
    for (let i = 0; i < steps / 2; i++) add(toPoint((-90 + (i / (steps / 2)) * 180) * RAD, lng * RAD), toPoint((-90 + ((i + 1) / (steps / 2)) * 180) * RAD, lng * RAD));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aKind", new THREE.Float32BufferAttribute(new Array(position.length / 3).fill(0), 1));
  return geometry;
};

const cityPoints = CITIES.map(([lat, lng]) => new THREE.Vector3(...toPoint(lat * RAD, (lng + 180) * RAD)));

const arcPairs = cityPoints.flatMap((_, i) => cityPoints.slice(i + 1).map((__, k) => [i, i + 1 + k]));

const buildCities = () => {
  const geometry = new THREE.BufferGeometry().setFromPoints(cityPoints);
  geometry.setAttribute("aCity", new THREE.Float32BufferAttribute(cityPoints.map((_, i) => i), 1));
  return geometry;
};

const buildArcs = () => {
  const position: number[] = [];
  const arc: number[] = [];
  const along: number[] = [];
  const steps = 64;
  const at = (from: THREE.Vector3, to: THREE.Vector3, angle: number, t: number) => {
    const lift = 1 + Math.sin(Math.PI * t) * angle * 0.09;
    return from.clone().multiplyScalar(Math.sin((1 - t) * angle)).addScaledVector(to, Math.sin(t * angle)).divideScalar(Math.sin(angle)).multiplyScalar(lift).toArray();
  };
  arcPairs.forEach(([a, b], index) => {
    const from = cityPoints[a];
    const to = cityPoints[b];
    const angle = from.angleTo(to);
    for (let i = 0; i < steps; i++) {
      position.push(...at(from, to, angle, i / steps), ...at(from, to, angle, (i + 1) / steps));
      arc.push(index, index);
      along.push(i / steps, (i + 1) / steps);
    }
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aArc", new THREE.Float32BufferAttribute(arc, 1));
  geometry.setAttribute("aT", new THREE.Float32BufferAttribute(along, 1));
  return geometry;
};

const DottedGlobeHero = ({ titleLines, tag, description, primaryButton, secondaryButton, className, ariaLabel = "Hero" }: DottedGlobeHeroProps) => {
  const globeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = globeRef.current;
    if (!host) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const [r, g, b] = resolveColor(host, "var(--foreground)");
    const turn = new THREE.Matrix3();
    const uniforms = {
      uTurn: { value: turn },
      uSize: { value: new THREE.Vector2(1, 1) },
      uPointer: { value: new THREE.Vector3() },
      uRadius: { value: 1 },
      uRatio: { value: 1 },
      uReveal: { value: 0 },
      uInk: { value: new THREE.Color(r / 255, g / 255, b / 255) },
      uLand: { value: -1 },
      uGlow: { value: 0 },
      uArc: { value: -1 },
      uFlip: { value: 0 },
      uDraw: { value: 0 },
      uFade: { value: 0 },
    };
    const dotGeometry = buildDots();
    const lineGeometry = buildLines();
    const cityGeometry = buildCities();
    const arcGeometry = buildArcs();
    const material = { vertexShader: VERTEX, uniforms, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false };
    const dotMaterial = new THREE.ShaderMaterial({ ...material, fragmentShader: DOT_FRAGMENT });
    const lineMaterial = new THREE.ShaderMaterial({ ...material, fragmentShader: LINE_FRAGMENT });
    const cityMaterial = new THREE.ShaderMaterial({ ...material, vertexShader: CITY_VERTEX, fragmentShader: CITY_FRAGMENT });
    const arcMaterial = new THREE.ShaderMaterial({ ...material, vertexShader: ARC_VERTEX, fragmentShader: ARC_FRAGMENT });
    const lines = new THREE.LineSegments(lineGeometry, lineMaterial);
    const dots = new THREE.Points(dotGeometry, dotMaterial);
    const arcs = new THREE.LineSegments(arcGeometry, arcMaterial);
    const cities = new THREE.Points(cityGeometry, cityMaterial);
    [lines, dots, arcs, cities].forEach((part, order) => {
      part.frustumCulled = false;
      part.renderOrder = order;
    });
    arcs.visible = !calm;
    const globe = new THREE.Group();
    globe.add(lines, dots, arcs, cities);
    const tiltTurn = new THREE.Matrix4().makeRotationX(TILT);
    const spinTurn = new THREE.Matrix4();
    const both = new THREE.Matrix4();
    const probe = new THREE.Vector3();
    let start = -CYCLE;
    let from = -1;
    let to = -1;

    const pick = () => {
      const seen = cityPoints.map((_, i) => i).filter((i) => probe.copy(cityPoints[i]).applyMatrix3(turn).z > 0.35);
      if (!seen.includes(to)) to = seen[Math.floor(Math.random() * seen.length)] ?? -1;
      from = to;
      const next = from < 0 ? [] : seen.filter((i) => i !== from && cityPoints[i].angleTo(cityPoints[from]) > 0.35);
      to = next[Math.floor(Math.random() * next.length)] ?? -1;
      const pair = arcPairs.findIndex(([a, b]) => (a === from && b === to) || (a === to && b === from));
      uniforms.uArc.value = pair;
      uniforms.uFlip.value = from > to ? 1 : 0;
      uniforms.uLand.value = to;
    };

    const stop = mountShaderStage(host, globe, 2, ({ time, width, height, ratio, pointer }) => {
      const yaw = calm ? 0.6 : 0.6 + time * 0.028 + Math.sin(time * 0.35) * 0.012;
      turn.setFromMatrix4(both.multiplyMatrices(tiltTurn, spinTurn.makeRotationY(yaw)));
      uniforms.uSize.value.set(width, height);
      uniforms.uRadius.value = width * 0.42;
      uniforms.uRatio.value = ratio;
      uniforms.uPointer.value.set(pointer.x, pointer.y, calm ? 0 : pointer.on);
      uniforms.uReveal.value = calm ? 1 : THREE.MathUtils.smoothstep(time, 0.15, 1.15);
      if (calm || time < 1.2) return;
      if (time - start > CYCLE) {
        start = time;
        pick();
      }
      const local = time - start;
      uniforms.uDraw.value = THREE.MathUtils.smootherstep(local, 0, 1.5) * 1.03;
      uniforms.uFade.value = 1 - THREE.MathUtils.smoothstep(local, 2.7, 3.7);
      uniforms.uGlow.value = THREE.MathUtils.smoothstep(local, 1.3, 1.6) * uniforms.uFade.value;
    });

    return () => {
      stop?.();
      [dotGeometry, lineGeometry, cityGeometry, arcGeometry, dotMaterial, lineMaterial, cityMaterial, arcMaterial].forEach((item) => item.dispose());
    };
  }, []);

  return (
    <section aria-label={ariaLabel} className={cn("relative flex min-h-svh w-full flex-col overflow-hidden bg-background px-5 pt-[clamp(7rem,16svh,10rem)] text-foreground", className)}>
      <div className="relative z-[1] mx-auto flex max-w-3xl flex-col items-center text-center">
        {tag ? (
          <p className="mb-5 inline-flex h-7 items-center rounded-full border border-border bg-background/60 px-3 text-[0.8125rem] text-foreground/80 backdrop-blur-sm">{tag}</p>
        ) : null}
        <h1 className="text-[clamp(2.5rem,5vw,5rem)] leading-[1.08] tracking-[-0.03em] text-balance">
          {titleLines.join(" ")}
        </h1>
        {description ? (
          <p className="mt-5 max-w-[34rem] text-[clamp(1rem,1.2vw,1.125rem)] leading-[1.5] text-muted-foreground text-balance">{description}</p>
        ) : null}
        {primaryButton || secondaryButton ? (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {primaryButton ? (
              <a href={primaryButton.href} className="btn-primary cursor-pointer inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] bg-primary px-5 text-[0.8125rem] font-medium text-primary-foreground">
                {primaryButton.text}
              </a>
            ) : null}
            {secondaryButton ? (
              <a href={secondaryButton.href} className="btn-secondary cursor-pointer inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] border border-border bg-background/40 px-5 text-[0.8125rem] font-medium text-foreground backdrop-blur-sm">
                {secondaryButton.text}
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
      <div className="relative mx-auto mt-8 flex w-full flex-1 flex-col items-center pb-5">
        <div ref={globeRef} aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[-14px] bottom-0 w-[200vw] -translate-x-1/2 [mask-image:linear-gradient(to_bottom,black_55%,transparent)] lg:w-[min(100vw,1600px)]" />
      </div>
    </section>
  );
};

export default DottedGlobeHero;
