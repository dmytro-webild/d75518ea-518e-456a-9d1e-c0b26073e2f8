"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { FilmWaves, waveGlsl } from "@/components/kit/filmWaves";
import { frameBudget } from "@/components/kit/frameBudget";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Action = { text: string; href: string };

type ScreenWellHeroProps = {
  screens?: string[];
  title?: string;
  primaryButton?: Action;
  secondaryButton?: Action;
  length?: number;
  ariaLabel?: string;
  className?: string;
  titleClassName?: string;
};

const MEDIA = "https://storage.googleapis.com/webild/default/templates/web-design-studio";

const DEFAULT_SCREENS = ["watch-maison", "car-showroom", "prebiotic-soda", "seaside-hotel", "saas-product", "joes-coffee", "essentia-safari", "bakery"].map((name) => `${MEDIA}/wall/${name}.mp4`);


const RADIUS = 5;
const FILL = 0.78;
const RING_GAP = 0.42;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const hash = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

function makeRoundedMask() {
  const w = 640;
  const h = 400;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(2, 2, w - 4, h - 4, 22);
  ctx.fill();
  return new THREE.CanvasTexture(canvas);
}

function makeCurvedScreen(width: number, height: number) {
  const geometry = new THREE.PlaneGeometry(width, height, 32, 16);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const phi = pos.getX(i) / RADIUS;
    pos.setX(i, Math.sin(phi) * RADIUS);
    pos.setZ(i, RADIUS - Math.cos(phi) * RADIUS);
  }
  geometry.computeBoundingSphere();
  return geometry;
}

