"use client";

import { useEffect, useId, useLayoutEffect, useRef, type FormEvent } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { resolveColor } from "./resolveColor";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type PromptGlowPalette = "spectrum" | "ocean" | "neon";

type PromptGlowFrameProps = {
  title?: string;
  placeholder?: string;
  inputLabel?: string;
  buttonText?: string;
  palette?: PromptGlowPalette;
  onSubmit?: (value: string) => void;
  ariaLabel?: string;
  className?: string;
};

type Glow = { setActive: (active: boolean) => void; pulse: () => void };

const VERTEX = `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = `
precision highp float;

uniform sampler2D uDitherTexture;
uniform vec2 uDitherTexel;
uniform vec2 uDitherShift;
uniform vec2 uViewport;
uniform vec2 uGradientScale;
uniform vec2 uRippleOrigin;
uniform float uInset;
uniform float uTime;
uniform float uIntensity;
uniform float uRipple;
uniform vec3 uBase;
uniform vec3 uTint0;
uniform vec3 uTint1;
uniform vec3 uTint2;
uniform vec3 uTint3;
varying vec2 vUv;

vec3 sampleDither(vec2 coord) {
  return texture2D(uDitherTexture, coord * uDitherTexel + uDitherShift).rgb;
}

float boxDistance(vec2 point, vec2 halfSize) {
  vec2 edge = abs(point) - halfSize;
  return length(max(edge, 0.0)) + min(max(edge.x, edge.y), 0.0);
}

float remap01(float edgeA, float edgeB, float value) {
  return clamp((value - edgeA) / (edgeB - edgeA), 0.0, 1.0);
}

