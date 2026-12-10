import * as THREE from "three";

export const SODA_GLASS_ASPECT = 496 / 1169;

const VIEW_ANGLE = (22 * Math.PI) / 180;
const FRAME_H = 1 / SODA_GLASS_ASPECT;
const H = 2.544;
const R_TOP = 0.99;
const R_BOT = 0.94;
const WALL = 0.03;
const BASE = 0.4;
const BASE_Y = -2.155;
const FLOOR_Y = BASE_Y + BASE;
const LEVEL_Y = -0.42;
const TOP_Y = BASE_Y + H;

const radiusAt = (y: number) => R_BOT + ((R_TOP - R_BOT) * (y - BASE_Y)) / H;

const GLSL_NOISE = `
float hash3(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float vnoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}`;

const GLSL_COMMON = `
uniform vec3 uView; uniform vec3 uTop; uniform vec3 uDeep; uniform float uFloorY; uniform float uLevelY; uniform float uTopY; uniform float uTime;
${GLSL_NOISE}
vec2 frame(vec3 p) { return vec2(p.x, dot(p, vec3(0., uView.z, -uView.y))); }
vec3 soda(vec3 p, float edge) {
  float t = clamp((p.y - uFloorY) / (uLevelY - uFloorY), 0., 1.);
  float n = vnoise(vec3(p.x * 2.4, p.y * 3. - uTime * .04, p.z * 2.4 + uTime * .03)) * .6 + vnoise(p * 6.1 + uTime * .05) * .4;
  float tn = t + (n - .5) * .3;
  float fine = vnoise(p * 11. + 1.);
  float crease = pow(1. - abs(2. * vnoise(vec3(p.x * 8., p.y * 12., p.z * 8.) + 5.) - 1.), 3.) * .4;
  float tn2 = tn + (fine - .5) * .12;
  float dark = smoothstep(.13, .22, tn2) * smoothstep(.68, .58, tn2);
  dark = max(dark, smoothstep(.58, .68, vnoise(p * 3.3 + 7.) + (fine - .5) * .15) * smoothstep(.75, .6, t) * .8);
  dark *= .72 + .4 * fine - crease * .35;
  vec3 c = mix(uTop * vec3(1.06, 1.04, .9), uDeep * (.75 + .6 * fine), clamp(dark, 0., 1.));
  float cloud = smoothstep(.55, .8, vnoise(vec3(p.x * 3., p.y * 4. - uTime * .05, p.z * 3.) + 21.)) * smoothstep(.55, .8, t);
  c = mix(c, vec3(.9, .97, .62), cloud * (1. - dark) * .45);
  return mix(c, uTop * vec3(1.2, 1.12, 1.3) + .03, edge);
}`;

