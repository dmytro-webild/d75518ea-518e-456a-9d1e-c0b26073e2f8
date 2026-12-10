"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { frameBudget } from "@/components/kit/frameBudget";

type StripItem = { imageSrc: string; imageAlt?: string; title: string };

type BendingPortraitStripProps = {
  items: StripItem[];
  ariaLabel?: string;
  className?: string;
};

const DRIFT = 3;
const PANEL_W = 0.72;
const IMAGE_H = 0.9;
const CAPTION_H = 0.12;
const PANEL_H = IMAGE_H + CAPTION_H;
const STEP = PANEL_W + 0.16;
const MAX_SPEED = 180;
const wrap = (v: number, n: number) => ((v % n) + n) % n;

const drawCard = (canvas: HTMLCanvasElement, img: HTMLImageElement, item: StripItem, theme: Record<string, string>) => {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const w = canvas.width;
  const imagePx = Math.round((w * IMAGE_H) / PANEL_W);
  ctx.clearRect(0, 0, w, canvas.height);
  const imageAspect = img.naturalWidth / img.naturalHeight;
  const boxAspect = w / imagePx;
  const sw = imageAspect > boxAspect ? img.naturalHeight * boxAspect : img.naturalWidth;
  const sh = imageAspect > boxAspect ? img.naturalHeight : img.naturalWidth / boxAspect;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(0, 0, w, imagePx, w * 0.02);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, w, imagePx);
  ctx.restore();

  ctx.textBaseline = "top";
  ctx.fillStyle = theme.foreground;
  const font = (size: number) => (ctx.font = `${theme.headingWeight} ${size}px ${theme.heading}`);
  font(w * 0.072);
  const full = ctx.measureText(item.title).width;
  const size = full > w ? Math.max(w * 0.052, (w * 0.072 * w * 0.98) / full) : w * 0.072;
  font(size);
  const lines = [""];
  for (const part of item.title.split(/\s+/).filter(Boolean)) {
    const next = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${part}` : part;
    if (lines[lines.length - 1] && ctx.measureText(next).width > w && lines.length < 2) lines.push(part);
    else lines[lines.length - 1] = next;
  }
  const last = lines.length - 1;
  while (ctx.measureText(lines[last]).width > w && lines[last].length > 1) lines[last] = `${lines[last].slice(0, -2).trimEnd()}…`;
  lines.forEach((text, i) => ctx.fillText(text, 0, imagePx + w * 0.045 + i * size * 1.1));
};

const BendingPortraitStrip = ({ items, ariaLabel = "Photo gallery", className = "" }: BendingPortraitStripProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const host = hostRef.current;
    if (!root || !host || items.length === 0) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const budget = frameBudget();
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);
    renderer.domElement.style.cssText = "width:100%;height:100%;display:block";

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 200);
    camera.position.set(0, 0, 3.3);

    const strip = new THREE.Group();
    strip.position.set(-0.9, 0.1, 0.32);
    strip.rotation.set(-0.02, 0.28, -0.03);
    scene.add(strip);

    const speed = { value: 0 };
    const bend = (material: THREE.MeshBasicMaterial, key: string) => {
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uSpeed = speed;
        shader.vertexShader = shader.vertexShader
          .replace("void main() {", "uniform float uSpeed;\nvoid main() {")
          .replace(
            "#include <begin_vertex>",
            [
              "#include <begin_vertex>",
              "float stripX = (modelMatrix * vec4(position, 1.0)).x;",
              "transformed.x -= sin(3.14159265 * uv.y) * uSpeed;",
              "transformed.y += 0.12 * cos(0.18 * stripX) - 0.12;",
              "transformed.z -= 0.2 * pow(abs(stripX), 1.25);",
            ].join("\n"),
          );
      };
      material.customProgramCacheKey = () => key;
      return material;
    };

    const panelGeometry = new THREE.PlaneGeometry(1, 1, 16, 16);
    const textures: THREE.Texture[] = [];

    const panels = items.map((item, i) => {
      const group = new THREE.Group();
      group.position.x = wrap(i * STEP + (items.length * STEP) / 2, items.length * STEP) - (items.length * STEP) / 2;
      const material = bend(new THREE.MeshBasicMaterial({ transparent: true, side: THREE.DoubleSide }), "bending-strip-panel");
      const mesh = new THREE.Mesh(panelGeometry, material);
      mesh.scale.set(PANEL_W, PANEL_H, 1);
      mesh.frustumCulled = false;
      mesh.visible = false;
      group.add(mesh);
      strip.add(group);
      return { group, material, mesh, item };
    });

    const css = getComputedStyle(root);
    const cssVar = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
    const theme = {
      foreground: cssVar("--foreground", css.color),
      heading: cssVar("--font-heading", css.fontFamily),
      headingWeight: cssVar("--heading-weight", "500"),
    };
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    let disposed = false;
    const fontsReady = document.fonts.load(`${theme.headingWeight} 40px ${theme.heading}`).catch(() => undefined);

    panels.forEach((panel) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.decoding = "async";
      img.src = panel.item.imageSrc;
      Promise.all([img.decode(), fontsReady])
        .then(() => {
          if (disposed) return;
          const viewUnits = 2 * (camera.position.z - strip.position.z) * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
          const cardPx = (PANEL_W / viewUnits) * host.clientHeight * Math.min(window.devicePixelRatio, 2);
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(Math.min(2048, Math.max(256, cardPx)));
          canvas.height = Math.round((canvas.width * PANEL_H) / PANEL_W);
          drawCard(canvas, img, panel.item, theme);
          const texture = new THREE.CanvasTexture(canvas);
          texture.colorSpace = THREE.SRGBColorSpace;
          texture.anisotropy = maxAniso;
          textures.push(texture);
          panel.material.map = texture;
          panel.material.needsUpdate = true;
          panel.mesh.visible = true;
        })
        .catch(() => undefined);
    });

    let velocity = 0;
    const push = (d: number) => {
      velocity = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, velocity + d));
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") push(70);
      else if (e.key === "ArrowLeft" || e.key === "ArrowUp") push(-70);
      else return;
      e.preventDefault();
    };

    const drag = { id: -1, last: 0, moved: false };
    const onDown = (e: PointerEvent) => {
      if (drag.id !== -1) return;
      Object.assign(drag, { id: e.pointerId, last: e.clientX, moved: false });
      host.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.last;
      if (drag.moved || Math.abs(dx) >= 6) {
        drag.moved = true;
        push(-0.315 * dx);
      }
      drag.last = e.clientX;
    };
    const onUp = (e: PointerEvent) => {
      if (drag.id !== e.pointerId) return;
      drag.id = -1;
      if (host.hasPointerCapture(e.pointerId)) host.releasePointerCapture(e.pointerId);
    };

    root.addEventListener("keydown", onKey);
    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);
    host.addEventListener("lostpointercapture", onUp);

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2) * budget.scale());
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(root);

    const span = items.length * STEP;
    let raf = 0;
    let last = performance.now();
    let lastDrawn = -1;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const f = Math.max(0, Math.min((now - last) / (1000 / 60), 3));
      last = now;
      if (!visible || document.hidden) {
        lastDrawn = -1;
        return;
      }
      if (lastDrawn > 0 && budget.measure(now - lastDrawn)) resize();
      lastDrawn = now;

      const drift = reduce ? 0 : DRIFT;
      velocity += (drift - velocity) * (1 - Math.pow(0.92, f));
      const shift = -0.0026 * velocity;
      speed.value = reduce ? 0 : -shift;
      for (const { group } of panels) group.position.x = wrap(group.position.x + shift * f + span / 2, span) - span / 2;

      renderer.render(scene, camera);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      root.removeEventListener("keydown", onKey);
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      host.removeEventListener("lostpointercapture", onUp);
      panels.forEach((p) => p.material.dispose());
      textures.forEach((t) => t.dispose());
      panelGeometry.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [items]);

  return (
    <div
      ref={rootRef}
      role="region"
      aria-roledescription="gallery"
      aria-label={ariaLabel}
      tabIndex={0}
      className={`relative h-full min-h-[100svh] w-full overflow-hidden bg-background text-foreground outline-none ${className}`}
    >
      <div ref={hostRef} className="absolute inset-0 cursor-grab touch-pan-y" />
      <ul className="sr-only">
        {items.map((item, i) => (
          <li key={`${item.imageSrc}-${i}`}>
            <p>{item.title}</p>
            {item.imageAlt ? <p>{item.imageAlt}</p> : null}
          </li>
        ))}
      </ul>
    </div>
  );
};

export default BendingPortraitStrip;
