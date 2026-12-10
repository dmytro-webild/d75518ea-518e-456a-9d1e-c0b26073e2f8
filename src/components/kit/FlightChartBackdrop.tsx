"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import gsap from "gsap";
import { readCssColor } from "@/components/kit/cssColor";

gsap.registerPlugin(ScrollTrigger);

const VERT = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const FRAG = `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uAccent;
  uniform vec2 uRes;
  uniform float uTime;
  uniform float uScroll;
  uniform vec2 uMouse;
  uniform int uZN;
  uniform float uZTop[4];
  uniform vec3 uZCol[4];
  uniform float uZSoft[4];
  uniform float uPx;
  uniform float uFade;

  vec3 roomColor(vec2 ft) {
    vec3 c = uZCol[0];
    for (int i = 1; i < 4; i++) {
      if (i >= uZN) break;
      float s = max(0.8, uZSoft[i]);
      c = mix(c, uZCol[i], smoothstep(uZTop[i] - s, uZTop[i] + s, ft.y));
    }
    return c;
  }

  vec2 hash(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return -1.0 + 2.0 * fract(sin(p) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(dot(hash(i), f), dot(hash(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
               mix(dot(hash(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)), dot(hash(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x), u.y);
  }
#ifdef LITE
  float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; } return v; }
#else
  float fbm(vec2 p) { float v = 0.0; float a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; } return v; }
#endif

  float height(vec2 p, float T) {
    vec2 q = vec2(fbm(p + vec2(T * 0.045, -T * 0.03)), fbm(p + vec2(5.2, 1.3) - T * 0.04));
#ifdef LITE
    return fbm(p + 1.6 * q) * 0.5 + 0.5;
#endif
    vec2 r = vec2(fbm(p + 1.6 * q + vec2(1.7, 9.2) + T * 0.06), fbm(p + 1.6 * q + vec2(8.3, 2.8) - T * 0.05));
    return fbm(p + 1.4 * r) * 0.5 + 0.5;
  }
  float iso(float k, float width) {
    float f = fract(k);
    float w = fwidth(k) * width * uPx;
    return 1.0 - smoothstep(0.0, w, min(f, 1.0 - f));
  }

  void main() {
    vec2 frag = vUv * uRes;
    vec2 ft = vec2(frag.x, uRes.y - frag.y);
    if (uZN == 0 || ft.y < uZTop[0]) { gl_FragColor = vec4(0.0); return; }
    float fadeIn = smoothstep(uZTop[0], uZTop[0] + uFade, ft.y);
    vec3 base = roomColor(ft);
    float lum = dot(base, vec3(0.299, 0.587, 0.114));
    float light = smoothstep(0.72, 0.88, lum);
    float T = uTime;

    vec2 p = frag / uRes.y * 1.25 + vec2(0.0, uScroll * 0.00022) + uMouse * 0.05;
    float h = height(p, T);
    vec3 n = normalize(vec3(-dFdx(h) * 260.0 * uPx, -dFdy(h) * 260.0 * uPx, 1.0));
    vec3 L = normalize(vec3(uMouse.x * 1.6, uMouse.y * 1.2 + 0.35, 0.55));
    float diff = dot(n, L);
    vec3 V = vec3(0.0, 0.0, 1.0);
    float spec = pow(max(dot(n, normalize(L + V)), 0.0), 42.0);

    vec3 col = base;
    col *= 1.0 + (diff - 0.55) * mix(0.03, 0.016, light);
#ifdef LITE
    spec *= 0.35;
#endif
    col += mix(uAccent * 0.03, vec3(0.009), light) * spec;

    vec2 a = vec2(0.5 + 0.18 * sin(T * 0.11) + uMouse.x * 0.35, 0.82 + 0.05 * cos(T * 0.09) + uMouse.y * 0.2);
    float pool = 1.0 - smoothstep(0.0, 1.0, distance(vUv * vec2(1.0, 0.75), a * vec2(1.0, 0.75)));
    col += mix(mix(vec3(0.014), uAccent * 0.032, 0.55), vec3(0.008), light) * pool;
    col *= mix(vec3(0.985, 0.995, 1.02), vec3(1.025, 1.0, 0.97), smoothstep(0.9, 0.0, vUv.y));

    float vig = smoothstep(1.25, 0.35, length((vUv - 0.5) * vec2(1.0, 1.15)));
    col *= mix(mix(0.7, 0.93, light), 1.0, vig);

    vec3 ink = mix(vec3(1.0), vec3(0.0), light);
    vec3 gold = mix(vec3(0.5, 0.53, 0.56), vec3(0.95, 0.96, 0.97), smoothstep(0.25, 0.75, fract(h * 3.0 + T * 0.03)));
    float k = h * 12.0 - T * 0.12;
    float minor = iso(k, 1.0);
    float major = iso(k * 0.25, 1.35);
#ifdef LITE
    float fine = 0.0;
#else
    float h2 = fbm(p * 2.3 + vec2(3.1, 7.7) + vec2(T * 0.02, -T * 0.015)) * 0.5 + 0.5;
    float fine = iso(h2 * 16.0 + T * 0.08, 0.9);
#endif
    vec3 majorC = mix(gold, ink * 0.8 + gold * 0.2, light);
    col = mix(col, ink, fine * 0.004);
    col = mix(col, ink, minor * 0.015);
    col = mix(col, majorC, major * mix(0.042, 0.03, light));
    vec2 g = frag / (uRes.y * 0.18) + vec2(0.0, uScroll * 0.0006);
    vec2 gf = abs(fract(g) - 0.5);
    float gridLine = 1.0 - smoothstep(0.0, fwidth(g.x) * 0.8, 0.5 - max(gf.x, gf.y));
    vec2 c = abs(fract(g + 0.5) - 0.5);
    float tick = (1.0 - smoothstep(0.0, fwidth(g.x), c.x)) * step(c.y, 0.035) + (1.0 - smoothstep(0.0, fwidth(g.y), c.y)) * step(c.x, 0.035);
    col = mix(col, ink, gridLine * 0.004 + clamp(tick, 0.0, 1.0) * 0.022);

    float gr = fract(sin(dot(frag + T * 61.0, vec2(12.9898, 78.233))) * 43758.5453);
    col += (gr - 0.5) * 0.014;
    gl_FragColor = vec4(mix(base, col, fadeIn), 1.0);
  }
`;
const CLIP = `
  uniform float uClip;
  uniform float uDprC;
  uniform float uResH;
  uniform float uFade;
  float y() { return uResH - gl_FragCoord.y / uDprC; }
  bool clipped() { return y() < uClip; }
  float fadeIn() { return smoothstep(uClip, uClip + uFade, y()); }
`;
const ROUTE_V = `
  attribute float aT;
  varying float vT;
  void main() { vT = aT; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const ROUTE_F = `
  precision highp float;
  varying float vT;
  uniform float uT;
  uniform vec3 uTrail;
  uniform vec3 uPath;
  uniform float uAlpha;
  ${CLIP}
  void main() {
    if (clipped()) discard;
    float dash = step(0.55, fract(vT * 90.0)) * 0.16 * step(uT, vT);
    float trail = smoothstep(uT - 0.1, uT, vT) * step(vT, uT) * 0.5;
    float ends = smoothstep(0.0, 0.08, vT) * smoothstep(1.0, 0.92, vT);
    vec3 c = mix(uPath, uTrail, step(0.001, trail));
    gl_FragColor = vec4(c, max(dash, trail) * ends * uAlpha * fadeIn());
  }
