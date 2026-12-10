"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { mountShaderStage } from "@/components/kit/shaderStage";
import landMask from "./geo/landMask.json";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type HeroLink = { text: string; href: string };

type DotfieldGradientHeroProps = {
  titleLines: string[];
  primaryButton: HeroLink;
  secondaryButton: HeroLink;
  className?: string;
  ariaLabel?: string;
};

const NOISE = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.95' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='200' height='200' filter='url(%23g)'/%3E%3C/svg%3E")`;

const EASE = "cubic-bezier(0.16, 1, 0.3, 1)";

const PASS_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FIELD_FRAGMENT = `
varying vec2 vUv;
uniform sampler2D uPrev;
uniform sampler2D uLand;
uniform vec2 uSize;
uniform vec3 uGlobe;
uniform vec2 uPointer;
uniform float uActive;
uniform float uTime;
uniform float uYaw;
uniform float uTilt;
uniform float uMix;
const float PI = 3.14159265;

float globe(vec2 px) {
  vec2 q = (px - uGlobe.xy) / uGlobe.z;
  q.y = -q.y;
  float r2 = dot(q, q);
  if (r2 >= 1.0) return 0.0;
  float z = sqrt(1.0 - r2);
  float y = q.y * cos(uTilt) + z * sin(uTilt);
  float d = z * cos(uTilt) - q.y * sin(uTilt);
  float lng = atan(q.x, d) + uYaw;
  float lat = asin(clamp(y, -1.0, 1.0));
  float land = texture2D(uLand, vec2(fract(lng / (2.0 * PI) + 0.5), 0.5 - lat / PI)).r;
  float limb = smoothstep(1.0, 0.82, r2);
  return max(land * (0.5 + 0.5 * z), 0.17 * sqrt(z)) * limb;
}

float bloom(vec2 uv) {
  float aspect = uSize.x / uSize.y;
  vec2 off = uv - uPointer;
  off.x *= aspect;
  float t = uTime * 0.9;
  float wobble = sin(uv.x * 34.0 - t * 1.6 + sin(uv.y * 15.0 + t) * 2.0) * 0.45
    + sin(uv.y * 29.0 + t * 1.3 + sin(uv.x * 19.0 - t * 0.8) * 1.7) * 0.35
    + sin((uv.x - uv.y) * 22.0 - t * 1.8) * 0.2;
  float radius = 0.1 * (1.0 + wobble * 0.42);
  float soft = 0.12 * (0.9 + (wobble * 0.5 + 0.5) * 0.8);
  float dist = length(off);
  float core = 1.0 - smoothstep(radius, radius + soft, dist);
  float angle = atan(off.y, off.x);
  float frays = sin(angle * 5.0 - t * 1.4) * 0.08 + sin(off.x * 27.0 + off.y * 21.0 - t * 2.0) * 0.06 + sin(off.y * 31.0 - t * 1.5) * 0.05;
  return clamp(core + frays, 0.0, 1.0);
}

void main() {
  vec2 px = vec2(vUv.x * uSize.x, (1.0 - vUv.y) * uSize.y);
  float luma = pow(clamp(globe(px), 0.0, 1.0), 1.1);
  float lit = smoothstep(0.092, 0.228, luma);
  float target = max(lit, bloom(vUv) * uActive);
  float prev = texture2D(uPrev, vUv).r;
  float next = mix(prev, target, uMix);
  gl_FragColor = vec4(next, next, next, 1.0);
}`;

const DOT_VERTEX = `
uniform sampler2D uField;
uniform float uMin;
uniform float uMax;
varying float vStrength;
void main() {
  float strength = texture2D(uField, uv).r;
  vStrength = strength;
  gl_PointSize = mix(uMin, uMax, strength);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const DOT_FRAGMENT = `
