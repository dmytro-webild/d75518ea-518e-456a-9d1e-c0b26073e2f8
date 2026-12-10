"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { frameBudget } from "@/components/kit/frameBudget";
import { resolveColor } from "@/components/showcase/resolveColor";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type PredictiveArcBackgroundProps = {
  className?: string;
  pixelSize?: number;
  speed?: number;
};

const VERTEX = `
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform vec2 uSize;
uniform float uRatio;
uniform float uCell;
uniform float uTime;
uniform sampler2D uTrail;
uniform vec3 uColor;

float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uSize.y * uRatio - gl_FragCoord.y) / uRatio;
  vec2 grid = vec2(p.x - uSize.x * 0.5, p.y) / uCell;
  vec2 cell = floor(grid);
  vec2 spot = (cell + 0.5) * uCell;
  float x = spot.x / max(uSize.x * 0.5, uSize.y * 0.27);
  float y = spot.y / uSize.y;

  float arc = 0.27 + 0.34 * min(1.0, uSize.x / uSize.y * 1.3) * x * x;

  float wave = sin(x * 6.2 -uTime * 0.6 + 0.7 * sin(x * 2.1 + uTime * 0.37));
  float lobe = wave * wave;
  float heat = (0.12 + 0.88 * lobe * lobe) * (0.78 + 0.52 * sin(x * 3.3 + uTime * 0.9));

  float d = (arc - y) / (1.0 + 0.5 * x * x);
  float open = 0.016 + 0.07 * sqrt(abs(wave)) * (1.0 - 0.6 * x * x);
  float reach = d * wave > 0.0 ? open : mix(open, 0.024, smoothstep(0.0, 0.6, abs(wave)));
  float core = exp(-d * d / (reach * reach)) * heat;
  float halo = exp(-abs(d) / 0.07) * (0.3 + 0.34 * heat);
  float light = halo + core * 0.8;
  light *= 0.94 + 0.12 * sin(uTime * 1.6 + hash(cell) * 6.283);

  float trail = texture2D(uTrail, vec2(spot.x / uSize.x + 0.5, y)).r;
  float drift = sin(spot.x * 0.021 + uTime * 0.5) * sin(spot.y * 0.026 - uTime * 0.4) + 0.5 * sin((spot.x + spot.y) * 0.047);
  float shown = smoothstep(0.0, 0.45, trail * (1.0 + 0.3 * drift) - 0.06 - hash(cell + 17.0) * 0.36);
  light = max(light, shown * (0.1 + 0.5 * trail) * (0.8 + 0.2 * hash(cell + 41.0)));

  vec2 edge = abs(fract(grid) - 0.5) * uCell;
  float side = uCell * mix(0.3, 0.44, clamp(light, 0.0, 1.0));
  float square = smoothstep(0.5, -0.5, (max(edge.x, edge.y) - side) * uRatio);

  vec3 color = mix(uColor, vec3(1.0), smoothstep(0.8, 1.9, light) * 0.9);
  float alpha = clamp(light, 0.0, 1.0) * smoothstep(0.015, 0.09, light) * square;
  gl_FragColor = vec4(color * alpha, alpha);
}`;

const COLUMNS = 72;
const ROWS = 48;