`;
const TRAIL_V = `
  attribute float aS;
  attribute float aSide;
  varying float vS;
  varying float vSide;
  void main() { vS = aS; vSide = aSide; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const TRAIL_F = `
  precision highp float;
  varying float vS;
  varying float vSide;
  uniform vec3 uColor;
  uniform float uAlpha;
  ${CLIP}
  void main() {
    if (clipped()) discard;
    float edge = 1.0 - vSide * vSide;
    float a = pow(vS, 1.6) * edge * uAlpha;
    gl_FragColor = vec4(uColor, a * fadeIn());
  }
`;
const JET_V = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
const JET_F = `
  precision highp float;
  varying vec2 vUv;
  uniform sampler2D uTex;
  uniform vec3 uInk;
  uniform vec3 uGlow;
  uniform float uAlpha;
  ${CLIP}
  void main() {
    if (clipped()) discard;
    float a = texture2D(uTex, vUv).a;
    float glow = (1.0 - smoothstep(0.0, 0.5, distance(vUv, vec2(0.5)))) * 0.35;
    vec3 c = mix(uGlow, uInk, a);
    gl_FragColor = vec4(c, max(a, glow * 0.6) * uAlpha * fadeIn());
  }
`;

type Uniforms = Record<string, THREE.IUniform>;
type Route = { line: THREE.Line; jet: THREE.Mesh; trail: THREE.Mesh; shadow: THREE.Mesh; a: THREE.Vector2; b: THREE.Vector2; c: THREE.Vector2; t: number; dur: number; wait: number };
type Room = { stops: THREE.Vector3[]; hard: boolean; top: number; height: number };
type Shown = { top: number; col: THREE.Vector3; hard: boolean };

const uniformsOf = (m: THREE.Object3D) => ((m as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;

const drawJet = () => {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const p = c.getContext("2d")!;
  p.translate(64, 64);
  p.fillStyle = "white";
  p.beginPath();
  p.moveTo(46, 0);
  p.bezierCurveTo(40, -5, 10, -6.5, -30, -5);
  p.lineTo(-40, -3);
  p.lineTo(-40, 3);
  p.lineTo(-30, 5);
  p.bezierCurveTo(10, 6.5, 40, 5, 46, 0);
  p.fill();
  p.beginPath();
  p.moveTo(8, -5);
  p.lineTo(-14, -40);
  p.lineTo(-22, -40);
  p.lineTo(-8, -5);
  p.moveTo(8, 5);
  p.lineTo(-14, 40);
  p.lineTo(-22, 40);
  p.lineTo(-8, 5);
  p.fill();
  p.beginPath();
  p.moveTo(-28, -4);
  p.lineTo(-40, -16);
  p.lineTo(-44, -16);
  p.lineTo(-38, -3);
  p.moveTo(-28, 4);
  p.lineTo(-40, 16);
  p.lineTo(-44, 16);
  p.lineTo(-38, 3);
  p.fill();
  p.fillRect(-30, -9, 12, 3.5);
  p.fillRect(-30, 5.5, 12, 3.5);
  const t = new THREE.CanvasTexture(c);
  t.needsUpdate = true;
  return t;
};

const bezier = (r: Route, t: number, out: THREE.Vector2) => {
  const a = 1 - t;
  return out.set(a * a * r.a.x + 2 * a * t * r.c.x + t * t * r.b.x, a * a * r.a.y + 2 * a * t * r.c.y + t * t * r.b.y);
};

const reroute = (r: Route, first = false) => {
  const side = Math.floor(4 * Math.random());
  const rnd = () => 0.1 + 0.8 * Math.random();
  const edge = (e: number) => [new THREE.Vector2(-0.08, rnd()), new THREE.Vector2(1.08, rnd()), new THREE.Vector2(rnd(), -0.08), new THREE.Vector2(rnd(), 1.08)][e];
  r.a.copy(edge(side));
  r.b.copy(edge([1, 0, 3, 2][side]));
  const mid = r.a.clone().add(r.b).multiplyScalar(0.5);
  const nrm = new THREE.Vector2(-(r.b.y - r.a.y), r.b.x - r.a.x).normalize();
  r.c.copy(mid.add(nrm.multiplyScalar((Math.random() < 0.5 ? -1 : 1) * (0.12 + 0.2 * Math.random()))));
  r.dur = 28 + 18 * Math.random();
  r.t = first ? 0.8 * Math.random() : 0;
  r.wait = first ? 0 : 2 + 6 * Math.random();
};

const stopAt = (stops: THREE.Vector3[], k: number) => {
  if (stops.length === 1) return stops[0];
  const x = k * (stops.length - 1);
  const i = Math.min(stops.length - 2, Math.floor(x));
  return stops[i].clone().lerp(stops[i + 1], x - i);
};

export default function FlightChartBackdrop({ className = "" }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const main = canvas.closest("main") ?? document.body;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    const lite = matchMedia("(pointer: coarse)").matches || innerWidth < 768;
    const basePx = Math.min(devicePixelRatio, lite ? 1 : 1.25);
    let px = basePx;
    renderer.setPixelRatio(px);
    renderer.setClearColor(0, 0);
    renderer.autoClear = false;

    const disposables: { dispose: () => void }[] = [];
    const keep = <T extends { dispose: () => void }>(d: T) => {
      disposables.push(d);
      return d;
    };

    const scene = new THREE.Scene();
    const cam = new THREE.Camera();
    const mat = keep(
      new THREE.ShaderMaterial({
        vertexShader: VERT,
        fragmentShader: FRAG,
        defines: lite ? { LITE: 1 } : {},
        transparent: true,
        uniforms: {
          uPx: { value: 1 },
          uAccent: { value: new THREE.Vector3(195 / 255, 199 / 255, 0.8) },
          uRes: { value: new THREE.Vector2(1, 1) },
          uTime: { value: 0 },
          uScroll: { value: 0 },
          uMouse: { value: new THREE.Vector2(0, 0) },
          uZN: { value: 0 },
          uZTop: { value: [0, 0, 0, 0] },
          uZCol: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
          uZSoft: { value: [0, 0, 0, 0] },
          uFade: { value: 1 },
        },
        depthTest: false,
        depthWrite: false,
      }),
    );
    const quad = keep(new THREE.PlaneGeometry(2, 2));
    scene.add(new THREE.Mesh(quad, mat));

    let resScale = 0.78;
    const target = lite ? keep(new THREE.WebGLRenderTarget(4, 4, { depthBuffer: false, stencilBuffer: false })) : null;
    const blit = new THREE.Scene();
    if (target) {
      target.texture.minFilter = target.texture.magFilter = THREE.LinearFilter;
      blit.add(
        new THREE.Mesh(
          quad,
          keep(
            new THREE.ShaderMaterial({
              uniforms: { uTex: { value: target.texture } },
              vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
              fragmentShader: "uniform sampler2D uTex; varying vec2 vUv; void main(){ gl_FragColor = texture2D(uTex, vUv); }",
              blending: THREE.NoBlending,
              depthTest: false,
              depthWrite: false,
            }),
          ),
        ),
      );
    }

    const ortho = new THREE.OrthographicCamera(0, 1, 0, -1, -10, 10);
    const air = new THREE.Scene();
    const clip = { uClip: { value: 0 }, uDprC: { value: 1 }, uResH: { value: 1 }, uFade: { value: 1 } };
    const jetTex = keep(drawJet());
    const plane = keep(new THREE.PlaneGeometry(1, 1));
    const jetMat = (ink: THREE.Vector3, glow: THREE.Vector3, alpha: number) =>
      keep(
        new THREE.ShaderMaterial({
          vertexShader: JET_V,
          fragmentShader: JET_F,
          transparent: true,
          depthTest: false,
          uniforms: { uTex: { value: jetTex }, uInk: { value: ink }, uGlow: { value: glow }, uAlpha: { value: alpha }, ...clip } as Uniforms,
        }),
      );
    const trailIndex: number[] = [];
    for (let i = 0; i < 70; i++) trailIndex.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    const routes: Route[] = Array.from({ length: 4 }, () => {
      const lineGeo = keep(new THREE.BufferGeometry());
      lineGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(483), 3));
      lineGeo.setAttribute("aT", new THREE.BufferAttribute(new Float32Array(Array.from({ length: 161 }, (_, i) => i / 160)), 1));
      const line = new THREE.Line(
        lineGeo,
        keep(
          new THREE.ShaderMaterial({
            vertexShader: ROUTE_V,
            fragmentShader: ROUTE_F,
            transparent: true,
            depthTest: false,
            uniforms: { uT: { value: 0 }, uTrail: { value: new THREE.Vector3() }, uPath: { value: new THREE.Vector3() }, uAlpha: { value: 1 }, ...clip } as Uniforms,
          }),
        ),
      );
      const jet = new THREE.Mesh(plane, jetMat(new THREE.Vector3(), new THREE.Vector3(), 1));
      const trailGeo = keep(new THREE.BufferGeometry());
      trailGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(426), 3));
      trailGeo.setAttribute("aS", new THREE.BufferAttribute(new Float32Array(Array.from({ length: 142 }, (_, i) => Math.floor(i / 2) / 70)), 1));
      trailGeo.setAttribute("aSide", new THREE.BufferAttribute(new Float32Array(Array.from({ length: 142 }, (_, i) => (i % 2 ? 1 : -1))), 1));
      trailGeo.setIndex(trailIndex);
      const trail = new THREE.Mesh(
        trailGeo,
        keep(
          new THREE.ShaderMaterial({
            vertexShader: TRAIL_V,
            fragmentShader: TRAIL_F,
            transparent: true,
            depthTest: false,
            uniforms: { uColor: { value: new THREE.Vector3() }, uAlpha: { value: 1 }, ...clip } as Uniforms,
          }),
        ),
      );
      const shadow = new THREE.Mesh(plane, jetMat(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0), 0.2));
      air.add(line, trail, shadow, jet);
      const r: Route = { trail, shadow, line, jet, a: new THREE.Vector2(), b: new THREE.Vector2(), c: new THREE.Vector2(), t: 0, dur: 30, wait: 0 };
      reroute(r, true);
      return r;
    });

    const P = new THREE.Vector2();
    const Q = new THREE.Vector2();
    const resize = () => {
      const w = innerWidth;
      const h = canvas.clientHeight || innerHeight;
      renderer.setSize(w, h, false);
      mat.uniforms.uRes.value.set(w, h);
      if (target) {
        target.setSize(Math.max(2, Math.round(w * resScale)), Math.max(2, Math.round(h * resScale)));
        mat.uniforms.uPx.value = resScale;
      }
      ortho.right = w;
      ortho.bottom = -h;
      ortho.updateProjectionMatrix();
    };
    resize();

    let rooms: Room[] = [];
    const seen = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
      wake();
    });
    const measureRooms = () => {
      const els = [...main.querySelectorAll<HTMLElement>("[data-bg]")];
      io.disconnect();
      seen.clear();
      els.forEach((el) => io.observe(el));
      rooms = els.map((el) => {
        const b = el.getBoundingClientRect();
        const stops = (el.dataset.bg ?? "")
          .split(",")
          .map((v) => v.trim())
          .filter(Boolean)
          .map((v) => new THREE.Vector3(...readCssColor(el, v)));
        return { stops: stops.length ? stops : [new THREE.Vector3()], hard: el.dataset.bgEdge === "hard", top: b.top + scrollY, height: b.height };
      });
      wake();
    };

    const mouse = new THREE.Vector2();
    const mouseEased = new THREE.Vector2();
    const onPointer = (e: PointerEvent) => mouse.set(e.clientX / innerWidth - 0.5, 0.5 - e.clientY / innerHeight);

    const start = performance.now();
    let last = start;
    let frameMs = 16;
    let slow = 0;
    let firstTop = 0;
    let list: Shown[] = [];
    let raf = 0;
    let live = false;
    let disposed = false;
    let cleared = true;

    const anyOnScreen = () => seen.size > 0;

    const collect = () => {
      const vh = innerHeight;
      list = [];
      const y = scrollY;
      rooms.forEach((r) => {
        const top = r.top - y;
        if (top > vh || top + r.height < 0 || r.height < 2) return;
        const col = stopAt(r.stops, Math.min(1, Math.max(0, -top / Math.max(1, r.height - vh))));
        list.push({ top, col, hard: r.hard });
      });
      list.sort((a, b) => a.top - b.top);
      while (list.length > 1 && list[1].top <= 0) list.shift();
      firstTop = list[0] ? Math.max(0, list[0].top - 3) : 0;
      for (let i = 1; i < list.length; i++) {
        const r = list[i];
        if (r.hard) continue;
        const k = Math.min(1, Math.max(0, (vh - r.top) / (0.8 * vh)));
        list[i - 1].col = list[i - 1].col.clone().lerp(r.col, k * k * (3 - 2 * k));
        list.splice(i, 1);
        i--;
      }
      list.length = Math.min(list.length, 4);
      const u = mat.uniforms;
      u.uZN.value = list.length;
      list.forEach((r, i) => {
        u.uZTop.value[i] = i === 0 ? firstTop : r.top;
        u.uZCol.value[i].copy(r.col);
        u.uZSoft.value[i] = 0;
      });
    };
    const colorAt = (y: number) => {
      let c = list[0]?.col;
      for (const r of list) if (y >= r.top) c = r.col;
      return c;
    };

    const frame = () => {
      raf = 0;
      if (!live || document.hidden) return;
      const now = performance.now();
      frameMs = now - last;
      const dt = Math.min(0.05, frameMs / 1000);
      last = now;
      collect();
      if (!list.length) {
        if (!cleared) renderer.clear();
        cleared = true;
        canvas.style.visibility = "hidden";
        if (anyOnScreen()) raf = requestAnimationFrame(frame);
        return;
      }
      raf = requestAnimationFrame(frame);
      renderer.clear();
      if (cleared) canvas.style.visibility = "visible";
      cleared = false;

      const u = mat.uniforms;
      u.uTime.value = (now - start) / 1000;
      u.uScroll.value = scrollY;
      u.uMouse.value.lerp(mouseEased.copy(mouse).multiplyScalar(0.35), 0.02);
      clip.uFade.value = u.uFade.value = firstTop > 0 ? innerHeight * 0.3 : 1;
      if (target) {
        renderer.setRenderTarget(target);
        renderer.clear();
        renderer.render(scene, cam);
        renderer.setRenderTarget(null);
        renderer.render(blit, cam);
      } else {
        renderer.render(scene, cam);
      }
      slow = 0.95 * slow + (frameMs > 26 ? 1 : 0) * 0.05;
      if (slow > 0.6 && target && resScale > 0.5) {
        resScale = Math.max(0.5, resScale - 0.1);
        slow = 0;
        resize();
      } else if (slow > 0.6 && !target && px > 0.75) {
        px = Math.max(0.75, px - 0.15);
        slow = 0;
        renderer.setPixelRatio(px);
        mat.uniforms.uPx.value = px / basePx;
        resize();
      }

      const w = innerWidth;
      const h = innerHeight;
      clip.uClip.value = firstTop;
      clip.uDprC.value = renderer.getPixelRatio();
      clip.uResH.value = h;

      routes.forEach((r) => {
        const all = [r.line, r.jet, r.trail, r.shadow];
        if (r.wait > 0) {
          r.wait -= dt;
          all.forEach((m) => (m.visible = false));
          return;
        }
        r.t += dt / r.dur;
        if (r.t > 1.12) return void reroute(r);
        all.forEach((m) => (m.visible = true));
        const pos = r.line.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i <= 160; i++) {
          bezier(r, i / 160, P);
          pos.setXYZ(i, P.x * w, -P.y * h, 0);
        }
        pos.needsUpdate = true;

        const t = Math.min(r.t, 1);
        bezier(r, t, P);
        bezier(r, Math.min(1, t + 0.002), Q);
        const ang = Math.atan2(-(Q.y - P.y) * h, (Q.x - P.x) * w);
        const size = Math.max(22, Math.min(34, 0.018 * w));
        r.jet.position.set(P.x * w, -P.y * h, 0);
        r.jet.rotation.z = ang;
        r.jet.scale.set(size, size, 1);
        r.jet.visible = r.t <= 1;

        const under = colorAt(P.y * h);
        const lum = under ? 0.299 * under.x + 0.587 * under.y + 0.114 * under.z : 0;
        const lk = THREE.MathUtils.clamp((lum - 0.72) / 0.16, 0, 1);
        const L2 = lk * lk * (3 - 2 * lk);
        const pick = (onLight: number, onDark: number) => onDark + (onLight - onDark) * L2;
        const lu = uniformsOf(r.line);
        lu.uT.value = t;
        lu.uTrail.value.set(pick(0.42, 0.86), pick(0.45, 0.88), pick(0.48, 0.9));
        lu.uPath.value.set(pick(0.1, 0.95), pick(0.1, 0.95), pick(0.1, 0.93));
        lu.uAlpha.value = pick(0.2, 0.24);
        const ju = uniformsOf(r.jet);
        ju.uInk.value.set(pick(0.09, 0.96), pick(0.09, 0.97), pick(0.1, 0.98));
        ju.uGlow.value.set(0.82, 0.85, 0.88);
        ju.uAlpha.value = pick(0.3, 0.36) * Math.min(1, t / 0.06) * Math.min(1, (1 - t) / 0.06 + 0.001);

        const tp = r.trail.geometry.attributes.position as THREE.BufferAttribute;
        const n = tp.count / 2 - 1;
        for (let i = 0; i <= n; i++) {
          const s = i / n;
          const tt = Math.max(0, t - 0.35 * (1 - s));
          bezier(r, tt, P);
          bezier(r, Math.min(1, tt + 0.002), Q);
          const dx = (Q.x - P.x) * w;
          const dy = -(Q.y - P.y) * h;
          const len = Math.hypot(dx, dy) || 1;
          const half = (1.5 + (1 - s) * 9) / 2;
          const ox = (-dy / len) * half;
          const oy = (dx / len) * half;
          tp.setXYZ(2 * i, P.x * w - ox, -P.y * h - oy, 0);
          tp.setXYZ(2 * i + 1, P.x * w + ox, -P.y * h + oy, 0);
        }
        tp.needsUpdate = true;
        const tu = uniformsOf(r.trail);
        tu.uColor.value.set(pick(0.45, 0.9), pick(0.48, 0.92), pick(0.52, 0.94));
        tu.uAlpha.value = pick(0.18, 0.2) * Math.min(1, (1 - t) / 0.06 + 0.001);

        bezier(r, t, P);
        r.shadow.position.set(P.x * w + 0.45 * size, -P.y * h - 0.7 * size, 0);
        r.shadow.rotation.z = ang;
        r.shadow.scale.set(1.08 * size, 1.08 * size, 1);
        r.shadow.visible = r.jet.visible;
        uniformsOf(r.shadow).uAlpha.value = pick(0.16, 0.45) * ju.uAlpha.value;
      });
      renderer.render(air, ortho);
    };

    function wake() {
      if (!live || raf || document.hidden || !anyOnScreen()) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }

    let lastW = innerWidth;
    const onResize = () => {
      if (lite && innerWidth === lastW) return;
      lastW = innerWidth;
      resize();
      measureRooms();
    };
    const onVisible = () => {
      if (!document.hidden) return wake();
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const shutdown = () => {
      live = false;
      cancelAnimationFrame(raf);
      raf = 0;
      canvas.style.visibility = "hidden";
      delete main.dataset.gl;
    };
    const onLost = () => {
      disposed = true;
      shutdown();
    };

    measureRooms();
    ScrollTrigger.addEventListener("refresh", measureRooms);
    const ro = new ResizeObserver(measureRooms);
    ro.observe(main);
    addEventListener("resize", onResize);
    addEventListener("pointermove", onPointer, { passive: true });
    document.addEventListener("visibilitychange", onVisible);
    canvas.addEventListener("webglcontextlost", onLost);

    void Promise.all([renderer.compileAsync(scene, cam), renderer.compileAsync(air, ortho), target ? renderer.compileAsync(blit, cam) : null]).then(() => {
      if (disposed) return;
      live = true;
      main.dataset.gl = "on";
      wake();
    });

    return () => {
      disposed = true;
      shutdown();
      ScrollTrigger.removeEventListener("refresh", measureRooms);
      ro.disconnect();
      removeEventListener("resize", onResize);
      io.disconnect();
      removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVisible);
      canvas.removeEventListener("webglcontextlost", onLost);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none invisible fixed inset-0 z-0 block size-full ${className}`} />;
}