void main() {
  vec3 dither = sampleDither(gl_FragCoord.xy);
  vec2 screenAspect = vec2(uViewport.x / uViewport.y, 1.0);

  vec2 gradientUv = (vUv - 0.5) * uGradientScale * 2.0;
  float spin = uTime * -4.9;
  float spinSin = sin(spin);
  float spinCos = cos(spin);
  gradientUv = mat2(spinCos, -spinSin, spinSin, spinCos) * gradientUv;
  gradientUv = clamp(gradientUv * 0.5 + 0.5, vec2(0.0), vec2(1.0));

  vec3 topRow = mix(uTint0, uTint1, gradientUv.x);
  vec3 bottomRow = mix(uTint3, uTint2, gradientUv.x);
  vec3 gradient = mix(bottomRow, topRow, gradientUv.y);
  gradient = 2.0 * gradient * gradient * gradient;

  vec2 rippleVector = (vUv - uRippleOrigin) * screenAspect;
  float rippleDistance = length(rippleVector);
  float screenRadius = length(screenAspect);
  float rippleWidth = 0.5 * screenRadius;
  float ripplePhase = uRipple * 2.0 * screenRadius - rippleDistance;
  float rippleRise = smoothstep(0.0, rippleWidth, ripplePhase);
  float rippleFall = smoothstep(screenRadius, rippleWidth, ripplePhase);
  float ripple = rippleRise * rippleFall * uIntensity;
  vec2 rippleDirection = rippleDistance > 0.00001 ? rippleVector / rippleDistance : vec2(0.0);

  vec2 frameUv = (vUv - 0.5) * uViewport + rippleDirection * ripple * 0.01 * uViewport.x;

  float ring = boxDistance(frameUv, uViewport * 0.5 - uInset * 2.0) - uInset;
  ring = remap01(0.0, uInset * 2.5, ring);
  ring = pow(ring, 3.0);

  float halo = boxDistance(frameUv, uViewport * 0.5 - uInset * 3.0) - uInset * 1.5;
  halo = remap01(0.0, uInset * 5.5, halo);
  halo = pow(halo, 5.0);

  vec3 color = uBase;
  float glow = (0.001 + ring + halo * 0.5) * 5.0;
  color += uIntensity * gradient * glow;
  color += ripple * (ring * 0.25 + halo * 0.25 + gradient * 0.05);
  color = min(color, vec3(1.0));

  gl_FragColor = vec4(pow(color, vec3(1.0 / 2.2)) + dither * 0.004, 1.0);
}`;

const oklchToLinearSrgb = (lightness: number, chroma: number, hue: number) => {
  const hueRadians = (hue * Math.PI) / 180;
  const convert = (candidateChroma: number) => {
    const a = candidateChroma * Math.cos(hueRadians);
    const b = candidateChroma * Math.sin(hueRadians);
    const l = lightness + 0.3963377774 * a + 0.2158037573 * b;
    const m = lightness - 0.1055613458 * a - 0.0638541728 * b;
    const s = lightness - 0.0894841775 * a - 1.291485548 * b;
    const l3 = l * l * l;
    const m3 = m * m * m;
    const s3 = s * s * s;
    return [
      4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3,
      -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3,
      -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3,
    ];
  };
  let fittedChroma = chroma;
  let color = convert(fittedChroma);
  for (let attempt = 0; attempt < 32 && color.some((channel) => channel < 0 || channel > 1); attempt += 1) {
    fittedChroma *= 0.94;
    color = convert(fittedChroma);
  }
  return color.map((channel) => Math.min(1, Math.max(0, channel)));
};

const PALETTES: Record<PromptGlowPalette, number[][]> = {
  spectrum: [
    [1, 0.334, 1],
    [0.35, 0.2, 1],
    [0.1, 1, 0.45],
    [0.0905, 1, 1],
  ],
  ocean: [oklchToLinearSrgb(0.85, 0.14, 165), oklchToLinearSrgb(0.88, 0.15, 185), oklchToLinearSrgb(0.72, 0.15, 235), oklchToLinearSrgb(0.78, 0.14, 210)],
  neon: [oklchToLinearSrgb(0.8, 0.2, 335), oklchToLinearSrgb(0.75, 0.17, 300), oklchToLinearSrgb(0.85, 0.14, 195), oklchToLinearSrgb(0.7, 0.15, 255)],
};

const buildDither = () => {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < data.length; i++) data[i] = i % 4 === 3 ? 255 : Math.floor(Math.random() * 256);
  const texture = new THREE.DataTexture(data, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.minFilter = texture.magFilter = THREE.NearestFilter;
  texture.needsUpdate = true;
  return texture;
};

const PromptGlowFrame = ({
  title = "What should we make today?",
  placeholder = "Describe your idea",
  inputLabel = "Your prompt",
  buttonText = "Send",
  palette = "neon",
  onSubmit,
  ariaLabel,
  className,
}: PromptGlowFrameProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const originRef = useRef<HTMLInputElement>(null);
  const glowRef = useRef<Glow | null>(null);
  const tintsRef = useRef<THREE.Vector3[]>([]);
  const inputId = useId();

  useLayoutEffect(() => {
    const root = rootRef.current;
    const host = hostRef.current;
    if (!root || !host) return;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
    } catch {
      return;
    }
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";
    host.appendChild(renderer.domElement);

    const [br, bg, bb] = resolveColor(root, "var(--background)");
    const dither = buildDither();
    const uniforms = {
      uDitherTexture: { value: dither },
      uDitherTexel: { value: new THREE.Vector2(1 / 128, 1 / 128) },
      uDitherShift: { value: new THREE.Vector2() },
      uViewport: { value: new THREE.Vector2(1, 1) },
      uGradientScale: { value: new THREE.Vector2(1, 1) },
      uRippleOrigin: { value: new THREE.Vector2(0.5, 0.5) },
      uInset: { value: 0 },
      uTime: { value: 0 },
      uIntensity: { value: 0 },
      uRipple: { value: 1 },
      uBase: { value: new THREE.Vector3((br / 255) ** 2.2, (bg / 255) ** 2.2, (bb / 255) ** 2.2) },
      uTint0: { value: new THREE.Vector3() },
      uTint1: { value: new THREE.Vector3() },
      uTint2: { value: new THREE.Vector3() },
      uTint3: { value: new THREE.Vector3() },
    };
    tintsRef.current = [uniforms.uTint0.value, uniforms.uTint1.value, uniforms.uTint2.value, uniforms.uTint3.value];
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const scene = new THREE.Scene();
    const tri = new THREE.Mesh(geometry, material);
    tri.frustumCulled = false;
    scene.add(tri);
    const camera = new THREE.Camera();

    let targetIntensity = 0;
    let intensity = 0;
    let ripple = 1;
    let elapsed = 0;
    let previousTime = 0;
    let frameId = 0;

    const resize = () => {
      const width = Math.max(1, root.clientWidth);
      const height = Math.max(1, root.clientHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (renderer.getPixelRatio() !== dpr) renderer.setPixelRatio(dpr);
      const size = renderer.getSize(new THREE.Vector2());
      if (size.x !== width || size.y !== height) renderer.setSize(width, height, false);
      const origin = originRef.current;
      if (origin) {
        const rootRect = root.getBoundingClientRect();
        const originRect = origin.getBoundingClientRect();
        uniforms.uRippleOrigin.value.set(
          (originRect.left + originRect.width * 0.5 - rootRect.left) / rootRect.width,
          1 - (originRect.top + originRect.height * 0.5 - rootRect.top) / rootRect.height,
        );
      }
    };

    const draw = (now = performance.now()) => {
      frameId = 0;
      resize();
      const delta = previousTime ? Math.min((now - previousTime) / 1000, 0.1) : 0;
      previousTime = now;
      if (reducedMotion.matches) {
        intensity = targetIntensity;
        ripple = 1;
        elapsed = 0;
      } else {
        elapsed += delta;
        const duration = targetIntensity > intensity ? 0.25 : 0.175;
        const direction = Math.sign(targetIntensity - intensity);
        intensity += direction * Math.min(Math.abs(targetIntensity - intensity), delta / duration);
        ripple = Math.min(1, ripple + delta * 0.52);
      }
      const easedIntensity = 1 - Math.cos(intensity * Math.PI * 0.5);
      const canvas = renderer.domElement;
      const width = canvas.width;
      const height = canvas.height;
      const inset = Math.min(50 * Math.min(window.devicePixelRatio || 1, 2), Math.min(width, height) * 0.08);
      const gradientScale = (Math.min(height / width, 1) / Math.hypot(width, height)) * Math.max(width, height);
      uniforms.uViewport.value.set(width, height);
      uniforms.uGradientScale.value.set((width / height) * gradientScale, gradientScale);
      uniforms.uDitherShift.value.set(Math.random(), Math.random());
      uniforms.uInset.value = inset;
      uniforms.uTime.value = elapsed;
      uniforms.uIntensity.value = easedIntensity;
      uniforms.uRipple.value = ripple;
      renderer.render(scene, camera);
      if (!reducedMotion.matches && (targetIntensity > 0 || intensity > 0 || ripple < 1)) frameId = requestAnimationFrame(draw);
    };

    const requestDraw = () => {
      if (frameId) return;
      previousTime = 0;
      frameId = requestAnimationFrame(draw);
    };

    glowRef.current = {
      setActive: (active) => {
        targetIntensity = active ? 1 : 0;
        if (active) ripple = 0;
        root.dataset.state = active ? "on" : "off";
        requestDraw();
      },
      pulse: () => {
        ripple = 0;
        requestDraw();
      },
    };

    reducedMotion.addEventListener("change", requestDraw);
    const resizer = new ResizeObserver(requestDraw);
    resizer.observe(root);
    draw();

    return () => {
      glowRef.current = null;
      cancelAnimationFrame(frameId);
      reducedMotion.removeEventListener("change", requestDraw);
      resizer.disconnect();
      geometry.dispose();
      material.dispose();
      dither.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, []);

  useEffect(() => {
    const tints = PALETTES[palette] ?? PALETTES.neon;
    tintsRef.current.forEach((tint, index) => tint.fromArray(tints[index]));
  }, [palette]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    glowRef.current?.pulse();
    onSubmit?.(originRef.current?.value ?? "");
  };

  return (
    <section ref={rootRef} aria-label={ariaLabel} data-state="off" className={cn("relative isolate overflow-hidden bg-background text-foreground", className)}>
      <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 select-none" />
      <div className="relative z-10 flex h-full w-full flex-col items-center justify-center gap-6 px-6 text-center">
        <h2 className="max-w-[14em] text-[clamp(1.875rem,3.6vw,3rem)] leading-[1.05] text-balance">{title}</h2>
        <form onSubmit={submit} className="flex w-full max-w-[34rem] items-center gap-2 rounded-full border border-foreground/15 bg-foreground/5 p-1.5 pl-5 backdrop-blur-sm transition-colors focus-within:border-foreground/30">
          <label htmlFor={inputId} className="sr-only">
            {inputLabel}
          </label>
          <input
            ref={originRef}
            id={inputId}
            type="text"
            autoComplete="off"
            placeholder={placeholder}
            onFocus={() => glowRef.current?.setActive(true)}
            onBlur={() => glowRef.current?.setActive(false)}
            className="h-10 min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-foreground/45"
          />
          <button type="submit" className="h-10 shrink-0 cursor-pointer rounded-full bg-foreground px-5 text-sm text-background transition-opacity hover:opacity-85">
            {buttonText}
          </button>
        </form>
      </div>
    </section>
  );
};

export default PromptGlowFrame;