const ScreenWellHero = ({
  screens = DEFAULT_SCREENS,
  title = "Step into something new",
  primaryButton,
  secondaryButton,
  length = 3,
  ariaLabel,
  className,
  titleClassName,
}: ScreenWellHeroProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasHostRef = useRef<HTMLDivElement>(null);
  const fadeRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = canvasHostRef.current;
    const section = sectionRef.current;
    if (!host || !section) return;

    const isMobile = window.innerWidth < 768;
    const perRing = isMobile ? 9 : 12;
    const ringCount = isMobile ? 12 : 15;

    const slotAngle = (Math.PI * 2) / perRing;
    const panelW = RADIUS * slotAngle * FILL;
    const panelH = panelW / 1.6;
    const ringStep = panelH * (1 + RING_GAP);
    const topY = 0;
    const floorY = topY - ringCount * ringStep - 0.6;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    const tone = new THREE.Color(0x000000);
    const bg = getComputedStyle(section).backgroundColor;
    if (bg.startsWith("rgb(")) tone.setStyle(bg);

    const budget = frameBudget();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(tone, 1);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";

    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(tone, 3, 26);
    const camera = new THREE.PerspectiveCamera(62, 1, 0.05, 80);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(RADIUS + 0.05, RADIUS + 0.05, topY - floorY + 4, 48, 1, true),
      new THREE.MeshBasicMaterial({ color: tone, side: THREE.BackSide, depthTest: false })
    );
    shaft.position.y = (topY + floorY) / 2;
    shaft.renderOrder = 0;
    scene.add(shaft);

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin("anonymous");
    const videos: HTMLVideoElement[] = [];
    const baseTextures = screens.map((src) => {
      let t: THREE.Texture;
      if (/\.(mp4|webm|mov)(\?|$)/i.test(src)) {
        const video = document.createElement("video");
        video.src = src;
        video.muted = true;
        video.loop = true;
        video.playsInline = true;
        video.preload = "auto";
        video.crossOrigin = "anonymous";
        video.currentTime = Math.random() * 4;
        videos.push(video);
        t = new THREE.VideoTexture(video);
      } else {
        t = textureLoader.load(src);
      }
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    });
    const sharedMaterials = new Map<THREE.Texture, THREE.MeshBasicMaterial>();

    const filmWaves = new FilmWaves();
    filmWaves.setScale({ speed: 1.5, wavelength: 0.42, height: 0.08, reach: 0.22, drag: 0.009, spacing: 0.05, fullSpeed: 4.5 });
    const press = { uAspect: { value: 1 }, ...filmWaves.uniforms };
    const addWave = (material: THREE.MeshBasicMaterial) => {
      material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms, press);
        shader.vertexShader = shader.vertexShader
          .replace("#include <common>", `#include <common>\nuniform float uAspect;\n${waveGlsl}`)
          .replace(
            "#include <project_vertex>",
            `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
            vec4 flat_ = projectionMatrix * mvPosition;
            vec2 sp = flat_.xy / flat_.w * vec2(uAspect, 1.0);
            mvPosition.z += waveHeight(sp);
            vec4 clip = projectionMatrix * mvPosition;
            clip.xy += waveDrag(sp) * vec2(1.0 / uAspect, 1.0) * clip.w;
            gl_Position = clip;`
          );
      };
    };

    const geometry = makeCurvedScreen(panelW, panelH);
    const roundedMask = makeRoundedMask();
    const materials: THREE.MeshBasicMaterial[] = [];
    const rings: THREE.Group[] = [];

    const siteAt: number[][] = [];
    let seed = 7;
    const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    for (let ring = 0; ring < ringCount && baseTextures.length; ring++) {
      const row: number[] = [];
      for (let slot = 0; slot < perRing; slot++) {
        const banned = new Set<number>();
        if (slot > 0) banned.add(row[slot - 1]);
        if (slot === perRing - 1) banned.add(row[0]);
        const above = siteAt[ring - 1];
        if (above) {
          const k = ring % 2 === 1 ? [slot, slot + 1] : [slot - 1, slot];
          k.forEach((j) => banned.add(above[(j + perRing) % perRing]));
        }
        const options = baseTextures.map((_, i) => i).filter((i) => !banned.has(i));
        const pool = options.length ? options : baseTextures.map((_, i) => i);
        row.push(pool[Math.floor(rand() * pool.length)]);
      }
      siteAt.push(row);
    }

    for (let ring = 0; ring < siteAt.length; ring++) {
      const group = new THREE.Group();
      group.position.y = topY - ring * ringStep - panelH / 2;
      for (let slot = 0; slot < perRing; slot++) {
        const base = baseTextures[siteAt[ring][slot]];
        const isVideo = base instanceof THREE.VideoTexture;
        let material = isVideo ? sharedMaterials.get(base) : undefined;
        if (!material) {
          const map = isVideo ? base : base.clone();
          if (!isVideo) {
            map.repeat.set(1, 0.72);
            map.offset.set(0, 0.28 * hash(ring * 31 + slot));
          }
          material = new THREE.MeshBasicMaterial({ map, alphaMap: roundedMask, color: 0xe6e6e6, transparent: true, depthTest: false, depthWrite: false });
          addWave(material);
          materials.push(material);
          if (isVideo) sharedMaterials.set(base, material);
        }
        const mesh = new THREE.Mesh(geometry, material);
        const a = slotAngle * slot + (ring % 2) * (slotAngle / 2);
        mesh.position.set(Math.cos(a) * RADIUS, 0, Math.sin(a) * RADIUS);
        mesh.lookAt(0, 0, 0);
        mesh.renderOrder = 10;
        mesh.userData.phase = ring * 1.7 + a * 3;
        mesh.userData.still = !isVideo;
        group.add(mesh);
      }
      scene.add(group);
      rings.push(group);
    }

    const twist = rings.map((_, i) => (i % 2 === 0 ? 1 : -1) * (0.25 + (i / ringCount) * 0.35));
    let lastCopy = "";
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const hover = new THREE.Vector2(9, 9);
    const canvasEl = renderer.domElement;

    const onPointer = (e: PointerEvent) => {
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
      const rect = canvasEl.getBoundingClientRect();
      hover.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5) * budget.scale());
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      press.uAspect.value = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const progressFromScroll = () => {
      const rect = section.getBoundingClientRect();
      const total = rect.height - window.innerHeight;
      return total > 0 ? clamp01(-rect.top / total) : 0;
    };

    let raf = 0;
    let last = performance.now();
    let visible = true;
    const syncVideos = () => videos.forEach((v) => (visible && !document.hidden ? v.play().catch(() => {}) : v.pause()));
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncVideos();
    });
    io.observe(section);
    document.addEventListener("visibilitychange", syncVideos);

    let lost = false;
    let lastDrawn = -1;
    const onLost = (e: Event) => {
      e.preventDefault();
      lost = true;
    };
    const onRestored = () => {
      lost = false;
      lastDrawn = -1;
    };
    canvasEl.addEventListener("webglcontextlost", onLost);
    canvasEl.addEventListener("webglcontextrestored", onRestored);

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden) {
        lastDrawn = -1;
        return;
      }
      if (lastDrawn > 0 && budget.measure(now - lastDrawn)) resize();
      lastDrawn = now;

      const p = progressFromScroll();

      const scale = (1 - 0.22 * range(p, 0, 0.8)).toFixed(3);
      const alpha = (1 - range(p, 0.55, 0.8)).toFixed(3);
      if (copyRef.current && scale + alpha !== lastCopy) {
        lastCopy = scale + alpha;
        copyRef.current.style.transform = `scale(${scale})`;
        copyRef.current.style.opacity = alpha;
      }

      for (let i = 0; i < rings.length; i++) rings[i].rotation.y = p * twist[i];

      pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-dt * 3));
      pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-dt * 3));

      const camY = THREE.MathUtils.lerp(topY + 3.2, floorY + 2.9, p);
      camera.position.set(pointer.x * 0.35, camY, pointer.y * 0.35);
      const roll = p * 1.5;
      camera.up.set(Math.sin(roll), 0, -Math.cos(roll));
      camera.lookAt(pointer.x * 0.9, camY - 10, pointer.y * 0.9);

      for (const ring of rings) {
        for (const child of ring.children) {
          const mesh = child as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
          if (!mesh.userData.still) continue;
          mesh.material.map!.offset.y = 0.28 * (0.5 + 0.5 * Math.sin(mesh.userData.phase + p * 14));
        }
      }

      const onCanvas = Math.abs(hover.x) <= 1 && Math.abs(hover.y) <= 1;
      filmWaves.update(now, hover.x * press.uAspect.value, hover.y, onCanvas);

      if (!lost) renderer.render(scene, camera);

      const fadeValue = (0.5 * range(p, 0.7, 1)).toFixed(3);
      if (fadeRef.current && fadeRef.current.style.opacity !== fadeValue) fadeRef.current.style.opacity = fadeValue;
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", onPointer);
      canvasEl.removeEventListener("webglcontextlost", onLost);
      canvasEl.removeEventListener("webglcontextrestored", onRestored);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", syncVideos);
      materials.forEach((m) => {
        m.map?.dispose();
        m.dispose();
      });
      baseTextures.forEach((t) => t.dispose());
      videos.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      geometry.dispose();
      roundedMask.dispose();
      shaft.geometry.dispose();
      shaft.material.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [screens]);

  return (
    <section ref={sectionRef} className={cn("relative bg-background text-foreground", className)} style={{ height: `${Math.max(1.5, length) * 100}svh` }} aria-label={ariaLabel || title}>
      <div className="sticky top-0 h-svh w-full overflow-hidden">
        <div ref={canvasHostRef} className="absolute inset-0" />
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,color-mix(in_srgb,var(--background)_55%,transparent)_0%,transparent_40%,color-mix(in_srgb,var(--background)_75%,transparent)_100%)]" />
        <div ref={fadeRef} className="pointer-events-none absolute inset-0 bg-background opacity-0" />
        <div ref={copyRef} className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-6 px-5 text-center will-change-transform">
          <h1 className={cn("max-w-[12ch] text-balance text-[clamp(2.75rem,7.5vw,7.5rem)] leading-[1.05] tracking-[-0.02em] text-foreground [font-family:var(--font-heading)] [font-weight:var(--heading-weight,400)] [filter:drop-shadow(0_10px_40px_color-mix(in_srgb,var(--background)_70%,transparent))]", titleClassName)}>
            {title}
          </h1>
          {(primaryButton || secondaryButton) && (
            <div className="pointer-events-auto flex flex-wrap justify-center gap-2">
              {primaryButton && (
                <a href={primaryButton.href} className="btn-primary inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] bg-primary px-5 text-[0.8125rem] font-medium text-primary-foreground">
                  {primaryButton.text}
                </a>
              )}
              {secondaryButton && (
                <a href={secondaryButton.href} className="btn-secondary inline-flex h-10 items-center justify-center rounded-[var(--radius-button,999px)] border border-border bg-background/40 px-5 text-[0.8125rem] font-medium text-foreground backdrop-blur-sm">
                  {secondaryButton.text}
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default ScreenWellHero;
