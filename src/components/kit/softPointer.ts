import * as THREE from "three";

export const softPointer = (host: HTMLElement) => {
  const value = new THREE.Vector3(0.5, 0.5, 0);
  const target = new THREE.Vector2(0.5, 0.5);
  let moved = -1e4;

  const onMove = (event: PointerEvent) => {
    const rect = host.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    const y = (event.clientY - rect.top) / rect.height;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return;
    target.set(x, y);
    if (value.z < 0.02) value.set(x, y, value.z);
    moved = performance.now();
  };
  if (window.matchMedia("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)").matches) {
    window.addEventListener("pointermove", onMove, { passive: true });
  }

  return {
    value,
    step: (dt: number) => {
      const active = performance.now() - moved < 160 ? 1 : 0;
      const ease = 1 - Math.exp(-dt * 5);
      value.x += (target.x - value.x) * ease;
      value.y += (target.y - value.y) * ease;
      value.z += (active - value.z) * (1 - Math.exp(-dt * (active ? 4 : 1.8)));
    },
    stop: () => window.removeEventListener("pointermove", onMove),
  };
};
