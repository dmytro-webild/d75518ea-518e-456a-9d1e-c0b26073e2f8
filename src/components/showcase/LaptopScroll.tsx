"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { frameBudget } from "@/components/kit/frameBudget";
import { localModelSrc } from "@/components/kit/localModelSrc";
import { useWebildHold } from "@/components/kit/webildReady";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type LaptopScrollProps = {
  title: string;
  imageAlt?: string;
  className?: string;
} & ({ imageSrc: string; videoSrc?: never } | { videoSrc: string; imageSrc?: never });

const MODEL = "https://storage.googleapis.com/webild/default/models/laptop-macbook/model.3f5c76cc8d91.glb";
const HINGE = new THREE.Vector3(0, -0.3085, -0.2155);
const DISPLAY = { x: 0, y: 0.0274, z: -0.3525, width: 0.969, height: 0.6232, lean: 0.3485 };
const FIRST_LID_NODE = 99;
const HIDDEN_NODES = ["Object_107", "Object_109", "Object_113", "Object_115", "Object_123"];
const LOGO_NODE = "Object_125";
const KEYS_NODE = "Object_84";
const KEY_PLATE_NODE = "Object_34";
const VIEW_TILT = 0.49;
const OPEN_ANGLE = DISPLAY.lean - VIEW_TILT;
const CLOSED_ANGLE = Math.PI / 2 + DISPLAY.lean;
const DISTANCE = 3.4;
const OPEN_AT = 0.7;
const SCREEN_RATIO = DISPLAY.width / DISPLAY.height;
const CORNER = 0.012;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const range = (v: number, a: number, b: number) => clamp01((v - a) / (b - a));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (t: number) => t * t * (3 - 2 * t);

const roundedScreen = () => {
  const w = DISPLAY.width / 2;
  const h = DISPLAY.height / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-w + CORNER, -h);
  shape.lineTo(w - CORNER, -h);
  shape.quadraticCurveTo(w, -h, w, -h + CORNER);
  shape.lineTo(w, h - CORNER);
  shape.quadraticCurveTo(w, h, w - CORNER, h);
  shape.lineTo(-w + CORNER, h);
  shape.quadraticCurveTo(-w, h, -w, h - CORNER);
  shape.lineTo(-w, -h + CORNER);
  shape.quadraticCurveTo(-w, -h, -w + CORNER, -h);
  const geometry = new THREE.ShapeGeometry(shape, 8);
  const uv = geometry.attributes.uv;
  const position = geometry.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / DISPLAY.width + 0.5, position.getY(i) / DISPLAY.height + 0.5);
  return geometry;
};

const studioLight = (renderer: THREE.WebGLRenderer) => {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0.46, 0.47, 0.49);
  const panel = new THREE.PlaneGeometry(1, 1);
  const materials: THREE.MeshBasicMaterial[] = [];
  const add = (light: number, position: [number, number, number], width: number, height: number) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(light, light, light * 1.02), side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(panel, material);
    mesh.position.set(...position);
    mesh.scale.set(width, height, 1);
    mesh.lookAt(0, 0, 0);
    materials.push(material);
    studio.add(mesh);
  };
  add(2.9, [-3, 5.4, -3.4], 3.4, 4.4);
  add(0.75, [2.2, 5.8, -3.8], 4, 4);
  add(3, [-6, 2, 2], 2, 6);
  add(2.4, [6, 2, 2], 2, 6);
  add(1.8, [0, 4.4, 6], 9, 1.6);
  add(0.28, [0, 0.4, 8], 12, 2);
  add(0.12, [0, -6, 0], 14, 8);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(studio, 0.03);
  pmrem.dispose();
  panel.dispose();
  materials.forEach((material) => material.dispose());
  return target;
};

const softShadow = () => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.shadowOffsetX = 512;
    ctx.shadowColor = "rgba(0,0,0,0.3)";
    ctx.shadowBlur = 40;
    ctx.fillRect(52 - 512, 60, 152, 140);
    ctx.shadowColor = "rgba(0,0,0,0.7)";
    ctx.shadowBlur = 14;
    ctx.fillRect(46 - 512, 48, 164, 160);
  }
  return new THREE.CanvasTexture(canvas);
};

