"use client";

import { useEffect, useRef, type ReactNode } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { mountShaderStage } from "@/components/kit/shaderStage";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type WindGrassBackgroundProps = {
  children?: ReactNode;
  colors?: [string, string, string];
  density?: number;
  className?: string;
  ariaLabel?: string;
};

const NOISE = `
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}
float terrain(vec2 p) {
  vec2 s = p * 0.2 + vec2(uTime * 0.011, -uTime * 0.007);
  return (noise(s) * 1.4 + noise(s * 2.1 + 7.3) * 0.6 + noise(s * 4.3 - 3.1) * 0.18 - 1.09) * 1.25;
}
float sunlit(vec2 p, float ground) {
  float e = 0.2;
  vec3 n = normalize(vec3(ground - terrain(p + vec2(e, 0.0)), e, ground - terrain(p + vec2(0.0, e))));
  return clamp((dot(n, normalize(vec3(-0.65, 0.5, 0.45))) - 0.3) / 0.55, 0.0, 1.0);
}`;

const GROUND_VERTEX = `
uniform mat4 uViewProj;
uniform float uTime;
varying float vLit;
${NOISE}
void main() {
  vec2 p = position.xy;
  float ground = terrain(p);
  vLit = sunlit(p, ground);
  gl_Position = uViewProj * vec4(p.x, ground, p.y, 1.0);
}`;

const GROUND_FRAGMENT = `
uniform vec3 uShadow;
uniform vec3 uGrass;
varying float vLit;
void main() {
  gl_FragColor = vec4(mix(uShadow, uGrass, vLit) * 0.32, 1.0);
}`;

const VERTEX = `
attribute vec2 aRoot;
attribute vec3 aRand;
uniform mat4 uViewProj;
uniform float uTime;
uniform float uWind;
uniform vec3 uPointer;
uniform vec2 uSweep;
uniform vec3 uEye;
varying float vLit;
varying float vV;
varying float vShade;
varying float vFar;
${NOISE}
void main() {
  vec2 root = aRoot;
  float ground = terrain(root);
  vLit = sunlit(root, ground);

  float v = position.y;
  float h = (0.24 + aRand.x * 0.24);
  float w = 0.016 * (1.0 - v * 0.92);
  vec2 windDir = normalize(vec2(1.0, -0.3));
  float gust = noise(root * 0.2 - windDir * uTime * 0.85);
  float bend = uWind * (0.2 + gust * gust * 1.5) + sin(uTime * 2.1 + aRand.z * 6.2832 + root.x * 0.6) * 0.07;
  vec2 lean = windDir * bend + vec2(aRand.z - 0.5, aRand.x - 0.5) * 0.25;
  vec2 away = root - uPointer.xy;
  float fall = exp(-dot(away, away) / 1.3) * uPointer.z;
  lean = mix(lean, normalize(away + 1e-4) * 1.7 + uSweep * 0.35, min(1.0, fall * 1.4));
  lean *= min(1.0, 1.7 / max(length(lean), 1e-4));

  float yaw = aRand.y * 6.2832;
  vec2 side = vec2(cos(yaw), sin(yaw));
  vec3 p;
  p.xz = root + side * position.x * w + lean * h * v * v;
  p.y = ground + h * v * (1.0 - 0.4 * min(1.0, dot(lean, lean)) * v);
  vV = v;
  vShade = 0.82 + aRand.x * 0.3;
  vFar = smoothstep(9.0, 21.0, distance(p.xz, uEye.xz));
  gl_Position = uViewProj * vec4(p, 1.0);
}`;

const FRAGMENT = `
uniform vec3 uShadow;
uniform vec3 uGrass;
uniform vec3 uHighlight;
varying float vLit;
varying float vV;
varying float vShade;
varying float vFar;
void main() {
  vec3 col = mix(uShadow, uGrass, vLit);
  col = mix(col, uHighlight, vLit * vLit * vV * vV * 0.7);
  col *= (0.28 + 0.72 * vV) * vShade;
  col *= 1.0 - vFar * 0.55;
  gl_FragColor = vec4(col, 1.0);
}`;

const EYE = new THREE.Vector3(0, 1.9, 2.6);
const NEAR_Z = 1.7;
const FAR_Z = -21;

const fract = (n: number) => n - Math.floor(n);

const hash = (x: number, y: number) => {
  let a = fract(x * 123.34);
  let b = fract(y * 456.21);
  const d = a * (a + 45.32) + b * (b + 45.32);
  a += d;
  b += d;
  return fract(a * b);
};

const noise = (x: number, y: number) => {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const top = hash(ix, iy) + (hash(ix + 1, iy) - hash(ix, iy)) * ux;
  const bottom = hash(ix, iy + 1) + (hash(ix + 1, iy + 1) - hash(ix, iy + 1)) * ux;
  return top + (bottom - top) * uy;
};

const terrain = (x: number, z: number, time: number) => {
  const sx = x * 0.2 + time * 0.011;
  const sz = z * 0.2 - time * 0.007;
  return (noise(sx, sz) * 1.4 + noise(sx * 2.1 + 7.3, sz * 2.1 + 7.3) * 0.6 + noise(sx * 4.3 - 3.1, sz * 4.3 - 3.1) * 0.18 - 1.09) * 1.25;
};

