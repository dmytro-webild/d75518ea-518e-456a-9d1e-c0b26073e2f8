import { Vector2, Vector4 } from "three";

const WAVES = 14;

export const waveGlsl = `
#define WAVES ${WAVES}
uniform vec4 uWave[WAVES];
uniform vec2 uWaveDir[WAVES];
uniform float uWaveTime;
uniform vec4 uWaveShape;
uniform float uWaveDrag;

float waveHeight(vec2 q) {
  float h = 0.0;
  for (int i = 0; i < WAVES; i++) {
    vec4 w = uWave[i];
    float t = uWaveTime - w.z;
    if (w.w <= 0.0 || t < 0.0 || t > 2.2) continue;
    float d = length(q - w.xy);
    float front = d - uWaveShape.x * t;
    float ring = exp(-front * front / (uWaveShape.y * uWaveShape.y * 0.35));
    float fade = exp(-t * 1.7) / (1.0 + d / (uWaveShape.y * 1.5));
    h += w.w * ring * sin(6.2831853 * front / uWaveShape.y) * fade;
  }
  return h * uWaveShape.z;
}

vec2 waveDrag(vec2 q) {
  vec2 s = vec2(0.0);
  for (int i = 0; i < WAVES; i++) {
    vec4 w = uWave[i];
    float t = uWaveTime - w.z;
    if (w.w <= 0.0 || t < 0.0 || t > 1.4) continue;
    vec2 r = q - w.xy;
    float near = exp(-dot(r, r) / (2.0 * uWaveShape.w * uWaveShape.w));
    s += uWaveDir[i] * (w.w * near * exp(-t * 3.2) * cos(t * 10.0));
  }
  return s * uWaveDrag;
}
`;

type WaveScale = {
  speed: number;
  wavelength: number;
  height: number;
  reach: number;
  drag: number;
  spacing: number;
  fullSpeed: number;
};

export class FilmWaves {
  readonly uniforms = {
    uWave: { value: Array.from({ length: WAVES }, () => new Vector4(0, 0, -100, 0)) },
    uWaveDir: { value: Array.from({ length: WAVES }, () => new Vector2(1, 0)) },
    uWaveTime: { value: 0 },
    uWaveShape: { value: new Vector4(1, 1, 0, 1) },
    uWaveDrag: { value: 0 },
  };
  private scale: WaveScale = { speed: 1, wavelength: 1, height: 0, reach: 1, drag: 0, spacing: 1, fullSpeed: 1 };
  private readonly origin = performance.now();
  private next = 0;
  private last: { x: number; y: number; t: number } | null = null;
  private vx = 0;
  private vy = 0;
  private travelled = 0;

  setScale(scale: WaveScale) {
    this.scale = scale;
    this.uniforms.uWaveShape.value.set(scale.speed, scale.wavelength, scale.height, scale.reach);
    this.uniforms.uWaveDrag.value = scale.drag;
  }

  update(now: number, x: number, y: number, over: boolean) {
    const t = (now - this.origin) / 1000;
    this.uniforms.uWaveTime.value = t;
    if (!over) {
      this.last = null;
      this.travelled = 0;
      return;
    }
    const last = this.last;
    this.last = { x, y, t };
    if (!last) return;
    const dt = Math.max(1 / 240, t - last.t);
    const dx = x - last.x;
    const dy = y - last.y;
    this.vx += (dx / dt - this.vx) * 0.35;
    this.vy += (dy / dt - this.vy) * 0.35;
    this.travelled += Math.hypot(dx, dy);
    if (this.travelled < this.scale.spacing) return;
    this.travelled = 0;
    const speed = Math.hypot(this.vx, this.vy);
    const strength = Math.min(1, speed / this.scale.fullSpeed);
    if (strength < 0.04) return;
    this.uniforms.uWave.value[this.next].set(x, y, t, strength);
    this.uniforms.uWaveDir.value[this.next].set(this.vx / speed, this.vy / speed);
    this.next = (this.next + 1) % WAVES;
  }
}