const PredictiveArcBackground = ({ className = "", pixelSize = 6, speed = 1 }: PredictiveArcBackgroundProps) => {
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

    const [r, g, b] = resolveColor(root, "currentColor");
    const heat = new Float32Array(COLUMNS * ROWS);
    const glow = new Float32Array(COLUMNS * ROWS);
    const bytes = new Uint8Array(COLUMNS * ROWS);
    const trail = new THREE.DataTexture(bytes, COLUMNS, ROWS, THREE.RedFormat, THREE.UnsignedByteType);
    trail.minFilter = trail.magFilter = THREE.LinearFilter;
    trail.needsUpdate = true;
    const uniforms = {
      uSize: { value: new THREE.Vector2(1, 1) },
      uRatio: { value: 1 },
      uCell: { value: pixelSize },
      uTime: { value: 4 },
      uTrail: { value: trail },
      uColor: { value: new THREE.Vector3(r, g, b).divideScalar(255) },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
    const geometry = new THREE.PlaneGeometry(2, 2);
    const quad = new THREE.Mesh(geometry, material);
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    const camera = new THREE.Camera();
    const pointer = { x: 0, y: 0, fromX: 0, fromY: 0, inside: false };
    let awake = false;
    let frame = 0;
    let last = 0;

    const resize = () => {
      const width = root.clientWidth;
      const height = root.clientHeight;
      if (!width || !height) return;
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5) * budget.scale();
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      uniforms.uSize.value.set(width, height);
      uniforms.uRatio.value = ratio;
      renderer.render(scene, camera);
    };

    const reveal = (dt: number) => {
      const { x: width, y: height } = uniforms.uSize.value;
      const { x, y, fromX, fromY, inside } = pointer;
      const radius = Math.min(95, Math.max(55, width * 0.06));
      const dx = x - fromX;
      const dy = y - fromY;
      const length = dx * dx + dy * dy;
      const fade = Math.exp(-dt * 2.6);
      const rise = 1 - Math.exp(-dt * 9);
      let peak = 0;
      for (let i = 0; i < heat.length; i += 1) {
        heat[i] *= fade;
        if (inside && length) {
          const px = (((i % COLUMNS) + 0.5) / COLUMNS) * width - fromX;
          const py = ((Math.floor(i / COLUMNS) + 0.5) / ROWS) * height - fromY;
          const along = length ? Math.min(1, Math.max(0, (px * dx + py * dy) / length)) : 0;
          const away = (px - dx * along) ** 2 + (py - dy * along) ** 2;
          heat[i] = Math.max(heat[i], Math.exp(-away / (radius * radius)));
        }
        glow[i] += (heat[i] - glow[i]) * rise;
        bytes[i] = glow[i] * 255;
        peak = Math.max(peak, heat[i], glow[i]);
      }
      pointer.fromX = x;
      pointer.fromY = y;
      awake = peak > 0.004;
      trail.needsUpdate = true;
    };

    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const ms = last ? now - last : 0;
      last = now;
      if (budget.measure(ms)) resize();
      const dt = Math.min(ms, 50) / 1000;
      uniforms.uTime.value += dt * speed;
      if (awake) reveal(dt);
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

    const follow = (clientX: number, clientY: number) => {
      const box = root.getBoundingClientRect();
      const x = clientX - box.left;
      const y = clientY - box.top;
      const inside = x >= 0 && y >= 0 && x <= box.width && y <= box.height;
      if (!pointer.inside) {
        pointer.fromX = x;
        pointer.fromY = y;
      }
      pointer.x = x;
      pointer.y = y;
      pointer.inside = inside;
      awake = awake || inside;
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "touch") follow(event.clientX, event.clientY);
    };
    const onTouch = (event: TouchEvent) => follow(event.touches[0].clientX, event.touches[0].clientY);
    const onLeave = () => {
      pointer.inside = false;
    };
    if (!calm) {
      window.addEventListener("pointermove", onMove, { passive: true });
      window.addEventListener("touchstart", onTouch, { passive: true });
      window.addEventListener("touchmove", onTouch, { passive: true });
      window.addEventListener("touchend", onLeave);
      window.addEventListener("touchcancel", onLeave);
      document.documentElement.addEventListener("pointerleave", onLeave);
    }

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      views.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("touchstart", onTouch);
      window.removeEventListener("touchmove", onTouch);
      window.removeEventListener("touchend", onLeave);
      window.removeEventListener("touchcancel", onLeave);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      geometry.dispose();
      material.dispose();
      trail.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [pixelSize, speed]);

  return <div ref={ref} className={cn("inset-0 -z-10 overflow-hidden pointer-events-none select-none text-primary", className)} aria-hidden="true" />;
};

export default PredictiveArcBackground;
