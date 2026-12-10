"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";

type BendItem = { imageSrc: string; imageAlt?: string };

type VelocityBendCarouselProps = {
  items: BendItem[];
  title: string;
  mutedTitle?: string;
  ariaLabel?: string;
  className?: string;
};

const MOTION = { wheel: 0.4, drag: 1.95, smoothing: 0.105, bend: 0.00009, maxBend: 0.27, fade: 0.38 };
const SEGMENTS = 16;

const VERTEX = `
precision highp float;

attribute vec2 aPosition;
attribute vec2 aUv;

uniform vec2 uViewport;
uniform vec4 uCard;
uniform float uBend;

varying vec2 vUv;

const float PI = 3.141592653589793;

void main() {
  vec2 point = uCard.xy + (aPosition + 0.5) * uCard.zw;
  vec2 projected = vec2(
    point.x / uViewport.x * 2.0 - 1.0,
    1.0 - point.y / uViewport.y * 2.0
  );

  float viewportArc = cos(clamp(projected.x, -1.0, 1.0) * PI * 0.5);
  float perspective = 1.0 - viewportArc * uBend;

  vUv = aUv;
  gl_Position = vec4(projected, 0.0, perspective);
}
`;

const FRAGMENT = `
precision mediump float;

uniform sampler2D uTexture;
uniform vec2 uCardSize;
uniform vec2 uImageSize;
uniform float uRadius;

varying vec2 vUv;

vec2 coverUv(vec2 uv, vec2 frameSize, vec2 imageSize) {
  float frameRatio = frameSize.x / frameSize.y;
  float imageRatio = imageSize.x / imageSize.y;

  if (imageRatio > frameRatio) {
    uv.x = (uv.x - 0.5) * frameRatio / imageRatio + 0.5;
  } else {
    uv.y = (uv.y - 0.5) * imageRatio / frameRatio + 0.5;
  }

  return uv;
}

float roundedAlpha(vec2 uv, vec2 size, float radius) {
  vec2 point = (uv - 0.5) * size;
  vec2 bounds = size * 0.5 - radius;
  vec2 edge = abs(point) - bounds;
  float distance = length(max(edge, 0.0))
    + min(max(edge.x, edge.y), 0.0)
    - radius;

  return 1.0 - smoothstep(-1.0, 1.0, distance);
}

void main() {
  vec4 color = texture2D(uTexture, coverUv(vUv, uCardSize, uImageSize));
  float alpha = roundedAlpha(vUv, uCardSize, uRadius);
  gl_FragColor = vec4(color.rgb, color.a * alpha);
}
`;