const LaptopScroll = ({ title, imageSrc, videoSrc, imageAlt = "", className }: LaptopScrollProps) => {
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const screenRef = useRef<HTMLDivElement>(null);
  const ready = useWebildHold(canvasRef);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    const heading = titleRef.current;
    const canvas = canvasRef.current;
    const screen = screenRef.current;
    if (!section || !stage || !heading || !canvas || !screen) return;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const media = screen.firstElementChild as HTMLImageElement | HTMLVideoElement;
    const video = media instanceof HTMLVideoElement ? media : null;
    if (reduce) video?.pause();

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
    } catch (error) {
      console.warn("LaptopScroll: WebGL unavailable", error);
      ready();
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 12);
    const world = new THREE.Group();
    const body = new THREE.Group();
    const lid = new THREE.Group();
    world.rotation.x = VIEW_TILT;
    body.position.copy(HINGE).negate();
    world.add(body, lid);
    scene.add(world);
    camera.position.z = DISTANCE;

    const texture = video ? new THREE.VideoTexture(video) : new THREE.Texture(media as HTMLImageElement);
    texture.colorSpace = THREE.SRGBColorSpace;
    const displayMaterial = new THREE.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const display = new THREE.Mesh(roundedScreen(), displayMaterial);
    display.position.set(DISPLAY.x, DISPLAY.y, DISPLAY.z).sub(HINGE);
    display.rotation.x = -DISPLAY.lean;
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.978, 0.64), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    glass.position.copy(display.position);
    glass.rotation.copy(display.rotation);
    glass.translateZ(0.002);
    display.translateZ(0.0035);
    lid.add(glass, display);

    const shadowTexture = softShadow();
    const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 1.14), new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }));
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(0, -0.338, 0.14);
    const keyBed = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.318), new THREE.MeshBasicMaterial({ color: 0x000000 }));
    keyBed.rotation.x = -Math.PI / 2;
    keyBed.position.set(0, -0.2983, 0.0075);
    body.add(shadow, keyBed);

    const budget = frameBudget();
    let environment: THREE.WebGLRenderTarget | null = null;
    let loaded = false;
    let dead = false;
    let inView = true;
    let drawn = -1;
    let lastDraw = 0;
    let videoFrame = 0;

    const draw = (opened: number) => {
      if (!renderer || !loaded) return;
      drawn = opened;
      lid.rotation.x = mix(CLOSED_ANGLE, OPEN_ANGLE, opened);
      displayMaterial.color.setScalar(smooth(range(opened, 0.2, 0.8)));
      renderer.render(scene, camera);
    };

    const render = () => {
      const travel = section.offsetHeight - stage.offsetHeight;
      const progress = reduce ? 1 : clamp01(-section.getBoundingClientRect().top / Math.max(1, travel));
      const opened = smooth(range(progress, 0, OPEN_AT));
      const faded = reduce ? 0 : range(progress, 0.07, 0.33);

      heading.style.opacity = String(1 - faded);
      heading.style.transform = `translate3d(0, ${(-faded * 4).toFixed(3)}rem, 0)`;
      canvas.style.opacity = loaded ? "1" : "0";

      if (inView && opened !== drawn) {
        const now = performance.now();
        if (renderer && now - lastDraw < 80 && budget.measure(now - lastDraw)) {
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * budget.scale());
        }
        lastDraw = now;
        draw(opened);
      }

      if (video && !reduce) {
        const open = opened > 0.6;
        if (open && video.paused) {
          video.currentTime = 0;
          void video.play().catch(() => {});
        } else if (!open && !video.paused) {
          video.pause();
          video.currentTime = 0;
        }
      }

      const settled = loaded ? range(progress, OPEN_AT, OPEN_AT + 0.05) : 0;
      screen.style.opacity = String(renderer ? settled : opened);
    };

    const measure = () => {
      const stageWidth = stage.clientWidth;
      const stageHeight = stage.clientHeight;
      const portrait = stageWidth < stageHeight;
      const laptop = portrait ? Math.min(stageWidth * 0.75, stageHeight * 0.5) : Math.min(stageWidth * 0.5, stageHeight * (reduce ? 0.6 : 0.76));
      const hinge = stageHeight * (reduce ? 0.74 : portrait ? 0.6 : 0.62);

      camera.aspect = stageWidth / stageHeight;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(stageHeight / laptop / (2 * DISTANCE)));
      camera.setViewOffset(stageWidth, stageHeight, 0, stageHeight / 2 - hinge, stageWidth, stageHeight);
      camera.updateMatrixWorld();
      lid.rotation.x = OPEN_ANGLE;
      world.updateMatrixWorld(true);
      const corner = (x: number, y: number) => display.localToWorld(new THREE.Vector3((x * DISPLAY.width) / 2, (y * DISPLAY.height) / 2, 0)).project(camera);
      const a = corner(-1, 1);
      const b = corner(1, -1);
      const width = ((b.x - a.x) / 2) * stageWidth;
      screen.style.left = `${((a.x + 1) / 2) * stageWidth}px`;
      screen.style.top = `${((1 - a.y) / 2) * stageHeight}px`;
      screen.style.width = `${width}px`;
      screen.style.height = `${((a.y - b.y) / 2) * stageHeight}px`;
      screen.style.borderRadius = `${(CORNER / DISPLAY.width) * width}px`;

      renderer?.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2) * budget.scale());
      renderer?.setSize(stageWidth, stageHeight, false);
      drawn = -1;
      render();
    };

    const showMedia = () => {
      const width = video ? video.videoWidth : (media as HTMLImageElement).naturalWidth;
      const height = video ? video.videoHeight : (media as HTMLImageElement).naturalHeight;
      if (!width || !height || dead) return;
      const ratio = width / height;
      if (ratio < SCREEN_RATIO) texture.repeat.set(1, ratio / SCREEN_RATIO);
      else texture.repeat.set(SCREEN_RATIO / ratio, 1);
      texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2);
      if (renderer) texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
      texture.needsUpdate = true;
      displayMaterial.map = texture;
      displayMaterial.needsUpdate = true;
      drawn = -1;
      render();
    };
    const mediaEvent = video ? "loadeddata" : "load";
    media.addEventListener(mediaEvent, showMedia);
    if (video ? video.readyState >= 2 : (media as HTMLImageElement).complete) showMedia();

    const playFrame = () => {
      const opened = drawn;
      if (inView && opened > 0.2 && Number(screen.style.opacity) < 1) draw(opened);
      videoFrame = video?.requestVideoFrameCallback?.(playFrame) ?? 0;
    };
    if (video && !reduce) videoFrame = video.requestVideoFrameCallback?.(playFrame) ?? 0;

    if (renderer) {
      renderer.toneMapping = THREE.NeutralToneMapping;
      renderer.toneMappingExposure = 1;
      environment = studioLight(renderer);
      scene.environment = environment.texture;
      new GLTFLoader()
        .setMeshoptDecoder(MeshoptDecoder)
        .loadAsync(localModelSrc(MODEL))
        .then(async ({ scene: model }) => {
          if (dead || !renderer) return;
          const meshes: THREE.Mesh[] = [];
          model.traverse((node) => {
            if (node instanceof THREE.Mesh) meshes.push(node);
          });
          const lidParts = new THREE.Group();
          lidParts.position.copy(HINGE).negate();
          lid.add(lidParts);
          body.add(model);
          meshes.forEach((mesh) => {
            const material = mesh.material as THREE.MeshStandardMaterial;
            if (HIDDEN_NODES.includes(mesh.name) || (material.transparent && material.opacity === 0)) mesh.visible = false;
            if (mesh.name === LOGO_NODE) {
              mesh.material = new THREE.MeshStandardMaterial({ color: 0x8d9095, metalness: 1, roughness: 0.12 });
              mesh.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, Math.sin(DISPLAY.lean), Math.cos(DISPLAY.lean)), Math.PI));
            }
            if (mesh.name === KEYS_NODE) mesh.material = new THREE.MeshPhysicalMaterial({ color: 0x474747, roughness: 1, specularIntensity: 0 });
            if (mesh.name === KEY_PLATE_NODE) mesh.material = new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 1, specularIntensity: 0 });
            if (Number(mesh.name.split("_")[1]) >= FIRST_LID_NODE) lidParts.add(mesh);
          });
          await renderer.compileAsync(scene, camera);
          if (dead) return;
          loaded = true;
          drawn = -1;
          render();
          ready();
        })
        .catch((error) => {
          if (dead) return;
          console.warn("LaptopScroll: model failed to load", error);
          renderer?.dispose();
          renderer = null;
          render();
          ready();
        });
    }

    measure();
    const resize = new ResizeObserver(measure);
    resize.observe(stage);
    const view = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) render();
    });
    view.observe(section);
    if (!reduce) window.addEventListener("scroll", render, { passive: true });

    return () => {
      dead = true;
      resize.disconnect();
      view.disconnect();
      window.removeEventListener("scroll", render);
      media.removeEventListener(mediaEvent, showMedia);
      if (videoFrame) video?.cancelVideoFrameCallback?.(videoFrame);
      scene.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        node.geometry.dispose();
        const material = node.material as THREE.Material;
        Object.values(material).forEach((value) => value instanceof THREE.Texture && value.dispose());
        material.dispose();
      });
      texture.dispose();
      environment?.dispose();
      renderer?.dispose();
    };
  }, [imageSrc, videoSrc, ready]);

  return (
    <section ref={sectionRef} className={cn("relative h-[195svh] w-full md:h-[220svh] motion-reduce:h-svh", className)}>
      <div ref={stageRef} className="sticky top-0 h-svh w-full overflow-clip">
        <h2 ref={titleRef} className="absolute inset-x-[6vw] top-[22svh] text-center md:top-[16svh] text-[clamp(3rem,7vw,7rem)] text-balance text-foreground motion-reduce:top-[7svh]">
          {title}
        </h2>
        <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full opacity-0" />
        <div ref={screenRef} className="absolute overflow-hidden opacity-0">
          {videoSrc ? (
            <video src={videoSrc} crossOrigin="anonymous" aria-label={imageAlt || title} muted loop playsInline preload="auto" className="h-full w-full object-cover" />
          ) : (
            <img src={imageSrc} crossOrigin="anonymous" alt={imageAlt} draggable={false} className="h-full w-full object-cover" />
          )}
        </div>
      </div>
    </section>
  );
};

export default LaptopScroll;
