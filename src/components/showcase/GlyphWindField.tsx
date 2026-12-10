"use client";

import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import * as THREE from "three";

type GlyphWindFieldProps = {
  children?: ReactNode;
  inkColor?: string;
  ariaLabel?: string;
  className?: string;
};

const CONFIG = {
  strength: { scale: 1, base: 0.26, cap: 0.9, rest: 0.03 },
  surface: { fill: 1, weight: 300, glyphCss: 9 },
  wind: { energy: 1, friction: 0.6, flick: 1.2, lull: 0.5, streak: 0.4, detail: 0.6, edge: 0.75, curl: 0.65, wisp: 0.5, tail: 0.35, sweep: 0.3, morph: 3, revealS: 4 },
  glow: { amount: 1, headroom: 3 },
  touch: { stir: 1, ripple: 1, slowPxS: 60, fastPxS: 800 },
  grid: { cellCss: 6.5, minCols: 24, minRows: 8, maxDevicePixels: 21000000 },
  power: { frameMs: 40, rippleFrameMs: 10, backoffFrameMs: 83, budgetS: 180, settleS: 8, resumeS: 3, retryS: 60, retryMaxS: 480, resizeSettleMs: 150, linkDeadlineMs: 20000 },
};

const FONT_FAMILY = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';
const ALPHABET = ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~·';
const LOOKS: Record<string, string> = {
  mixed: "ab0cAde1fEgh2iGjk3lHmn4oKpq5rMst6uRvw7xSyz8nT9eW",
  lettered: "abcd3efgRhijk7lmnAopqr0stuEvwxy5zaeKiou2gcS9",
  figured: "0a1b2C3d4e5F6g7h8i9J0k1m2N3p4q5R6s7t8U9v0w1X2y3z",
};
const INTERACTIVE = [
  "a,button,input,textarea,select,label,summary",
  '[contenteditable]:not([contenteditable="false"])',
  '[draggable="true"]',
  '[tabindex]:not([tabindex="-1"])',
  ..."button link textbox combobox listbox option menu menuitem tab switch checkbox radio slider dialog".split(" ").map((role) => `[role="${role}"]`),
].join(",");
const recentLooks: string[] = [];

const PRECISION = `precision highp float;
precision highp int;
`;

const RANDOM = `
uint hash32(uint value) {
  uint state = value * 747796405u + 2891336453u;
  uint shuffled = ((state >> ((state >> 28u) + 4u)) ^ state) * 277803737u;
  return (shuffled >> 22u) ^ shuffled;
}
float random01(uint bits) {
  return float(bits >> 8u) * (1.0 / 16777216.0);
}
`;

const VALUE_NOISE = `
float signedValue(uint key) {
  return 2.0 * random01(hash32(key)) - 1.0;
}
float valueNoise(vec3 position, uint channel) {
  vec3 cell = floor(position);
  vec3 offset = position - cell;
  ivec3 index = ivec3(cell);
  vec3 blend = offset * offset * offset * (offset * (offset * 6.0 - 15.0) + 10.0);
  uint left = uint(index.x);
  uint right = uint(index.x + 1);
  uint bottom = uint(index.y);
  uint top = uint(index.y + 1);
  uint back = hash32(uint(index.z) ^ u_seed ^ channel);
  uint front = hash32(uint(index.z + 1) ^ u_seed ^ channel);
  uint bottomBack = hash32(bottom ^ back);
  uint topBack = hash32(top ^ back);
  uint bottomFront = hash32(bottom ^ front);
  uint topFront = hash32(top ^ front);
  float backPlane = mix(
    mix(signedValue(left ^ bottomBack), signedValue(right ^ bottomBack), blend.x),
    mix(signedValue(left ^ topBack), signedValue(right ^ topBack), blend.x),
    blend.y
  );
  float frontPlane = mix(
    mix(signedValue(left ^ bottomFront), signedValue(right ^ bottomFront), blend.x),
    mix(signedValue(left ^ topFront), signedValue(right ^ topFront), blend.x),
    blend.y
  );
  return mix(backPlane, frontPlane, blend.z);
}
`;

const GRADIENT_NOISE = `
vec3 latticeGradient(uint key) {
  uint bits = hash32(key);
  return vec3(
    float(bits & 1023u),
    float((bits >> 10u) & 1023u),
    float((bits >> 20u) & 1023u)
  ) * (2.0 / 1023.0) - 1.0;
}
float gradientNoise(vec3 position, uint channel) {
  vec3 cell = floor(position);
  vec3 offset = position - cell;
  ivec3 index = ivec3(cell);
  vec3 blend = offset * offset * offset * (offset * (offset * 6.0 - 15.0) + 10.0);
  uint left = uint(index.x);
  uint right = uint(index.x + 1);
  uint bottom = uint(index.y);
  uint top = uint(index.y + 1);
  uint back = hash32(uint(index.z) ^ u_seed ^ channel);
  uint front = hash32(uint(index.z + 1) ^ u_seed ^ channel);
  uint bottomBack = hash32(bottom ^ back);
  uint topBack = hash32(top ^ back);
  uint bottomFront = hash32(bottom ^ front);
  uint topFront = hash32(top ^ front);
  float backPlane = mix(
    mix(
      dot(latticeGradient(left ^ bottomBack), offset),
      dot(latticeGradient(right ^ bottomBack), offset - vec3(1.0, 0.0, 0.0)),
      blend.x
    ),
    mix(
      dot(latticeGradient(left ^ topBack), offset - vec3(0.0, 1.0, 0.0)),
      dot(latticeGradient(right ^ topBack), offset - vec3(1.0, 1.0, 0.0)),
      blend.x
    ),
    blend.y
  );
  float frontPlane = mix(
    mix(
      dot(latticeGradient(left ^ bottomFront), offset - vec3(0.0, 0.0, 1.0)),
      dot(latticeGradient(right ^ bottomFront), offset - vec3(1.0, 0.0, 1.0)),
      blend.x
    ),
    mix(
      dot(latticeGradient(left ^ topFront), offset - vec3(0.0, 1.0, 1.0)),
      dot(latticeGradient(right ^ topFront), offset - vec3(1.0)),
      blend.x
    ),
    blend.y
  );
  return 1.5 * mix(backPlane, frontPlane, blend.z);
}
`;