varying float vStrength;
void main() {
  float edge = smoothstep(0.5, 0.28, length(gl_PointCoord - 0.5));
  float alpha = edge * 0.92 * vStrength;
  if (alpha < 0.003) discard;
  gl_FragColor = vec4(1.0, 1.0, 1.0, alpha);
}`;

const buildLand = () => {
  const columns = landMask[0].length * 4;
  const data = new Uint8Array(columns * landMask.length);
  landMask.forEach((row, y) => {
    for (let x = 0; x < columns; x++) {
      if (parseInt(row[x >> 2], 16) & (8 >> (x & 3))) data[y * columns + x] = 255;
    }
  });
  const texture = new THREE.DataTexture(data, columns, landMask.length, THREE.RedFormat, THREE.UnsignedByteType);
  texture.wrapS = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  return texture;
};

const buildGrid = (cols: number, rows: number) => {
  const position = new Float32Array(cols * rows * 3);
  const uv = new Float32Array(cols * rows * 2);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const i = y * cols + x;
      const u = (x + 0.5) / cols;
      const v = (y + 0.5) / rows;
      position.set([u * 2 - 1, 1 - v * 2, 0], i * 3);
      uv.set([u, 1 - v], i * 2);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geometry;
};

const DotfieldGradientHero = ({ titleLines, primaryButton, secondaryButton, className, ariaLabel = "Hero" }: DotfieldGradientHeroProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const fieldRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animations = Array.from(section.querySelectorAll<HTMLElement>("[data-reveal]")).map((el) =>
      el.animate(
        [
          { opacity: 0, filter: "blur(8px)", transform: "translate3d(0, 18px, 0) scale(0.985)" },
          { opacity: 1, filter: "blur(0px)", transform: "translate3d(0, 0, 0) scale(1)" },
        ],
        { duration: 860, easing: EASE, delay: Number(el.dataset.reveal), fill: "both" },
      ),
    );
    animations.forEach((animation) => animation.pause());
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        io.disconnect();
        animations.forEach((animation) => animation.play());
      },
      { threshold: 0.3 },
    );
    io.observe(section);
    return () => {
      io.disconnect();
      animations.forEach((animation) => animation.cancel());
    };
  }, []);

  useEffect(() => {
    const host = fieldRef.current;
    if (!host) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const land = buildLand();
    const targetOptions = { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false };
    let read = new THREE.WebGLRenderTarget(1, 1, targetOptions);
    let write = new THREE.WebGLRenderTarget(1, 1, targetOptions);
    const fieldUniforms = {
      uPrev: { value: read.texture },
      uLand: { value: land },
      uSize: { value: new THREE.Vector2(1, 1) },
      uGlobe: { value: new THREE.Vector3() },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uActive: { value: 0 },
      uTime: { value: 0 },
      uYaw: { value: 0 },
      uTilt: { value: 0.32 },
      uMix: { value: 0.085 },
    };
    const fieldMaterial = new THREE.ShaderMaterial({ vertexShader: PASS_VERTEX, fragmentShader: FIELD_FRAGMENT, uniforms: fieldUniforms, depthTest: false, depthWrite: false });
    const fieldPlane = new THREE.PlaneGeometry(2, 2);
    const fieldMesh = new THREE.Mesh(fieldPlane, fieldMaterial);
    fieldMesh.frustumCulled = false;
    const fieldScene = new THREE.Scene();
    fieldScene.add(fieldMesh);
    const fieldCamera = new THREE.Camera();

    const dotUniforms = { uField: { value: write.texture }, uMin: { value: 0.4 }, uMax: { value: 2.9 } };
    const dotMaterial = new THREE.ShaderMaterial({ vertexShader: DOT_VERTEX, fragmentShader: DOT_FRAGMENT, uniforms: dotUniforms, transparent: true, depthTest: false, depthWrite: false });
    const dots = new THREE.Points(new THREE.BufferGeometry(), dotMaterial);
    let cols = 0;
    let rows = 0;

    dots.onBeforeRender = (renderer) => {
      const previous = renderer.getRenderTarget();
      fieldUniforms.uPrev.value = read.texture;
      renderer.setRenderTarget(write);
      renderer.render(fieldScene, fieldCamera);
      renderer.setRenderTarget(previous);
      dotUniforms.uField.value = write.texture;
      [read, write] = [write, read];
    };

    const stop = mountShaderStage(host, dots, window.innerWidth < 880 ? 1 : 1.5, ({ time, delta, width, height, ratio, pointer }) => {
      const reach = THREE.MathUtils.clamp(width / 1440, 0, 1);
      const nextCols = Math.max(28, Math.round(274 * THREE.MathUtils.lerp(0.28, 1, reach ** 1.55)));
      const nextRows = Math.max(1, Math.round(nextCols / (width / Math.max(1, height))));
      if (nextCols !== cols || nextRows !== rows) {
        cols = nextCols;
        rows = nextRows;
        dots.geometry.dispose();
        dots.geometry = buildGrid(cols, rows);
        read.setSize(cols, rows);
        write.setSize(cols, rows);
      }
      const dotScale = THREE.MathUtils.lerp(0.82, 1, reach ** 1.15);
      dotUniforms.uMin.value = 0.4 * dotScale * ratio;
      dotUniforms.uMax.value = 2.88 * dotScale * ratio;
      const radius = Math.max(width * 0.29, height * 0.4);
      const drift = calm ? 0 : Math.sin(time * 0.12) * width * 0.012;
      fieldUniforms.uSize.value.set(width, height);
      fieldUniforms.uGlobe.value.set(width * 0.5 + drift, height * 0.55 + radius, radius);
      fieldUniforms.uYaw.value = calm ? 0.4 : 0.4 + time * 0.05;
      fieldUniforms.uTime.value = time;
      fieldUniforms.uPointer.value.set(pointer.x / width, 1 - pointer.y / height);
      fieldUniforms.uActive.value = calm ? 0 : pointer.on;
      fieldUniforms.uMix.value = calm ? 1 : 1 - Math.pow(1 - 0.085, delta * 60);
    });

    return () => {
      stop?.();
      dots.geometry.dispose();
      dotMaterial.dispose();
      fieldMaterial.dispose();
      fieldPlane.dispose();
      read.dispose();
      write.dispose();
      land.dispose();
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label={ariaLabel}
      className={cn(
        "relative isolate flex min-h-svh w-full flex-col overflow-hidden bg-[linear-gradient(180deg,var(--background)_0%,color-mix(in_srgb,var(--primary)_25%,var(--background))_40%,color-mix(in_srgb,var(--primary)_45%,var(--background))_75%,color-mix(in_srgb,var(--primary)_60%,var(--background))_100%)] text-white",
        className,
      )}
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-[0.035] mix-blend-soft-light" style={{ backgroundImage: NOISE, backgroundSize: "200px 200px" }} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_right,rgba(255,255,255,0.05)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.05)_1px,transparent_1px)] bg-[size:max(72px,5.7vw)_max(72px,5.7vw)] bg-center [mask-image:linear-gradient(to_bottom,transparent_8%,black_35%,black_70%,transparent)]" />
      <div ref={fieldRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
      <div className="relative z-[1] mx-auto flex w-full max-w-[46rem] flex-col items-center px-5 pt-[clamp(8rem,21svh,12rem)] text-center">
        <h1
          data-reveal="500"
          className="text-[clamp(2.5rem,5vw,5rem)] font-medium! leading-[1.08]! tracking-[-0.025em]! text-balance"
        >
          {titleLines.join(" ")}
        </h1>
        <div className="mt-8 flex w-full flex-col items-stretch gap-3 min-[480px]:w-auto min-[480px]:flex-row min-[480px]:items-center">
          <a
            data-reveal="610"
            href={primaryButton.href}
            className="rounded-full bg-white px-4 py-2.5 text-center text-[15px] font-medium text-background transition-colors duration-200 hover:bg-white/85"
          >
            {primaryButton.text}
          </a>
          <a
            data-reveal="665"
            href={secondaryButton.href}
            className="flex items-center justify-center gap-1 rounded-full bg-white/[0.16] py-2.5 pl-4 pr-3 text-[15px] font-medium text-white backdrop-blur-sm transition-colors duration-200 hover:bg-white/[0.24]"
          >
            {secondaryButton.text}
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4">
              <path d="M10 8l4 4-4 4" />
            </svg>
          </a>
        </div>
      </div>
    </section>
  );
};

export default DotfieldGradientHero;
