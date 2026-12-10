import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { localModelSrc } from "./localModelSrc";

export type Colorway = { name: string; swatch?: string; shell: string; cushion: string; band: string };

export const HEADPHONES_URL = "https://storage.googleapis.com/webild/default/models/headphones-over-ear/model.b17a312a533f.glb";

type Role = "shell" | "cushion" | "band" | "mesh" | "metal" | "dial";

const KNIT_HOLE = `
float knitHole(vec2 at) {
  vec2 uv = at * 170.0;
  uv.x += mod(floor(uv.y), 2.0) * 0.5;
  float fade = 1.0 - smoothstep(0.2, 0.6, max(length(dFdx(at)), length(dFdy(at))) * 170.0);
  return (1.0 - smoothstep(0.18, 0.44, length(fract(uv) - 0.5))) * fade;
}
`;

const KNIT = `
vec3 knitWeight = pow(abs(normalize(vKnitNormal)), vec3(10.0));
knitWeight /= knitWeight.x + knitWeight.y + knitWeight.z;
float knit = knitHole(vKnit.yz) * knitWeight.x + knitHole(vKnit.xz) * knitWeight.y + knitHole(vKnit.xy) * knitWeight.z;
diffuseColor.rgb *= 1.0 - 0.7 * knit;
`;

const BLAST = `
vec3 blastAt = vKnit * 620.0;
float blastFade = 1.0 - smoothstep(0.35, 1.1, max(length(dFdx(blastAt)), length(dFdy(blastAt))));
vec3 blast = fract(sin(vec3(dot(floor(blastAt), vec3(127.1, 311.7, 74.7)), dot(floor(blastAt), vec3(269.5, 183.3, 246.1)), dot(floor(blastAt), vec3(113.5, 271.9, 124.6)))) * 43758.5453) - 0.5;
normal = normalize(normal + blast * 0.025 * blastFade);
`;

const ANODISED = `
material.specularF90 = min(1.0, 0.04 + 2.4 * max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)));
`;

const TONE = `
float tonePeak = max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b));
if (tonePeak > 0.7) {
  float toneNew = 1.0 - 0.09 / (tonePeak - 0.4);
  gl_FragColor.rgb = mix(gl_FragColor.rgb * toneNew / tonePeak, vec3(toneNew), 1.0 - 1.0 / (0.15 * (tonePeak - toneNew) + 1.0));
}
`;

const bake = (geometry: THREE.BufferGeometry, matrix: THREE.Matrix4) => {
  const out = new THREE.BufferGeometry();
  Object.entries(geometry.attributes).forEach(([key, value]) => {
    const list = new Float32Array(value.count * value.itemSize);
    for (let i = 0; i < value.count; i += 1) for (let k = 0; k < value.itemSize; k += 1) list[i * value.itemSize + k] = value.getComponent(i, k);
    out.setAttribute(key, new THREE.BufferAttribute(list, value.itemSize));
  });
  out.setIndex(geometry.index);
  return out.applyMatrix4(matrix);
};

const ROLES: [RegExp, Role][] = [
  [/^Plstico_fone/, "shell"],
  [/^Almofada/, "cushion"],
  [/^Plstico_aro/, "band"],
  [/^Grid/, "mesh"],
  [/^Metal/, "metal"],
];

