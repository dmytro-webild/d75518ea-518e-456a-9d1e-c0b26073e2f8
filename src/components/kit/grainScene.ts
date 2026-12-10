import * as THREE from "three";
import { resolveColor } from "@/components/showcase/resolveColor";
import { frameBudget } from "./frameBudget";
import { softPointer } from "./softPointer";

const VERTEX = `
varying vec2 vAt;
void main() {
  vAt = vec2(uv.x, 1.0 - uv.y);
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const HEAD = `
uniform vec3 uColors[4];
uniform vec2 uSize;
uniform float uTime;
uniform vec3 uPointer;
varying vec2 vAt;
`;

const MAIN = `
void main() {
  vec3 lab = shade();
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
  const [r, g, b] = resolveColor(host, css).map((value) => (value <= 10 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return new THREE.Vector3(0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s);
};

export const grainScene = (host: HTMLElement, shade: string, colors: string[], speed: number, start: number) => {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: false, depth: false, powerPreference: "low-power" });
  } catch {
    return;
  }
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const budget = frameBudget();
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  host.appendChild(canvas);
  const pointer = softPointer(host);
  const uniforms = { uColors: { value: colors.map((css) => toLab(host, css)) }, uSize: { value: new THREE.Vector2(1, 1) }, uTime: { value: start }, uPointer: { value: pointer.value } };
  const geometry = new THREE.PlaneGeometry(2, 2);
  const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: HEAD + shade + MAIN, uniforms, depthTest: false });
  const plane = new THREE.Mesh(geometry, material);
  plane.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(plane);
  const camera = new THREE.Camera();
  let frame = 0;
  let last = 0;

  const resize = () => {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    uniforms.uSize.value.set(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * budget.scale());
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  };
  const tick = (now: number) => {
    frame = requestAnimationFrame(tick);
    const ms = last ? now - last : 0;
    last = now;
    if (budget.measure(ms)) resize();
    const dt = Math.min(ms, 50) / 1000;
    uniforms.uTime.value += dt * speed;
    pointer.step(dt);
    renderer.render(scene, camera);
  };
  const sizes = new ResizeObserver(resize);
  const view = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    last = 0;
    if (entry.isIntersecting && !calm) frame = requestAnimationFrame(tick);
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
    pointer.stop();
    canvas.removeEventListener("webglcontextlost", lost);
    geometry.dispose();
    material.dispose();
    renderer.dispose();
    canvas.remove();
  };
};
