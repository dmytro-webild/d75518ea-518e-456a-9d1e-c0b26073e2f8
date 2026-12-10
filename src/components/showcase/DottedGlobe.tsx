"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { mountShaderStage } from "@/components/kit/shaderStage";
import { resolveColor } from "./resolveColor";
import landMask from "./geo/landMask.json";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

export type DottedGlobeMarker = { lat: number; lng: number; size?: number };

export type DottedGlobeProps = {
  markers?: DottedGlobeMarker[];
  surfaceColor?: string;
  dotColor?: string;
  markerColor?: string;
  speed?: number;
  ariaLabel?: string;
  className?: string;
};

const GLOBE = 0.84;
const RAD = Math.PI / 180;
const CELL = 180 / landMask.length;
const GOLDEN = Math.PI * (3 - Math.sqrt(5));
const TILT = 0.32;
const PULSE = 3.6;

const BALL_VERTEX = `
varying vec2 vAt;
void main() {
  vAt = position.xy / ${GLOBE.toFixed(3)};
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const BALL_FRAGMENT = `
uniform vec3 uSurface, uShade;
uniform float uRadius;
varying vec2 vAt;
void main() {
  float r = length(vAt);
  vec2 light = normalize(vec2(-0.45, 0.8));
  float side = dot(vAt / max(r, 0.001), light) * 0.5 + 0.5;
  float ball = clamp((1.0 - r) * uRadius + 0.5, 0.0, 1.0);
  float z = sqrt(max(0.0, 1.0 - r * r));
  float lit = dot(vec3(vAt, z), normalize(vec3(light * 0.75, 0.8)));
  vec3 color = mix(uShade, uSurface, smoothstep(-0.35, 0.75, lit));
  color = mix(color, vec3(1.0), pow(1.0 - z, 3.0) * (0.25 + 0.65 * side));
  float air = 1.0 - smoothstep(1.0, ${(1 / GLOBE).toFixed(3)}, r);
  float halo = air * air * air * (0.08 + 0.34 * side);
  float grain = (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
  float alpha = mix(halo, 1.0, ball);
  color = mix(mix(uSurface, vec3(1.0), 0.6), color, ball) + grain;
  gl_FragColor = vec4(color * alpha, alpha);
}`;

const DOT_VERTEX = `
attribute vec2 aMark;
uniform mat3 uTurn;
uniform float uRadius, uDot;
varying vec3 vNormal;
varying vec2 vMark;
varying float vDot, vSize;
void main() {
  vNormal = uTurn * position;
  vMark = aMark;
  vDot = aMark.x > 0.0 ? uRadius * 0.013 * aMark.x : uDot;
  vSize = 2.0 * (vDot * (aMark.x > 0.0 ? ${PULSE.toFixed(1)} : 1.0) + 1.0);
  gl_PointSize = vSize;
  gl_Position = vNormal.z > 0.0 ? vec4(vNormal.xy * ${GLOBE.toFixed(3)}, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;

const DOT_FRAGMENT = `
uniform vec3 uInk, uMarker;
uniform float uTime;
varying vec3 vNormal;
varying vec2 vMark;
varying float vDot, vSize;
float disc(vec2 at, float size) {
  float wide = max(size, 0.6);
  float thin = max(size * vNormal.z, 0.6);
  float f = length(at / vec2(thin, wide));
  float slope = max(length(at / vec2(thin * thin, wide * wide)) / max(f, 0.001), 1.0 / wide);
  return clamp(0.5 - (f - 1.0) / slope, 0.0, 1.0) * (size * size * vNormal.z) / (wide * thin);
}
void main() {
  vec2 p = (gl_PointCoord - 0.5) * vec2(vSize, -vSize);
  vec2 dir = normalize(vNormal.xy + vec2(0.00001, 0.0));
  vec2 at = vec2(dot(p, dir), dot(p, vec2(-dir.y, dir.x)));
  float edge = smoothstep(0.0, 0.22, vNormal.z);
  float alpha;
  vec3 color;
  if (vMark.x > 0.0) {
    float wave = fract(uTime * 0.32 + vMark.y);
    float ring = disc(at, vDot * mix(1.0, ${PULSE.toFixed(1)}, 1.0 - (1.0 - wave) * (1.0 - wave))) * (1.0 - wave) * 0.42;
    color = uMarker;
    alpha = max(disc(at, vDot), ring) * edge;
  } else {
    float lit = dot(vNormal, normalize(vec3(-0.34, 0.6, 0.8)));
    color = uInk;
    alpha = disc(at, vDot) * mix(0.5, 0.95, smoothstep(-0.2, 0.8, lit)) * edge;
  }
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(color * alpha, alpha);
}`;

const isLand = (lat: number, lng: number) => {
  const row = Math.min(landMask.length - 1, Math.floor((90 - lat) / CELL));
  const column = Math.floor((((lng + 180) % 360) + 360) % 360 / CELL);
  return (parseInt(landMask[row][column >> 2], 16) & (8 >> (column & 3))) > 0;
};

const toPoint = (lat: number, lng: number) => [Math.cos(lat) * Math.sin(lng), Math.sin(lat), Math.cos(lat) * Math.cos(lng)];

const buildDots = (total: number, markers: DottedGlobeMarker[]) => {
  const position: number[] = [];
  const mark: number[] = [];
  const spots = markers.map((marker) => ({ at: toPoint(marker.lat * RAD, marker.lng * RAD), reach: Math.cos(0.024 * (marker.size ?? 1)) }));
  const add = (lat: number, lng: number, size: number, phase: number) => {
    const at = toPoint(lat, lng);
    if (!size && spots.some((spot) => spot.at[0] * at[0] + spot.at[1] * at[1] + spot.at[2] * at[2] > spot.reach)) return;
    position.push(...at);
    mark.push(size, phase);
  };
  for (let i = 0; i < total; i++) {
    const lat = Math.asin(1 - (2 * (i + 0.5)) / total);
    const lng = (i * GOLDEN) % (Math.PI * 2);
    if (isLand(lat / RAD, lng / RAD)) add(lat, lng, 0, 0);
  }
  markers.forEach((marker, i) => add(marker.lat * RAD, marker.lng * RAD, marker.size ?? 1, (i * 0.618) % 1));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute("aMark", new THREE.Float32BufferAttribute(mark, 2));
  return geometry;
};

const DottedGlobe = ({
  markers = [],
  surfaceColor = "var(--card)",
  dotColor = "var(--foreground)",
  markerColor = "var(--accent)",
  speed = 1,
  ariaLabel = "Globe with our locations",
  className,
}: DottedGlobeProps) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const markerKey = JSON.stringify(markers);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const places: DottedGlobeMarker[] = JSON.parse(markerKey);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const read = (value: string) => {
      const [r, g, b] = resolveColor(host, value);
      return new THREE.Color(r / 255, g / 255, b / 255);
    };
    const surface = read(surfaceColor);
    const ink = read(dotColor);
    const radius = { value: 1 };
    const turn = new THREE.Matrix3();
    const ballUniforms = { uRadius: radius, uSurface: { value: surface }, uShade: { value: surface.clone().lerp(ink, 0.2) } };
    const dotUniforms = { uRadius: radius, uTurn: { value: turn }, uDot: { value: 1 }, uTime: { value: 0.6 }, uInk: { value: ink }, uMarker: { value: read(markerColor) } };

    const total = Math.round(THREE.MathUtils.clamp((4 * Math.PI * ((host.clientWidth / 2) * GLOBE) ** 2) / 36, 20000, 46000));
    const ballGeometry = new THREE.PlaneGeometry(2, 2);
    const ballMaterial = new THREE.ShaderMaterial({ vertexShader: BALL_VERTEX, fragmentShader: BALL_FRAGMENT, uniforms: ballUniforms, blending: THREE.NoBlending, depthTest: false, depthWrite: false });
    const dotGeometry = buildDots(total, places);
    const dotMaterial = new THREE.ShaderMaterial({ vertexShader: DOT_VERTEX, fragmentShader: DOT_FRAGMENT, uniforms: dotUniforms, transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false });
    const ball = new THREE.Mesh(ballGeometry, ballMaterial);
    const dots = new THREE.Points(dotGeometry, dotMaterial);
    ball.frustumCulled = false;
    dots.frustumCulled = false;
    dots.renderOrder = 1;
    const globe = new THREE.Group();
    globe.add(ball, dots);

    const cruise = calm ? 0 : 0.14 * speed;
    const drag = { id: -1, x: 0, y: 0, at: 0 };
    const tiltTurn = new THREE.Matrix4();
    const spinTurn = new THREE.Matrix4();
    let spin = -(places[0]?.lng ?? 0) * RAD;
    let tilt = TILT;
    let spinSpeed = cruise;
    let tiltSpeed = 0;

    const down = (event: PointerEvent) => {
      if (drag.id >= 0 || event.button !== 0) return;
      Object.assign(drag, { id: event.pointerId, x: event.clientX, y: event.clientY, at: event.timeStamp });
      host.setPointerCapture(event.pointerId);
      spinSpeed = 0;
      tiltSpeed = 0;
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== drag.id) return;
      const reach = (host.clientWidth / 2) * GLOBE;
      const x = (event.clientX - drag.x) / reach;
      const y = (event.clientY - drag.y) / reach;
      const gap = Math.max(0.004, (event.timeStamp - drag.at) / 1000);
      spin += x;
      tilt = THREE.MathUtils.clamp(tilt + y, -1.1, 1.1);
      spinSpeed = THREE.MathUtils.lerp(spinSpeed, THREE.MathUtils.clamp(x / gap, -7, 7), 0.4);
      tiltSpeed = THREE.MathUtils.lerp(tiltSpeed, THREE.MathUtils.clamp(y / gap, -4, 4), 0.4);
      Object.assign(drag, { x: event.clientX, y: event.clientY, at: event.timeStamp });
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== drag.id) return;
      drag.id = -1;
      if (!calm && event.timeStamp - drag.at < 80) return;
      spinSpeed = 0;
      tiltSpeed = 0;
    };
    host.addEventListener("pointerdown", down);
    host.addEventListener("pointermove", move);
    host.addEventListener("pointerup", up);
    host.addEventListener("pointercancel", up);

    const maxRatio = Math.min(2, Math.max(1, 2400 / Math.max(1, host.clientWidth)));
    const stop = mountShaderStage(host, globe, maxRatio, ({ delta, width, ratio }) => {
      if (drag.id < 0) {
        spinSpeed += (cruise - spinSpeed) * (1 - Math.exp(-delta * 1.8));
        tiltSpeed *= Math.exp(-delta * 3);
        spin += spinSpeed * delta;
        tilt = THREE.MathUtils.clamp(tilt + tiltSpeed * delta, -1.1, 1.1);
        if (!calm) tilt += (TILT - tilt) * (1 - Math.exp(-delta * 0.5));
      }
      if (!calm) dotUniforms.uTime.value += delta;
      radius.value = (width / 2) * GLOBE * ratio;
      dotUniforms.uDot.value = radius.value * Math.sqrt((4 * Math.PI) / total) * 0.25;
      turn.setFromMatrix4(tiltTurn.makeRotationX(tilt).multiply(spinTurn.makeRotationY(spin)));
    });

    return () => {
      stop?.();
      host.removeEventListener("pointerdown", down);
      host.removeEventListener("pointermove", move);
      host.removeEventListener("pointerup", up);
      host.removeEventListener("pointercancel", up);
      ballGeometry.dispose();
      ballMaterial.dispose();
      dotGeometry.dispose();
      dotMaterial.dispose();
    };
  }, [markerKey, surfaceColor, dotColor, markerColor, speed]);

  return <div ref={hostRef} role="img" aria-label={ariaLabel} className={cn("relative aspect-square w-full cursor-grab touch-pan-y select-none active:cursor-grabbing", className)} />;
};

export default DottedGlobe;