const INTERACTION = `
uniform float u_now;
uniform int u_tapCount;
uniform vec4 u_taps[6];

vec4 tapAt(vec2 position, out vec2 glow) {
  vec4 disturbance = vec4(0.0);
  glow = vec2(0.0);
  for (int index = 0; index < 6; index++) {
    if (index >= u_tapCount) break;
    vec4 tap = u_taps[index];
    float elapsed = u_now - tap.z;
    vec2 delta = position - tap.xy;
    float distanceToTap = length(delta);
    vec2 outward = delta / max(distanceToTap, 1.0);
    float waveDistance = 620.0 * (1.0 - exp(-elapsed / 1.3)) - distanceToTap;
    float bandWidth = 85.0 + 60.0 * elapsed;
    float envelope = smoothstep(-16.0, 10.0, waveDistance)
      * exp(-waveDistance * waveDistance / (bandWidth * bandWidth));
    float amplitude = abs(tap.w) * exp(-elapsed / 1.5) * envelope;
    disturbance.xy += outward * (44.0 * amplitude);
    disturbance.z += 1.9 * amplitude
      * (0.25 + 0.75 * cos(waveDistance * (6.2831853 / 130.0)));
    disturbance.w += amplitude;

    float afterWave = smoothstep(0.0, 70.0, waveDistance)
      * exp(-max(waveDistance, 0.0) / 260.0);
    glow.x += abs(tap.w) * (
      exp(-elapsed / 1.0) * envelope + 0.7 * exp(-elapsed / 1.3) * afterWave
    );
    glow.y += abs(tap.w) * (1.0 - exp(-elapsed / 0.2))
      * exp(-elapsed / 1.2) * afterWave;
  }
  return disturbance;
}
`;

const POINTER_TRAIL = `
uniform int u_wakeCount;
uniform vec4 u_wakes[48];
uniform vec4 u_ways[48];

float trailAt(vec2 position) {
  float accumulated = 0.0;
  for (int index = 0; index < 48; index++) {
    if (index >= u_wakeCount) break;
    vec4 segment = u_wakes[index];
    vec3 path = u_ways[index].xyz;
    vec2 offset = position - segment.xy;
    offset -= path.xy * clamp(dot(offset, path.xy), -path.z, path.z);
    accumulated += segment.z * exp(-dot(offset, offset) * segment.w);
  }
  return 1.0 - exp(-1.5 * accumulated);
}
`;

const FIELD_VERTEX = `${PRECISION}
uniform uint u_seed;
uniform float u_time;
uniform vec4 u_wind;
uniform vec2 u_canvasCss;
out vec4 v_air;
${RANDOM}
${VALUE_NOISE}
void main() {
  vec2 point = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(point * 2.0 - 1.0, 0.0, 1.0);
  vec2 direction = vec2(cos(u_wind.x), sin(u_wind.x));
  float travel = u_wind.y * (
    u_time + valueNoise(vec3(u_time * 0.09, 3.7, 0.0), 0x58u)
  );
  float swellSpan = 0.58 * (
    abs(direction.x) * u_canvasCss.x + abs(direction.y) * u_canvasCss.y
  );
  v_air = vec4(direction, travel, swellSpan);
}
`;

const FIELD_FRAGMENT = `${PRECISION}
uniform uint u_seed;
uniform vec2 u_sampleCss, u_originCss, u_paneCss;
uniform float u_time, u_reveal;
uniform vec4 u_wind, u_gust, u_shape;
uniform float u_tail, u_sweep, u_morph;
in vec4 v_air;
out vec4 o;

const float TAU = 6.2831853;
const vec2 QUIET_RADIUS = vec2(250.0, 80.0);
const float QUIET_STRENGTH = 0.3;
const float QUIET_CENTER_Y = 0.45;
${RANDOM}
${VALUE_NOISE}
${GRADIENT_NOISE}
${INTERACTION}
${POINTER_TRAIL}

float gustAt(vec2 position, float travel) {
  float octaveGain = mix(0.38, 0.62, u_shape.x);
  float sum = 0.0;
  float amplitude = 1.0;
  float squaredAmplitude = 0.0;
  vec2 wavelength = vec2(0.85, 0.75) * u_wind.zw;
  for (int octave = 0; octave < 4; octave++) {
    float index = float(octave);
    vec3 samplePosition = vec3(
      (position.x - travel * (1.0 + 0.1 * index)) / wavelength.x,
      position.y / wavelength.y,
      u_morph * u_time * (0.03 + 0.018 * index) + 11.0 * index
    );
    sum += amplitude * gradientNoise(samplePosition, 0x60u + uint(octave));
    squaredAmplitude += amplitude * amplitude;
    amplitude *= octaveGain;
    wavelength *= vec2(0.5, 0.58);
  }
  float filament = 1.0 - abs(gradientNoise(vec3(
    (position.x - 1.15 * travel) / (0.7 * u_wind.z),
    position.y / (0.95 * u_wind.w),
    u_morph * u_time * 0.05 + 2.0
  ), 0x66u));
  float phaseDrift = valueNoise(vec3(
    u_time * 0.045, position.y / (2.5 * u_wind.w), 7.0
  ), 0x67u);
  float swell = cos(
    (position.x - travel + 0.5 * v_air.w * phaseDrift) * (TAU / v_air.w)
  );
  return sum * inversesqrt(squaredAmplitude)
    + u_shape.w * 0.5 * (filament * filament * filament - 0.35)
    + u_sweep * swell;
}

void main() {
  vec2 position = u_originCss + gl_FragCoord.xy * u_sampleCss;
  vec2 direction = v_air.xy;
  vec2 perpendicular = vec2(-direction.y, direction.x);
  vec4 disturbance = vec4(0.0);
  float warmth = 0.0;
  if (u_tapCount + u_wakeCount > 0) {
    vec2 interactionPosition = position + 24.0 * vec2(
      valueNoise(vec3(position / 95.0, u_now * 0.12), 0x71u),
      valueNoise(vec3(position / 95.0 + 9.1, u_now * 0.12 + 4.0), 0x72u)
    );
    vec2 unusedGlow;
    disturbance = tapAt(interactionPosition, unusedGlow);
    warmth = trailAt(interactionPosition);
    disturbance.zw += vec2(0.25, 0.05) * warmth;
  }

  vec2 displaced = position - disturbance.xy;
  vec2 bend = vec2(
    valueNoise(vec3(displaced / u_gust.y, u_time * 0.04), 0x51u),
    valueNoise(vec3(displaced / u_gust.y + 17.3, u_time * 0.04 + 5.0), 0x52u)
  );
  vec2 bentPosition = displaced + u_gust.x * bend;
  vec2 windPosition = vec2(dot(bentPosition, direction), dot(bentPosition, perpendicular));
  float travel = v_air.z;

  vec2 drifting = vec2(windPosition.x - 0.85 * travel, windPosition.y);
  float largeScale = 1.15 * u_wind.w;
  float smallScale = 0.38 * u_wind.w;
  vec2 largeCurl = vec2(
    gradientNoise(vec3(drifting / largeScale, u_morph * u_time * 0.04), 0x59u),
    gradientNoise(vec3(drifting / largeScale + 31.7, u_morph * u_time * 0.04 + 3.0), 0x5au)
  );
  vec2 folded = drifting + u_shape.z * 0.9 * u_wind.w * largeCurl;
  vec2 smallCurl = vec2(
    gradientNoise(vec3(folded / smallScale, u_morph * u_time * 0.06), 0x5bu),
    gradientNoise(vec3(folded / smallScale + 13.1, u_morph * u_time * 0.06 + 7.0), 0x5cu)
  );
  vec2 creases = (folded + 0.3 * u_wind.w * smallCurl) / 24.0;
  vec2 fineCurl = vec2(
    gradientNoise(vec3(creases, u_time * 0.07), 0x5du),
    gradientNoise(vec3(creases + 5.3, u_time * 0.07 + 1.0), 0x5eu)
  );
  vec2 curlOffset = u_shape.z * (1.0 + 0.9 * min(disturbance.w, 1.5)) * (
    u_wind.w * (0.9 * largeCurl + 0.3 * smallCurl) + u_shape.x * 30.0 * fineCurl
  );
  vec2 curledPosition = windPosition + curlOffset;
  vec2 flowDirection = normalize(
    direction + 0.6 * bend + disturbance.xy / 14.0 + u_shape.z * (
      (0.45 * largeCurl.x + 0.25 * smallCurl.x) * direction
      + (0.45 * largeCurl.y + 0.25 * smallCurl.y) * perpendicular
    )
  );

  float ambient = gustAt(curledPosition, travel);
  float field = ambient + disturbance.z;
  float threshold = mix(0.02, 0.82, u_gust.z);
  float transitionWidth = mix(0.26, 0.03, u_shape.y);
  bool visibleGust = field > threshold - transitionWidth - 0.55 * u_tail;
  float intensity = 0.0;
  float streak = 0.0;
  if (visibleGust || warmth > 0.0) {
    float streakNoise = valueNoise(vec3(
      (curledPosition.x - travel * 1.6) / 140.0,
      curledPosition.y / 30.0,
      u_time * 0.16
    ), 0x57u);
    streak = 1.0 - smoothstep(0.0, 0.5, abs(streakNoise));
  }
  if (visibleGust) {
    float nextSample = gustAt(curledPosition + vec2(56.0, 0.0), travel);
    float trailingEdge = smoothstep(-0.05, 0.07, nextSample - ambient);
    float coverage = smoothstep(
      threshold - transitionWidth - 0.55 * u_tail * trailingEdge,
      threshold + transitionWidth,
      field
    );
    float broadLight = coverage * coverage
      * mix(0.45, 1.0, clamp((field - threshold) / 0.45, 0.0, 1.0))
      * (0.82 + 0.18 * smallCurl.y);
    intensity = broadLight * mix(1.0, 0.25 + 0.95 * streak, u_gust.w);
  }
  if (warmth > 0.0) {
    float grain = 0.55 * smallCurl.y + 0.45 * fineCurl.x + 0.3 * (streak - 0.4);
    intensity = 1.0 - (1.0 - intensity)
      * (1.0 - 0.85 * warmth * smoothstep(-0.5, 0.25, grain));
  }

  vec2 quietPosition = (position - vec2(0.5 * u_paneCss.x, QUIET_CENTER_Y * u_paneCss.y))
    / QUIET_RADIUS;
  float quietMask = 1.0 - (1.0 - QUIET_STRENGTH)
    * exp(-0.9 * dot(quietPosition, quietPosition));
  float reveal = max(u_reveal, min(1.0, 2.0 * disturbance.w + warmth));
  o = vec4(intensity * quietMask * reveal, flowDirection * 0.5 + 0.5, quietMask * reveal);
}
`;

