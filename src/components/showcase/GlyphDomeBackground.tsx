"use client";

import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { mountShaderStage } from "@/components/kit/shaderStage";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type GlyphDomeBackgroundProps = {
  children?: ReactNode;
  characters?: string;
  cellSize?: number;
  colors?: [string, string, string, string, string];
  className?: string;
  ariaLabel?: string;
};

const PASS_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const SMEAR_FRAGMENT = `
varying vec2 vUv;
uniform sampler2D uPrev;
uniform vec2 uTexel;
uniform vec2 uPointer;
uniform vec2 uVelocity;
uniform float uAspect;
uniform float uRadius;
uniform float uDecay;
void main() {
  vec2 back = texture2D(uPrev, vUv).xy;
  vec2 from = vUv - back * 0.04;
  vec2 prev = texture2D(uPrev, from).xy * 0.6
    + (texture2D(uPrev, from + vec2(uTexel.x, 0.0)).xy + texture2D(uPrev, from - vec2(uTexel.x, 0.0)).xy
    + texture2D(uPrev, from + vec2(0.0, uTexel.y)).xy + texture2D(uPrev, from - vec2(0.0, uTexel.y)).xy) * 0.1;
  vec2 d = vUv - uPointer;
  d.x *= uAspect;
  float fall = exp(-dot(d, d) / (uRadius * uRadius));
  gl_FragColor = vec4(prev * uDecay + uVelocity * fall, 0.0, 1.0);
}`;

const DOME_FRAGMENT = `
varying vec2 vUv;
uniform sampler2D uSmear;
uniform sampler2D uAtlas;
uniform vec2 uSize;
uniform float uCell;
uniform float uCount;
uniform float uTime;
uniform float uFlicker;
uniform float uGaps;
uniform float uGrain;
uniform float uRise;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec3 uC4;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float reach(vec2 uv) {
  float t = uTime;
  vec2 c = vec2(0.5 + sin(t * 0.17) * 0.025, -0.02 + sin(t * 0.23) * 0.015);
  vec2 q = (uv - c) / vec2(0.54, uRise);
  float a = atan(q.y, q.x);
  float breathe = 1.0 + sin(t * 0.45) * 0.035 + sin(a * 3.0 + t * 0.6) * 0.025 + sin(a * 7.0 - t * 0.9 + uv.x * 4.0) * 0.012;
  return length(q) / breathe;
}

vec3 ramp(float d, vec2 uv) {
  vec3 col = vec3(0.0);
  col = mix(col, uC0, smoothstep(0.86, 1.06, d));
  col = mix(col, uC1, smoothstep(1.02, 1.36, d));
  col = mix(col, uC2, smoothstep(1.3, 1.66, d));
  col = mix(col, uC3, smoothstep(1.6, 1.95, d));
  float side = smoothstep(0.18, 0.5, abs(uv.x - 0.5)) * smoothstep(1.35, 1.85, d);
  col = mix(col, uC4, side);
  return col;
}

void main() {
  vec2 px = vUv * uSize;
  vec2 shift = texture2D(uSmear, vUv).xy;
  float dPixel = reach(vUv - shift);
  vec3 glow = ramp(dPixel, vUv - shift);

  vec2 cellSize = vec2(uCell, uCell * 1.62);
  vec2 cell = floor(px / cellSize);
  vec2 local = fract(px / cellSize);
  vec2 centre = (cell + 0.5) * cellSize / uSize;
  float dCell = reach(centre - texture2D(uSmear, centre).xy);
  float level = clamp((dCell - 0.88) / 1.12, 0.0, 1.0);
  float seed = hash(cell);
  float roll = floor(uTime * uFlicker + seed * 7.0);
  float r1 = hash(cell + roll * vec2(17.13, 3.71));
  float r2 = hash(cell.yx + roll * vec2(5.17, 11.3));
  float index = clamp(floor(level * (uCount - 1.0) + (r1 - 0.5) * 2.6 + 0.5), 0.0, uCount - 1.0);
  float shown = step(uGaps, r2) * step(0.5, index);
  float mask = texture2D(uAtlas, vec2((index + local.x) / uCount, local.y)).r * shown;
  vec3 tint = ramp(dCell, centre);
  vec3 glyph = tint * 0.75 + vec3(0.16) * smoothstep(0.9, 1.4, dCell);

  vec3 col = glow * 0.86 + glyph * mask;
  col += (hash(px + fract(uTime) * 91.7) - 0.5) * uGrain;
  col = clamp(col, 0.0, 1.0);
  float alpha = max(max(col.r, col.g), col.b);
  gl_FragColor = vec4(col, alpha);
}`;