export const buildHeadphones = (source: THREE.Object3D) => {
  source.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(source, true);
  const centre = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const shift = new THREE.Matrix4().makeTranslation(-centre.x, -centre.y, -centre.z);
  const root = new THREE.Group();
  const found: THREE.Mesh[] = [];
  source.traverse((node) => {
    if ((node as THREE.Mesh).isMesh) found.push(node as THREE.Mesh);
  });
  const materialOf = (mesh: THREE.Mesh) => mesh.material as THREE.MeshStandardMaterial;
  const knit = found.map(materialOf).find((material) => /^Almofada/.test(material.name) && material.normalMap)?.normalMap ?? null;

  const materials: Record<Role, THREE.MeshPhysicalMaterial> = {
    shell: new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.35 }),
    cushion: new THREE.MeshPhysicalMaterial({ metalness: 0, roughness: 1, normalMap: knit, normalScale: new THREE.Vector2(0.7, 0.7), sheen: 0.6, sheenRoughness: 0.5 }),
    band: new THREE.MeshPhysicalMaterial({ metalness: 0, roughness: 0.62 }),
    mesh: new THREE.MeshPhysicalMaterial({ metalness: 0, roughness: 0.75, side: THREE.DoubleSide }),
    metal: new THREE.MeshPhysicalMaterial({ color: "#d9dadd", metalness: 1, roughness: 0.14 }),
    dial: new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.28 }),
  };

  Object.entries(materials).forEach(([role, material]) => {
    material.customProgramCacheKey = () => `headphones-${role}`;
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = `varying vec3 vKnit;\nvarying vec3 vKnitNormal;\n${shader.vertexShader}`.replace("#include <begin_vertex>", "#include <begin_vertex>\nvKnit = position;\nvKnitNormal = normal;");
      shader.fragmentShader = `varying vec3 vKnit;\nvarying vec3 vKnitNormal;\n${KNIT_HOLE}\n${shader.fragmentShader}`
        .replace("#include <color_fragment>", `#include <color_fragment>\n${role === "cushion" ? KNIT : ""}`)
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${role === "shell" ? BLAST : ""}`)
        .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>\n${role === "shell" || role === "dial" ? ANODISED : ""}`)
        .replace("#include <tonemapping_fragment>", TONE);
    };
  });

  found.forEach((source) => {
    const role = ROLES.find(([test]) => test.test(materialOf(source).name))?.[1] ?? "dial";
    const matrix = shift.clone().multiply(source.matrixWorld);
    const baked = role === "cushion" || role === "shell";
    const mesh = new THREE.Mesh(baked ? bake(source.geometry, matrix) : source.geometry, materials[role]);
    if (!baked) matrix.decompose(mesh.position, mesh.quaternion, mesh.scale);
    root.add(mesh);
  });

  const tint = (rgb: number[]) => {
    materials.shell.color.fromArray(rgb, 0);
    materials.dial.color.fromArray(rgb, 0).multiplyScalar(1.1);
    materials.cushion.color.fromArray(rgb, 3);
    materials.cushion.sheenColor.copy(materials.cushion.color);
    materials.band.color.fromArray(rgb, 6);
    materials.mesh.color.fromArray(rgb, 6).multiplyScalar(0.85);
  };

  const dispose = () => {
    root.children.forEach((child) => (child as THREE.Mesh).geometry.dispose());
    Object.values(materials).forEach((material) => material.dispose());
  };

  return { root, size, materials, tint, dispose };
};

export type Headphones = ReturnType<typeof buildHeadphones>;

export const loadHeadphones = async (src = HEADPHONES_URL) => {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const gltf = await loader.loadAsync(localModelSrc(src));
  return buildHeadphones(gltf.scene);
};

export const studioLight = (renderer: THREE.WebGLRenderer) => {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0.07, 0.07, 0.078);
  const panel = (power: number, position: [number, number, number], scale: [number, number]) => {
    const geometry = new THREE.PlaneGeometry(1, 1, 12, 12);
    const at = geometry.attributes.position;
    const glow = new Float32Array(at.count * 3);
    for (let i = 0; i < at.count; i += 1) glow.fill(power * Math.cos(at.getX(i) * Math.PI) ** 0.6 * Math.cos(at.getY(i) * Math.PI) ** 0.6 || 0, i * 3, i * 3 + 3);
    geometry.setAttribute("color", new THREE.BufferAttribute(glow, 3));
    const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false }));
    mesh.position.set(...position);
    mesh.scale.set(scale[0], scale[1], 1);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel(16, [0, 7, 2.5], [11, 2.6]);
  panel(20, [-7, 1, 1.5], [1.5, 10]);
  panel(20, [7, 1, 1.5], [1.5, 10]);
  panel(22, [-4.5, 1.5, -6], [1.8, 9]);
  panel(22, [4.5, 1.5, -6], [1.8, 9]);
  panel(2.6, [3, 3, 8], [9, 9]);
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(scene, 0.03).texture;
  generator.dispose();
  scene.traverse((node) => {
    const mesh = node as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    (mesh.material as THREE.Material).dispose();
  });
  return texture;
};