const GLYPH_VERTEX = `${PRECISION}
uniform highp usampler2D u_boxes;
uniform highp sampler2D u_sequence, u_wind;
uniform ivec2 u_grid, u_cell, u_buffer;
uniform uint u_seed;
uniform float u_time, u_fill, u_flick;
uniform int u_count;
uniform vec4 u_cellCss;
out vec2 v_shift;
out vec4 v_box;
out vec2 v_glow;

const ivec2 QUAD[6] = ivec2[6](
  ivec2(0, 0), ivec2(1, 0), ivec2(0, 1),
  ivec2(0, 1), ivec2(1, 0), ivec2(1, 1)
);
const ivec2 FIELD_SAMPLES = ivec2(1, 2);
${RANDOM}
${INTERACTION}

void hideGlyph() {
  gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
  v_shift = vec2(0.0);
  v_box = vec4(0.0);
  v_glow = vec2(0.0);
}

void main() {
  int glyphIndex = gl_VertexID / 6;
  ivec2 cell = ivec2(glyphIndex % u_grid.x, glyphIndex / u_grid.x);
  uint identity = hash32((uint(cell.x) * 0x9E3779B9u) ^ hash32(uint(cell.y) ^ u_seed));
  if (random01(identity) >= u_fill) {
    hideGlyph();
    return;
  }

  uint timing = hash32(identity);
  int sequenceStep = int(floor(
    u_time * u_flick * (0.6 + 0.8 * random01(timing)) + random01(hash32(timing))
  ));
  vec2 glow = vec2(0.0);
  if (u_tapCount > 0) {
    vec4 disturbance = tapAt(u_cellCss.xy + vec2(cell) * u_cellCss.zw, glow);
    sequenceStep += int(floor(6.0 * disturbance.w + random01(hash32(timing ^ 0x33u))));
    glow *= 0.65 + 0.35 * random01(hash32(timing ^ 0x51u));
  }

  if (glow.x < 0.04 && glow.y < 0.015) {
    ivec2 firstSample = cell * FIELD_SAMPLES;
    ivec2 lastSample = u_grid * FIELD_SAMPLES - 1;
    float strongest = 0.0;
    for (int row = -1; row <= FIELD_SAMPLES.y; row++) {
      for (int column = -1; column <= FIELD_SAMPLES.x; column++) {
        ivec2 sampleAt = clamp(firstSample + ivec2(column, row), ivec2(0), lastSample);
        strongest = max(strongest, texelFetch(u_wind, sampleAt, 0).r);
      }
    }
    if (strongest == 0.0) {
      hideGlyph();
      return;
    }
  }

  int sequenceIndex = (int(identity >> 8u) + sequenceStep) % u_count;
  int character = int(texelFetch(u_sequence, ivec2(sequenceIndex, 0), 0).r * 255.0 + 0.5);
  uvec4 bounds = texelFetch(u_boxes, ivec2(character, 0), 0);
  ivec2 cellOrigin = cell * u_cell;
  ivec2 pixel = cellOrigin + ivec2(bounds.xy)
    + QUAD[gl_VertexID - glyphIndex * 6] * ivec2(bounds.zw);
  ivec2 atlasOrigin = ivec2(character & 15, character >> 4) * u_cell;
  v_shift = vec2(atlasOrigin - cellOrigin);
  v_box = vec4(atlasOrigin, atlasOrigin + u_cell - 1);
  v_glow = glow;
  vec2 clipPosition = vec2(pixel) / vec2(u_buffer) * 2.0 - 1.0;
  gl_Position = vec4(clipPosition.x, -clipPosition.y, 0.0, 1.0);
}
`;