const buildAtlas = (characters: string) => {
  const w = 64;
  const h = 104;
  const canvas = document.createElement("canvas");
  canvas.width = w * characters.length;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#fff";
  ctx.font = `500 ${Math.round(w * 1.25)}px ui-monospace, "SF Mono", Menlo, Consolas, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  [...characters].forEach((char, i) => ctx.fillText(char, i * w + w / 2, h / 2 + 4));
  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
};

const GlyphDomeBackground = ({
  children,
  characters = " =+xX80S#@",
  cellSize = 16,
  colors = ["#2a0752", "#9a1ee6", "#c99cf2", "#eeeaf0", "#e1244f"],
  className,
  ariaLabel = "Glyph dome background",
}: GlyphDomeBackgroundProps) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const palette = colors.join(",");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.innerWidth < 880;
    const atlas = buildAtlas(characters);
    const targetOptions = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    let read = new THREE.WebGLRenderTarget(1, 1, targetOptions);
    let write = new THREE.WebGLRenderTarget(1, 1, targetOptions);

    const smearUniforms = {
      uPrev: { value: read.texture },
      uTexel: { value: new THREE.Vector2(1, 1) },
      uPointer: { value: new THREE.Vector2(-1, -1) },
      uVelocity: { value: new THREE.Vector2() },
      uAspect: { value: 1 },
      uRadius: { value: 0.1 },
      uDecay: { value: 0.97 },
    };
    const smearMaterial = new THREE.ShaderMaterial({ vertexShader: PASS_VERTEX, fragmentShader: SMEAR_FRAGMENT, uniforms: smearUniforms, depthTest: false, depthWrite: false });
    const plane = new THREE.PlaneGeometry(2, 2);
    const smearScene = new THREE.Scene();
    smearScene.add(new THREE.Mesh(plane, smearMaterial));
    const smearCamera = new THREE.Camera();

    const [c0, c1, c2, c3, c4] = palette.split(",").map((hex) => new THREE.Color(hex).convertLinearToSRGB());
    const domeUniforms = {
      uSmear: { value: write.texture },
      uAtlas: { value: atlas },
      uSize: { value: new THREE.Vector2(1, 1) },
      uCell: { value: small ? Math.max(10, cellSize * 0.75) : cellSize },
      uCount: { value: characters.length },
      uTime: { value: 0 },
      uFlicker: { value: calm ? 0 : 1.5 },
      uGaps: { value: 0.22 },
      uGrain: { value: 0.03 },
      uRise: { value: 0.46 },
      uC0: { value: c0 },
      uC1: { value: c1 },
      uC2: { value: c2 },
      uC3: { value: c3 },
      uC4: { value: c4 },
    };
    const domeMaterial = new THREE.ShaderMaterial({ vertexShader: PASS_VERTEX, fragmentShader: DOME_FRAGMENT, uniforms: domeUniforms, transparent: true, depthTest: false, depthWrite: false });
    const dome = new THREE.Mesh(plane, domeMaterial);
    let smearW = 0;
    let smearH = 0;
    const last = new THREE.Vector2(-1, -1);

    dome.onBeforeRender = (renderer) => {
      const previous = renderer.getRenderTarget();
      smearUniforms.uPrev.value = read.texture;
      renderer.setRenderTarget(write);
      renderer.render(smearScene, smearCamera);
      renderer.setRenderTarget(previous);
      domeUniforms.uSmear.value = write.texture;
      [read, write] = [write, read];
    };

    const stop = mountShaderStage(host, dome, small ? 1.5 : 2, ({ time, delta, width, height, pointer }) => {
      const nextW = Math.max(32, Math.round(width / 6));
      const nextH = Math.max(32, Math.round(height / 6));
      if (nextW !== smearW || nextH !== smearH) {
        smearW = nextW;
        smearH = nextH;
        read.setSize(smearW, smearH);
        write.setSize(smearW, smearH);
        smearUniforms.uTexel.value.set(1 / smearW, 1 / smearH);
      }
      const u = pointer.x / width;
      const v = 1 - pointer.y / height;
      const moving = !calm && pointer.on > 0.05 && last.x >= 0;
      smearUniforms.uVelocity.value.set(moving ? (u - last.x) * 0.9 * pointer.on : 0, moving ? (v - last.y) * 0.9 * pointer.on : 0);
      smearUniforms.uPointer.value.set(u, v);
      last.set(u, v);
      smearUniforms.uAspect.value = width / Math.max(1, height);
      smearUniforms.uDecay.value = Math.pow(0.975, delta * 60);
      domeUniforms.uSize.value.set(width, height);
      domeUniforms.uRise.value = 0.46 * Math.min(1, width / Math.max(1, height) / 1.6) ** 0.35;
      domeUniforms.uTime.value = calm ? 0 : time;
    });

    return () => {
      stop?.();
      plane.dispose();
      smearMaterial.dispose();
      domeMaterial.dispose();
      read.dispose();
      write.dispose();
      atlas.dispose();
    };
  }, [characters, cellSize, palette]);

  return (
    <section aria-label={ariaLabel} className={cn("relative isolate h-svh w-full overflow-hidden bg-background text-foreground", className)}>
      <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
      {children ? <div className="pointer-events-none relative z-10 h-full w-full">{children}</div> : null}
    </section>
  );
};

export default GlyphDomeBackground;
