"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { resolveColor } from "./resolveColor";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type DitherParticlesProps = {
  imageSrc: string;
  imageAlt?: string;
  fit?: "cover" | "contain";
  dotSize?: number;
  dotColor?: string;
  backgroundColor?: string;
  radius?: number;
  wander?: boolean;
  className?: string;
};

const MAX_DOTS = 150000;
const FIELD_ROWS = 144;

const FIELD_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FIELD_FRAGMENT = `
uniform sampler2D uPrev;
uniform vec2 uFrom, uTo, uPush;
uniform float uAspect, uRadius, uOn, uDelta, uTime;
varying vec2 vUv;
vec2 curl(vec2 p) {
  vec2 a = vec2(cos(p.y * 1.7 + sin(p.x * 1.1 + uTime * 0.5)), cos(p.x * 1.5 + sin(p.y * 1.3 - uTime * 0.4)));
  vec2 b = vec2(cos(p.y * 3.9 - uTime * 0.7 + p.x), cos(p.x * 3.5 + uTime * 0.6 - p.y));
  return a + b * 0.6;
}
void main() {
  vec2 scale = vec2(uAspect, 1.0);
  vec2 at = vUv * scale;
  vec2 flow = texture2D(uPrev, vUv).xy;
  vec4 state = texture2D(uPrev, vUv - flow * uDelta / scale);
  vec2 swirl = curl(at * 4.5);
  vec2 bent = at + swirl * uRadius * 0.24;
  vec2 path = uTo - uFrom;
  float along = clamp(dot(bent - uFrom, path) / max(dot(path, path), 1e-6), 0.0, 1.0);
  float far = length(bent - uFrom - path * along) / uRadius;
  float touch = exp(-far * far * 1.6) * uOn;
  state.xy += (uPush - state.xy) * touch * (1.0 - exp(-uDelta * 16.0));
  state.xy += swirl * state.z * uDelta * 0.16;
  state.xy *= exp(-uDelta * 1.9);
  state.z = max(state.z * exp(-uDelta * 1.15) - uDelta * 0.03, touch);
  gl_FragColor = vec4(state.xyz, 1.0);
}`;

const DOT_VERTEX = `
attribute vec4 aPhoto;
attribute vec4 aSeed;
uniform sampler2D uField;
uniform vec2 uGrid;
uniform float uCell, uTime, uAspect, uIdle;
uniform vec3 uDot;
varying vec3 vColor;
varying float vRound, vSize;
void main() {
  vec2 uv = position.xy;
  vec4 field = texture2D(uField, uv);
  float live = smoothstep(0.12, 0.42, field.z + (aSeed.x - 0.5) * 0.26);
  float lit = aPhoto.a;
  float big = aSeed.w;
  float light = dot(aPhoto.rgb, vec3(0.2126, 0.7152, 0.0722));

  float swing = uTime * (0.7 + aSeed.y * 1.6) + aSeed.z * 6.2832;
  vec2 drift = vec2(cos(swing), sin(swing * 1.13)) * uCell * (0.25 + big * 0.9) / uGrid.y;
  vec2 thrown = field.xy * (0.05 + 0.2 * aSeed.y * aSeed.y + 0.1 * big);
  vec2 at = position.xy * vec2(uAspect, 1.0);
  vec2 wave = vec2(sin(at.y * 9.0 + uTime * 0.9 + sin(at.x * 5.0)), cos(at.x * 8.0 - uTime * 0.8 + sin(at.y * 6.0)));
  vec2 idle = (wave * 1.6 + vec2(cos(swing), sin(swing * 1.13)) * (0.15 + aSeed.x * aSeed.x * 0.4)) * uCell / uGrid.y * uIdle;
  float settled = smoothstep(0.26, 0.55, field.z);
  vec2 inset = min(uv, 1.0 - uv) * vec2(uAspect, 1.0);
  float free = smoothstep(0.0, 0.05, min(inset.x, inset.y));
  uv += ((drift + thrown) * live + idle) * (1.0 - settled * 0.96) * free / vec2(uAspect, 1.0);

  float breathe = 0.85 + 0.25 * sin(uTime * (1.0 + aSeed.x * 2.0) + aSeed.y * 6.2832);
  float alive = mix(0.8, mix(1.5, 2.8, aSeed.x * aSeed.x), big) * (0.55 + 0.6 * sqrt(light)) * breathe;
  alive = mix(alive, 1.4 + 0.12 * sin(swing), settled);
  vSize = uCell * mix(lit, alive, live);
  vRound = live;
  vec3 photo = max(vec3(0.0), mix(vec3(light), aPhoto.rgb, mix(1.2, 1.06, settled))) * mix(1.1, 1.04, settled);
  vColor = mix(uDot, photo, live);
  gl_PointSize = vSize + 1.0 * step(0.01, live);
  gl_Position = vSize < 0.4 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(uv * 2.0 - 1.0, 0.0, 1.0);
}`;