const GLYPH_FRAGMENT = `${PRECISION}
in vec2 v_shift;
in vec4 v_box;
in vec2 v_glow;
uniform highp sampler2D u_atlas, u_wind;
uniform vec3 u_color, u_glowColor;
uniform ivec2 u_buffer;
uniform float u_friction, u_glowAmount, u_inkAlpha;
out vec4 o;

const float REST_LIGHT = 0.03;
const float GLOW_HEADROOM = 3.0;
ivec4 glyphBounds;

float glyphCoverage(ivec2 pixel) {
  return texelFetch(u_atlas, clamp(pixel, glyphBounds.xy, glyphBounds.zw), 0).r;
}

void main() {
  glyphBounds = ivec4(floor(v_box + 0.5));
  ivec2 pixel = ivec2(int(gl_FragCoord.x), u_buffer.y - 1 - int(gl_FragCoord.y));
  ivec2 atlasPixel = pixel + ivec2(floor(v_shift + 0.5));
  float coverage = glyphCoverage(atlasPixel);
  if (coverage <= 0.0) {
    o = vec4(0.0);
    return;
  }

  vec4 field = texture(u_wind, (vec2(pixel) + 0.5) / vec2(u_buffer));
  vec2 direction = field.gb * 2.0 - 1.0;
  vec2 strokeGradient = vec2(
    glyphCoverage(atlasPixel + ivec2(1, 0)) - glyphCoverage(atlasPixel - ivec2(1, 0)),
    glyphCoverage(atlasPixel + ivec2(0, 1)) - glyphCoverage(atlasPixel - ivec2(0, 1))
  );
  float slope = length(strokeGradient);
  float facing = slope > 0.02 ? max(0.0, dot(strokeGradient / slope, direction)) : 0.35;
  float edgeLight = mix(1.0, 0.45 + 1.1 * facing, u_friction);
  float illumination = min(1.0, field.r * edgeLight) + REST_LIGHT * field.a;
  float tint = smoothstep(0.04, 0.3, u_glowAmount * v_glow.x);
  float brightness = min(1.0, illumination) * mix(u_inkAlpha, GLOW_HEADROOM, tint);
  float afterglow = u_glowAmount * 0.3 * v_glow.y * field.a;
  float alpha = coverage * min(1.0, (brightness + afterglow) / GLOW_HEADROOM);
  vec3 color = (
    mix(u_color, u_glowColor, tint) * brightness + u_glowColor * afterglow
  ) / (brightness + afterglow + 0.0001);
  o = vec4(color * alpha, alpha);
}
`;

const smooth = (value: number) => {
  const limited = Math.min(1, Math.max(0, value));
  return limited * limited * (3 - 2 * limited);
};

const hash = (value: number) => {
  let bits = value >>> 0;
  bits = Math.imul(bits ^ (bits >>> 16), 569420461);
  bits = Math.imul(bits ^ (bits >>> 15), 1935289751);
  return (bits ^ (bits >>> 15)) >>> 0;
};

const random = (seed: number, label: string) => {
  let state = hash(seed);
  for (const character of label) state = hash(state ^ character.charCodeAt(0));
  return () => {
    state = (state + 2654435769) >>> 0;
    return hash(state) / 4294967296;
  };
};

type Profile = { key: string; seed: number; heading: number; speed: number; gustLength: number; gustWidth: number; bend: number; bendScale: number };

const makeProfile = (): Profile => {
  const seed = window.crypto.getRandomValues(new Uint32Array(1))[0];
  const names = Object.keys(LOOKS);
  const fresh = names.filter((name) => !recentLooks.includes(name));
  const choices = fresh.length ? fresh : names.filter((name) => name !== recentLooks[0]);
  const key = choices[Math.floor(random(seed, "look")() * choices.length)] || names[0];
  recentLooks.unshift(key);
  recentLooks.length = Math.min(3, recentLooks.length);
  const sample = random(seed, "wind");
  const range = (low: number, high: number) => low + (high - low) * sample();
  const turn = sample();
  const angle = Math.PI / 10 + (Math.PI / 4.3 - Math.PI / 10) * ((turn * 2) % 1);
  return { key, seed, heading: turn < 0.5 ? angle : Math.PI - angle, speed: range(42, 64), gustLength: range(380, 560), gustWidth: range(120, 190), bend: range(60, 110), bendScale: range(300, 440) };
};

type Point = { x: number; y: number; at: number };
type Wake = Point & { force: number; wayX: number; wayY: number };

