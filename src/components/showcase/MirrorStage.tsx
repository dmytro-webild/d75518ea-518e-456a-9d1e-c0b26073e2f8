"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { studioLight } from "@/components/kit/headphoneModel";
import { localModelSrc } from "@/components/kit/localModelSrc";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type MirrorStageProps = {
  modelSrc: string;
  title?: string;
  glow?: string;
  angle?: number;
  tilt?: number;
  swing?: number;
  light?: number;
  prepare?: (model: THREE.Object3D) => THREE.Object3D;
  ariaLabel?: string;
  className?: string;
  titleClassName?: string;
};

const FOV = 18;
const DEG = Math.PI / 180;
const DISTANCE = 30;

const VERTEX = `
varying vec2 vAt;
void main() {
  vAt = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const SHADOW = `
uniform sampler2D uShade;
uniform float uCast, uAspect;
varying vec2 vAt;
void main() {
  float dark = 0.0;
  for (int i = 0; i < 28; i++) {
    float turn = float(i) * 2.39996;
    float reach = sqrt((float(i) + 0.5) / 28.0) * 0.045;
    dark += texture2D(uShade, vAt + vec2(-0.012 / uAspect, 0.022) + vec2(cos(turn) / uAspect, sin(turn)) * reach).a;
  }
  gl_FragColor = vec4(0.0, 0.0, 0.0, dark / 28.0 * uCast);
}`;

const REFLECTION = `
uniform sampler2D uGloss;
uniform float uPower, uFloor, uFade, uAspect;
uniform vec3 uTint;
varying vec2 vAt;
void main() {
  float depth = (uFloor - vAt.y) / uFade;
  vec2 spot = vec2((vAt.x - 0.5) * uAspect / uFade * 0.4, depth * 1.5 - 0.15);
  float pool = exp(-dot(spot, spot) * 2.2) * smoothstep(-0.35, 0.3, depth) * 0.16;
  if (pool < 0.001 && (depth < 0.0 || depth > 1.0)) discard;
  vec4 sum = vec4(0.0);
  for (int i = 0; i < 20; i++) {
    float turn = float(i) * 2.39996;
    float reach = sqrt((float(i) + 0.5) / 20.0) * (0.0012 + 0.011 * depth);
    sum += texture2D(uGloss, vAt + vec2(cos(turn) / uAspect, sin(turn)) * reach);
  }
  sum /= 20.0;
  float seen = 0.5 * sum.a * pow(clamp(1.0 - depth, 0.0, 1.0), 1.8) * smoothstep(0.0, 0.02, depth);
  float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 120.0;
  pool = max(0.0, pool + grain * step(0.002, pool));
  float alpha = seen + pool * (1.0 - seen);
  gl_FragColor = vec4((sum.rgb / max(sum.a, 0.001) * seen + uTint * pool * (1.0 - seen)) / max(alpha, 0.0001), alpha * uPower);
  #include <colorspace_fragment>
}`;

const disposeModel = (model: THREE.Object3D) =>
  model.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    [mesh.material].flat().forEach((material) => {
      Object.values(material).forEach((value) => {
        if (value instanceof THREE.Texture) value.dispose();
      });
      material.dispose();
    });
  });

const MirrorStage = ({ modelSrc, title, glow = "#ffffff", angle = 0, tilt = 3, swing = 38, light = 0.85, prepare, ariaLabel = "3D model", className, titleClassName }: MirrorStageProps) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const cast = title ? 0.5 : 0;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.autoClear = false;
    const canvas = renderer.domElement;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.environment = studioLight(renderer);
    scene.environmentIntensity = light;
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
    camera.position.z = DISTANCE;
    const flip = new THREE.Group();
    flip.scale.y = -1;
    const pivot = new THREE.Group();
    scene.add(flip, pivot);

    const flat = new THREE.MeshBasicMaterial({ color: "black", side: THREE.DoubleSide });
    const shade = new THREE.WebGLRenderTarget(1, 1);
    const mirror = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const screen = new THREE.Camera();
    const plane = new THREE.PlaneGeometry(2, 2);
    const layer = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) => {
      const mesh = new THREE.Mesh(plane, new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, transparent: true, depthTest: false, depthWrite: false }));
      mesh.frustumCulled = false;
      return mesh;
    };
    const shadow = layer(SHADOW, { uShade: { value: shade.texture }, uCast: { value: cast }, uAspect: { value: 1 } });
    const reflection = layer(REFLECTION, { uGloss: { value: mirror.texture }, uPower: { value: 0 }, uFloor: { value: 0 }, uFade: { value: 0.2 }, uAspect: { value: 1 }, uTint: { value: new THREE.Color(glow) } });

    const probe: THREE.Vector3[] = [];
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let ratio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 880 ? 1.5 : 1.75);
    let model: THREE.Object3D | null = null;
    let tall = 1;
    let wide = 1;
    let w = 1;
    let h = 1;
    let time = 0;
    let last = 0;
    let slow = 0;
    let frame = 0;
    let visible = false;
    let dead = false;

    const resize = () => {
      w = Math.max(1, host.clientWidth);
      h = Math.max(1, host.clientHeight);
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h, false);
      shade.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
      mirror.setSize(Math.ceil(w * ratio * 0.5), Math.ceil(h * ratio * 0.5));
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      shadow.material.uniforms.uAspect.value = w / h;
      reflection.material.uniforms.uAspect.value = w / h;
    };

    const render = () => {
      const unit = (2 * DISTANCE * Math.tan((FOV * DEG) / 2)) / h;
      const size = Math.min(h * 0.66, (w * 0.8 * tall) / wide);
      const air = size * 0.025;
      const floor = h / 2 + size * 0.38;
      const arrive = calm ? 1 : 1 - Math.pow(1 - Math.min(1, time / 1.6), 4);
      const ground = (h / 2 - floor) * unit;

      pivot.scale.setScalar((size / tall) * unit * (0.8 + 0.2 * arrive));
      pivot.rotation.set((tilt + pointer.y * 4) * DEG, (angle + pointer.x * 12 + Math.sin(time * 0.55) * swing - (1 - arrive) * 300) * DEG, 0);
      pivot.position.set(0, 0, 0);
      pivot.updateMatrix();
      const m = pivot.matrix.elements;
      const lowest = probe.reduce((least, p) => Math.min(least, m[1] * p.x + m[5] * p.y + m[9] * p.z), Infinity);
      pivot.position.y = ground - lowest + air * (1 + 0.35 * Math.sin(time * 0.9)) * unit;

      renderer.setClearColor(0x000000, 0);
      if (cast) {
        scene.overrideMaterial = flat;
        renderer.setRenderTarget(shade);
        renderer.clear();
        renderer.render(scene, camera);
        scene.overrideMaterial = null;
      }
      flip.position.y = 2 * ground;
      flip.add(pivot);
      scene.environmentRotation.z = Math.PI;
      renderer.setRenderTarget(mirror);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      scene.environmentRotation.z = 0;
      scene.add(pivot);

      const look = reflection.material.uniforms;
      look.uPower.value = arrive;
      look.uFloor.value = 1 - floor / h;
      look.uFade.value = (size * 0.38) / h;
      renderer.clear();
      if (cast) renderer.render(shadow, screen);
      renderer.render(reflection, screen);
      renderer.render(scene, camera);
    };

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const raw = now - last;
      const dt = Math.min(0.05, raw / 1000);
      last = now;
      time += dt;
      pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 3));
      pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 3));
      slow = raw > 24 && raw < 200 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 45 && ratio > 0.8) {
        ratio = Math.max(0.75, ratio * 0.8);
        slow = 0;
        resize();
      }
      render();
    };

    const play = () => {
      cancelAnimationFrame(frame);
      if (!model || dead) return;
      if (calm) {
        render();
        return;
      }
      if (!visible) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    };

    const sizes = new ResizeObserver(() => {
      resize();
      if (model) render();
    });
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      play();
    });
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || calm) return;
      const box = host.getBoundingClientRect();
      pointer.tx = Math.min(1, Math.max(-1, ((event.clientX - box.left) / box.width) * 2 - 1));
      pointer.ty = Math.min(1, Math.max(-1, ((event.clientY - box.top) / box.height) * 2 - 1));
    };
    const lost = (event: Event) => event.preventDefault();
    canvas.addEventListener("webglcontextlost", lost);
    window.addEventListener("pointermove", follow, { passive: true });
    resize();
    sizes.observe(host);
    view.observe(host);

    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    loader
      .loadAsync(localModelSrc(modelSrc))
      .then(async (gltf) => {
        const built = prepare ? prepare(gltf.scene) : gltf.scene;
        if (dead) {
          disposeModel(built);
          return;
        }
        built.updateMatrixWorld(true);
        const bounds = new THREE.Box3().setFromObject(built, true);
        const centre = bounds.getCenter(new THREE.Vector3());
        tall = Math.max(0.0001, bounds.max.y - bounds.min.y);
        built.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh) return;
          const at = mesh.geometry.attributes.position;
          const gap = Math.max(1, Math.floor(at.count / 150));
          for (let i = 0; i < at.count; i += gap) probe.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(mesh.matrixWorld).sub(centre));
        });
        wide = 2 * probe.reduce((most, p) => Math.max(most, Math.hypot(p.x, p.z)), 0.0001);
        built.position.sub(centre);
        pivot.add(built);
        await renderer.compileAsync(scene, camera);
        if (dead) {
          disposeModel(built);
          return;
        }
        model = built;
        host.style.opacity = "1";
        play();
      })
      .catch((error) => console.warn("MirrorStage: could not load the model", error));

    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      sizes.disconnect();
      view.disconnect();
      window.removeEventListener("pointermove", follow);
      canvas.removeEventListener("webglcontextlost", lost);
      if (model) disposeModel(model);
      scene.environment?.dispose();
      [shade, mirror, flat, plane, shadow.material, reflection.material, renderer].forEach((item) => item.dispose());
      canvas.remove();
    };
  }, [modelSrc, prepare, glow, angle, tilt, swing, light, cast]);

  return (
    <section aria-label={ariaLabel} className={cn("relative h-svh w-full overflow-hidden", className)}>
      {title && <h2 className={cn("absolute inset-x-0 top-[12svh] whitespace-nowrap text-center text-[17vw] leading-none lg:top-[calc(40svh-7.5vw)] lg:text-[15vw]", titleClassName)}>{title}</h2>}
      <div ref={hostRef} role="img" aria-label={ariaLabel} className="absolute inset-0 opacity-0 transition-opacity duration-500" />
    </section>
  );
};

export default MirrorStage;