const DOT_FRAGMENT = `
varying vec3 vColor;
varying float vRound, vSize;
void main() {
  vec2 at = (gl_PointCoord - 0.5) * (vSize + 1.0);
  float cover = mix(1.0, clamp(vSize * 0.5 + 0.5 - length(at), 0.0, 1.0), smoothstep(0.0, 0.3, vRound));
  if (cover <= 0.01) discard;
  gl_FragColor = vec4(vColor, cover);
}`;

const ditherImage = (image: HTMLImageElement, columns: number, rows: number, fit: "cover" | "contain", invert: boolean) => {
  const canvas = document.createElement("canvas");
  canvas.width = columns;
  canvas.height = rows;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  const scale = Math[fit === "cover" ? "max" : "min"](columns / image.naturalWidth, rows / image.naturalHeight);
  const width = image.naturalWidth * scale;
  const height = image.naturalHeight * scale;
  context.imageSmoothingQuality = "high";
  context.drawImage(image, (columns - width) / 2, (rows - height) / 2, width, height);
  const pixels = context.getImageData(0, 0, columns, rows).data;

  const tone = new Float32Array(columns * rows);
  for (let i = 0; i < tone.length; i++) {
    const light = (0.55 * pixels[i * 4] + 0.37 * pixels[i * 4 + 1] + 0.08 * pixels[i * 4 + 2]) / 255;
    const graded = Math.min(1, Math.max(0, (light - 0.5) * 1.15 + 0.5)) ** 1.6;
    tone[i] = (invert ? 1 - graded : graded) * (pixels[i * 4 + 3] / 255);
  }
  const lit = new Uint8Array(columns * rows);
  for (let y = 0; y < rows; y++) {
    const step = y % 2 ? -1 : 1;
    for (let n = 0; n < columns; n++) {
      const x = step > 0 ? n : columns - 1 - n;
      const i = y * columns + x;
      lit[i] = tone[i] > 0.5 ? 255 : 0;
      const error = tone[i] - lit[i] / 255;
      const ahead = x + step >= 0 && x + step < columns;
      const behind = x - step >= 0 && x - step < columns;
      if (ahead) tone[i + step] += (error * 7) / 16;
      if (y + 1 === rows) continue;
      if (behind) tone[i + columns - step] += (error * 3) / 16;
      tone[i + columns] += (error * 5) / 16;
      if (ahead) tone[i + columns + step] += error / 16;
    }
  }
  return { pixels, lit };
};

