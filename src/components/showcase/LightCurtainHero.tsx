"use client";

import { Fragment, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { SplitText } from "gsap/SplitText";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { frameBudget } from "@/components/kit/frameBudget";

gsap.registerPlugin(SplitText);

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type Action = { text: string; href: string };

export type LightCurtainStop = [number, string];

type LightCurtainHeroProps = {
  title: string;
  description: string;
  primaryButton: Action;
  colours?: LightCurtainStop[];
  ariaLabel?: string;
  className?: string;
};

const LIGHT_CURTAIN_COOL: LightCurtainStop[] = [
  [0.183, "#000000"],
  [0.283, "#00155f"],
  [0.3, "#002174"],
  [0.4, "#00a8fc"],
  [0.45, "#e0e2fd"],
  [0.5, "#c9bdff"],
  [0.55, "#8f63ff"],
  [0.64, "#5c2fd8"],
  [0.76, "#2d1474"],
  [0.9, "#0b0522"],
  [1, "#000000"],
];

const DRAW_TIME = 2;
const DRAW_EASE: [number, number, number, number] = [0.455, 0.03, 0.515, 0.955];
const SOFT_FRONT = 0.14;
const TIP_GLOW = 0.7;
const TIP_TIME = 0.5;
const CURTAIN_DELAY = 0.1;
const CURTAIN_TIME = 1.4;
const CURTAIN_EASE: [number, number, number, number] = [0.215, 0.61, 0.355, 1];
const INTRO_DELAY = 0.3;
const TEXT_DELAY = 0.5;
const TEXT_TIME = 1.5;
const TEXT_STAGGER = 0.055;
const SOFTNESS = 2;
const GRAIN = 0.15;
const POINTER_LAG = 0.4;
const POINTER_REACH = 260;
const SAMPLES = 440;
const ROOM_DRAWN_FOR = 0.787;

const QUAD_VERTEX = `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const STRIP_VERTEX = `
attribute vec3 aSide;
uniform vec2 uSize;
varying vec3 vSide;
void main() {
  vSide = aSide;
  gl_Position = vec4(position.x / uSize.x * 2.0 - 1.0, 1.0 - position.y / uSize.y * 2.0, 0.0, 1.0);
}`;

const STRIP_FRAGMENT = `
uniform sampler2D uProfile;
uniform float uRows;
uniform float uStore;
varying vec3 vSide;
void main() {
  float along = (vSide.x * 0.5 + 0.5) * (255.0 / 256.0) + 0.5 / 256.0;
  vec2 p = texture2D(uProfile, vec2(along, (floor(vSide.z + 0.5) + 0.5) / uRows)).rg;
  float cover = p.g * vSide.y * uStore;
  gl_FragColor = vec4(p.r * cover, cover, 0.0, 1.0);
}`;

const BLUR_FRAGMENT = `
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
varying vec2 vUv;
void main() {
  float k = 0.5 / (uSigma * uSigma);
  vec2 sum = vec2(0.0);
  float total = 0.0;
  for (int i = -12; i <= 12; i++) {
    float d = float(i);
    float weight = exp(-d * d * k);
    sum += texture2D(uTex, vUv + uStep * d).rg * weight;
    total += weight;
  }
  gl_FragColor = vec4(sum / total, 0.0, 1.0);
}`;

const FINAL_FRAGMENT = `
uniform sampler2D uField;
uniform sampler2D uColours;
uniform float uGrain;
uniform float uCover;
varying vec2 vUv;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
void main() {
  vec4 f = texture2D(uField, vUv);
  float heat = clamp(f.r / max(f.g, 0.0004), 0.0, 1.0);
  vec2 cell = floor(gl_FragCoord.xy);
  heat += uGrain * 0.5 * (hash(cell) + hash(cell + 71.0)) * (1.0 - heat);
  vec3 colour = texture2D(uColours, vec2((clamp(heat, 0.0, 1.0) * 255.0 + 0.5) / 256.0, 0.5)).rgb;
  float cover = clamp(f.g * uCover, 0.0, 1.0);
  gl_FragColor = vec4(colour * cover, cover);
}`;

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

const smooth = (from: number, to: number, value: number) => {
  const x = clamp((value - from) / (to - from), 0, 1);
  return x * x * (3 - 2 * x);
};

const crest = (x: number) => {
  const s = 0.5 + 0.5 * Math.sin(x);
  return s * s;
};

const easing = ([x1, y1, x2, y2]: [number, number, number, number]) => {
  const along = (a: number, b: number, t: number) => (((1 - 3 * b + 3 * a) * t + 3 * b - 6 * a) * t + 3 * a) * t;
  return (progress: number) => {
    if (progress <= 0) return 0;
    if (progress >= 1) return 1;
    let low = 0;
    let high = 1;
    for (let step = 0; step < 24; step++) {
      const middle = (low + high) / 2;
      if (along(x1, x2, middle) < progress) low = middle;
      else high = middle;
    }
    return along(y1, y2, (low + high) / 2);
  };
};

const curve = (knots: number[][]) => {
  const n = knots.length;
  const xs = knots.map((knot) => knot[0]);
  const ys = knots.map((knot) => knot[1]);
  const slopes: number[] = [];
  for (let i = 0; i < n - 1; i++) slopes.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const tangents = [slopes[0]];
  for (let i = 1; i < n - 1; i++) tangents.push(slopes[i - 1] * slopes[i] <= 0 ? 0 : (slopes[i - 1] + slopes[i]) / 2);
  tangents.push(slopes[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slopes[i] === 0) {
      tangents[i] = tangents[i + 1] = 0;
      continue;
    }
    const a = tangents[i] / slopes[i];
    const b = tangents[i + 1] / slopes[i];
    const reach = a * a + b * b;
    if (reach > 9) {
      const k = 3 / Math.sqrt(reach);
      tangents[i] = k * a * slopes[i];
      tangents[i + 1] = k * b * slopes[i];
    }
  }
  return (x: number) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const span = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / span;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * span * tangents[i] + (3 * t2 - 2 * t3) * ys[i + 1] + (t3 - t2) * span * tangents[i + 1];
  };
};

const profile = ({ heat, cover }: { heat: number[][]; cover: number[][] }) => {
  const cool = -cover[0][0];
  const warm = cover[cover.length - 1][0];
  const across = (px: number) => (px < 0 ? px / cool : px / warm);
  const heatAt = curve(heat.map(([px, value]) => [across(px), value]));
  const coverAt = curve(cover.map(([px, value]) => [across(px), value]));
  return { cool, warm, at: (value: number) => [heatAt(value), coverAt(value)] };
};

const LINE = profile({
  heat: [
    [-44, 0.22],
    [-30, 0.25],
    [-18, 0.29],
    [-9, 0.335],
    [-4, 0.375],
    [0, 0.41],
    [3, 0.455],
    [7, 0.51],
    [12, 0.58],
    [19, 0.67],
    [30, 0.76],
  ],
  cover: [
    [-44, 0],
    [-34, 0.03],
    [-24, 0.1],
    [-15, 0.25],
    [-8, 0.55],
    [-3, 0.92],
    [0, 1],
    [2.5, 0.93],
    [6, 0.62],
    [11, 0.3],
    [17, 0.12],
    [24, 0.035],
    [30, 0],
  ],
});

const CURTAIN = profile({
  heat: [
    [-200, 0.21],
    [-130, 0.25],
    [-70, 0.29],
    [-25, 0.33],
    [0, 0.36],
    [6, 0.38],
  ],
  cover: [
    [-200, 0],
    [-160, 0.05],
    [-115, 0.16],
    [-70, 0.34],
    [-35, 0.56],
    [-12, 0.74],
    [0, 0.8],
    [6, 0],
  ],
});

const colourTable = (colours: LightCurtainStop[]) => {
  const stops = colours.map(([at, hex]) => {
    const value = parseInt(hex.slice(1), 16);
    return [at, (value >> 16) & 255, (value >> 8) & 255, value & 255];
  });
  const table = new Uint8Array(256 * 4);
  for (let i = 0; i < 256; i++) {
    const heat = i / 255;
    let from = stops[0];
    let to = stops[stops.length - 1];
    if (heat <= from[0]) to = from;
    else if (heat >= to[0]) from = to;
    else {
      for (let k = 1; k < stops.length; k++) {
        if (heat <= stops[k][0]) {
          from = stops[k - 1];
          to = stops[k];
          break;
        }
      }
    }
    const span = to[0] - from[0];
    const mix = span > 0 ? (heat - from[0]) / span : 0;
    for (let c = 1; c < 4; c++) table[i * 4 + c - 1] = Math.round(from[c] + (to[c] - from[c]) * mix);
    table[i * 4 + 3] = 255;
  }
  return table;
};

const dataTexture = (data: Uint8Array, width: number, height: number) => {
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.UnsignedByteType);
  texture.minFilter = texture.magFilter = THREE.LinearFilter;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
};

const LightCurtainHero = ({ title, description, primaryButton, colours = LIGHT_CURTAIN_COOL, ariaLabel, className }: LightCurtainHeroProps) => {
  const heroRef = useRef<HTMLElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const copyRef = useRef<HTMLDivElement>(null);
  const colourKey = JSON.stringify(colours);

  useLayoutEffect(() => {
    const hero = heroRef.current;
    const host = hostRef.current;
    const copy = copyRef.current;
    if (!hero || !host || !copy) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const textBlocks = Array.from(hero.querySelectorAll<HTMLElement>("[data-split]"));
    const buttons = Array.from(hero.querySelectorAll<HTMLElement>("[data-button]"));
    let splits: SplitText[] = [];
    let splitWidth = 0;
    let intro: gsap.core.Timeline | null = null;
    let glowStarted = false;
    let destroyed = false;

    const glow = createGlow();

    const restoreCopy = () => {
      splits.forEach((split) => split.revert());
      splits = [];
      gsap.set(buttons, { clearProps: "transform" });
    };

    const handBack = () => {
      if (splits.length && window.innerWidth !== splitWidth) restoreCopy();
    };

    const finishIntro = () => {
      hero.dataset.intro = "done";
      gsap.set(buttons, { clearProps: "transform" });
      gsap.set(
        splits.flatMap((split) => split.lines),
        { clearProps: "transform,willChange" },
      );
      gsap.set(
        splits.flatMap((split) => split.masks),
        { overflow: "visible" },
      );
      handBack();
      window.addEventListener("resize", handBack);
    };

    const start = async () => {
      await document.fonts?.ready;
      if (destroyed) return;
      glow?.remeasure();
      if (reduce) {
        glowStarted = true;
        glow?.still();
        copy.style.visibility = "visible";
        hero.dataset.intro = "done";
        return;
      }
      splitWidth = window.innerWidth;
      splits = textBlocks.map((block) => SplitText.create(block, { type: "lines", mask: "lines", linesClass: "line" }));
      const lines = splits.flatMap((split) => split.lines);
      gsap.set(
        splits.flatMap((split) => split.masks),
        { marginBottom: "-0.18em", overflow: "clip", overflowClipMargin: "0.06em" },
      );
      gsap.set(lines, { paddingBottom: "0.18em", yPercent: 110, willChange: "transform" });
      gsap.set(buttons, { yPercent: 120 });
      copy.style.visibility = "visible";
      intro = gsap.timeline({ delay: INTRO_DELAY, onComplete: finishIntro });
      intro.call(
        () => {
          glowStarted = true;
        },
        undefined,
        0,
      );
      intro.to(lines, { yPercent: 0, duration: TEXT_TIME, ease: "expo.out", stagger: TEXT_STAGGER }, TEXT_DELAY);
      intro.to(buttons, { yPercent: 0, duration: TEXT_TIME, ease: "expo.out", stagger: TEXT_STAGGER }, TEXT_DELAY + lines.length * TEXT_STAGGER);
      hero.dataset.intro = "playing";
    };

    start();

    return () => {
      destroyed = true;
      intro?.kill();
      window.removeEventListener("resize", handBack);
      glow?.stop();
      restoreCopy();
      copy.style.visibility = "";
      hero.dataset.intro = "pending";
    };

    function createGlow() {
      if (!host || !copy) return null;
      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({ alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
      } catch {
        return null;
      }
      const canvas = renderer.domElement;
      canvas.style.cssText = "width:100%;height:100%;display:block";
      host.appendChild(canvas);
      renderer.autoClear = false;
      const budget = frameBudget();

      const halfFloats = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
      const fieldType = halfFloats ? THREE.HalfFloatType : THREE.UnsignedByteType;
      const store = fieldType === THREE.UnsignedByteType ? 0.5 : 1;
      const targetOptions = { type: fieldType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false };
      const field = new THREE.WebGLRenderTarget(2, 2, targetOptions);
      const scratch = new THREE.WebGLRenderTarget(2, 2, targetOptions);

      const colourTexture = dataTexture(colourTable(JSON.parse(colourKey) as LightCurtainStop[]), 256, 1);
      const profiles = [LINE, CURTAIN];
      const strokeRow = 0;
      const curtainRow = 1;
      const profileData = new Uint8Array(256 * profiles.length * 4);
      profiles.forEach((shape, row) => {
        for (let i = 0; i < 256; i++) {
          const [heat, cover] = shape.at((i / 255) * 2 - 1);
          const k = (row * 256 + i) * 4;
          profileData[k] = Math.round(clamp(heat, 0, 1) * 255);
          profileData[k + 1] = Math.round(clamp(cover, 0, 1) * 255);
          profileData[k + 3] = 255;
        }
      });
      const profileTexture = dataTexture(profileData, 256, profiles.length);

      const stripMaterial = new THREE.ShaderMaterial({
        vertexShader: STRIP_VERTEX,
        fragmentShader: STRIP_FRAGMENT,
        uniforms: {
          uProfile: { value: profileTexture },
          uSize: { value: new THREE.Vector2(1, 1) },
          uRows: { value: profiles.length },
          uStore: { value: store },
        },
        side: THREE.DoubleSide,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.AddEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.OneFactor,
        blendDstAlpha: THREE.OneFactor,
      });
      const blurMaterial = new THREE.ShaderMaterial({
        vertexShader: QUAD_VERTEX,
        fragmentShader: BLUR_FRAGMENT,
        uniforms: { uTex: { value: null }, uStep: { value: new THREE.Vector2() }, uSigma: { value: 1 } },
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
      });
      const finalMaterial = new THREE.ShaderMaterial({
        vertexShader: QUAD_VERTEX,
        fragmentShader: FINAL_FRAGMENT,
        uniforms: { uField: { value: field.texture }, uColours: { value: colourTexture }, uGrain: { value: GRAIN }, uCover: { value: 1 / store } },
        depthTest: false,
        depthWrite: false,
        blending: THREE.NoBlending,
      });

      const strokes = [new Float32Array(SAMPLES * 7)];
      const curtains = [new Float32Array(SAMPLES * 7)];
      const stripCount = strokes.length + curtains.length;
      const corners = new Float32Array(stripCount * SAMPLES * 20);
      const interleaved = new THREE.InterleavedBuffer(corners, 5);
      interleaved.setUsage(THREE.DynamicDrawUsage);
      const stripGeometry = new THREE.BufferGeometry();
      stripGeometry.setAttribute("position", new THREE.InterleavedBufferAttribute(interleaved, 2, 0));
      stripGeometry.setAttribute("aSide", new THREE.InterleavedBufferAttribute(interleaved, 3, 2));
      const indices: number[] = [];
      for (let band = 0; band < stripCount * 2; band++) {
        const base = band * SAMPLES * 2;
        for (let i = 0; i < SAMPLES - 1; i++) {
          const a = base + i * 2;
          indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
      stripGeometry.setIndex(indices);
      const stripMesh = new THREE.Mesh(stripGeometry, stripMaterial);
      stripMesh.frustumCulled = false;
      const stripScene = new THREE.Scene();
      stripScene.add(stripMesh);

      const quadGeometry = new THREE.PlaneGeometry(2, 2);
      const quad = new THREE.Mesh(quadGeometry, blurMaterial);
      quad.frustumCulled = false;
      const quadScene = new THREE.Scene();
      quadScene.add(quad);
      const camera = new THREE.Camera();

      const xs = new Float32Array(SAMPLES);
      const ys = new Float32Array(SAMPLES);
      const nx = new Float32Array(SAMPLES);
      const ny = new Float32Array(SAMPLES);

      const pointer = { clientX: 0, clientY: 0, x: 0, y: 0, easedX: 0, easedY: 0, inside: false, seen: false, presence: 0 };
      const curtainShape = { rise: 0, strength: 0 };

      const penAt = easing(DRAW_EASE);
      const riseAt = easing(CURTAIN_EASE);
      const penRun = 1 + SOFT_FRONT;
      const entranceTime = DRAW_TIME + Math.max(TIP_TIME, CURTAIN_DELAY + CURTAIN_TIME);
      const penTime = easing([DRAW_EASE[1], DRAW_EASE[0], DRAW_EASE[3], DRAW_EASE[2]]);
      const passedAt = new Float32Array(SAMPLES);
      for (let i = 0; i < SAMPLES; i++) passedAt[i] = DRAW_TIME * penTime((i / (SAMPLES - 1) + SOFT_FRONT / 2) / penRun);
      const drawn = new Float32Array(SAMPLES);
      const raised = new Float32Array(SAMPLES);
      let sinceStart = 0;

      let width = 0;
      let height = 0;
      let pixelRatio = 1;
      let fieldWidth = 2;
      let fieldHeight = 2;
      let size = 1;
      let lift = 1;
      let entered = false;
      let visible = true;
      let stopped = false;
      let frameId = 0;
      let last = 0;
      let time = 0;

      const measure = () => {
        const nextWidth = host.clientWidth;
        const nextHeight = host.clientHeight;
        const nextRatio = Math.min(window.devicePixelRatio || 1, 2) * budget.scale();
        if (!nextWidth || !nextHeight) return false;
        if (nextWidth === width && nextHeight === height && nextRatio === pixelRatio) return true;
        width = nextWidth;
        height = nextHeight;
        pixelRatio = nextRatio;
        renderer.setPixelRatio(pixelRatio);
        renderer.setSize(width, height, false);
        const fieldScale = clamp(1500 / Math.max(width, height), 0.5, 1);
        fieldWidth = Math.max(2, Math.round(width * fieldScale));
        fieldHeight = Math.max(2, Math.round(height * fieldScale));
        field.setSize(fieldWidth, fieldHeight);
        scratch.setSize(fieldWidth, fieldHeight);
        const box = host.getBoundingClientRect();
        const room = box.height ? (copy.getBoundingClientRect().top - box.top) / box.height : ROOM_DRAWN_FOR;
        size = clamp(width / 1200, 0.5, 1);
        lift = clamp(room / ROOM_DRAWN_FOR, 0.7, 1.1);
        return true;
      };

      const trackPointer = (event: PointerEvent) => {
        pointer.clientX = event.clientX;
        pointer.clientY = event.clientY;
        pointer.inside = true;
        if (pointer.seen) return;
        const box = host.getBoundingClientRect();
        pointer.x = pointer.easedX = event.clientX - box.left;
        pointer.y = pointer.easedY = event.clientY - box.top;
        pointer.seen = true;
      };

      const losePointer = (event: PointerEvent) => {
        if (!event.relatedTarget) pointer.inside = false;
      };

      const followPointer = (dt: number) => {
        if (pointer.seen) {
          const box = host.getBoundingClientRect();
          pointer.x = pointer.clientX - box.left;
          pointer.y = pointer.clientY - box.top;
          const share = 1 - Math.exp(-dt / POINTER_LAG);
          pointer.easedX += (pointer.x - pointer.easedX) * share;
          pointer.easedY += (pointer.y - pointer.easedY) * share;
        }
        const within = pointer.inside && pointer.x >= 0 && pointer.y >= 0 && pointer.x <= width && pointer.y <= height;
        pointer.presence += ((within ? 1 : 0) - pointer.presence) * (1 - Math.exp(-dt / 0.25));
      };

      const nearPointer = (x: number, reach = POINTER_REACH) => {
        if (!pointer.seen) return 0;
        const away = (x - pointer.easedX) / reach;
        return pointer.presence * Math.exp(-away * away);
      };

      const bow = (x: number, y: number, share: number) => clamp(pointer.easedY - y, -200, 200) * share * nearPointer(x);

      const enter = (dt: number) => {
        if (entered) return;
        sinceStart += dt;
        const pen = penAt(sinceStart / DRAW_TIME) * penRun;
        for (let i = 0; i < SAMPLES; i++) {
          const since = sinceStart - passedAt[i];
          const tip = TIP_GLOW * (1 - smooth(0, TIP_TIME, since));
          drawn[i] = smooth(0, SOFT_FRONT, pen - i / (SAMPLES - 1)) * (1 + tip);
          raised[i] = riseAt((since - CURTAIN_DELAY) / CURTAIN_TIME);
        }
        entered = sinceStart >= entranceTime;
      };

      const place = (strip: Float32Array, i: number, x: number, y: number, ax: number, ay: number, cool: number, warm: number, strength: number) => {
        const k = i * 7;
        strip[k] = x - ax * cool;
        strip[k + 1] = y - ay * cool;
        strip[k + 2] = x;
        strip[k + 3] = y;
        strip[k + 4] = x + ax * warm;
        strip[k + 5] = y + ay * warm;
        strip[k + 6] = strength;
      };

      const findNormals = () => {
        for (let i = 0; i < SAMPLES; i++) {
          const a = Math.max(0, i - 1);
          const b = Math.min(SAMPLES - 1, i + 1);
          const tx = xs[b] - xs[a];
          const ty = ys[b] - ys[a];
          const length = Math.hypot(tx, ty) || 1;
          nx[i] = -ty / length;
          ny[i] = tx / length;
        }
      };

      const curtainAt = (at: number) => {
        curtainShape.rise = 0.5 * crest(at * 5.3 + 0.4 - time * 0.06) + 0.3 * crest(at * 11.7 + 2 + time * 0.045) + 0.2 * crest(at * 23.1 + 4 - time * 0.08);
        const lit = 0.5 * crest(at * 4.1 + 1.7 + time * 0.05) + 0.5 * crest(at * 9.3 + 0.2 - time * 0.07);
        const streak =
          0.5 +
          0.25 * Math.sin(at * 97 + 2.2 * Math.sin(at * 7.3 - time * 0.09) - time * 0.21) +
          0.25 * Math.sin(at * 173 + 1.7 * Math.sin(at * 12.1 + time * 0.07) + time * 0.13);
        curtainShape.strength = (0.35 + 0.65 * lit) * (0.6 + 0.4 * streak);
        return curtainShape;
      };

      const wave = () => {
        const line = strokes[0];
        const curtain = curtains[0];
        const span = Math.max(width, 720);
        const swing = 0.15 * (0.62 + 0.38 * size) * (1 + 0.06 * Math.sin(time * 0.13 + 1));
        const sway = 0.2 * Math.sin(time * 0.19);
        for (let i = 0; i < SAMPLES; i++) {
          const x = -40 + ((width + 80) * i) / (SAMPLES - 1);
          const at = x / span;
          const y = height * lift * (0.44 + swing * Math.cos((2 * Math.PI * (at - 0.33)) / 0.78 + sway) + 0.01 * size * Math.sin(13 * at - time * 0.3));
          xs[i] = x;
          ys[i] = y + bow(x, y, 0.2);
        }
        findNormals();
        for (let i = 0; i < SAMPLES; i++) {
          place(line, i, xs[i], ys[i], nx[i], ny[i], LINE.cool * size * 0.8, LINE.warm * size * 0.9, 1);
          const near = nearPointer(xs[i]);
          const { rise, strength } = curtainAt(xs[i] / span);
          const tall = clamp((ys[i] - 0.05 * height) / CURTAIN.cool, 0.4, 2.4) * 0.9;
          const reach = CURTAIN.cool * tall * (0.22 + 0.78 * rise + 0.35 * near);
          place(curtain, i, xs[i], ys[i], 0, 1, reach, CURTAIN.warm, strength * (1 + 0.4 * near));
        }
      };

      const pack = (strip: Float32Array, row: number, start: number) => {
        let k = start;
        const curtain = row === curtainRow;
        const along = curtain ? raised : drawn;
        for (let side = 0; side < 2; side++) {
          for (let i = 0; i < SAMPLES; i++) {
            const p = i * 7;
            const strength = strip[p + 6] * along[i];
            const coreX = strip[p + 2];
            const coreY = strip[p + 3];
            if (side === 0) {
              const reach = curtain ? 0.25 + 0.75 * along[i] : 1;
              corners[k] = coreX + (strip[p] - coreX) * reach;
              corners[k + 1] = coreY + (strip[p + 1] - coreY) * reach;
              corners[k + 5] = coreX;
              corners[k + 6] = coreY;
            } else {
              corners[k] = coreX;
              corners[k + 1] = coreY;
              corners[k + 5] = strip[p + 4];
              corners[k + 6] = strip[p + 5];
            }
            corners[k + 2] = side - 1;
            corners[k + 3] = strength;
            corners[k + 4] = row;
            corners[k + 7] = side;
            corners[k + 8] = strength;
            corners[k + 9] = row;
            k += 10;
          }
        }
        return k;
      };

      const blur = (source: THREE.Texture, into: THREE.WebGLRenderTarget, stepX: number, stepY: number) => {
        blurMaterial.uniforms.uTex.value = source;
        blurMaterial.uniforms.uStep.value.set(stepX, stepY);
        renderer.setRenderTarget(into);
        renderer.render(quadScene, camera);
      };

      const paint = () => {
        wave();
        let used = 0;
        for (let strand = 0; strand < strokes.length; strand++) {
          used = pack(curtains[strand], curtainRow, used);
          used = pack(strokes[strand], strokeRow, used);
        }
        interleaved.needsUpdate = true;
        stripMaterial.uniforms.uSize.value.set(width, height);

        renderer.setRenderTarget(field);
        renderer.setClearColor(0x000000, 1);
        renderer.clear();
        renderer.render(stripScene, camera);

        quad.material = blurMaterial;
        blurMaterial.uniforms.uSigma.value = Math.max(SOFTNESS * (fieldWidth / width), 0.05);
        blur(field.texture, scratch, 1 / fieldWidth, 0);
        blur(scratch.texture, field, 0, 1 / fieldHeight);

        quad.material = finalMaterial;
        renderer.setRenderTarget(null);
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.render(quadScene, camera);
      };

      const render = (now: number) => {
        if (stopped) return;
        frameId = requestAnimationFrame(render);
        if (!visible || document.hidden) {
          last = 0;
          return;
        }
        const ms = last ? now - last * 1000 : 0;
        if (budget.measure(ms)) width = 0;
        if (!measure()) return;
        const seconds = now / 1000;
        const dt = last ? clamp(seconds - last, 0, 0.05) : 1 / 60;
        last = seconds;
        time += dt;
        followPointer(dt);
        if (!glowStarted) return;
        enter(dt);
        paint();
      };

      const watcher = new IntersectionObserver((entries) => {
        visible = entries[entries.length - 1].isIntersecting;
      });
      const resizer = new ResizeObserver(() => {
        if (!reduce || !glowStarted) return;
        width = 0;
        if (measure()) paint();
      });

      if (reduce) {
        resizer.observe(host);
      } else {
        window.addEventListener("pointermove", trackPointer, { passive: true });
        document.addEventListener("pointerout", losePointer, { passive: true });
        watcher.observe(host);
        frameId = requestAnimationFrame(render);
      }

      return {
        remeasure: () => {
          width = 0;
        },
        still: () => {
          drawn.fill(1);
          raised.fill(1);
          entered = true;
          width = 0;
          if (measure()) paint();
        },
        stop: () => {
          stopped = true;
          cancelAnimationFrame(frameId);
          window.removeEventListener("pointermove", trackPointer);
          document.removeEventListener("pointerout", losePointer);
          watcher.disconnect();
          resizer.disconnect();
          stripGeometry.dispose();
          quadGeometry.dispose();
          stripMaterial.dispose();
          blurMaterial.dispose();
          finalMaterial.dispose();
          colourTexture.dispose();
          profileTexture.dispose();
          field.dispose();
          scratch.dispose();
          renderer.dispose();
          renderer.forceContextLoss();
          canvas.remove();
        },
      };
    }
  }, [colourKey]);

  const titleLines = title.split("\n");

  return (
    <section
      ref={heroRef}
      aria-label={ariaLabel}
      data-intro="pending"
      className={cn("relative isolate flex min-h-svh w-full flex-col justify-end overflow-hidden bg-background px-[1.25rem] pt-[4.5rem] text-foreground min-[880px]:px-[2rem]", className)}
    >
      <div ref={hostRef} aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-90 mix-blend-screen" />
      <div ref={copyRef} className="invisible relative z-[1] flex flex-col items-start gap-[1.5rem] pb-[1.75rem] min-[880px]:flex-row min-[880px]:items-end min-[880px]:justify-between min-[880px]:gap-[2.5rem] min-[880px]:pb-[2.5rem]">
        <h1 data-split className="m-0 text-[clamp(2.5rem,5vw,4.5rem)] leading-[0.98]!">
          {titleLines.map((line, i) => (
            <Fragment key={i}>
              {i > 0 && <br />}
              {line}
            </Fragment>
          ))}
        </h1>
        <div className="flex w-[22.5rem] max-w-full flex-col items-start gap-[1.25rem]">
          <p data-split className="m-0 text-base leading-normal text-foreground/65">
            {description}
          </p>
          <div className="-m-[0.25rem] flex overflow-clip p-[0.25rem]">
            <a
              data-button
              href={primaryButton.href}
              className="inline-flex min-h-[3rem] items-center justify-center rounded-full bg-foreground px-[1.5rem] text-[1.0625rem] leading-[1.35] whitespace-nowrap text-background transition-opacity duration-300 hover:opacity-85"
            >
              {primaryButton.text}
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};

export default LightCurtainHero;
