"use client";

import type { CSSProperties } from "react";
import { localMediaSrc } from "@/components/kit/mediaSrc";

const MEDIA = "https://storage.googleapis.com/webild/default/templates/jettas/";

// eslint-disable-next-line react-refresh/only-export-components
export const TEXTURES = {
  pebble: `${MEDIA}tex-pebble-1600.webp`,
  grass: `${MEDIA}tex-grass-1600.webp`,
  leather: `${MEDIA}tex-leather-1600.webp`,
  paper: `${MEDIA}tex-paper-grain-1600.webp`,
  light01: `${MEDIA}tex-light-01-1600.webp`,
  light03: `${MEDIA}tex-light-03-1600.webp`,
};

// eslint-disable-next-line react-refresh/only-export-components
export const textureUrl = (src: string) => `url("${localMediaSrc(src)}")`;

export const PEBBLE_TILE = "var(--pebble-tile, 480px)";

// eslint-disable-next-line react-refresh/only-export-components
export const pebbleStyle = (src: string = TEXTURES.pebble): CSSProperties => ({
  backgroundImage: textureUrl(src),
  backgroundSize: `${PEBBLE_TILE} ${PEBBLE_TILE}`,
  backgroundRepeat: "repeat",
});

type Blend = "multiply" | "screen" | "overlay" | "soft-light" | "var(--pebble-blend, multiply)";

export default function PebbleTexture({
  className = "",
  blend = "var(--pebble-blend, multiply)",
  opacity = 1,
  src = TEXTURES.pebble,
  tile = PEBBLE_TILE,
  fixed = false,
  base,
}: {
  className?: string;
  blend?: Blend;
  opacity?: number | string;
  src?: string;
  tile?: string;
  fixed?: boolean;
  base?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${className}`}
      style={{
        backgroundColor: base,
        backgroundImage: textureUrl(src),
        backgroundSize: `${tile} ${tile}`,
        backgroundRepeat: "repeat",
        backgroundAttachment: fixed ? "fixed" : undefined,
        backgroundBlendMode: base ? blend : undefined,
        mixBlendMode: base ? undefined : (blend as CSSProperties["mixBlendMode"]),
        opacity,
      }}
    />
  );
}

export function LightWash({
  className = "",
  src = TEXTURES.light03,
  opacity = 1,
  style,
}: {
  className?: string;
  src?: string;
  opacity?: number;
  style?: CSSProperties;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 ${className}`}
      style={{
        backgroundImage: textureUrl(src),
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundRepeat: "no-repeat",
        mixBlendMode: "soft-light",
        opacity,
        ...style,
      }}
    />
  );
}
