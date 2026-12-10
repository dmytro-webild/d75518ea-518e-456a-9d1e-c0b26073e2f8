import type { CSSProperties } from "react";
import Media from "@/components/kit/Media";

const GOLD_WINDOW = "35,36 1001,36 1001,410 906,501 906,942 984,1033 984,1479 404,1479 326,1352 35,1352";
const GOLD_OUTER = "M30 0H1006A30 30 0 0 1 1036 30V1489A30 30 0 0 1 1006 1519H30A30 30 0 0 1 0 1489V30A30 30 0 0 1 30 0Z";
const FRAME_PATH = `${GOLD_OUTER} M${GOLD_WINDOW.replace(/ /g, " L")}Z`;

const goldFrameSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1036 1519">
<defs>
<linearGradient id="g" x1="0" y1="0" x2="1036" y2="1519" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#8f4f00"/><stop offset="0.07" stop-color="#ffc414"/><stop offset="0.13" stop-color="#ffe36a"/><stop offset="0.2" stop-color="#f0a800"/><stop offset="0.36" stop-color="#b86c00"/><stop offset="0.48" stop-color="#ffbf12"/><stop offset="0.54" stop-color="#ffdd55"/><stop offset="0.6" stop-color="#f2ae00"/><stop offset="0.76" stop-color="#a65f00"/><stop offset="0.88" stop-color="#ffcc22"/><stop offset="0.94" stop-color="#ffe066"/><stop offset="1" stop-color="#9a5600"/>
</linearGradient>
<linearGradient id="v" x1="0" y1="0" x2="0" y2="1519" gradientUnits="userSpaceOnUse">
<stop offset="0" stop-color="#fff" stop-opacity="0.22"/><stop offset="0.5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#3a1c00" stop-opacity="0.25"/>
</linearGradient>
<radialGradient id="h1" cx="150" cy="1440" r="330" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff2b0" stop-opacity="0.75"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient>
<radialGradient id="h2" cx="960" cy="480" r="260" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff2b0" stop-opacity="0.65"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient>
<radialGradient id="h3" cx="1000" cy="40" r="240" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#fff6c8" stop-opacity="0.7"/><stop offset="1" stop-color="#ffe680" stop-opacity="0"/></radialGradient>
<filter id="b" x="-2%" y="-2%" width="104%" height="104%">
<feGaussianBlur in="SourceAlpha" stdDeviation="7" result="blur"/>
<feSpecularLighting in="blur" surfaceScale="7" specularConstant="1.15" specularExponent="18" lighting-color="#ffe9a8" result="spec"><feDistantLight azimuth="235" elevation="40"/></feSpecularLighting>
<feComposite in="spec" in2="SourceAlpha" operator="in" result="lit"/>
<feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1="0" k2="1" k3="0.5" k4="0"/>
</filter>
<filter id="s" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="16"/></filter>
<clipPath id="w"><polygon points="${GOLD_WINDOW}"/></clipPath>
</defs>
<g clip-path="url(#w)">
<polygon points="${GOLD_WINDOW}" fill="none" stroke="#ffc928" stroke-width="40" stroke-opacity="0.55" filter="url(#s)"/>
<polygon points="${GOLD_WINDOW}" fill="none" stroke="#1a0c00" stroke-width="10" stroke-opacity="0.7"/>
</g>
<g filter="url(#b)"><path fill-rule="evenodd" fill="url(#g)" d="${FRAME_PATH}"/></g>
<path fill-rule="evenodd" fill="url(#v)" d="${FRAME_PATH}"/>
<path fill-rule="evenodd" fill="url(#h1)" d="${FRAME_PATH}"/>
<path fill-rule="evenodd" fill="url(#h2)" d="${FRAME_PATH}"/>
<path fill-rule="evenodd" fill="url(#h3)" d="${FRAME_PATH}"/>
<path d="${GOLD_OUTER}" fill="none" stroke="#5a3200" stroke-width="3"/>
<polygon points="${GOLD_WINDOW}" fill="none" stroke="#fff3b8" stroke-width="2.5" stroke-opacity="0.85" transform="translate(-1.5 -1.5)"/>
<polygon points="${GOLD_WINDOW}" fill="none" stroke="#4a2600" stroke-width="2"/>
</svg>`;

const GOLD_FRAME = `url("data:image/svg+xml,${encodeURIComponent(goldFrameSvg)}")`;

const frame: CSSProperties = { backgroundImage: GOLD_FRAME, backgroundSize: "100% 100%" };

const goldSheen: CSSProperties = {
  background: "linear-gradient(115deg, transparent 30%, rgb(255 255 255 / 0.25) 42%, rgb(255 255 255 / 0.95) 50%, rgb(255 255 255 / 0.25) 58%, transparent 70%)",
  backgroundSize: "300% 100%",
  backgroundPositionX: "calc((1 - var(--mxf, 0.5)) * 100%)",
  mixBlendMode: "overlay",
  opacity: "calc(0.3 + 0.7 * var(--hover, 0))",
  transition: "opacity 0.25s ease",
  maskImage: GOLD_FRAME,
  maskSize: "100% 100%",
  WebkitMaskImage: GOLD_FRAME,
  WebkitMaskSize: "100% 100%",
};

const photoGlow: CSSProperties = {
  background: "radial-gradient(120% 60% at 15% 100%, rgb(255 190 60 / 0.35), transparent 60%), radial-gradient(80% 50% at 100% 0%, rgb(255 220 140 / 0.22), transparent 60%), radial-gradient(140% 100% at 50% 40%, transparent 55%, rgb(0 0 0 / 0.35) 100%)",
  mixBlendMode: "screen",
};

const foil: CSSProperties = {
  background: "linear-gradient(115deg, color-mix(in srgb, var(--accent) 16%, transparent) 0%, transparent 38%, transparent 62%, color-mix(in srgb, var(--tint-3) 16%, transparent) 100%)",
  mixBlendMode: "color-dodge",
  opacity: "calc(0.7 * var(--hover, 0))",
  transition: "opacity 0.3s ease",
};

const pointerLight: CSSProperties = {
  background: "radial-gradient(circle at calc(var(--mxf, 0.5) * 100%) calc(var(--myf, 0.3) * 100%), rgb(255 255 255 / 0.7) 0%, rgb(255 255 255 / 0.25) 18%, transparent 46%)",
  mixBlendMode: "soft-light",
  opacity: "var(--hover, 0)",
  transition: "opacity 0.25s ease",
};

const pointerGlint: CSSProperties = {
  background: "radial-gradient(circle at calc(var(--mxf, 0.5) * 100%) calc(var(--myf, 0.3) * 100%), rgb(255 255 255 / 0.4) 0%, transparent 26%)",
  mixBlendMode: "screen",
  opacity: "var(--hover, 0)",
  transition: "opacity 0.25s ease",
};

export default function GoldCardFace({ src, alt = "", eager = false, sizes = "(min-width: 880px) 20vw, 75vw" }: { src: string; alt?: string; eager?: boolean; sizes?: string }) {
  return (
    <div className="relative size-full overflow-hidden rounded-[2.9%/2%] bg-[#1a0f02]">
      <Media src={src} alt={alt} aria-hidden={alt ? undefined : true} loading={eager ? "eager" : "lazy"} decoding="async" sizes={sizes} draggable={false} className="size-full object-cover [filter:contrast(1.08)_saturate(1.15)]" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={photoGlow} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={foil} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={frame} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={goldSheen} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={pointerLight} />
      <div aria-hidden="true" className="pointer-events-none absolute inset-0" style={pointerGlint} />
    </div>
  );
}
