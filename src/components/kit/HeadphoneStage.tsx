"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { headphoneState, setHeadphonesLoaded, type HeadphoneCard, type HeadphonePose, type HeadphoneSlot } from "./headphoneStore";
import { HEADPHONES_URL, loadHeadphones, studioLight, type Colorway, type Headphones } from "./headphoneModel";
import { useWebildHold } from "./webildReady";

type HeadphoneStageProps = { colorways: Colorway[]; src?: string };
type Slot = { el: HTMLElement; data: HeadphoneSlot };
type Card = { canvas: HTMLCanvasElement; box: Element; pose: HeadphoneCard };

const FOV = 18;
const DEG = Math.PI / 180;
const DISTANCE = 30;
const POSE: Required<Omit<HeadphonePose, "color">> = { rx: 0, ry: 0, rz: 0, scale: 1, fx: 0, fy: 0, opacity: 1, light: 0.85 };
const COLORS = 8;

const VEIL_VERTEX = `
varying vec2 vAt;
void main() {
  vAt = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const VEIL_FRAGMENT = `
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

const GLOSS_FRAGMENT = `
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

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);

const colorCache = new Map<string, number[]>();
const rgbOf = (hex: string) => {
  let value = colorCache.get(hex);
  if (!value) {
    value = new THREE.Color(hex).toArray() as number[];
    colorCache.set(hex, value);
  }
  return value;
};

const HeadphoneStage = ({ colorways, src = HEADPHONES_URL }: HeadphoneStageProps) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const ready = useWebildHold();

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      headphoneState.shown = 1;
      setHeadphonesLoaded(true);
      ready();
      return;
    }
    let ratio = Math.min(window.devicePixelRatio || 1, window.innerWidth < 880 ? 1.5 : 1.75);
    const canvas = renderer.domElement;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.environment = studioLight(renderer);
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 200);
    camera.position.set(0, 0, DISTANCE);
    const shade = new THREE.WebGLRenderTarget(1, 1);
    const flat = new THREE.MeshBasicMaterial({ color: "black", side: THREE.DoubleSide });
    const veilCamera = new THREE.Camera();
    const veil = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({ vertexShader: VEIL_VERTEX, fragmentShader: VEIL_FRAGMENT, uniforms: { uShade: { value: shade.texture }, uCast: { value: 0 }, uAspect: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false }),
    );
    veil.frustumCulled = false;
    const mirror = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    const gloss = new THREE.Mesh(
      veil.geometry,
      new THREE.ShaderMaterial({ vertexShader: VEIL_VERTEX, fragmentShader: GLOSS_FRAGMENT, uniforms: { uGloss: { value: mirror.texture }, uPower: { value: 0 }, uFloor: { value: 0 }, uFade: { value: 0.2 }, uAspect: { value: 1 }, uTint: { value: new THREE.Color() } }, transparent: true, depthTest: false, depthWrite: false }),
    );
    gloss.frustumCulled = false;
    const flip = new THREE.Group();
    scene.add(flip);
    headphoneState.shown = calm ? 1 : 0;
    setHeadphonesLoaded(false);
    const probe: THREE.Vector3[] = [];
    const feet = new Map<string, number>();
    let left = 0;
    let ground = 0;
    let air = 0;
    let steady = 0;
    let waited = 0;

    let model: Headphones | null = null;
    let slots: Slot[] = [];
    let cards: Card[] = [];
    let intro = calm ? 1 : 0;
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    let frame = 0;
    let dead = false;
    let vw = 1;
    let vh = 1;
    let last = performance.now();
    let slow = 0;

    const scan = () => {
      slots = [...document.querySelectorAll<HTMLElement>("[data-hp]")].map((el) => ({ el, data: JSON.parse(el.dataset.hp ?? "{}") as HeadphoneSlot }));
      cards = [...document.querySelectorAll<HTMLCanvasElement>("canvas[data-hp-card]")].flatMap((canvas) => (canvas.nextElementSibling ? [{ canvas, box: canvas.nextElementSibling, pose: JSON.parse(canvas.dataset.hpCard ?? "{}") as HeadphoneCard }] : []));
    };

    const resize = () => {
      vw = host.clientWidth;
      vh = host.clientHeight;
      renderer.setPixelRatio(ratio);
      renderer.setSize(vw, vh, false);
      shade.setSize(Math.max(1, Math.round(vw / 4)), Math.max(1, Math.round(vh / 4)));
      mirror.setSize(Math.max(1, Math.round(vw * 0.7)), Math.max(1, Math.round(vh * 0.7)));
      camera.aspect = vw / Math.max(1, vh);
      camera.updateProjectionMatrix();
    };

    const colorsOf = (name?: string) => {
      const way = colorways.find((c) => c.name === name) ?? colorways[headphoneState.color] ?? colorways[0];
      return [...rgbOf(way.shell), ...rgbOf(way.cushion), ...rgbOf(way.band)];
    };

    const stateOf = ({ data }: Slot, rect: DOMRect) => {
      const pose = { ...POSE, ...data };
      const wide = model ? model.size.x / model.size.y : 0.9;
      const px = Math.min(rect.height, rect.width / wide) * pose.scale;
      return [rect.left + rect.width / 2 - pose.fx * px, rect.top + rect.height / 2 + pose.fy * px, px, pose.rx, pose.ry, pose.rz, pose.opacity, pose.light, ...colorsOf(data.color)];
    };

    const lowest = (m: number[]) => probe.reduce((least, p) => Math.min(least, m[1] * p.x + m[5] * p.y + m[9] * p.z), 0);

    const footOf = (v: number[]) => {
      const key = `${v[3]} ${v[4]} ${v[5]}`;
      let foot = feet.get(key);
      if (foot === undefined) {
        foot = -lowest(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(v[3] * DEG, v[4] * DEG, v[5] * DEG)).elements) / (model?.size.y ?? 1);
        feet.set(key, foot);
      }
      return foot;
    };

    const resolve = () => {
      const keys = slots.flatMap((slot) => {
        const rect = slot.el.getBoundingClientRect();
        if (rect.width <= 2 || rect.height <= 2) return [];
        const row = (slot.el.parentElement ?? slot.el).getBoundingClientRect();
        const at = row.top + row.height / 2 - vh / 2;
        const v = stateOf(slot, rect);
        v[1] -= at;
        return [{ at, v }];
      });
      if (!keys.length) return null;
      const home = keys[0].v;
      air = home[2] * 0.025;
      ground = home[1] + home[2] * footOf(home) + air;
      keys.slice(1).forEach(({ v }) => {
        v[1] = ground - air - v[2] * footOf(v);
      });
      const slope = (k: number, n: number) => (keys[k + 1].v[n] - keys[k].v[n]) / Math.max(1, keys[k + 1].at - keys[k].at);
      const speed = (k: number, n: number) => {
        if (n === 1 || keys.length < 2) return 0;
        if (k === 0) return slope(0, n);
        if (k === keys.length - 1) return slope(k - 1, n);
        const before = slope(k - 1, n);
        const after = slope(k, n);
        return before * after > 0 ? (2 * before * after) / (before + after) : 0;
      };
      let i = 0;
      while (i < keys.length - 1 && keys[i + 1].at <= 0) i += 1;
      const a = keys[i];
      const b = keys[i + 1];
      left = b ? 0 : Math.max(0, -a.at);
      if (!b || a.at > 0) {
        const v = [...a.v];
        v[1] += a.at;
        v[4] += speed(i, 4) * Math.max(0, -a.at);
        return v;
      }
      const span = Math.max(1, b.at - a.at);
      const t = clamp01(-a.at / span);
      const s = t * t * (3 - 2 * t);
      const tone = ease(clamp01((t - 0.2) / 0.45));
      return a.v.map((value, n) => (n >= COLORS ? lerp(value, b.v[n], tone) : lerp(value, b.v[n], s) + span * t * (1 - t) * (speed(i, n) * (1 - t) - speed(i + 1, n) * t)));
    };

    const drawCards = (built: Headphones, time: number) => {
      const shown = cards.map((card) => ({ ...card, view: card.canvas.getBoundingClientRect() })).filter(({ view }) => view.width > 2 && view.bottom > 0 && view.top < vh && view.right > 2 && view.left < vw - 2);
      if (!shown.length) return;
      const { root } = built;
      shown.forEach(({ canvas, box, pose, view }) => {
        const rect = box.getBoundingClientRect();
        const fit = Math.min(1, vw / view.width, vh / view.height);
        const w = view.width * fit;
        const h = view.height * fit;
        const wide = Math.round(w * ratio);
        const tall = Math.round(h * ratio);
        if (canvas.width !== wide) canvas.width = wide;
        if (canvas.height !== tall) canvas.height = tall;
        const px = Math.min(rect.height, rect.width / (built.size.x / built.size.y)) * (pose.scale ?? 1) * fit * (view.width < 1000 ? 0.8 : 1);
        const unit = (2 * DISTANCE * Math.tan((FOV * DEG) / 2)) / h;
        const x = (rect.left + rect.width / 2 - view.left) * fit - (pose.fx ?? 0) * px;
        const y = (rect.top + rect.height / 2 - view.top) * fit + (pose.fy ?? 0) * px;
        const moves = !calm && !pose.still;
        const slide = moves ? (view.left + view.width / 2 - vw / 2) / vw : 0;
        const rise = moves ? (view.top + view.height / 2 - vh / 2) / vh : 0;
        const turn = pose.color ? 0 : 360 * ease(headphoneState.spin);
        root.scale.setScalar((px / built.size.y) * unit);
        root.position.set((x - w / 2) * unit, (h / 2 - y) * unit, 0);
        root.rotation.set(((pose.rx ?? 0) + rise * 10 + pointer.y * 2) * DEG, ((pose.ry ?? 0) + slide * 46 + rise * 22 + pointer.x * 4 + (calm ? 0 : Math.sin(time * 0.5) * 1.6) - turn) * DEG, (pose.rz ?? 0) * DEG);
        scene.environmentIntensity = pose.light ?? POSE.light;
        built.tint(colorsOf(pose.color));
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setViewport(0, 0, w, h);
        renderer.render(scene, camera);
        const context = canvas.getContext("2d");
        context?.clearRect(0, 0, wide, tall);
        context?.drawImage(renderer.domElement, 0, renderer.domElement.height - tall, wide, tall, 0, 0, wide, tall);
      });
      renderer.setViewport(0, 0, vw, vh);
      camera.aspect = vw / Math.max(1, vh);
      camera.updateProjectionMatrix();
    };

    const draw = (now: number) => {
      if (dead) return;
      frame = requestAnimationFrame(draw);
      const raw = now - last;
      const dt = Math.min(0.1, raw / 1000);
      last = now;
      if (!model || document.hidden) return;
      if (intro === 0 && steady < 4 && waited < 40) {
        steady = raw < 26 ? steady + 1 : 0;
        waited += 1;
        return;
      }
      const v = resolve();
      if (!v) return;
      intro = Math.min(1, intro + Math.min(dt, 1 / 30) / 1.5);
      headphoneState.shown = intro;
      const arrive = 1 - Math.pow(1 - intro, 4);
      const grow = 1 + 2.2 * Math.pow(intro - 1, 3) + 1.2 * Math.pow(intro - 1, 2);
      const opacity = v[1] + v[2] < 0 ? 0 : clamp01(v[6]) * clamp01(intro * 8);
      scene.environmentRotation.y = (1 - arrive) * 2.6;
      host.style.opacity = opacity.toFixed(3);
      pointer.x = lerp(pointer.x, pointer.tx, 1 - Math.exp(-dt * 3));
      pointer.y = lerp(pointer.y, pointer.ty, 1 - Math.exp(-dt * 3));
      headphoneState.spin = calm ? 0 : Math.max(0, headphoneState.spin - dt / 1.1);

      slow = raw > 24 && raw < 200 ? slow + 1 : Math.max(0, slow - 0.5);
      if (slow > 45 && ratio > 0.8) {
        ratio = Math.max(0.75, ratio * 0.8);
        slow = 0;
        resize();
      }

      const time = now / 1000;
      drawCards(model, time);
      if (opacity < 0.004) return;
      const unit = (2 * DISTANCE * Math.tan((FOV * DEG) / 2)) / vh;
      const sway = calm ? 0 : 1 / Math.max(1, v[2] / vh);
      const { root } = model;
      root.scale.setScalar((v[2] / model.size.y) * unit * lerp(0.06, 1, grow));
      root.position.set((v[0] - vw / 2) * unit, (vh / 2 - v[1] + Math.sin(time * 0.9) * 5 * sway + (1 - arrive) * v[2] * 0.12) * unit, 0);
      root.rotation.set((v[3] + pointer.y * 4 * sway + (1 - arrive) * 35 + Math.cos(time * 0.5) * 1.2 * sway) * DEG, (v[4] + pointer.x * 7 * sway - (1 - arrive) * 360 + Math.sin(time * 0.4) * 2.4 * sway) * DEG, v[5] * DEG);
      scene.environmentIntensity = v[7] * clamp01(intro * 5);
      model.tint(v.slice(COLORS));
      root.updateMatrix();
      const floor = ground - left;
      const sunk = vh / 2 - (root.position.y + lowest(root.matrix.elements)) / unit - (floor - air);
      const soft = Math.max(0, 24 - Math.abs(sunk)) / 24;
      root.position.y += (Math.max(0, sunk) + soft * soft * 6) * unit;
      const cast = 0.85 * arrive * clamp01(1 - window.scrollY / (vh * 0.6));
      if (cast > 0.01) {
        scene.overrideMaterial = flat;
        renderer.setRenderTarget(shade);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        scene.overrideMaterial = null;
        veil.material.uniforms.uCast.value = cast;
        veil.material.uniforms.uAspect.value = vw / Math.max(1, vh);
      }
      const power = clamp01(intro * 3 - 1.4) * clamp01(1 - left / (vh * 0.4));
      if (power > 0.01) {
        const turned = scene.environmentRotation.y;
        flip.add(root);
        flip.scale.y = -1;
        flip.position.y = 2 * (vh / 2 - floor) * unit;
        scene.environmentRotation.set(0, turned, Math.PI);
        renderer.setRenderTarget(mirror);
        renderer.render(scene, camera);
        renderer.setRenderTarget(null);
        scene.environmentRotation.set(0, turned, 0);
        scene.add(root);
        const look = gloss.material.uniforms;
        look.uPower.value = power;
        look.uFloor.value = 1 - floor / vh;
        look.uFade.value = (air * 13.6) / vh;
        look.uAspect.value = vw / Math.max(1, vh);
        look.uTint.value.fromArray(v, COLORS);
      }
      renderer.autoClear = false;
      renderer.clear();
      if (cast > 0.01) renderer.render(veil, veilCamera);
      if (power > 0.01) renderer.render(gloss, veilCamera);
      renderer.render(scene, camera);
      renderer.autoClear = true;
    };

    const observer = new ResizeObserver(() => {
      resize();
      scan();
    });
    observer.observe(host);
    const mutations = new MutationObserver(scan);
    mutations.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-hp", "data-hp-card"] });
    const lost = (event: Event) => {
      event.preventDefault();
      host.style.visibility = "hidden";
    };
    const restored = () => {
      host.style.visibility = "";
    };
    const follow = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" || calm) return;
      pointer.tx = (event.clientX / vw) * 2 - 1;
      pointer.ty = (event.clientY / vh) * 2 - 1;
    };
    window.addEventListener("pointermove", follow, { passive: true });
    canvas.addEventListener("webglcontextlost", lost);
    canvas.addEventListener("webglcontextrestored", restored);
    resize();
    scan();

    loadHeadphones(src)
      .then(async (built) => {
        if (dead) return;
        scene.add(built.root);
        built.root.children.forEach((child) => {
          const at = (child as THREE.Mesh).geometry.attributes.position;
          const gap = Math.max(1, Math.floor(at.count / 150));
          child.updateMatrix();
          for (let i = 0; i < at.count; i += gap) probe.push(new THREE.Vector3().fromBufferAttribute(at, i).applyMatrix4(child.matrix));
        });
        host.style.opacity = "0";
        await renderer.compileAsync(scene, camera);
        if (dead) return;
        renderer.setRenderTarget(mirror);
        const mirrored = renderer.compileAsync(scene, camera);
        renderer.setRenderTarget(null);
        await Promise.all([mirrored, Promise.race([document.fonts.ready, new Promise((done) => window.setTimeout(done, 1200))])]);
        if (dead) return;
        renderer.setRenderTarget(mirror);
        renderer.render(scene, camera);
        scene.overrideMaterial = flat;
        renderer.setRenderTarget(shade);
        renderer.render(scene, camera);
        scene.overrideMaterial = null;
        renderer.setRenderTarget(null);
        renderer.render(veil, veilCamera);
        renderer.render(gloss, veilCamera);
        renderer.render(scene, camera);
        model = built;
        setHeadphonesLoaded(true);
        await new Promise((done) => window.setTimeout(done, 250));
        if (dead) return;
        ready();
        frame = requestAnimationFrame(draw);
      })
      .catch((error) => {
        console.warn("HeadphoneStage: could not load the model", error);
        headphoneState.shown = 1;
        setHeadphonesLoaded(true);
        ready();
      });

    return () => {
      dead = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      mutations.disconnect();
      window.removeEventListener("pointermove", follow);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      model?.dispose();
      scene.environment?.dispose();
      shade.dispose();
      flat.dispose();
      veil.geometry.dispose();
      veil.material.dispose();
      mirror.dispose();
      gloss.material.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [colorways, src, ready]);

  return <div ref={hostRef} aria-hidden="true" data-model-stage className="pointer-events-none fixed inset-x-0 top-0 z-10 h-lvh" />;
};

export default HeadphoneStage;