const createTouch = () => {
  let taps: (Point & { force: number })[] = [];
  let wakes: Wake[] = [];
  let pointer: Point | null = null;
  let lastWake: Point | null = null;
  let speed = 0;
  const result = { now: 0, tapCount: 0, taps: new Float32Array(24), wakeCount: 0, wakes: new Float32Array(192), ways: new Float32Array(192) };
  return {
    move(x: number, y: number, at: number) {
      if (!pointer || !lastWake || at - pointer.at > 0.25) {
        pointer = { x, y, at };
        lastWake = pointer;
        speed = 0;
        return;
      }
      const elapsed = Math.max(at - pointer.at, 1 / 240);
      const moved = Math.hypot(x - pointer.x, y - pointer.y);
      speed += (moved / elapsed - speed) * Math.min(1, elapsed / 0.08);
      pointer = { x, y, at };
      const distance = Math.hypot(x - lastWake.x, y - lastWake.y);
      if (distance < 18 || at - lastWake.at < 0.035) return;
      const force = CONFIG.touch.stir * smooth((speed - CONFIG.touch.slowPxS) / (CONFIG.touch.fastPxS - CONFIG.touch.slowPxS));
      const from = lastWake;
      lastWake = pointer;
      if (force < 0.04) return;
      wakes = [...wakes.slice(-47), { x: (x + from.x) / 2, y: (y + from.y) / 2, at, force: (force * distance) / (distance + 90), wayX: (x - from.x) / 2, wayY: (y - from.y) / 2 }];
    },
    tap(x: number, y: number, at: number) {
      taps = [...taps.slice(-5), { x, y, at, force: CONFIG.touch.ripple }];
    },
    leave() {
      pointer = null;
    },
    busy(now: number) {
      return taps.some((tap) => now - tap.at < 3.6) || wakes.some((wake) => now - wake.at < 2.4);
    },
    rippling(now: number) {
      return taps.some((tap) => now - tap.at < 3.6);
    },
    frame(now: number) {
      taps = taps.filter((tap) => now - tap.at < 3.6);
      wakes = wakes.filter((wake) => now - wake.at < 2.4);
      result.now = now;
      result.tapCount = taps.length;
      taps.forEach((tap, index) => result.taps.set([tap.x, tap.y, tap.at, tap.force], index * 4));
      const spare = 48 - wakes.length;
      let count = 0;
      wakes.forEach((wake, index) => {
        const age = Math.max(0, now - wake.at);
        const force = wake.force * Math.min(1, (index + 1 + spare) / 8) * (1 - Math.exp(-age / 0.05)) * Math.exp(-age / 0.65);
        if (force < 0.002) return;
        const reach = 50 + 40 * age;
        const length = Math.hypot(wake.wayX, wake.wayY);
        result.wakes.set([wake.x, wake.y, force, 1 / (reach * reach)], count * 4);
        result.ways.set([wake.wayX / (length || 1), wake.wayY / (length || 1), length, 0], count * 4);
        count += 1;
      });
      result.wakeCount = count;
      return result;
    },
  };
};

