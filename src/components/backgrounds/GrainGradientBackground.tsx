"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type GrainGradientBackgroundProps = {
  className?: string;
  light?: string;
  soft?: string;
  rich?: string;
  deep?: string;
  speed?: number;
};

const VERTEX = `
varying vec2 vAt;
void main() {
  vAt = vec2(uv.x, 1.0 - uv.y);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const FRAGMENT = `
uniform vec3 uColors[4];
uniform float uTime, uTall;
varying vec2 vAt;
void main() {
  float along = (vAt.x - 0.5) * uTall + 0.5 - vAt.y;
  float across = (vAt.x + vAt.y) * 0.5 + 0.05 * sin(along * 2.6 - uTime * 0.42);
  float turn = along * 8.5 + across * 2.4 + uTime * 0.62;
  float wave = sin(turn + 0.65 * sin(turn));
  float d = across + wave * 0.055;
  vec3 lab = mix(uColors[0], uColors[1], smoothstep(0.04, 0.22, d));
  lab = mix(lab, uColors[2], smoothstep(0.17, 0.44, d));
  lab = mix(lab, uColors[3], smoothstep(0.56, 0.98, d + wave * 0.03));
  lab.x += 0.035 * cos(turn + 0.9) * smoothstep(0.2, 0.5, d) * (1.0 - smoothstep(0.75, 1.05, d));
  vec3 lms = vec3(
    lab.x + 0.3963377774 * lab.y + 0.2158037573 * lab.z,
    lab.x - 0.1055613458 * lab.y - 0.0638541728 * lab.z,
    lab.x - 0.0894841775 * lab.y - 1.2914855480 * lab.z
  );
  lms = lms * lms * lms;
  vec3 rgb = vec3(
    4.0767416621 * lms.x - 3.3077115913 * lms.y + 0.2309699292 * lms.z,
    -1.2684380046 * lms.x + 2.6097574011 * lms.y - 0.3413193965 * lms.z,
    -0.0041960863 * lms.x - 0.7034186147 * lms.y + 1.7076147010 * lms.z
  );
  gl_FragColor = vec4(max(rgb, 0.0), 1.0);
  #include <colorspace_fragment>
  gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}`;

const toLab = (host: HTMLElement, css: string) => {
  const probe = document.createElement("div");
  probe.style.color = css;
  host.appendChild(probe);
  const color = getComputedStyle(probe).color;
  probe.remove();
  const pen = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d");
  if (!pen) return new THREE.Vector3(0.5, 0, 0);
  pen.fillStyle = color;
  pen.fillRect(0, 0, 1, 1);
  const [r, g, b] = [...pen.getImageData(0, 0, 1, 1).data].map((value) => (value <= 10 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return new THREE.Vector3(0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s);
};

const GrainGradientBackground = ({
  className = "",
  light = "var(--background)",
  soft = "color-mix(in oklab, var(--primary) 50%, var(--background))",
  rich = "var(--primary)",
  deep = "color-mix(in oklab, var(--primary) 45%, black)",
  speed = 1,
}: GrainGradientBackgroundProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: false, depth: false, powerPreference: "low-power" });
    } catch {
      return;
    }
    const canvas = renderer.domElement;
    canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
    host.appendChild(canvas);
    const geometry = new THREE.PlaneGeometry(2, 2);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms: { uColors: { value: [light, soft, rich, deep].map((css) => toLab(host, css)) }, uTime: { value: 0 }, uTall: { value: 1 } },
      depthTest: false,
    });
    const scene = new THREE.Scene();
    const plane = new THREE.Mesh(geometry, material);
    plane.frustumCulled = false;
    scene.add(plane);
    const camera = new THREE.Camera();
    let frame = 0;
    let last = 0;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      material.uniforms.uTime.value += Math.min(0.05, (now - last) / 1000) * speed;
      last = now;
      renderer.render(scene, camera);
    };
    const sizes = new ResizeObserver(() => {
      material.uniforms.uTall.value = Math.min(1, host.clientWidth / Math.max(1, host.clientHeight) / 1.6);
      renderer.setPixelRatio(1);
      renderer.setSize(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), false);
      renderer.render(scene, camera);
    });
    const view = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(frame);
      if (!entry.isIntersecting || calm) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    });
    const lost = () => {
      canvas.style.visibility = "hidden";
    };
    canvas.addEventListener("webglcontextlost", lost);
    sizes.observe(host);
    view.observe(host);

    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      view.disconnect();
      canvas.removeEventListener("webglcontextlost", lost);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
      canvas.remove();
    };
  }, [light, soft, rich, deep, speed]);

  return (
    <div className={cn("inset-0 -z-10 overflow-hidden pointer-events-none select-none", className)} aria-hidden="true">
      <div ref={ref} style={{ backgroundImage: `linear-gradient(to bottom right in oklab, ${light}, ${soft} 20%, ${rich} 45%, ${deep})` }} className="absolute inset-0" />
      <div className="absolute inset-0 bg-[url(https://storage.googleapis.com/webild/default/templates/premium-headphones/grain-1600.webp)] bg-[length:256px_256px] opacity-35" />
    </div>
  );
};

export default GrainGradientBackground;
