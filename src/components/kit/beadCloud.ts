import * as THREE from "three";

const GRID = 48;

export class StirField {
  readonly vx = new Float32Array(GRID * GRID);
  readonly vy = new Float32Array(GRID * GRID);
  private readonly tx = new Float32Array(GRID * GRID);
  private readonly ty = new Float32Array(GRID * GRID);
  private last: { u: number; v: number } | null = null;
  energy = 0;

  update(dt: number, pointer: { u: number; v: number } | null, aspect: number) {
    const ratio = dt * 60;
    if (pointer && this.last) {
      const du = (pointer.u - this.last.u) / Math.max(dt, 1 / 240);
      const dv = (pointer.v - this.last.v) / Math.max(dt, 1 / 240);
      if (du * du + dv * dv > 1e-4) this.splat(pointer.u, pointer.v, du, dv, aspect);
    }
    this.last = pointer ? { ...pointer } : null;

    let energy = 0;
    const keep = Math.pow(0.92, ratio);
    for (let y = 0; y < GRID; y++) {
      for (let x = 0; x < GRID; x++) {
        const i = y * GRID + x;
        const l = x > 0 ? i - 1 : i;
        const r = x < GRID - 1 ? i + 1 : i;
        const b = y > 0 ? i - GRID : i;
        const t = y < GRID - 1 ? i + GRID : i;
        this.tx[i] = (this.vx[i] * 0.6 + (this.vx[l] + this.vx[r] + this.vx[b] + this.vx[t]) * 0.1) * keep;
        this.ty[i] = (this.vy[i] * 0.6 + (this.vy[l] + this.vy[r] + this.vy[b] + this.vy[t]) * 0.1) * keep;
        energy = Math.max(energy, Math.abs(this.tx[i]) + Math.abs(this.ty[i]));
      }
    }
    this.vx.set(this.tx);
    this.vy.set(this.ty);
    this.energy = energy;
  }

  private splat(u: number, v: number, du: number, dv: number, aspect: number) {
    const radius = 0.07;
    const reach = Math.ceil(radius * 3 * GRID);
    const cx = u * GRID;
    const cy = v * GRID;
    for (let y = Math.max(0, Math.floor(cy - reach)); y < Math.min(GRID, Math.ceil(cy + reach)); y++) {
      for (let x = Math.max(0, Math.floor(cx - reach)); x < Math.min(GRID, Math.ceil(cx + reach)); x++) {
        const ox = ((x + 0.5) / GRID - u) * aspect;
        const oy = (y + 0.5) / GRID - v;
        const g = Math.exp(-(ox * ox + oy * oy) / (radius * radius));
        const i = y * GRID + x;
        this.vx[i] += du * g;
        this.vy[i] += dv * g;
      }
    }
  }

  sample(u: number, v: number, out: { x: number; y: number }) {
    if (u < 0 || u > 1 || v < 0 || v > 1) {
      out.x = out.y = 0;
      return;
    }
    const x = Math.min(GRID - 1, Math.floor(u * GRID));
    const y = Math.min(GRID - 1, Math.floor(v * GRID));
    out.x = this.vx[y * GRID + x];
    out.y = this.vy[y * GRID + x];
  }
}

const mvp = new THREE.Matrix4();
const inv = new THREE.Matrix4();
const right = new THREE.Vector3();
const up = new THREE.Vector3();
const flow = { x: 0, y: 0 };

export class BeadCloud {
  readonly pos: Float32Array;
  readonly vel: Float32Array;
  private readonly home: Float32Array;
  private readonly scatter: Float32Array;
  private readonly rand: Float32Array;
  readonly count: number;
  private settledAt = 0;
  private lastForm = -1;
  private resting = false;
  private readonly formPull: number;

  constructor(home: Float32Array, scatter: Float32Array, rand: Float32Array, formPull = 2) {
    this.formPull = formPull;
    this.count = home.length / 3;
    this.home = home;
    this.scatter = scatter;
    this.rand = rand;
    this.pos = scatter.slice();
    this.vel = new Float32Array(home.length);
  }