const createAtlas = (cellWidth: number, cellHeight: number, scale: number, profile: Profile) => {
  const canvas = document.createElement("canvas");
  canvas.width = cellWidth * 16;
  canvas.height = cellHeight * 6;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Glyph canvas unavailable");
  const weight = scale >= 1.5 ? CONFIG.surface.weight : CONFIG.surface.weight + 100;
  context.font = `${weight} 100px ${FONT_FAMILY}`;
  const proportion = context.measureText("0").width / 100 || 0.6;
  const size = Math.min(Math.round(CONFIG.surface.glyphCss * scale), Math.floor((cellWidth - 2) / proportion));
  context.font = `${weight} ${size}px ${FONT_FAMILY}`;
  context.textAlign = "left";
  context.textBaseline = "alphabetic";
  context.fillStyle = "white";
  const metrics = context.measureText("Mg|");
  const ascent = metrics.fontBoundingBoxAscent ?? metrics.actualBoundingBoxAscent;
  const descent = metrics.fontBoundingBoxDescent ?? metrics.actualBoundingBoxDescent;
  const baseline = Math.round((cellHeight - ascent - descent) / 2 + ascent);
  const letterWidth = context.measureText("0").width;
  const left = Math.floor((cellWidth - letterWidth) / 2);
  const missing = [...ALPHABET].map((letter, index) => {
    if (Math.abs(context.measureText(letter).width - letterWidth) > 0.5) return true;
    const x = (index % 16) * cellWidth;
    const y = Math.floor(index / 16) * cellHeight;
    context.save();
    context.beginPath();
    context.rect(x, y, cellWidth, cellHeight);
    context.clip();
    context.fillText(letter, x + left, y + baseline);
    context.restore();
    return false;
  });
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const coverage = new Uint8Array(canvas.width * canvas.height);
  for (let index = 0; index < coverage.length; index += 1) coverage[index] = pixels[index * 4 + 3];
  const boxes = new Uint8Array(ALPHABET.length * 4);
  for (let index = 0; index < ALPHABET.length; index += 1) {
    const originX = (index % 16) * cellWidth;
    const originY = Math.floor(index / 16) * cellHeight;
    let minX = cellWidth;
    let minY = cellHeight;
    let maxX = -1;
    let maxY = -1;
    for (let y = 0; y < cellHeight; y += 1) {
      for (let x = 0; x < cellWidth; x += 1) {
        if (coverage[(originY + y) * canvas.width + originX + x] < 8) continue;
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
    if (maxX >= 0) boxes.set([minX, minY, maxX - minX + 1, maxY - minY + 1], index * 4);
  }
  const sequence = [...LOOKS[profile.key]].map((letter) => ALPHABET.indexOf(letter)).filter((index) => index > 0 && !missing[index]);
  return { coverage, boxes, sequence: Uint8Array.from(sequence.length ? sequence : [ALPHABET.indexOf(".")]) };
};

const dataTexture = (data: Uint8Array, width: number, height: number, format: THREE.PixelFormat, internalFormat?: THREE.PixelFormatGPU) => {
  const texture = new THREE.DataTexture(data, width, height, format, THREE.UnsignedByteType);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.generateMipmaps = false;
  texture.unpackAlignment = 1;
  if (internalFormat) texture.internalFormat = internalFormat;
  texture.needsUpdate = true;
  return texture;
};

const createAnimation = (root: HTMLElement, isCancelled: () => boolean) => {
  const controller = new AbortController();
  let renderer: THREE.WebGLRenderer | null = null;
  let gl: WebGL2RenderingContext | null = null;
  let fence: WebGLSync | null = null;
  let stopped = false;
  let timer = 0;
  let frame = 0;
  let paletteFrame = 0;
  let resizeTimer = 0;
  let retryTimer = 0;
  let resizeObserver: ResizeObserver | null = null;
  let intersectionObserver: IntersectionObserver | null = null;
  let mutationObserver: MutationObserver | null = null;
  const disposables: { dispose: () => void }[] = [];

  const destroy = () => {
    if (stopped) return;
    stopped = true;
    controller.abort();
    window.clearTimeout(timer);
    window.clearTimeout(resizeTimer);
    window.clearTimeout(retryTimer);
    window.cancelAnimationFrame(frame);
    window.cancelAnimationFrame(paletteFrame);
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    mutationObserver?.disconnect();
    if (gl && fence && !gl.isContextLost()) gl.deleteSync(fence);
    disposables.forEach((item) => item.dispose());
    if (renderer) {
      renderer.domElement.remove();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };

  const cancelled = () => stopped || isCancelled();

  const listen = (target: EventTarget, type: string, listener: (event: Event) => void, options: AddEventListenerOptions = {}) => {
    target.addEventListener(type, listener, { ...options, signal: controller.signal });
  };

  const start = async () => {
    if (document.hidden) {
      await new Promise<void>((resolve) => {
        const shown = () => {
          if (document.hidden) return;
          document.removeEventListener("visibilitychange", shown);
          resolve();
        };
        listen(document, "visibilitychange", shown);
        controller.signal.addEventListener("abort", () => resolve());
      });
    }
    if (cancelled()) return;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: "low-power", failIfMajorPerformanceCaveat: true });
    } catch {
      destroy();
      return;
    }
    const three = renderer;
    gl = three.getContext() as WebGL2RenderingContext;
    const canvas = three.domElement;
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.asciiWindCanvas = "";
    Object.assign(canvas.style, { position: "absolute", display: "block", pointerEvents: "none", zIndex: "-1", opacity: "0" });
    listen(canvas, "webglcontextlost", destroy);
    const debug = gl.getExtension("WEBGL_debug_renderer_info");
    if (debug && /swiftshader|llvmpipe|softpipe|software|warp|basic render/i.test(String(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)))) {
      destroy();
      return;
    }
    let shaderFailed = false;
    three.debug.onShaderError = () => {
      shaderFailed = true;
    };
    three.setPixelRatio(1);
    three.setClearColor(0x000000, 0);
    three.autoClear = true;

    const profile = makeProfile();
    const camera = new THREE.Camera();
    const shared = {
      u_seed: { value: profile.seed },
      u_time: { value: 0 },
      u_now: { value: 0 },
      u_tapCount: { value: 0 },
      u_taps: { value: new Float32Array(24) },
    };
    const target = new THREE.WebGLRenderTarget(1, 1, { format: THREE.RGBAFormat, type: THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false });
    disposables.push(target);
    const fieldUniforms = {
      ...shared,
      u_tail: { value: CONFIG.wind.tail },
      u_sweep: { value: CONFIG.wind.sweep },
      u_morph: { value: CONFIG.wind.morph },
      u_wind: { value: new THREE.Vector4(profile.heading, profile.speed, profile.gustLength, profile.gustWidth) },
      u_gust: { value: new THREE.Vector4(profile.bend, profile.bendScale, CONFIG.wind.lull, CONFIG.wind.streak) },
      u_shape: { value: new THREE.Vector4(CONFIG.wind.detail, CONFIG.wind.edge, CONFIG.wind.curl, CONFIG.wind.wisp) },
      u_reveal: { value: 0 },
      u_sampleCss: { value: new THREE.Vector2() },
      u_originCss: { value: new THREE.Vector2() },
      u_paneCss: { value: new THREE.Vector2() },
      u_canvasCss: { value: new THREE.Vector2() },
      u_wakeCount: { value: 0 },
      u_wakes: { value: new Float32Array(192) },
      u_ways: { value: new Float32Array(192) },
    };
    const glyphUniforms = {
      ...shared,
      u_wind: { value: target.texture },
      u_atlas: { value: null as THREE.Texture | null },
      u_boxes: { value: null as THREE.Texture | null },
      u_sequence: { value: null as THREE.Texture | null },
      u_fill: { value: CONFIG.surface.fill },
      u_flick: { value: CONFIG.wind.flick },
      u_friction: { value: CONFIG.wind.friction },
      u_glowAmount: { value: CONFIG.glow.amount },
      u_count: { value: 1 },
      u_grid: { value: [1, 1] },
      u_cellCss: { value: new THREE.Vector4() },
      u_cell: { value: [1, 1] },
      u_buffer: { value: [1, 1] },
      u_color: { value: new THREE.Vector3(1, 1, 1) },
      u_glowColor: { value: new THREE.Vector3(1, 1, 1) },
      u_inkAlpha: { value: 1 },
    };
    const materialBase = { glslVersion: THREE.GLSL3, blending: THREE.NoBlending, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: false };
    const fieldMaterial = new THREE.RawShaderMaterial({ ...materialBase, vertexShader: FIELD_VERTEX, fragmentShader: FIELD_FRAGMENT, uniforms: fieldUniforms });
    const glyphMaterial = new THREE.RawShaderMaterial({ ...materialBase, vertexShader: GLYPH_VERTEX, fragmentShader: GLYPH_FRAGMENT, uniforms: glyphUniforms });
    disposables.push(fieldMaterial, glyphMaterial);
    const fieldGeometry = new THREE.BufferGeometry();
    fieldGeometry.setAttribute("position", new THREE.BufferAttribute(new Uint8Array(3), 1));
    fieldGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
    disposables.push(fieldGeometry);
    let glyphGeometry = new THREE.BufferGeometry();
    disposables.push({ dispose: () => glyphGeometry.dispose() });
    const fieldMesh = new THREE.Mesh(fieldGeometry, fieldMaterial);
    const glyphMesh = new THREE.Mesh(glyphGeometry, glyphMaterial);
    fieldMesh.frustumCulled = false;
    glyphMesh.frustumCulled = false;
    const fieldScene = new THREE.Scene();
    const glyphScene = new THREE.Scene();
    fieldScene.add(fieldMesh);
    glyphScene.add(glyphMesh);

    try {
      await Promise.race([
        Promise.all([three.compileAsync(fieldScene, camera), three.compileAsync(glyphScene, camera)]),
        new Promise((_, reject) => window.setTimeout(() => reject(new Error("Shader link timed out")), CONFIG.power.linkDeadlineMs)),
      ]);
    } catch {
      destroy();
      return;
    }
    if (cancelled()) return;
    if (shaderFailed) {
      destroy();
      return;
    }
    root.prepend(canvas);

    const touch = createTouch();
    const { power } = CONFIG;
    const epoch = window.performance.now();
    const now = () => (window.performance.now() - epoch) / 1000;
    const colorContext = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    if (!colorContext) {
      destroy();
      return;
    }
    let grid: { columns: number; rows: number } | null = null;
    let atlasKey = "";
    let opacity = 0;
    let paletteKey = "";
    let visible = true;
    let activeTime = 0;
    let previousFrameAt = window.performance.now();
    let windTime = (profile.seed / 4294967296) * 64;
    let revealAt = 0;
    let resumeAt = -power.resumeS;
    let settleAt = power.budgetS;
    let windAmount = 1;
    let settled = false;
    let backoff = 0;
    let suspended = false;
    let retryDelay = power.retryS;
    let lateSamples: boolean[] = [];
    let slowFrames = 0;
    let drawCount = 0;
    let laggingFrames = 0;
    let requestedAt = 0;

    const canRun = () => !cancelled() && !!grid && visible && !document.hidden && !settled && !suspended;

    const updateOpacity = () => {
      canvas.style.transition = "opacity 500ms ease-out";
      canvas.style.opacity = String(grid && visible && !document.hidden && !suspended ? opacity : 0);
    };

    const parseColor = (value: string) => {
      colorContext.clearRect(0, 0, 1, 1);
      colorContext.fillStyle = "#808080";
      colorContext.fillStyle = value;
      colorContext.fillRect(0, 0, 1, 1);
      const [red, green, blue, alpha] = colorContext.getImageData(0, 0, 1, 1).data;
      return { rgb: [red / 255, green / 255, blue / 255] as const, alpha: alpha / 255 };
    };

    const setPalette = () => {
      if (cancelled()) return;
      const styles = window.getComputedStyle(root);
      const base = styles.getPropertyValue("--ascii-color").trim() || styles.color;
      const accent = styles.getPropertyValue("--ascii-glow").trim() || "#fff";
      const nextKey = `${base}/${accent}`;
      if (nextKey === paletteKey) return;
      paletteKey = nextKey;
      const ink = parseColor(base);
      glyphUniforms.u_color.value.set(...ink.rgb);
      glyphUniforms.u_inkAlpha.value = ink.alpha;
      glyphUniforms.u_glowColor.value.set(...parseColor(accent).rgb);
      opacity = Math.min(1, Math.min(CONFIG.strength.base * CONFIG.strength.scale, CONFIG.strength.cap) * CONFIG.glow.headroom);
      updateOpacity();
    };

    const draw = () => {
      if (cancelled() || !grid) return;
      try {
        if (fence && gl) {
          laggingFrames = gl.getSyncParameter(fence, gl.SYNC_STATUS) === gl.SIGNALED ? 0 : laggingFrames + 1;
          gl.deleteSync(fence);
          fence = null;
        }
        const input = touch.frame(now());
        shared.u_time.value = windTime;
        shared.u_now.value = input.now;
        shared.u_tapCount.value = input.tapCount;
        shared.u_taps.value = input.taps;
        fieldUniforms.u_reveal.value = smooth((activeTime - revealAt) / CONFIG.wind.revealS) * windAmount;
        fieldUniforms.u_wakeCount.value = input.wakeCount;
        fieldUniforms.u_wakes.value = input.wakes;
        fieldUniforms.u_ways.value = input.ways;
        three.setRenderTarget(target);
        three.render(fieldScene, camera);
        three.setRenderTarget(null);
        three.render(glyphScene, camera);
        drawCount += 1;
        if (drawCount % 4 === 0 && gl) {
          fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          gl.flush();
        }
        if (shaderFailed) destroy();
      } catch {
        destroy();
      }
    };

    const schedule = () => {
      if (timer || frame || !canRun()) return;
      const interval = backoff > 0 ? power.backoffFrameMs : touch.rippling(now()) ? power.rippleFrameMs : power.frameMs;
      timer = window.setTimeout(() => {
        timer = 0;
        if (!canRun()) return;
        requestedAt = window.performance.now();
        frame = window.requestAnimationFrame(tick);
      }, interval);
    };

    const refresh = () => {
      if (!canRun()) {
        window.clearTimeout(timer);
        window.cancelAnimationFrame(frame);
        timer = 0;
        frame = 0;
      } else if (!timer && !frame) {
        previousFrameAt = window.performance.now();
        schedule();
      }
      updateOpacity();
    };

    const resume = (keepBudget = false) => {
      window.clearTimeout(retryTimer);
      retryTimer = 0;
      settled = false;
      suspended = false;
      backoff = 0;
      revealAt = activeTime;
      resumeAt = activeTime;
      if (!keepBudget) settleAt = activeTime + power.budgetS;
      draw();
      refresh();
    };

    const suspend = () => {
      suspended = true;
      refresh();
      window.clearTimeout(retryTimer);
      retryTimer = window.setTimeout(() => resume(true), retryDelay * 1000);
      retryDelay = Math.min(retryDelay * 2, power.retryMaxS);
    };

    const late = () => {
      backoff += 1;
      if (backoff >= 2) suspend();
    };

    function tick(timestamp: number) {
      frame = 0;
      if (!canRun()) return;
      const startedAt = window.performance.now();
      const targetAt = Math.max(timestamp, requestedAt);
      lateSamples = [...lateSamples.slice(-9), startedAt - targetAt > 17];
      if (lateSamples.filter(Boolean).length >= 5) {
        lateSamples = [];
        late();
      }
      const elapsed = Math.min(Math.max((startedAt - previousFrameAt) / 1000, 0), 0.25);
      previousFrameAt = startedAt;
      activeTime += elapsed;
      windAmount = 1 - smooth((activeTime - settleAt) / power.settleS);
      windTime += elapsed * CONFIG.wind.energy * windAmount * smooth((activeTime - resumeAt) / power.resumeS);
      draw();
      if (windAmount === 0 && !touch.busy(now())) {
        settled = true;
        retryDelay = power.retryS;
      } else if (laggingFrames >= 2 && !suspended) {
        laggingFrames = 0;
        late();
      }
      slowFrames = window.performance.now() - targetAt > 50 ? slowFrames + 1 : 0;
      if (slowFrames >= 3) {
        slowFrames = 0;
        suspend();
      }
      schedule();
    }

    type Measurement = { width: number; height: number; deviceWidth?: number; deviceHeight?: number };

    const resize = (measurement: Measurement) => {
      if (cancelled()) return;
      try {
        const scale = window.devicePixelRatio || 1;
        const { width, height } = measurement;
        const deviceWidth = measurement.deviceWidth ?? Math.round(width * scale);
        const deviceHeight = measurement.deviceHeight ?? Math.round(height * scale);
        const cellWidth = Math.max(5, Math.round(CONFIG.grid.cellCss * scale));
        const cellHeight = cellWidth * 2;
        let columns = Math.ceil(deviceWidth / cellWidth);
        let rows = Math.ceil(deviceHeight / cellHeight);
        if (!(width > 0 && height > 0) || columns < CONFIG.grid.minCols || rows < CONFIG.grid.minRows) {
          grid = null;
          canvas.style.visibility = "hidden";
          refresh();
          return;
        }
        const overflow = (columns * cellWidth * rows * cellHeight) / CONFIG.grid.maxDevicePixels;
        if (overflow > 1) {
          columns = Math.floor(columns / Math.sqrt(overflow));
          rows = Math.floor(rows / Math.sqrt(overflow));
        }
        const bufferWidth = columns * cellWidth;
        const bufferHeight = rows * cellHeight;
        const maxSize = three.capabilities.maxTextureSize;
        if (bufferWidth > maxSize || bufferHeight > maxSize) throw new Error("Canvas allocation exceeds device limit");
        const left = Math.round((deviceWidth - bufferWidth) / 2);
        const top = Math.round((deviceHeight - bufferHeight) / 2);
        const nextAtlasKey = `${cellWidth}/${cellHeight}/${scale}`;
        if (atlasKey !== nextAtlasKey) {
          const atlas = createAtlas(cellWidth, cellHeight, scale, profile);
          glyphUniforms.u_atlas.value?.dispose();
          glyphUniforms.u_boxes.value?.dispose();
          glyphUniforms.u_sequence.value?.dispose();
          glyphUniforms.u_atlas.value = dataTexture(atlas.coverage, cellWidth * 16, cellHeight * 6, THREE.RedFormat);
          glyphUniforms.u_boxes.value = dataTexture(atlas.boxes, ALPHABET.length, 1, THREE.RGBAIntegerFormat, "RGBA8UI");
          glyphUniforms.u_sequence.value = dataTexture(atlas.sequence, atlas.sequence.length, 1, THREE.RedFormat);
          glyphUniforms.u_count.value = atlas.sequence.length;
          atlasKey = nextAtlasKey;
        }
        three.setSize(bufferWidth, bufferHeight, false);
        Object.assign(canvas.style, { left: `${left / scale}px`, top: `${top / scale}px`, width: `${bufferWidth / scale}px`, height: `${bufferHeight / scale}px`, visibility: "" });
        if (!grid || grid.columns !== columns || grid.rows !== rows) {
          target.setSize(columns, rows * 2);
          glyphGeometry.dispose();
          glyphGeometry = new THREE.BufferGeometry();
          glyphGeometry.setAttribute("position", new THREE.BufferAttribute(new Uint8Array(6 * columns * rows), 1));
          glyphGeometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1);
          glyphMesh.geometry = glyphGeometry;
        }
        grid = { columns, rows };
        fieldUniforms.u_sampleCss.value.set(cellWidth / scale, cellHeight / scale / 2);
        fieldUniforms.u_originCss.value.set(left / scale, top / scale);
        fieldUniforms.u_paneCss.value.set(width, height);
        fieldUniforms.u_canvasCss.value.set(bufferWidth / scale, bufferHeight / scale);
        glyphUniforms.u_grid.value = [columns, rows];
        glyphUniforms.u_cellCss.value.set((left + cellWidth / 2) / scale, (top + cellHeight / 2) / scale, cellWidth / scale, cellHeight / scale);
        glyphUniforms.u_cell.value = [cellWidth, cellHeight];
        glyphUniforms.u_buffer.value = [bufferWidth, bufferHeight];
        setPalette();
        draw();
        refresh();
      } catch {
        destroy();
      }
    };

    const measurement = (): Measurement => ({ width: root.clientWidth, height: root.clientHeight });

    const measuredResize = () => {
      window.clearTimeout(resizeTimer);
      const size = measurement();
      if (!grid) resize(size);
      else resizeTimer = window.setTimeout(() => resize(size), power.resizeSettleMs);
    };
    resizeObserver = new ResizeObserver(() => measuredResize());
    resizeObserver.observe(root);
    listen(window, "resize", () => measuredResize());
    intersectionObserver = new IntersectionObserver((entries) => {
      visible = entries[0]?.isIntersecting ?? false;
      touch.leave();
      refresh();
    });
    intersectionObserver.observe(root);
    const paletteChanged = () => {
      if (paletteFrame) return;
      paletteFrame = window.requestAnimationFrame(() => {
        paletteFrame = 0;
        if (cancelled()) return;
        const previous = paletteKey;
        setPalette();
        if (previous !== paletteKey) draw();
      });
    };
    mutationObserver = new MutationObserver(paletteChanged);
    for (let ancestor: HTMLElement | null = root; ancestor; ancestor = ancestor.parentElement) mutationObserver.observe(ancestor, { attributes: true, attributeFilter: ["class", "style", "data-theme", "data-mode"] });
    listen(window.matchMedia("(prefers-color-scheme: dark)"), "change", paletteChanged);
    const visibilityChanged = () => {
      touch.leave();
      if (settled && visible && !document.hidden) resume();
      else refresh();
    };
    listen(document, "visibilitychange", visibilityChanged);
    const wake = () => {
      if (settled) resume();
      else if (activeTime < settleAt) settleAt = activeTime + power.budgetS;
    };
    const point = (event: PointerEvent): [number, number] | null => {
      if (cancelled() || !grid || !visible || suspended) return null;
      const bounds = root.getBoundingClientRect();
      return [event.clientX - bounds.left, event.clientY - bounds.top];
    };
    listen(
      root,
      "pointermove",
      (event) => {
        const pointerEvent = event as PointerEvent;
        const position = pointerEvent.pointerType === "mouse" ? point(pointerEvent) : null;
        if (!position) return;
        touch.move(position[0], position[1], now());
        wake();
      },
      { passive: true },
    );
    listen(
      root,
      "pointerdown",
      (event) => {
        const pointerEvent = event as PointerEvent;
        const position = pointerEvent.button === 0 ? point(pointerEvent) : null;
        if (!position) return;
        const control = event.target instanceof Element ? event.target.closest(INTERACTIVE) : null;
        if (!control || control === root || !root.contains(control)) touch.tap(position[0], position[1], now());
        wake();
        refresh();
      },
      { passive: true },
    );
    listen(root, "pointerleave", () => touch.leave(), { passive: true });
    listen(
      root,
      "keydown",
      () => {
        if (grid && visible && !suspended) wake();
      },
      { capture: true, passive: true },
    );
    resize(measurement());
  };

  return { start, destroy };
};

