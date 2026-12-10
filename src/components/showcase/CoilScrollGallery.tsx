"use client";

import { useEffect, useRef } from "react";

import * as THREE from "three";
import { frameBudget } from "@/components/kit/frameBudget";

type CoilItem = { title: string; imageSrc: string; imageAlt?: string };

type CoilScrollGalleryProps = {
  items: CoilItem[];
  title?: string;
  className?: string;
  ariaLabel?: string;
};

const RADIUS = 7.7;
const CARD_W = 5;
const CARD_H = 3.75;
const ARC = CARD_W / RADIUS;
const SPAN = 30;
const TURNS = 1.5;
const PER_SCREEN = 0.28;

const CARD_VERTEX = `
  uniform float uFlare;
  uniform float uWind;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vec2 out2 = normalize(world.xz);
    world.xz += out2 * world.y * world.y * uFlare;
    world.y -= sin(uv.x * 3.14159265) * uWind * 30.0;
    world.xz -= out2 * (uv.y - 0.5) * uWind * 20.0;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const CARD_FRAGMENT = `
  uniform sampler2D uMap;
  uniform vec2 uPlane;
  uniform float uCorner;
  uniform float uOpacity;
  uniform float uImageAspect;
  varying vec2 vUv;
  void main() {
    vec2 q = abs((vUv - 0.5) * uPlane) - uPlane * 0.5 + uCorner;
    float d = length(max(q, 0.0)) - uCorner;
    float mask = 1.0 - smoothstep(-0.02, 0.02, d);
    if (mask < 0.01) discard;
    float planeAspect = uPlane.x / uPlane.y;
    vec2 st = vUv;
    if (uImageAspect > planeAspect) st.x = 0.5 + (st.x - 0.5) * planeAspect / uImageAspect;
    else st.y = 1.0 - (1.0 - st.y) * uImageAspect / planeAspect;
    vec4 c = texture2D(uMap, st);
    gl_FragColor = vec4(c.rgb, c.a * mask * uOpacity);
    #include <colorspace_fragment>
  }
