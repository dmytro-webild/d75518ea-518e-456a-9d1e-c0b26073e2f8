import * as THREE from "three";

export type StageFrame = { time: number; delta: number; width: number; height: number; ratio: number; pointer: { x: number; y: number; on: number } };

export const mountShaderStage = (host: HTMLElement, object: THREE.Object3D, maxRatio: number, onFrame: (frame: StageFrame) => void) => {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, powerPreference: "high-performance" });
  } catch {
    return null;
  }
  const canvas = renderer.domElement;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  host.appendChild(canvas);
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  object.frustumCulled = false;
  scene.add(object);

  const pointer = { x: 0, y: 0, on: 0 };
  const target = { x: 0, y: 0, on: 0 };
  let ratio = Math.min(window.devicePixelRatio || 1, maxRatio);
  let width = 1;
  let height = 1;
  let frame = 0;
  let last = performance.now();
  let time = 0;
  let slow = 0;

  const resize = () => {
    width = host.clientWidth;
    height = host.clientHeight;
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
  };
  const draw = (now: number) => {
    frame = requestAnimationFrame(draw);
    const raw = now - last;
    const delta = Math.min(0.05, raw / 1000);
    last = now;
    time += delta;
    slow = raw > 24 && raw < 200 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 45 && ratio > 0.7) {
      ratio = Math.max(0.6, ratio * 0.8);
      slow = 0;
      resize();
    }
    const follow = 1 - Math.exp(-delta * 7);
    pointer.x += (target.x - pointer.x) * follow;
    pointer.y += (target.y - pointer.y) * follow;
    pointer.on += (target.on - pointer.on) * (1 - Math.exp(-delta * 3));
    onFrame({ time, delta, width, height, ratio, pointer });
    renderer.render(scene, camera);
  };
  const move = (event: PointerEvent) => {
    if (event.pointerType !== "mouse") return;
    const rect = host.getBoundingClientRect();
    target.x = event.clientX - rect.left;
    target.y = event.clientY - rect.top;
    if (pointer.on < 0.02) Object.assign(pointer, { x: target.x, y: target.y });
    target.on = target.x >= 0 && target.y >= 0 && target.x <= rect.width && target.y <= rect.height ? 1 : 0;
  };
  const leave = () => {
    target.on = 0;
  };
  const sizes = new ResizeObserver(resize);
  sizes.observe(host);
  const views = new IntersectionObserver(([entry]) => {
    cancelAnimationFrame(frame);
    last = performance.now();
    if (entry.isIntersecting) frame = requestAnimationFrame(draw);
  });
  views.observe(host);
  window.addEventListener("pointermove", move, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  resize();

  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    views.disconnect();
    window.removeEventListener("pointermove", move);
    document.documentElement.removeEventListener("pointerleave", leave);
    renderer.dispose();
    canvas.remove();
  };
};