const VERT = `varying vec3 vN; varying vec3 vP; varying vec3 vO;
void main() {
  vO = position;
  vec4 w = modelMatrix * vec4(position, 1.);
  vP = w.xyz;
  vN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;

const BACK_FRAG = `${GLSL_COMMON}
varying vec3 vN; varying vec3 vP;
void main() {
  vec2 f = frame(vP);
  float h = clamp((vP.y - uFloorY) / (uTopY - uFloorY), 0., 1.);
  vec3 c = vec3(.55, .56, .54);
  float a = .1 + .06 * vnoise(vec3(f * 2.5, 1.)) + smoothstep(.8, .98, abs(vP.x)) * .12;
  float shade = smoothstep(.3, .0, abs(f.x - .25 + (f.y - .25) * .6)) * smoothstep(.0, .2, f.y) * smoothstep(.55, .35, f.y);
  a += shade * .25;
  float diag = f.x + .11 + (.502 - f.y) * .9;
  float win = smoothstep(.02, -.02, diag) * smoothstep(-.93, -.88, f.x) * smoothstep(.06, .12, f.y) * smoothstep(.55, .5, f.y);
  c = mix(c, vec3(.9, .9, .89), win);
  a = mix(a, .88, win);
  float win2 = smoothstep(.04, -.04, abs(f.x - .45 + (f.y - .3) * .5) - .18) * smoothstep(.02, .14, f.y) * smoothstep(.55, .4, f.y);
  c = mix(c, vec3(.45, .46, .44), win2 * (1. - win));
  a = mix(a, .25, win2 * (1. - win));
  gl_FragColor = vec4(c * a, a);
}`;

const FRONT_FRAG = `${GLSL_COMMON}
varying vec3 vN; varying vec3 vP;
void main() {
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  float nv = abs(dot(n, uView));
  float fr = pow(1. - nv, 4.);
  float rim = smoothstep(uTopY - .06, uTopY - .015, vP.y);
  bool innerWall = dot(n.xz, vP.xz) < -.001 && abs(n.y) < .6;
  bool innerFloor = n.y > .6 && vP.y > uFloorY - .03 && vP.y < uFloorY + .1;
  if ((innerWall && rim < .01) || innerFloor) discard;
  float rimLine = smoothstep(.5, .95, n.y) * rim;
  float lip = smoothstep(.012, .0, abs(vP.y - uTopY + .05)) * (1. - rim);
  float base = smoothstep(uFloorY + .02, uFloorY - .02, vP.y);
  float empty = smoothstep(uLevelY + .02, uLevelY + .08, vP.y);
  vec3 c = vec3(.97);
  float a = .03 + empty * .05 + fr * .45 + rim * .4 + rimLine * .55 + lip * .35;
  if (base > 0.) {
    float k = clamp((uFloorY - vP.y) / (uFloorY - uTopY + 2.544), 0., 1.);
    float ang = atan(vP.x, vP.z);
    float streak = vnoise(vec3(ang * 6., vP.y * 5., 1.)) * .6 + vnoise(vec3(ang * 14., vP.y * 12., 3.)) * .4;
    float speck = step(.93, vnoise(vP * 70.));
    vec3 bc = mix(vec3(.8, .8, .77), vec3(.96, .96, .94), smoothstep(.3, .8, streak));
    bc = mix(bc, uTop * 1.05 + .04, smoothstep(.2, .0, k) * .7);
    bc = mix(bc, vec3(.98), smoothstep(.8, 1., k) * .55 + speck * .3);
    bc = mix(bc, vec3(.62, .63, .6), fr * .4);
    c = mix(c, bc, base);
    a = mix(a, .97, base);
  }
  gl_FragColor = vec4(c * a, a);
}`;

const LIQUID_FRAG = `${GLSL_COMMON}
uniform float uBack;
varying vec3 vN; varying vec3 vP;
void main() {
  vec3 n = normalize(vN);
  float nv = abs(dot(n, uView));
  float edge = pow(1. - nv, 2.5) * .75 * (1. - uBack);
  vec3 c = soda(vP, edge);
  c *= mix(1., .82, uBack);
  c = mix(c, vec3(.97, .99, .9), smoothstep(.022, .0, uLevelY - vP.y) * (1. - uBack) * .85);
  float a = 1.;
  gl_FragColor = vec4(c * a, a);
}`;

const SURFACE_FRAG = `${GLSL_COMMON}
uniform float uR; uniform vec2 uHit;
varying vec3 vO; varying vec3 vP;
void main() {
  float r = length(vO.xz) / uR;
  float n = vnoise(vec3(vO.xz * 6., uTime * .3));
  float hd = length((vO.xz - uHit) * vec2(1., 1.6));
  float ring = (.5 + .5 * sin(hd * 55. - uTime * 9.)) * smoothstep(.38, .05, hd);
  float m = vnoise(vec3(vO.xz * 2.5 + 5., uTime * .08));
  vec3 c = mix(uTop * (1.02 + n * .12) + .04, uDeep * 1.6, smoothstep(.5, .8, m) * .25 + smoothstep(.2, -.8, vO.z) * .2);
  float fizz = smoothstep(.78, .9, vnoise(vec3(vO.xz * 38., uTime * 1.5))) + smoothstep(.82, .95, vnoise(vec3(vO.xz * 70. + 9., uTime * 2.)));
  c = mix(c, vec3(.94, .98, .8), clamp(fizz, 0., 1.) * .7);
  float glint = smoothstep(.65, .9, vnoise(vec3(vO.x * 4., vO.z * 14., uTime * .4))) * smoothstep(-.2, -.7, vO.z);
  c = mix(c, vec3(.97, 1., .9), glint * .45);
  c = mix(c, vec3(.86, .93, .62), smoothstep(.75, .98, r) * .35);
  c = mix(c, vec3(.9, .95, .72), ring * .45 + smoothstep(.07, .0, hd) * .6);
  c = mix(c, vec3(.98, 1., .94), smoothstep(.95, .995, r) * .9);
  gl_FragColor = vec4(c, 1.);
}`;

const BUBBLE_VERT = `uniform float uTime; uniform float uFloorY; uniform float uLevelY; uniform float uR; uniform float uPx;
attribute vec3 aSeed; varying float vA;
void main() {
  float h = uLevelY - uFloorY - .03;
  float y = mod(aSeed.y * h + uTime * (.1 + aSeed.z * .18), h);
  float ang = aSeed.x * 6.2832;
  float r = mix(.75, 1., sqrt(fract(aSeed.z * 7.31))) * uR;
  vec3 p = vec3(cos(ang) * r + sin(uTime * 2.3 + aSeed.y * 31.) * .006, uFloorY + .015 + y, sin(ang) * r);
  vA = smoothstep(0., .1, y) * smoothstep(h, h - .1, y) * smoothstep(-.2, .4, sin(ang));
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
  gl_PointSize = uPx * (1.6 + aSeed.z * 2.);
}`;

const BUBBLE_FRAG = `varying float vA;
void main() {
  float d = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .3, d) * vA * .55;
  gl_FragColor = vec4(vec3(.95, 1., .85) * a, a);
}`;

const glassProfile = () => {
  const pts: THREE.Vector2[] = [];
  const inTop = R_TOP - WALL;
  const inBot = radiusAt(FLOOR_Y) - WALL;
  pts.push(new THREE.Vector2(0.001, FLOOR_Y - BASE_Y));
  for (let i = 0; i <= 4; i++) {
    const a = (i / 4) * (Math.PI / 2);
    pts.push(new THREE.Vector2(inBot - 0.08 + Math.sin(a) * 0.08, FLOOR_Y - BASE_Y + 0.08 - Math.cos(a) * 0.08));
  }
  pts.push(new THREE.Vector2(inTop, H - WALL / 2));
  for (let i = 1; i < 8; i++) {
    const a = Math.PI - (i / 8) * Math.PI;
    pts.push(new THREE.Vector2(R_TOP - WALL / 2 + Math.cos(a) * (WALL / 2), H - WALL / 2 + Math.sin(a) * (WALL / 2)));
  }
  pts.push(new THREE.Vector2(R_TOP, H - WALL / 2));
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    pts.push(new THREE.Vector2(R_BOT - 0.12 + Math.cos(a) * 0.12, 0.12 - Math.sin(a) * 0.12));
  }
  pts.push(new THREE.Vector2(0.001, 0));
  return pts.reverse();
};

export type SodaGlass = {
  texture: THREE.Texture;
  setSize: (height: number) => void;
  render: (renderer: THREE.WebGLRenderer, time: number) => void;
  dispose: () => void;
};

export function createSodaGlass({ color = "#a8d226", samples = 4, bubbles = 70, scale = 1 }: { color?: THREE.ColorRepresentation; samples?: number; bubbles?: number; scale?: number } = {}): SodaGlass {
  const top = new THREE.Color(color).convertLinearToSRGB();
  const deep = top.clone().multiplyScalar(0.38).lerp(new THREE.Color(0.3, 0.31, 0.26), 0.3);
  const view = new THREE.Vector3(0, Math.sin(VIEW_ANGLE), Math.cos(VIEW_ANGLE));
  const time = { value: 0 };
  const px = { value: 1 };
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => (disposables.push(x), x);
  const common = () => ({ uView: { value: view }, uTop: { value: top }, uDeep: { value: deep }, uFloorY: { value: FLOOR_Y }, uLevelY: { value: LEVEL_Y }, uTopY: { value: TOP_Y }, uTime: time });

  const scene = new THREE.Scene();  const camera = new THREE.OrthographicCamera(-1, 1, FRAME_H, -FRAME_H, 0.1, 30);
  camera.position.copy(view).multiplyScalar(10);
  camera.lookAt(0, 0, 0);

  const mat = (vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>, extra: THREE.ShaderMaterialParameters = {}) =>
    keep(new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, transparent: true, premultipliedAlpha: true, depthWrite: false, depthTest: false, ...extra }));
  const add = (mesh: THREE.Object3D, order: number, y = 0) => {
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    mesh.position.y = y;
    scene.add(mesh);
    return mesh;
  };

  const glassGeo = keep(new THREE.LatheGeometry(glassProfile(), 128));
  add(new THREE.Mesh(glassGeo, mat(VERT, BACK_FRAG, common(), { side: THREE.BackSide })), 0, BASE_Y);
  add(new THREE.Mesh(glassGeo, mat(VERT, FRONT_FRAG, common(), { side: THREE.FrontSide })), 9, BASE_Y);

  const rFloor = radiusAt(FLOOR_Y) - WALL - 0.004;
  const rLevel = radiusAt(LEVEL_Y) - WALL - 0.004;
  const liquidGeo = keep(new THREE.CylinderGeometry(rLevel, rFloor, LEVEL_Y - FLOOR_Y, 96, 1, true));
  const midY = (LEVEL_Y + FLOOR_Y) / 2;
  const surfGeo = keep(new THREE.RingGeometry(0, rLevel, 96, 4).rotateX(-Math.PI / 2));
  add(new THREE.Mesh(surfGeo, mat(VERT, SURFACE_FRAG, { ...common(), uR: { value: rLevel }, uHit: { value: new THREE.Vector2(-0.08, 0.05) } })), 2, LEVEL_Y);

  add(new THREE.Mesh(liquidGeo, mat(VERT, LIQUID_FRAG, { ...common(), uBack: { value: 0 } }, { side: THREE.FrontSide })), 2.5, midY);

  const seeds = new Float32Array(bubbles * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  const bubbleGeo = keep(new THREE.BufferGeometry());
  bubbleGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(bubbles * 3), 3));
  bubbleGeo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 3));
  add(new THREE.Points(bubbleGeo, mat(BUBBLE_VERT, BUBBLE_FRAG, { uTime: time, uFloorY: { value: FLOOR_Y }, uLevelY: { value: LEVEL_Y }, uR: { value: rLevel - 0.04 }, uPx: px })), 6);

  const rt = keep(new THREE.WebGLRenderTarget(1, 1, { samples, depthBuffer: false }));
  const clear = new THREE.Color();

  return {
    texture: rt.texture,
    setSize: (height) => {
      const h = Math.max(2, Math.round(height * scale));
      if (rt.height === h) return;
      rt.setSize(Math.max(2, Math.round(h * SODA_GLASS_ASPECT)), h);
      px.value = h / 1169;
    },
    render: (renderer, t) => {
      time.value = t;
      const prev = renderer.getRenderTarget();
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(clear);
      renderer.setRenderTarget(rt);
      renderer.setClearColor(0x000000, 0);
      renderer.clear(true, true, false);
      renderer.render(scene, camera);
      renderer.setRenderTarget(prev);
      renderer.setClearColor(clear, alpha);
    },
    dispose: () => disposables.forEach((d) => d.dispose()),
  };
}
