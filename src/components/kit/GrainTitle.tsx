"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import { mountShaderStage } from "./shaderStage";

type GrainTitleProps = { titleRef: RefObject<HTMLElement | null>; text: string; canStart?: () => boolean };

const VERTEX = `
attribute vec3 seed;
uniform vec2 uView;
uniform vec3 uPointer;
uniform vec2 uWind;
uniform float uTime, uGust, uIntro, uUnit, uSize, uTop, uTall;
varying float vAlpha, vShade, vDown;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
}
void main() {
  vec2 p = position.xy;
  vDown = clamp((p.y - uTop) / uTall, 0.0, 1.0);
  float life = fract(uTime * (0.05 + 0.05 * seed.y) + seed.z);
  vec2 gap = p - uPointer.xy;
  float near = exp(-dot(gap, gap) / (52000.0 * uUnit * uUnit)) * uPointer.z * uGust;
  float stirred = min(1.0, near * 1.5) * step(0.68, seed.x);
  float gust = min(1.0, smoothstep(0.45, 0.75, noise(p * 0.005 / uUnit + vec2(-uTime * 0.08, 0.0))) * 0.8 * step(0.86, seed.x) + stirred);
  vec2 away = uWind * life * 260.0 * (0.3 + seed.y) * (1.0 + 0.25 * stirred);
  away.y += sin(p.x * 0.012 / uUnit + life * 5.0 + uTime * 0.3) * 40.0 * life;
  p += away * gust * uUnit;
  vec2 centre = vec2(uView.x * 0.5, uTop + uTall * 0.6);
  float out_ = abs(position.x - centre.x) / (uView.x * 0.5);
  float step_ = clamp((uIntro * 1.75 - out_ * 0.55 - seed.y * 0.2), 0.0, 1.0);
  float arrive = 1.0 - pow(1.0 - step_, 3.0);
  float loose = 1.0 - arrive;
  vec2 from = centre + (seed.xz - 0.5) * vec2(260.0, 200.0) * uUnit;
  float curl = (seed.y - 0.5) * 2.6 * loose;
  vec2 path = (from - p) * loose;
  p += mat2(cos(curl), sin(curl), -sin(curl), cos(curl)) * path;
  p.y += sin(position.x * 0.02 / uUnit + seed.z * 6.0 + uTime * 5.0) * 60.0 * uUnit * loose * arrive;
  float flash = 4.0 * step_ * (1.0 - step_);
  vAlpha = smoothstep(0.0, 0.12, step_) * mix(mix(0.45, 0.95, flash), (0.75 + 0.25 * stirred) * (1.0 - life) * smoothstep(0.0, 0.05, life), gust * smoothstep(0.8, 1.0, step_));
  vShade = 0.55 + 0.55 * seed.y + 0.5 * pow(seed.z, 14.0) + 0.7 * flash + 0.35 * stirred;
  gl_PointSize = uSize * (0.75 + 0.5 * seed.z) * (1.0 + 0.5 * flash + 0.3 * stirred);
  gl_Position = vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform vec3 uFrom, uTo;
varying float vAlpha, vShade, vDown;
void main() {
  float dot_ = 1.0 - smoothstep(0.32, 0.5, length(gl_PointCoord - 0.5));
  gl_FragColor = vec4(mix(uFrom, uTo, smoothstep(0.1, 1.0, vDown)) * vShade, dot_ * vAlpha);
  #include <colorspace_fragment>
}`;

const sampleTitle = (host: HTMLElement, title: HTMLElement) => {
  const canvas = document.createElement("canvas");
  canvas.width = host.clientWidth;
  canvas.height = host.clientHeight;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || !title.textContent?.trim() || !canvas.width || !canvas.height) return null;
  const size = parseFloat(getComputedStyle(title).fontSize);
  const base = host.getBoundingClientRect();
  const range = document.createRange();
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  let first = Infinity;
  let last = -Infinity;
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const text = node.textContent ?? "";
    if (!text.trim() || !node.parentElement) continue;
    const style = getComputedStyle(node.parentElement);
    context.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const metrics = context.measureText("x");
    const ascent = metrics.fontBoundingBoxAscent;
    const gap = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
    let offset = 0;
    for (const letter of text) {
      range.setStart(node, offset);
      range.setEnd(node, (offset += letter.length));
      if (!letter.trim()) continue;
      const at = range.getBoundingClientRect();
      if (!at.width && !at.height) continue;
      const baseline = at.top - base.top + (at.height - gap) / 2 + ascent;
      first = Math.min(first, baseline);
      last = Math.max(last, baseline);
      context.fillText(letter, at.left - base.left, baseline);
    }
  }
  if (!Number.isFinite(first)) return null;
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  const ink: number[] = [];
  for (let i = 3; i < data.length; i += 4) if (data[i] > 128) ink.push((i - 3) / 4);
  if (!ink.length) return null;
  const count = Math.min(150000, Math.round(ink.length * 1.2));
  const position = new Float32Array(count * 3);
  const seed = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const at = ink[Math.floor(Math.random() * ink.length)];
    position[i * 3] = (at % canvas.width) + Math.random();
    position[i * 3 + 1] = Math.floor(at / canvas.width) + Math.random();
    for (let k = 0; k < 3; k += 1) seed[i * 3 + k] = Math.random();
  }
  return { position, seed, size, top: first - size * 0.73, tall: last - first + size * 0.73, grain: Math.max(1.3, Math.sqrt(ink.length / count) * 1.4) };
};

