"use client";

import { useEffect, useRef, type RefObject } from "react";
import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { readCssColor } from "@/components/kit/cssColor";

gsap.registerPlugin(ScrollTrigger);

type DottedGlobeProps = { trigger?: RefObject<HTMLElement | null>; className?: string };

const R = 100;
const SPIN = (2 * Math.PI) / 37.5;
const DASH_RATE = 1000 / 8000;

const polar = (lat: number, lng: number, alt = 0, out = new THREE.Vector3()) => {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((90 - lng) * Math.PI) / 180;
  const r = R * (1 + alt);
  return out.set(r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
};

const ARC_V = `
attribute vec4 aColor;
attribute float relDistance;
uniform float dashTranslate;
varying vec4 vColor;
varying float vRelDistance;
void main() {
  vColor = aColor;
  vRelDistance = relDistance + dashTranslate;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const ARC_F = `
uniform float dashOffset;
uniform float dashSize;
uniform float gapSize;
varying vec4 vColor;
varying float vRelDistance;
void main() {
  if (vRelDistance < dashOffset) discard;
  if (mod(vRelDistance - dashOffset, dashSize + gapSize) > dashSize) discard;
  gl_FragColor = vColor;
}`;

const arcCurve = (a: THREE.Vector3, b: THREE.Vector3) => {
  const ua = a.clone().normalize();
  const ub = b.clone().normalize();
  const angle = ua.angleTo(ub);
  const alt = (angle / 2) * 0.5;
  const slerp = (t: number) => (angle === 0 ? ua.clone() : ua.clone().multiplyScalar(Math.sin((1 - t) * angle)).add(ub.clone().multiplyScalar(Math.sin(t * angle))).divideScalar(Math.sin(angle)));
  const cp = alt * 1.5;
  return new THREE.CubicBezierCurve3(ua.clone().multiplyScalar(R), slerp(0.25).multiplyScalar(R * (1 + cp)), slerp(0.75).multiplyScalar(R * (1 + cp)), ub.clone().multiplyScalar(R));
};

export default function DottedGlobe({ trigger, className = "" }: DottedGlobeProps) {
  const ref = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const host = ref.current!;
    const canvas = canvasRef.current!;
    const area = trigger?.current ?? host.closest<HTMLElement>("[data-section]") ?? host.closest("section") ?? host;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let disposed = false;
    let ready = false;
    let onScreen = false;
    let raf = 0;
    let last = 0;
    let tint = 0;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      return;
    }
    let px = Math.min(devicePixelRatio, 1.5);
    let slow = 0;
    renderer.setPixelRatio(px);
    renderer.setClearColor(0, 0);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, 1, 10, 1000);
    camera.position.copy(polar(22, -40, 2.1));
    camera.lookAt(0, 0, 0);
    scene.add(new THREE.AmbientLight(new THREE.Color().setRGB(0.8, 0.8, 0.8, THREE.SRGBColorSpace), Math.PI));
    scene.add(new THREE.DirectionalLight("white", 0.6 * Math.PI));

    const world = new THREE.Group();
    scene.add(world);
    const bodyMat = new THREE.MeshPhongMaterial({ shininess: 0, specular: new THREE.Color(0, 0, 0) });
    const bodyGeo = new THREE.SphereGeometry(R, 75, 75);
    world.add(new THREE.Mesh(bodyGeo, bodyMat));

    const dotMat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.62 });
    const pointMat = new THREE.MeshLambertMaterial({ color: "white", transparent: true, opacity: 0.8 });
    const arcMat = new THREE.ShaderMaterial({
      uniforms: { dashOffset: { value: 0 }, dashSize: { value: 0.6 }, gapSize: { value: 0.25 }, dashTranslate: { value: 0 } },
      vertexShader: ARC_V,
      fragmentShader: ARC_F,
      transparent: true,
    });

    const from: number[] = [0, 0, 0];
    const to: number[] = [0, 0, 0];
    const paint = () => {
      bodyMat.color.setRGB(from[0] + (to[0] - from[0]) * tint, from[1] + (to[1] - from[1]) * tint, from[2] + (to[2] - from[2]) * tint, THREE.SRGBColorSpace);
    };
    const readColors = () => {
      readCssColor(host, "--globe-from").forEach((v, i) => (from[i] = v));
      readCssColor(host, "--globe-to").forEach((v, i) => (to[i] = v));
      const [r, g, b] = readCssColor(host, "--globe-dots");
      dotMat.color.setRGB(r, g, b, THREE.SRGBColorSpace);
      paint();
    };
    readColors();

    const disposables: { dispose: () => void }[] = [bodyGeo, bodyMat, dotMat, pointMat, arcMat];
    const arcs = Array.from({ length: 12 }, () => ({
      startLat: 140 * (Math.random() - 0.5),
      startLng: 360 * (Math.random() - 0.5),
      endLat: 140 * (Math.random() - 0.5),
      endLng: 360 * (Math.random() - 0.5),
    }));
    const ringSize = 7;
    const segments = 64;
    const colors = new Float32Array((segments + 1) * ringSize * 4);
    const rel = new Float32Array((segments + 1) * ringSize);
    for (let v = 0; v <= segments; v++) {
      for (let s = 0; s < ringSize; s++) {
        const k = v * ringSize + s;
        colors.set([1, 1, 1, 0.15 + 0.6 * (v / segments)], k * 4);
        rel[k] = 1 - v / segments;
      }
    }
    arcs.forEach((a) => {
      const geo = new THREE.TubeGeometry(arcCurve(polar(a.startLat, a.startLng), polar(a.endLat, a.endLng)), segments, 0.45 / 2, ringSize - 1);
      geo.setAttribute("aColor", new THREE.BufferAttribute(colors, 4));
      geo.setAttribute("relDistance", new THREE.BufferAttribute(rel, 1));
      disposables.push(geo);
      world.add(new THREE.Mesh(geo, arcMat));
    });

    const pointGeo = new THREE.CylinderGeometry(1, 1, 1, 12);
    pointGeo.applyMatrix4(new THREE.Matrix4().makeRotationX(Math.PI / 2));
    pointGeo.applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, -0.5));
    disposables.push(pointGeo);
    const ends = arcs.flatMap((a) => [[a.startLat, a.startLng], [a.endLat, a.endLng]]);
    const points = new THREE.InstancedMesh(pointGeo, pointMat, ends.length);
    const dummy = new THREE.Object3D();
    const pxPerDeg = (2 * Math.PI * R) / 360;
    ends.forEach(([lat, lng], i) => {
      polar(lat, lng, 0, dummy.position);
      dummy.lookAt(0, 0, 0);
      dummy.scale.set(0.45 * pxPerDeg, 0.45 * pxPerDeg, 0.1);
      dummy.updateMatrix();
      points.setMatrixAt(i, dummy.matrix);
    });
    world.add(points);

    const draw = () => {
      if (!ready || disposed) return;
      renderer.render(scene, camera);
    };

    const frame = (now: number) => {
      raf = 0;
      if (disposed || !onScreen || document.hidden || reduced) return;
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      slow = 0.95 * slow + (dt > 0.026 ? 0.05 : 0);
      if (slow > 0.6 && px > 0.75) {
        slow = 0;
        px = Math.max(0.75, px - 0.25);
        renderer.setPixelRatio(px);
      }
      world.rotation.y += SPIN * dt;
      arcMat.uniforms.dashTranslate.value = (arcMat.uniforms.dashTranslate.value + DASH_RATE * dt) % 1e9;
      draw();
      raf = requestAnimationFrame(frame);
    };
    const wake = () => {
      if (reduced) return draw();
      if (raf || !ready || !onScreen || document.hidden) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const fit = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      draw();
    };
    fit();

    const tintTrigger = ScrollTrigger.create({
      trigger: area,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => {
        tint = self.progress;
        paint();
        if (!raf && onScreen) draw();
      },
    });
    tint = tintTrigger.progress;
    paint();

    void import("@/components/kit/landDots").then(async ({ landLatLng, LAND_N }) => {
      if (disposed) return;
      const ll = landLatLng();
      const count = ll.length / 2;
      const cell = Math.sqrt((8 * Math.PI * R * R) / (3 * Math.sqrt(3) * LAND_N)) * 1.001;
      const dotGeo = new THREE.CircleGeometry(0.85 * (1 - 0.45) * cell, 12);
      disposables.push(dotGeo);
      const dots = new THREE.InstancedMesh(dotGeo, dotMat, count);
      const m = new THREE.Matrix4();
      const rx = new THREE.Matrix4();
      const p = new THREE.Vector3();
      for (let i = 0; i < count; i++) {
        const lat = ll[i * 2];
        const lng = ll[i * 2 + 1];
        m.makeRotationY(THREE.MathUtils.degToRad(lng)).multiply(rx.makeRotationX(THREE.MathUtils.degToRad(-lat)));
        m.setPosition(polar(lat, lng, 0.001, p));
        dots.setMatrixAt(i, m);
      }
      world.add(dots);
      await renderer.compileAsync(scene, camera);
      if (disposed) return;
      ready = true;
      draw();
      wake();
    });

    const seen = new Set<Element>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
        onScreen = seen.has(area) && seen.has(host);
        wake();
      },
      { rootMargin: "20% 0px" },
    );
    io.observe(area);
    if (area !== host) io.observe(host);
    else seen.add(host);
    const ro = new ResizeObserver(fit);
    ro.observe(host);
    const onVisible = () => wake();
    document.addEventListener("visibilitychange", onVisible);
    const onLost = () => {
      disposed = true;
      cancelAnimationFrame(raf);
    };
    canvas.addEventListener("webglcontextlost", onLost);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      tintTrigger.kill();
      document.removeEventListener("visibilitychange", onVisible);
      canvas.removeEventListener("webglcontextlost", onLost);
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [trigger]);

  return (
    <div ref={ref} aria-hidden="true" className={`pointer-events-none relative size-full ${className}`}>
      <canvas ref={canvasRef} className="absolute inset-0 block size-full" />
    </div>
  );
}