const mountWind = (root: HTMLElement) => {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const contrast = window.matchMedia("(forced-colors: active), (prefers-contrast: more)");
  let disposed = false;
  let revision = 0;
  let stopAnimation = () => {};
  const start = async () => {
    const current = ++revision;
    stopAnimation();
    stopAnimation = () => {};
    if (disposed || motion.matches || contrast.matches) return;
    const isCancelled = () => disposed || current !== revision;
    try {
      await document.fonts?.ready;
      if (isCancelled()) return;
      const animation = createAnimation(root, isCancelled);
      stopAnimation = animation.destroy;
      await animation.start();
    } catch {
      if (!isCancelled()) stopAnimation();
    }
  };
  const onChange = () => void start();
  motion.addEventListener("change", onChange);
  contrast.addEventListener("change", onChange);
  void start();
  return () => {
    disposed = true;
    revision += 1;
    motion.removeEventListener("change", onChange);
    contrast.removeEventListener("change", onChange);
    stopAnimation();
  };
};

const GlyphWindField = ({ children, inkColor, ariaLabel, className = "" }: GlyphWindFieldProps) => {
  const rootRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return mountWind(root);
  }, []);

  return (
    <section
      ref={rootRef}
      aria-label={ariaLabel}
      data-ascii-wind=""
      style={inkColor ? ({ "--ascii-color": inkColor } as CSSProperties) : undefined}
      className={`relative isolate w-full overflow-hidden ${className}`}
    >
      {children}
    </section>
  );
};

export default GlyphWindField;