const HIDDEN = "linear-gradient(transparent, transparent)";
const always = () => true;

const GrainTitle = ({ titleRef, text, canStart = always }: GrainTitleProps) => {
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const title = titleRef.current;
    if (!host || !title) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    title.style.maskImage = HIDDEN;
    const style = getComputedStyle(title);
    const geometry = new THREE.BufferGeometry();
    const uniforms = {
      uView: { value: new THREE.Vector2(1, 1) },
      uPointer: { value: new THREE.Vector3() },
      uWind: { value: new THREE.Vector2(1, -0.3) },
      uGust: { value: 0 },
      uTime: { value: 0 },
      uIntro: { value: 0 },
      uUnit: { value: 1 },
      uSize: { value: 2 },
      uTop: { value: 0 },
      uTall: { value: 1 },
      uFrom: { value: new THREE.Color(style.getPropertyValue("--foreground").trim() || "white") },
      uTo: { value: new THREE.Color(style.getPropertyValue("--muted-foreground").trim() || "gray") },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthTest: false, depthWrite: false });
    let dead = false;
    let grain = 2;
    let ready = false;
    let timer = 0;
    let stop: (() => void) | null = null;

    const build = () => {
      let sample: ReturnType<typeof sampleTitle> = null;
      try {
        sample = sampleTitle(host, title);
      } catch {
        sample = null;
      }
      if (!sample) return;
      geometry.setAttribute("position", new THREE.BufferAttribute(sample.position, 3));
      geometry.setAttribute("seed", new THREE.BufferAttribute(sample.seed, 3));
      geometry.setDrawRange(0, sample.position.length / 3);
      uniforms.uUnit.value = sample.size / 200;
      uniforms.uTop.value = sample.top;
      uniforms.uTall.value = sample.tall;
      grain = sample.grain;
      ready = true;
    };
    const sizes = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(build, 120);
    });

    const font = Promise.all([document.fonts.load(`${style.fontWeight} 100px ${style.fontFamily}`, text), document.fonts.ready]).catch(() => []);
    Promise.race([font, new Promise((done) => window.setTimeout(done, 2500))]).then(() => {
      if (dead) return;
      try {
        build();
        const last = { x: 0, y: 0 };
        stop = mountShaderStage(host, new THREE.Points(geometry, material), 2, ({ time, delta, width, height, ratio, pointer }) => {
          uniforms.uView.value.set(width, height);
          uniforms.uPointer.value.set(pointer.x, pointer.y, pointer.on);
          const dx = pointer.x - last.x;
          const dy = pointer.y - last.y;
          Object.assign(last, { x: pointer.x, y: pointer.y });
          const moved = Math.hypot(dx, dy);
          const speed = pointer.on > 0.05 ? Math.min(1, moved / Math.max(delta, 0.004) / 500) : 0;
          uniforms.uGust.value += (speed - uniforms.uGust.value) * (1 - Math.exp(-delta * (speed > uniforms.uGust.value ? 4 : 0.9)));
          const steer = 1 - Math.exp(-delta * (speed > 0.05 ? 2.4 * speed : 0.25));
          const wind = uniforms.uWind.value;
          wind.x += ((speed > 0.05 ? dx / moved : 1) - wind.x) * steer;
          wind.y += ((speed > 0.05 ? dy / moved : -0.3) - wind.y) * steer;
          uniforms.uTime.value = time;
          uniforms.uSize.value = grain * ratio;
          if (!ready || uniforms.uIntro.value >= 1 || (time < 12 && !canStart())) return;
          uniforms.uIntro.value = Math.min(1, uniforms.uIntro.value + delta / 1.5);
          const open = (uniforms.uIntro.value * 1.75 - 0.5) * 100;
          const mask = uniforms.uIntro.value >= 1 ? "" : `linear-gradient(90deg, transparent ${50 - open / 1.1}%, black ${50 - open / 1.1 + 14}%, black ${50 + open / 1.1 - 14}%, transparent ${50 + open / 1.1}%)`;
          title.style.maskImage = open > 15 ? mask : HIDDEN;
        });
        if (stop) sizes.observe(host);
      } finally {
        if (!stop || !ready) title.style.maskImage = "";
      }
    });

    return () => {
      dead = true;
      title.style.maskImage = "";
      window.clearTimeout(timer);
      sizes.disconnect();
      stop?.();
      geometry.dispose();
      material.dispose();
    };
  }, [titleRef, text, canStart]);

  return <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />;
};

export default GrainTitle;