const DitherParticles = ({
  imageSrc,
  imageAlt = "",
  fit = "cover",
  dotSize = 3,
  dotColor = "var(--foreground)",
  backgroundColor = "var(--background)",
  radius = 0.24,
  wander = false,
  className,
}: DitherParticlesProps) => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "high-performance" });
    } catch {
      return;
    }
    const canvas = renderer.domElement;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    host.appendChild(canvas);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ink = resolveColor(host, dotColor);
    const paper = resolveColor(host, backgroundColor);
    const invert = ink[0] + ink[1] + ink[2] < paper[0] + paper[1] + paper[2];

    const camera = new THREE.Camera();
    const makeTarget = () => new THREE.WebGLRenderTarget(FIELD_ROWS, FIELD_ROWS, { type: THREE.HalfFloatType, depthBuffer: false });
    let read = makeTarget();
    let write = makeTarget();
    const fieldUniforms = {
      uPrev: { value: read.texture },
      uFrom: { value: new THREE.Vector2() },
      uTo: { value: new THREE.Vector2() },
      uPush: { value: new THREE.Vector2() },
      uAspect: { value: 1 },
      uRadius: { value: radius },
      uOn: { value: 0 },
      uDelta: { value: 0 },
      uTime: { value: 0 },
    };
    const fieldGeometry = new THREE.PlaneGeometry(2, 2);
    const fieldMaterial = new THREE.ShaderMaterial({ vertexShader: FIELD_VERTEX, fragmentShader: FIELD_FRAGMENT, uniforms: fieldUniforms, blending: THREE.NoBlending, depthTest: false, depthWrite: false });
    const fieldMesh = new THREE.Mesh(fieldGeometry, fieldMaterial);
    fieldMesh.frustumCulled = false;
    const fieldScene = new THREE.Scene();
    fieldScene.add(fieldMesh);

    const dotUniforms = {
      uField: { value: read.texture },
      uGrid: { value: new THREE.Vector2(1, 1) },
      uCell: { value: 4 },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uIdle: { value: calm ? 0 : 1 },
      uDot: { value: new THREE.Vector3(ink[0] / 255, ink[1] / 255, ink[2] / 255) },
    };
    const dotMaterial = new THREE.ShaderMaterial({ vertexShader: DOT_VERTEX, fragmentShader: DOT_FRAGMENT, uniforms: dotUniforms, transparent: true, depthTest: false, depthWrite: false });
    const dots = new THREE.Points(new THREE.BufferGeometry(), dotMaterial);
    dots.frustumCulled = false;
    const dotScene = new THREE.Scene();
    dotScene.add(dots);

    let image: HTMLImageElement | null = null;
    let width = 1;
    let height = 1;
    const startRatio = Math.min(window.devicePixelRatio || 1, 2);
    let ratio = startRatio;
    let frame = 0;
    let last = 0;
    let time = 0;
    let slow = 0;
    let builtFor = "";
    let idleSince = -10;
    let inside = false;
    let visible = false;
    const aim = new THREE.Vector2(0.5, 0.5);
    const spot = new THREE.Vector2(0.5, 0.5);
    const before = new THREE.Vector2(0.5, 0.5);

    const build = () => {
      if (!image) return;
      const cell = Math.ceil(Math.max(dotSize, Math.sqrt((width * height) / MAX_DOTS)) * startRatio - 0.01) / startRatio;
      const columns = Math.ceil(width / cell);
      const rows = Math.ceil(height / cell);
      const key = `${columns}x${rows}`;
      dotUniforms.uGrid.value.set(width / cell, height / cell).multiplyScalar(cell * ratio);
      dotUniforms.uCell.value = cell * ratio;
      if (key === builtFor) return;
      const result = ditherImage(image, columns, rows, fit, invert);
      if (!result) return;
      builtFor = key;
      const order: number[] = [];
      const chosen = new Uint8Array(columns * rows);
      for (let y = 0; y < rows; y += 2) {
        for (let x = 0; x < columns; x += 2) {
          const px = Math.min(columns - 1, x + (Math.random() < 0.5 ? 1 : 0));
          const py = Math.min(rows - 1, y + (Math.random() < 0.5 ? 1 : 0));
          chosen[py * columns + px] = 1;
        }
      }
      for (const size of [0, 1]) for (let i = 0; i < chosen.length; i++) if (chosen[i] === size && result.pixels[i * 4 + 3] > 40) order.push(i);

      const place = new Float32Array(order.length * 3);
      const photo = new Uint8Array(order.length * 4);
      const seed = new Uint8Array(order.length * 4);
      order.forEach((i, n) => {
        place[n * 3] = (((i % columns) + 0.5) * cell) / width;
        place[n * 3 + 1] = 1 - ((Math.floor(i / columns) + 0.5) * cell) / height;
        photo.set([result.pixels[i * 4], result.pixels[i * 4 + 1], result.pixels[i * 4 + 2], result.lit[i]], n * 4);
        seed.set([Math.random() * 255, Math.random() * 255, Math.random() * 255, chosen[i] * 255], n * 4);
      });
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(place, 3));
      geometry.setAttribute("aPhoto", new THREE.BufferAttribute(photo, 4, true));
      geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4, true));
      dots.geometry.dispose();
      dots.geometry = geometry;
    };

    const paint = () => {
      renderer.setRenderTarget(null);
      renderer.render(dotScene, camera);
    };

    const resize = () => {
      width = Math.max(1, host.clientWidth);
      height = Math.max(1, host.clientHeight);
      const aspect = width / height;
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      const columns = Math.round(FIELD_ROWS * Math.min(2.5, Math.max(0.4, aspect)));
      if (read.width !== columns) {
        read.setSize(columns, FIELD_ROWS);
        write.setSize(columns, FIELD_ROWS);
      }
      fieldUniforms.uAspect.value = aspect;
      fieldUniforms.uRadius.value = radius * Math.min(1, 0.45 + aspect * 0.4);
      dotUniforms.uAspect.value = aspect;
      build();
      paint();
    };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const raw = now - last;
      const delta = Math.min(0.04, Math.max(0.001, raw / 1000));
      last = now;
      time += delta;
      slow = raw > 24 && raw < 200 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 45 && ratio > 0.8) {
        ratio = Math.max(0.75, ratio * 0.8);
        slow = 0;
        resize();
      }
      const auto = wander && !inside && time - idleSince > 2.5;
      if (auto) aim.set(0.5 + 0.27 * Math.sin(time * 0.62) + 0.07 * Math.sin(time * 1.7), 0.52 + 0.3 * Math.sin(time * 0.87 + 1.1) + 0.06 * Math.cos(time * 1.9));
      before.copy(spot);
      spot.lerp(aim, 1 - Math.exp(-delta * (auto ? 3 : 14)));
      const aspect = width / height;
      fieldUniforms.uFrom.value.set(before.x * aspect, before.y);
      fieldUniforms.uTo.value.set(spot.x * aspect, spot.y);
      fieldUniforms.uPush.value.set(((spot.x - before.x) * aspect) / delta, (spot.y - before.y) / delta).clampLength(0, 2.2);
      fieldUniforms.uOn.value += ((auto || inside ? 1 : 0) - fieldUniforms.uOn.value) * (1 - Math.exp(-delta * 5));
      fieldUniforms.uDelta.value = delta;
      fieldUniforms.uTime.value = time;
      fieldUniforms.uPrev.value = read.texture;
      renderer.setRenderTarget(write);
      renderer.render(fieldScene, camera);
      [read, write] = [write, read];
      dotUniforms.uField.value = read.texture;
      dotUniforms.uTime.value = time;
      paint();
    };

    const play = () => {
      cancelAnimationFrame(frame);
      last = performance.now();
      if (visible && image && !calm) frame = requestAnimationFrame(draw);
    };

    const move = (event: PointerEvent) => {
      const box = host.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width;
      const y = 1 - (event.clientY - box.top) / box.height;
      const now = x >= 0 && x <= 1 && y >= 0 && y <= 1;
      if (now) aim.set(x, y);
      if (now && !inside && fieldUniforms.uOn.value < 0.05) spot.copy(aim);
      if (inside && !now) idleSince = time;
      inside = now;
    };
    const leave = () => {
      if (inside) idleSince = time;
      inside = false;
    };
    const lift = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") leave();
    };

    const loader = new Image();
    loader.crossOrigin = "anonymous";
    loader.onload = () => {
      image = loader;
      resize();
      play();
    };
    loader.src = imageSrc;

    const sizes = new ResizeObserver(resize);
    sizes.observe(host);
    const views = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    });
    views.observe(host);
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerdown", move, { passive: true });
    window.addEventListener("pointerup", lift);
    window.addEventListener("pointercancel", lift);
    document.documentElement.addEventListener("pointerleave", leave);

    return () => {
      cancelAnimationFrame(frame);
      loader.onload = null;
      sizes.disconnect();
      views.disconnect();
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerdown", move);
      window.removeEventListener("pointerup", lift);
      window.removeEventListener("pointercancel", lift);
      document.documentElement.removeEventListener("pointerleave", leave);
      dots.geometry.dispose();
      dotMaterial.dispose();
      fieldGeometry.dispose();
      fieldMaterial.dispose();
      read.dispose();
      write.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [imageSrc, fit, dotSize, dotColor, backgroundColor, radius, wander]);

  return <div ref={hostRef} role="img" aria-label={imageAlt} style={{ backgroundColor }} className={cn("relative h-full w-full touch-pan-y overflow-hidden", className)} />;
};

export default DitherParticles;
