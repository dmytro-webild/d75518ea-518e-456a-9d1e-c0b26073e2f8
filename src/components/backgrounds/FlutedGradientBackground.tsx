"use client";

import { useEffect, useRef } from "react";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { grainScene } from "@/components/kit/grainScene";

const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));

type FlutedGradientBackgroundProps = {
  className?: string;
  light?: string;
  soft?: string;
  rich?: string;
  deep?: string;
  speed?: number;
};

const SHADE = `
float orb(vec2 at, vec2 middle, float size) {
  float d = length((at - middle) * vec2(clamp(uSize.x / uSize.y, 0.9, 1.6), 1.0)) / size;
  return exp(-d * d * 1.6);
}

vec3 shade() {
  float ribs = max(6.0, floor(uSize.x / 90.0));
  float pixel = 2.0 * ribs / uSize.x;
  float x = fract(vAt.x * ribs) * 2.0 - 1.0;
  float bend = x * (0.45 + 0.55 * x * x) * smoothstep(0.0, 1.5 * pixel, 1.0 - abs(x));
  float near = uPointer.z * orb(vAt, uPointer.xy, 0.34);
  vec2 at = vec2(vAt.x + bend * (1.9 + 1.3 * near) / ribs, vAt.y + (0.05 + 0.05 * near) * x * x);
  float sway = uTime * 0.42;
  float big = orb(at, vec2(0.5 + 0.44 * sin(sway), 0.56 + 0.1 * cos(sway * 0.8)), 0.78);
  float small = orb(at, vec2(0.5 - 0.5 * sin(sway * 0.8 + 0.5), 0.2 + 0.12 * sin(sway * 0.6)), 0.54);
  float tone = big + small * 0.6 * (1.0 - big);
  tone += 0.42 * uPointer.z * orb(at, uPointer.xy, 0.36) * (1.0 - 0.6 * min(tone, 1.0));
  vec3 lab = mix(uColors[0], uColors[1], smoothstep(0.04, 0.42, tone));
  lab = mix(lab, uColors[2], smoothstep(0.34, 0.76, tone));
  lab = mix(lab, uColors[3], smoothstep(0.72, 1.02, tone));
  float sheen = 0.65 + 0.35 * sin(vAt.x * 5.0 + vAt.y * 2.4 - uTime * 0.5);
  float shadow = smoothstep(0.35, 1.0, x);
  float glint = exp(-pow((x + 0.84) / 0.07, 2.0)) + 0.3 * exp(-pow((x + 0.5) / 0.32, 2.0));
  lab = mix(lab, uColors[3], 0.2 * shadow * shadow);
  return mix(lab, vec3(1.0, 0.0, 0.0), min(glint * sheen * (0.75 + 0.35 * near), 1.0));
}
`;

const FlutedGradientBackground = ({
  className = "",
  light = "var(--background)",
  soft = "color-mix(in oklab, var(--primary) 35%, var(--background))",
  rich = "color-mix(in oklab, var(--primary) 70%, var(--background))",
  deep = "var(--primary)",
  speed = 1,
}: FlutedGradientBackgroundProps) => {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => (ref.current ? grainScene(ref.current, SHADE, [light, soft, rich, deep], speed, 1) : undefined), [light, soft, rich, deep, speed]);

  return (
    <div className={cn("inset-0 -z-10 overflow-hidden pointer-events-none select-none", className)} aria-hidden="true">
      <div ref={ref} style={{ backgroundImage: `linear-gradient(to right in oklab, ${light}, ${soft}, ${rich}, ${soft}, ${light})` }} className="absolute inset-0" />
      <div className="absolute inset-0 bg-[url(https://storage.googleapis.com/webild/default/templates/premium-headphones/grain-1600.webp)] bg-[length:256px_256px] opacity-25" />
    </div>
  );
};

export default FlutedGradientBackground;