`;

const CoilScrollGallery = ({ items, title = "Selected work", className = "", ariaLabel }: CoilScrollGalleryProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const coilRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const section = sectionRef.current;
    const coilHost = coilRef.current;
    if (!section || !coilHost || items.length === 0) return;

    let coilRenderer: THREE.WebGLRenderer;
    try {
      coilRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    const budget = frameBudget();
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    coilRenderer.outputColorSpace = THREE.SRGBColorSpace;
    coilRenderer.setClearColor(0x000000, 0);
    coilRenderer.domElement.style.cssText = "width:100%;height:100%;display:block";
    coilHost.appendChild(coilRenderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 200);
    camera.position.set(0, 0, 22);

    const geometry = new THREE.CylinderGeometry(RADIUS, RADIUS, CARD_H, 64, 16, true, Math.PI / 2 - ARC / 2, ARC);
    const shared = { uFlare: { value: 0.028 }, uWind: { value: 0 } };
    const loader = new THREE.TextureLoader();
    loader.setCrossOrigin("anonymous");
    const count = items.length;
    const cards = items.map((item) => {
      const material = new THREE.ShaderMaterial({
        vertexShader: CARD_VERTEX,
        fragmentShader: CARD_FRAGMENT,
        uniforms: {
          ...shared,
          uMap: { value: null as THREE.Texture | null },
          uPlane: { value: new THREE.Vector2(CARD_W, CARD_H) },
          uCorner: { value: 0.2 },
          uOpacity: { value: 0 },
          uImageAspect: { value: CARD_W / CARD_H },
        },
        transparent: true,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.visible = false;
      scene.add(mesh);
      const card = { item, mesh, material, fade: 0, ready: false, u: 0, opacity: 0, map: null as THREE.Texture | null };
      loader.load(item.imageSrc, (map) => {
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = Math.min(8, coilRenderer.capabilities.getMaxAnisotropy());
        const img = map.image as { width: number; height: number };
        material.uniforms.uMap.value = map;
        material.uniforms.uImageAspect.value = img.width / img.height;
        card.map = map;
        card.ready = true;
      });
      return card;
    });

    const resize = () => {
      const w = coilHost.clientWidth || 1;
      const h = coilHost.clientHeight || 1;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75) * budget.scale();
      coilRenderer.setPixelRatio(dpr);
      coilRenderer.setSize(w, h, false);
      const aspect = w / h;
      camera.aspect = aspect;
      const tanHalf = Math.tan((camera.fov * Math.PI) / 360);
      camera.position.z = Math.max(22, RADIUS + 6.8 / (tanHalf * aspect));
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(coilHost);

    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(section);

    let lost = false;
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
    };
    const onRestored = () => {
      lost = false;
    };
    coilRenderer.domElement.addEventListener("webglcontextlost", onLost);
    coilRenderer.domElement.addEventListener("webglcontextrestored", onRestored);

    const readProgress = () => {
      if (still) return 0.4;
      const rect = section.getBoundingClientRect();
      const top = Math.min(window.innerHeight, Math.max(-rect.height, rect.top));
      return ((window.innerHeight - top) / window.innerHeight) * PER_SCREEN;
    };

    let progress = readProgress();
    let wind = 0;
    let raf = 0;
    let last = performance.now();
    let lastDrawn = -1;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min((now - last) / 1000, 0.1);
      last = now;
      if (!visible || document.hidden) {
        lastDrawn = -1;
        return;
      }
      if (lastDrawn > 0 && budget.measure(now - lastDrawn)) resize();
      lastDrawn = now;

      const before = progress;
      progress = readProgress();      wind = still ? 0 : wind * 0.8 + (progress - before) * 0.2;
      shared.uWind.value = wind * 0.5;

      cards.forEach((card, i) => {
        if (card.ready && card.fade < 1) card.fade = Math.min(1, card.fade + dt / 0.35);
        const t = i / count + progress;
        const a = t - Math.floor(t);
        const env = a < 0.25 ? a / 0.25 : a > 0.75 ? (1 - a) / 0.25 : 1;
        card.opacity = Math.sin((Math.PI / 2) * env) * card.fade;
        card.u = a * Math.PI * 2 * TURNS;
        card.mesh.position.y = (a - 0.5) * SPAN;
        card.mesh.rotation.y = card.u;
        card.mesh.renderOrder = Math.round(-Math.sin(card.u) * 1000);
        card.mesh.visible = card.opacity > 0.001;
        card.material.uniforms.uOpacity.value = card.opacity;
      });

      if (!lost) coilRenderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      coilRenderer.domElement.removeEventListener("webglcontextlost", onLost);
      coilRenderer.domElement.removeEventListener("webglcontextrestored", onRestored);
      cards.forEach(({ material, map }) => {
        material.dispose();
        map?.dispose();
      });
      geometry.dispose();
      coilRenderer.dispose();
      coilRenderer.domElement.remove();
    };
  }, [items]);

  if (!items.length) return null;

  return (
    <section ref={sectionRef} aria-label={ariaLabel || title} className={`relative bg-background text-foreground ${className}`} >
      <div className="relative h-svh w-full overflow-hidden">
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-6">
          <h2 className="text-balance text-center text-[clamp(3rem,7vw,7rem)] leading-none tracking-[-0.05em] text-foreground">{title}</h2>
        </div>
        <div ref={coilRef} aria-hidden="true" className="absolute inset-0" style={{ maskImage: "linear-gradient(to bottom, transparent, #000 16%, #000 84%, transparent)", WebkitMaskImage: "linear-gradient(to bottom, transparent, #000 16%, #000 84%, transparent)" }} />
        <ul className="sr-only">
          {items.map((item) => (
            <li key={item.title}>{item.imageAlt ?? item.title}</li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default CoilScrollGallery;