const createGrid = () => {
  const vertices: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let y = 0; y <= SEGMENTS; y += 1) {
    for (let x = 0; x <= SEGMENTS; x += 1) {
      const u = x / SEGMENTS;
      const v = y / SEGMENTS;
      vertices.push(u - 0.5, v - 0.5);
      uvs.push(u, 1 - v);
    }
  }
  for (let y = 0; y < SEGMENTS; y += 1) {
    for (let x = 0; x < SEGMENTS; x += 1) {
      const topLeft = y * (SEGMENTS + 1) + x;
      const topRight = topLeft + 1;
      const bottomLeft = topLeft + SEGMENTS + 1;
      const bottomRight = bottomLeft + 1;
      indices.push(topLeft, bottomLeft, topRight, topRight, bottomLeft, bottomRight);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("aPosition", new THREE.Float32BufferAttribute(vertices, 2));
  geometry.setAttribute("aUv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
};

const wrap = (value: number, minimum: number, maximum: number) => {
  const range = maximum - minimum;
  return ((((value - minimum) % range) + range) % range) + minimum;
};

const VelocityBendCarousel = ({ items, title, mutedTitle, ariaLabel = "Photo carousel", className = "" }: VelocityBendCarouselProps) => {
  const stageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stage = stageRef.current;
    const track = trackRef.current;
    if (!stage || !track) return;
    const cards = [...track.querySelectorAll<HTMLElement>("[data-warp-card]")];
    if (cards.length < 2) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, depth: false, stencil: false, premultipliedAlpha: false, powerPreference: "high-performance" });
    } catch {
      return;
    }
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const controller = new AbortController();
    const { signal } = controller;
    const canvas = renderer.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.className = "pointer-events-none absolute left-0 z-[1] block w-full max-w-none";
    renderer.setClearColor(0x000000, 0);
    stage.prepend(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.Camera();
    const geometry = createGrid();
    const shared = { uViewport: { value: new THREE.Vector2(1, 1) }, uBend: { value: 0 } };

    let animationFrame = 0;
    let lastFrameTime = 0;
    let target = 0;
    let current = 0;
    let cycleWidth = 1;
    let gap = 0;
    let viewportWidth = 1;
    let dragging = false;
    let pointerId = -1;
    let pointerX = 0;
    let dragDistance = 0;
    let ignoreClickUntil = 0;
    let lost = false;

    const states = cards.flatMap((card) => {
      const media = card.querySelector<HTMLElement>("[data-warp-media]");
      const image = media?.querySelector("img");
      if (!media || !image) return [];
      const material = new THREE.RawShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: {
          ...shared,
          uTexture: { value: null as THREE.Texture | null },
          uCard: { value: new THREE.Vector4() },
          uCardSize: { value: new THREE.Vector2(1, 1) },
          uImageSize: { value: new THREE.Vector2(1, 1) },
          uRadius: { value: 0 },
        },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(geometry, material);
      mesh.frustumCulled = false;
      mesh.visible = false;
      scene.add(mesh);
      return [{ card, media, image, material, mesh, texture: null as THREE.Texture | null, cardBaseX: 0, mediaBaseX: 0, mediaOffsetX: 0, y: 0, width: 1, height: 1 }];
    });

    const draw = (bend: number) => {
      shared.uBend.value = reduce ? 0 : bend;
      states.forEach((state) => {
        const minimum = -state.width - gap;
        const maximum = cycleWidth - state.width - gap;
        const mediaX = wrap(state.mediaBaseX - current, minimum, maximum);
        const cardX = mediaX - state.mediaOffsetX;
        state.card.style.transform = `translate3d(${cardX - state.cardBaseX}px, 0, 0)`;
        const show = !!state.texture && mediaX + state.width >= -state.width && mediaX <= viewportWidth + state.width;
        state.mesh.visible = show;
        if (show) state.material.uniforms.uCard.value.set(mediaX, state.y, state.width, state.height);
      });
      if (!lost) renderer.render(scene, camera);
    };

    const tick = (time: number) => {
      animationFrame = 0;
      const frameRatio = lastFrameTime ? Math.min((time - lastFrameTime) / (1000 / 60), 2.5) : 1;
      lastFrameTime = time;
      current += (target - current) * Math.min(MOTION.smoothing * frameRatio, 1);
      const lag = target - current;
      const sourceDiff = Math.abs(lag) * 0.0019;
      const bend = Math.min(Math.abs(lag) * MOTION.bend, MOTION.maxBend);
      track.style.opacity = String(Math.max(0, 1 - sourceDiff * MOTION.fade));
      if (Math.abs(current) > cycleWidth * 50) {
        const shift = Math.trunc(current / cycleWidth) * cycleWidth;
        current -= shift;
        target -= shift;
      }
      if (Math.abs(target - current) < 0.05) {
        current = target;
        track.style.opacity = "1";
        draw(0);
        return;
      }
      draw(bend);
      animationFrame = requestAnimationFrame(tick);
    };

    const wake = () => {
      if (animationFrame) return;
      lastFrameTime = 0;
      animationFrame = requestAnimationFrame(tick);
    };

    const uploadTexture = (state: (typeof states)[number]) => {
      if (!state.image.complete || !state.image.naturalWidth) return;
      const texture = new THREE.Texture(state.image);
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      state.texture?.dispose();
      state.texture = texture;
      state.material.uniforms.uTexture.value = texture;
      state.material.uniforms.uImageSize.value.set(state.image.naturalWidth, state.image.naturalHeight);
      state.image.style.opacity = "0";
      state.media.style.background = "transparent";
      draw(Math.min(Math.abs(target - current) * MOTION.bend, MOTION.maxBend));
    };

    states.forEach((state) => {
      state.image.addEventListener("load", () => uploadTexture(state), { signal });
      uploadTexture(state);
    });

    const measure = () => {
      const stageRect = stage.getBoundingClientRect();
      const bendRoom = (stageRect.height * MOTION.maxBend) / (1 - MOTION.maxBend) / 2;
      const canvasTop = stageRect.top - bendRoom;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
      viewportWidth = Math.max(stageRect.width, 1);
      const viewportHeight = Math.max(stageRect.height + bendRoom * 2, 1);
      canvas.style.top = `${-bendRoom}px`;
      canvas.style.height = `${viewportHeight}px`;
      gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
      states.forEach((state) => {
        const mediaRect = state.media.getBoundingClientRect();
        state.cardBaseX = state.card.offsetLeft;
        state.mediaOffsetX = state.media.offsetLeft;
        state.mediaBaseX = state.cardBaseX + state.mediaOffsetX;
        state.y = mediaRect.top - canvasTop;
        state.width = mediaRect.width;
        state.height = mediaRect.height;
        state.material.uniforms.uCardSize.value.set(state.width, state.height);
        state.material.uniforms.uRadius.value = Number.parseFloat(getComputedStyle(state.media).borderTopLeftRadius) || 0;
      });
      const first = states[0];
      const last = states[states.length - 1];
      cycleWidth = Math.max(last.card.offsetLeft + last.card.offsetWidth - first.card.offsetLeft + gap, 1);
      shared.uViewport.value.set(viewportWidth, viewportHeight);
      renderer.setPixelRatio(dpr);
      renderer.setSize(viewportWidth, viewportHeight, false);
      draw(Math.min(Math.abs(target - current) * MOTION.bend, MOTION.maxBend));
    };

    const resizeObserver = new ResizeObserver(measure);
    resizeObserver.observe(stage);
    resizeObserver.observe(track);
    measure();

    stage.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        let delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
        if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) delta *= 16;
        if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) delta *= viewportWidth;
        target += delta * MOTION.wheel;
        wake();
      },
      { passive: false, signal },
    );
    stage.addEventListener(
      "pointerdown",
      (event) => {
        if (event.button !== 0) return;
        dragging = true;
        pointerId = event.pointerId;
        pointerX = event.clientX;
        dragDistance = 0;
        stage.style.cursor = "grabbing";
        stage.setPointerCapture?.(pointerId);
      },
      { signal },
    );
    stage.addEventListener(
      "pointermove",
      (event) => {
        if (!dragging || event.pointerId !== pointerId) return;
        const delta = event.clientX - pointerX;
        pointerX = event.clientX;
        dragDistance += Math.abs(delta);
        target -= delta * MOTION.drag;
        wake();
      },
      { signal },
    );
    const releasePointer = (event: PointerEvent) => {
      if (!dragging || event.pointerId !== pointerId) return;
      dragging = false;
      stage.style.cursor = "";
      if (stage.hasPointerCapture?.(pointerId)) stage.releasePointerCapture(pointerId);
      pointerId = -1;
      if (dragDistance > 8) ignoreClickUntil = performance.now() + 120;
    };
    stage.addEventListener("pointerup", releasePointer, { signal });
    stage.addEventListener("pointercancel", releasePointer, { signal });
    stage.addEventListener(
      "click",
      (event) => {
        if (performance.now() > ignoreClickUntil) return;
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true, signal },
    );
    canvas.addEventListener(
      "webglcontextlost",
      (event) => {
        event.preventDefault();
        lost = true;
        states.forEach((state) => {
          state.image.style.opacity = "";
          state.media.style.background = "";
        });
      },
      { signal },
    );

    return () => {
      controller.abort();
      resizeObserver.disconnect();
      cancelAnimationFrame(animationFrame);
      states.forEach((state) => {
        state.card.style.removeProperty("transform");
        state.image.style.removeProperty("opacity");
        state.media.style.removeProperty("background");
        state.texture?.dispose();
        state.material.dispose();
      });
      track.style.removeProperty("opacity");
      stage.style.removeProperty("cursor");
      geometry.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      canvas.remove();
    };
  }, [items]);

  return (
    <section aria-label={ariaLabel} className={`relative isolate w-full overflow-hidden py-[6rem] max-[879px]:py-[3.5rem] ${className}`}>
      <header className="mx-auto mb-[6.75rem] box-border max-w-[90rem] px-[3.5rem] max-[879px]:mb-[3.5rem] max-[879px]:px-[2rem] max-[767px]:mb-[4.625rem] max-[767px]:px-[1.25rem]">
        <h2 className="m-0 max-w-[17em] text-[clamp(2rem,4.2vw,3.5rem)] leading-[0.98] tracking-[-0.03em] text-balance text-foreground">
          {title}
          {mutedTitle ? <em className="ml-[0.25em] not-italic text-muted-foreground">{mutedTitle}</em> : null}
        </h2>
      </header>
      <div ref={stageRef} data-lenis-prevent className="relative cursor-grab touch-pan-y select-none">
        <div ref={trackRef} role="list" className="relative z-[2] flex w-max items-start gap-[1.25rem] max-[640px]:gap-[0.875rem]">
          {items.map((item, index) => (
            <article key={`${item.imageSrc}-${index}`} role="listitem" data-warp-card className="w-[28vw] flex-none will-change-transform max-[1399px]:w-[32vw] max-[879px]:w-[44vw] max-[640px]:w-[72vw]">
              <div data-warp-media className="relative aspect-[0.9] overflow-hidden rounded-[var(--radius-image)] bg-card">
                <img src={item.imageSrc} alt={item.imageAlt ?? ""} crossOrigin="anonymous" loading="eager" decoding="async" draggable={false} className="block h-full w-full max-w-full object-cover" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
};

export default VelocityBendCarousel;