  step(dt: number, now: number, field: StirField, object: THREE.Object3D, camera: THREE.Camera, uvToWorld: { x: number; y: number }, form: number) {
    if (this.resting && field.energy <= 0.002 && form === this.lastForm) return false;
    this.lastForm = form;
    const ratio = Math.min(3, dt * 60);
    const friction = Math.pow(0.9, ratio);
    if (form < 0.999) this.settledAt = now;
    const boost = 1 + (this.formPull - 1) * Math.max(0, 1 - (now - this.settledAt) / 1500);
    const stirred = field.energy > 0.002;

    if (stirred) {
      mvp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(object.matrixWorld);
      inv.copy(object.matrixWorld).invert();
      right.setFromMatrixColumn(camera.matrixWorld, 0).transformDirection(inv);
      up.setFromMatrixColumn(camera.matrixWorld, 1).transformDirection(inv);
    }
    const e = mvp.elements;
    let fastest = 0;

    for (let i = 0; i < this.count; i++) {
      const k = i * 3;
      const px = this.pos[k];
      const py = this.pos[k + 1];
      const pz = this.pos[k + 2];
      let vx = this.vel[k];
      let vy = this.vel[k + 1];
      let vz = this.vel[k + 2];
      let slack = 1;

      if (stirred) {
        const cw = e[3] * px + e[7] * py + e[11] * pz + e[15];
        const u = ((e[0] * px + e[4] * py + e[8] * pz + e[12]) / cw + 1) * 0.5;
        const v = ((e[1] * px + e[5] * py + e[9] * pz + e[13]) / cw + 1) * 0.5;
        field.sample(u, v, flow);
        const fx = flow.x * uvToWorld.x;
        const fy = flow.y * uvToWorld.y;
        const push = 0.0005 * ratio;
        vx += (right.x * fx + up.x * fy) * push;
        vy += (right.y * fx + up.y * fy) * push;
        vz += (right.z * fx + up.z * fy) * push;
        slack = Math.max(0.3, 1 - Math.hypot(flow.x, flow.y) * 0.65);
      }

      const hx = this.scatter[k] + (this.home[k] - this.scatter[k]) * form;
      const hy = this.scatter[k + 1] + (this.home[k + 1] - this.scatter[k + 1]) * form;
      const hz = this.scatter[k + 2] + (this.home[k + 2] - this.scatter[k + 2]) * form;
      const spring = 0.005 * boost * ratio * slack;
      vx += (hx - px) * spring;
      vy += (hy - py) * spring;
      vz += (hz - pz) * spring;

      vx *= friction;
      vy *= friction;
      vz *= friction;
      this.vel[k] = vx;
      this.vel[k + 1] = vy;
      this.vel[k + 2] = vz;
      this.pos[k] = px + vx * ratio;
      this.pos[k + 1] = py + vy * ratio;
      this.pos[k + 2] = pz + vz * ratio;
      fastest = Math.max(fastest, Math.abs(vx) + Math.abs(vy) + Math.abs(vz));
    }
    this.resting = fastest < 0.00002;
    return true;
  }
}

export const BEAD_VERTEX = `
  uniform float uSize;
  uniform float uScale;
  uniform float uForm;
  uniform float uTime;
  uniform float uDrift;
  attribute float aRandom;
  attribute float aDepth;
  varying float vDepth;
  void main() {
    vec3 p = position + uDrift * vec3(
      sin(uTime * (1.1 + aRandom) + aRandom * 40.0),
      cos(uTime * (0.9 + aRandom) + aRandom * 30.0),
      sin(uTime * (0.7 + aRandom) + aRandom * 20.0)
    );
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vDepth = aDepth;
    gl_PointSize = uSize * (0.7 + aRandom * 0.6) * mix(0.55, 1.0, uForm) * uScale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

export const BEAD_FRAGMENT = `
  uniform float uForm;
  uniform float uDepthTone;
  uniform float uAlpha;
  varying float vDepth;
  void main() {
    vec2 c = gl_PointCoord * 2.0 - 1.0;
    float r2 = dot(c, c);
    if (r2 > 1.0) discard;
    vec3 n = vec3(c.x, -c.y, sqrt(1.0 - r2));
    vec3 r = reflect(vec3(0.0, 0.0, -1.0), n);
    float env = smoothstep(-0.3, 0.95, r.y) * 0.7 + exp(-pow((r.y - 0.08) * 7.0, 2.0)) * 0.3;
    vec3 L = normalize(vec3(-0.4, 0.6, 0.75));
    float diffuse = max(dot(n, L), 0.0);
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float spec = pow(max(dot(n, H), 0.0), 70.0) * 1.1 + pow(max(dot(n, H), 0.0), 12.0) * 0.18;
    float rim = pow(1.0 - n.z, 3.0);
    vec3 metal = vec3(0.88, 0.885, 0.89);
    vec3 base = metal * (0.14 + env * 0.95 + diffuse * 0.25) + vec3(spec) * 1.25 + rim * 0.28;
    base *= 0.82 + vDepth * uDepthTone;
    gl_FragColor = vec4(base * mix(0.45, 1.0, uForm), mix(0.5, 1.0, uForm) * uAlpha);
  }
`;