const buildBlade = () => {
  const levels = [0, 0.3, 0.58, 0.82];
  const position: number[] = [];
  levels.forEach((v) => position.push(-0.5, v, 0, 0.5, v, 0));
  position.push(0, 1, 0);
  const index: number[] = [];
  for (let i = 0; i < levels.length - 1; i++) {
    const a = i * 2;
    index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  index.push(6, 7, 8);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setIndex(index);
  return geometry;
};

const scatter = (count: number) => {
  const root = new Float32Array(count * 2);
  const rand = new Float32Array(count * 3);
  const reach = (z: number) => (EYE.z - z) * 0.364 * 1.8 + 0.5;
  const span = reach(FAR_Z);
  let i = 0;
  while (i < count) {
    const z = FAR_Z + Math.random() * (NEAR_Z - FAR_Z);
    const x = (Math.random() * 2 - 1) * span;
    if (Math.abs(x) > reach(z) || Math.random() > 5 / (EYE.z - z)) continue;
    root.set([x, z], i * 2);
    rand.set([Math.random(), Math.random(), Math.random()], i * 3);
    i++;
  }
  return { root, rand };
};

const WindGrassBackground = ({ children, colors = ["#0b1a0d", "#2c5522", "#86b25a"], density = 1, className, ariaLabel = "Wind grass background" }: WindGrassBackgroundProps) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const palette = colors.join(",");

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.innerWidth < 880;
    const total = Math.round((small ? 50000 : 120000) * density);
    const geometry = buildBlade();
    const { root, rand } = scatter(total);
    geometry.setAttribute("aRoot", new THREE.InstancedBufferAttribute(root, 2));
    geometry.setAttribute("aRand", new THREE.InstancedBufferAttribute(rand, 3));
    geometry.instanceCount = total;

    const [shadow, grass, highlight] = palette.split(",").map((hex) => new THREE.Color(hex).convertLinearToSRGB());
    const uniforms = {
      uViewProj: { value: new THREE.Matrix4() },
      uTime: { value: calm ? 24 : 0 },
      uWind: { value: calm ? 0.35 : 0.6 },
      uPointer: { value: new THREE.Vector3(0, -99, 0) },
      uSweep: { value: new THREE.Vector2() },
      uEye: { value: EYE.clone() },
      uShadow: { value: shadow },
      uGrass: { value: grass },
      uHighlight: { value: highlight },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: THREE.DoubleSide });
    const blades = new THREE.Mesh(geometry, material);
    const groundGeometry = new THREE.PlaneGeometry(((EYE.z - FAR_Z) * 0.364 * 1.8 + 0.5) * 2, NEAR_Z - FAR_Z, 140, 110);
    groundGeometry.translate(0, (NEAR_Z + FAR_Z) / 2, 0);
    const groundMaterial = new THREE.ShaderMaterial({ vertexShader: GROUND_VERTEX, fragmentShader: GROUND_FRAGMENT, uniforms, side: THREE.DoubleSide });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    blades.frustumCulled = false;
    ground.frustumCulled = false;
    const mesh = new THREE.Group().add(ground, blades);

    const camera = new THREE.PerspectiveCamera(40, 1, 0.05, 60);
    camera.position.copy(EYE);
    const ray = new THREE.Vector3();
    const hit = new THREE.Vector2(0, -99);
    const lastHit = new THREE.Vector2(0, -99);
    const sweep = new THREE.Vector2();
    let aspect = 0;
    let slow = 0;

    const stop = mountShaderStage(host, mesh, small ? 1.25 : 1.5, ({ time, delta, width, height, pointer }) => {
      const nextAspect = width / Math.max(1, height);
      if (nextAspect !== aspect) {
        aspect = nextAspect;
        camera.aspect = aspect;
        camera.fov = aspect < 1 ? 52 : 40;
        camera.updateProjectionMatrix();
        camera.lookAt(0, aspect < 1 ? 0.2 : 0.55, -8);
        camera.updateMatrixWorld();
        uniforms.uViewProj.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      }
      if (!calm) uniforms.uTime.value = time;

      slow = delta > 0.024 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 40 && geometry.instanceCount > total * 0.35) {
        geometry.instanceCount = Math.round(geometry.instanceCount * 0.8);
        slow = 0;
      }

      let on = 0;
      if (!calm && pointer.on > 0.01) {
        ray.set((pointer.x / width) * 2 - 1, 1 - (pointer.y / height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
        for (let t = 0.5; t < 28; t += 0.2) {
          const x = camera.position.x + ray.x * t;
          const z = camera.position.z + ray.z * t;
          if (camera.position.y + ray.y * t > terrain(x, z, uniforms.uTime.value) + 0.2) continue;
          hit.set(x, z);
          on = pointer.on;
          break;
        }
      }
      if (on > 0 && lastHit.y > -90 && delta > 0) {
        const vx = (hit.x - lastHit.x) / delta;
        const vz = (hit.y - lastHit.y) / delta;
        const follow = 1 - Math.exp(-delta * 6);
        sweep.x += (THREE.MathUtils.clamp(vx, -4, 4) - sweep.x) * follow;
        sweep.y += (THREE.MathUtils.clamp(vz, -4, 4) - sweep.y) * follow;
      } else {
        sweep.multiplyScalar(Math.exp(-delta * 4));
      }
      if (on > 0) lastHit.copy(hit);
      else lastHit.set(0, -99);
      uniforms.uPointer.value.set(hit.x, hit.y, on);
      uniforms.uSweep.value.copy(sweep);
    });

    return () => {
      stop?.();
      geometry.dispose();
      material.dispose();
      groundGeometry.dispose();
      groundMaterial.dispose();
    };
  }, [density, palette]);

  return (
    <section aria-label={ariaLabel} className={cn("relative isolate h-svh w-full overflow-hidden bg-background text-foreground", className)}>
      <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0" />
      {children ? <div className="pointer-events-none relative z-10 h-full w-full">{children}</div> : null}
    </section>
  );
};

export default WindGrassBackground;
