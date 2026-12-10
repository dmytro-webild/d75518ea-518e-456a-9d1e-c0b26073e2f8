"use client";

import { useEffect, useRef, type ReactNode } from "react";

type WakeSettings = typeof ASCII_WAKE_BASE;
type WakePreset = "inkRamp" | "dotMatrix" | "hexRain" | "syntax";

type GlyphFluidWakeProps = {
  children?: ReactNode;
  preset?: WakePreset;
  ariaLabel?: string;
  className?: string;
};

const ASCII_WAKE_BASE = {
  glyphMode: "density" as "density" | "random",
  charset: " ·:-=+*#%@",
  fontSize: 10,
  cellWidth: 10,
  cellHeight: 14,
  fullDensity: 0.6,
  minDensity: 0.02,
  flickerHz: 0,
  fps: 60,
  maxDpr: 2,
  fluidScale: 0.5,
  diffusion: 1.5,
  diffusionPasses: 4,
  pressurePasses: 8,
  velocityDissipation: 0.25,
  densityDissipation: 0.35,
  buoyancy: 0,
  forceScale: 0.5,
  hoverRadius: 28,
  speedRadius: 0,
  speedRadiusMax: 60,
  strength: 0.9,
  splashRange: 184,
  splashThickness: 100,
  splashSpeed: 720,
  splashEasePower: 2.5,
  splashForce: 60,
  splashForceDecay: 1.2,
  splashDensity: 0.12,
  splashDensityDecay: 2,
  splashWobble: 0.14,
  safeFade: 40,
};

const ASCII_WAKE_PRESETS: Record<WakePreset, WakeSettings> = {
  inkRamp: { ...ASCII_WAKE_BASE, charset: "·:-=+*#%@", minDensity: 0.05, fullDensity: 0.7, hoverRadius: 40, diffusion: 2, velocityDissipation: 0.3, densityDissipation: 0.6 },
  dotMatrix: { ...ASCII_WAKE_BASE, charset: " ·•●", fontSize: 8, cellWidth: 12, cellHeight: 12, fullDensity: 0.7, diffusion: 1.2, hoverRadius: 36, velocityDissipation: 0.3, densityDissipation: 0.3 },
  hexRain: { ...ASCII_WAKE_BASE, glyphMode: "random", charset: "0123456789abcdef", fontSize: 9, cellWidth: 9, cellHeight: 13, fullDensity: 0.4, minDensity: 0.05, flickerHz: 8, hoverRadius: 40, velocityDissipation: 0.3, densityDissipation: 0.9, splashRange: 260 },
  syntax: { ...ASCII_WAKE_BASE, charset: " .,:;=+<>{}#", flickerHz: 3, densityDissipation: 0.3, speedRadius: 0.02, speedRadiusMax: 50 },
};

const CLICK_MOVE_TOLERANCE_PX = 6;
const IDLE_FRAMES_BEFORE_STOP = 60;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const smoothstep = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};

const randomForCell = (cellIndex: number, tick: number) => {
  let value = Math.imul(cellIndex + 1, 374761393) + Math.imul(tick + 1, 668265263);
  value = (value ^ (value >>> 13)) >>> 0;
  return (Math.imul(value, 1274126177) >>> 0) / 4294967296;
};

type Fluid = ReturnType<typeof createFluid>;

const createFluid = (width: number, height: number) => {
  const size = width * height;
  const field = () => new Float32Array(size);
  return { width, height, size, velocityX: field(), velocityY: field(), scratchX: field(), scratchY: field(), density: field(), scratchDensity: field(), pressure: field(), divergence: field() };
};

const sampleBilinear = (field: Float32Array, x: number, y: number, width: number, height: number) => {
  const fx = clamp(x, 0, width - 1);
  const fy = clamp(y, 0, height - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(width - 1, x0 + 1);
  const y1 = Math.min(height - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;
  const topRow = y0 * width;
  const bottomRow = y1 * width;
  const top = field[topRow + x0] + (field[topRow + x1] - field[topRow + x0]) * tx;
  const bottom = field[bottomRow + x0] + (field[bottomRow + x1] - field[bottomRow + x0]) * tx;
  return top + (bottom - top) * ty;
};

const diffuse = (target: Float32Array, source: Float32Array, rate: number, passes: number, width: number, height: number) => {
  target.set(source);
  if (rate <= 0 || passes <= 0) return;
  const weight = 1 / (1 + 4 * rate);
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < height; y++) {
      const row = y * width;
      const rowUp = Math.max(0, y - 1) * width;
      const rowDown = Math.min(height - 1, y + 1) * width;
      for (let x = 0; x < width; x++) {
        const left = row + Math.max(0, x - 1);
        const right = row + Math.min(width - 1, x + 1);
        const neighbours = target[left] + target[right] + target[rowUp + x] + target[rowDown + x];
        target[row + x] = (source[row + x] + rate * neighbours) * weight;
      }
    }
  }
};

const project = (velocityX: Float32Array, velocityY: Float32Array, pressure: Float32Array, divergence: Float32Array, passes: number, width: number, height: number) => {
  if (passes <= 0) return;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const rowUp = Math.max(0, y - 1) * width;
    const rowDown = Math.min(height - 1, y + 1) * width;
    for (let x = 0; x < width; x++) {
      const left = row + Math.max(0, x - 1);
      const right = row + Math.min(width - 1, x + 1);
      divergence[row + x] = -0.5 * (velocityX[right] - velocityX[left] + velocityY[rowDown + x] - velocityY[rowUp + x]);
      pressure[row + x] = 0;
    }
  }
  for (let pass = 0; pass < passes; pass++) {
    for (let y = 0; y < height; y++) {
      const row = y * width;
      const rowUp = Math.max(0, y - 1) * width;
      const rowDown = Math.min(height - 1, y + 1) * width;
      for (let x = 0; x < width; x++) {
        const left = row + Math.max(0, x - 1);
        const right = row + Math.min(width - 1, x + 1);
        const neighbours = pressure[left] + pressure[right] + pressure[rowUp + x] + pressure[rowDown + x];
        pressure[row + x] = (divergence[row + x] + neighbours) / 4;
      }
    }
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const rowUp = Math.max(0, y - 1) * width;
    const rowDown = Math.min(height - 1, y + 1) * width;
    for (let x = 0; x < width; x++) {
      const left = row + Math.max(0, x - 1);
      const right = row + Math.min(width - 1, x + 1);
      velocityX[row + x] -= 0.5 * (pressure[right] - pressure[left]);
      velocityY[row + x] -= 0.5 * (pressure[rowDown + x] - pressure[rowUp + x]);
    }
  }
};

const advect = (target: Float32Array, source: Float32Array, velocityX: Float32Array, velocityY: Float32Array, seconds: number, width: number, height: number) => {
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      const index = row + x;
      target[index] = sampleBilinear(source, x - velocityX[index] * seconds, y - velocityY[index] * seconds, width, height);
    }
  }
};

const stepFluid = (fluid: Fluid, seconds: number, settings: WakeSettings) => {
  const { width, height, size } = fluid;
  const dt = Math.min(seconds, 0.1);
  diffuse(fluid.scratchX, fluid.velocityX, settings.diffusion, settings.diffusionPasses, width, height);
  diffuse(fluid.scratchY, fluid.velocityY, settings.diffusion, settings.diffusionPasses, width, height);
  project(fluid.scratchX, fluid.scratchY, fluid.pressure, fluid.divergence, settings.pressurePasses, width, height);
  advect(fluid.velocityX, fluid.scratchX, fluid.scratchX, fluid.scratchY, dt, width, height);
  advect(fluid.velocityY, fluid.scratchY, fluid.scratchX, fluid.scratchY, dt, width, height);
  project(fluid.velocityX, fluid.velocityY, fluid.pressure, fluid.divergence, settings.pressurePasses, width, height);
  fluid.scratchDensity.set(fluid.density);
  advect(fluid.density, fluid.scratchDensity, fluid.velocityX, fluid.velocityY, dt, width, height);
  const velocityKeep = Math.exp(-settings.velocityDissipation * dt);
  const densityKeep = Math.exp(-settings.densityDissipation * dt);
  const lift = settings.buoyancy * dt;
  for (let i = 0; i < size; i++) {
    fluid.velocityX[i] *= velocityKeep;
    fluid.velocityY[i] = fluid.velocityY[i] * velocityKeep - lift * fluid.density[i];
    fluid.density[i] *= densityKeep;
  }
};

const addToFluid = (fluid: Fluid, x: number, y: number, radius: number, forceX: number, forceY: number, densityAmount: number) => {
  if (radius <= 0) return;
  const { width, height } = fluid;
  const minX = Math.max(0, Math.floor(x - radius));
  const maxX = Math.min(width - 1, Math.ceil(x + radius));
  const minY = Math.max(0, Math.floor(y - radius));
  const maxY = Math.min(height - 1, Math.ceil(y + radius));
  for (let cellY = minY; cellY <= maxY; cellY++) {
    for (let cellX = minX; cellX <= maxX; cellX++) {
      const distance = Math.hypot(cellX - x, cellY - y);
      if (distance > radius) continue;
      const falloff = smoothstep(1 - distance / radius);
      const index = cellY * width + cellX;
      fluid.velocityX[index] += forceX * falloff;
      fluid.velocityY[index] += forceY * falloff;
      fluid.density[index] = clamp(fluid.density[index] + densityAmount * falloff, 0, 1);
    }
  }
};

type Splash = { x: number; y: number; maxRadius: number; thickness: number; duration: number; start: number; seed: number };

const addSplashRing = (fluid: Fluid, splash: Splash, progress: number, settings: WakeSettings, frameScale: number) => {
  const eased = 1 - Math.pow(1 - progress, settings.splashEasePower);
  const ringRadius = splash.maxRadius * eased;
  const remaining = 1 - progress;
  const force = settings.splashForce * Math.pow(remaining, settings.splashForceDecay);
  const densityAdd = settings.splashDensity * Math.pow(remaining, settings.splashDensityDecay) * frameScale;
  if (force <= 0 && densityAdd <= 0) return;
  const { width, height } = fluid;
  const reach = ringRadius * 1.6 + splash.thickness;
  const minX = Math.max(0, Math.floor(splash.x - reach));
  const maxX = Math.min(width - 1, Math.ceil(splash.x + reach));
  const minY = Math.max(0, Math.floor(splash.y - reach));
  const maxY = Math.min(height - 1, Math.ceil(splash.y + reach));
  const wobbleAmount = settings.splashWobble * (0.35 + 0.65 * eased);
  for (let cellY = minY; cellY <= maxY; cellY++) {
    const dy = cellY - splash.y;
    for (let cellX = minX; cellX <= maxX; cellX++) {
      const dx = cellX - splash.x;
      const distance = Math.hypot(dx, dy);
      const angle = Math.atan2(dy, dx);
      const wobble = 0.5 * Math.sin(6 * angle + splash.seed) + 0.25 * Math.sin(3 * angle + 0.05 * distance + 0.3 * splash.seed) + 0.5;
      const localRadius = ringRadius * clamp(1 + wobbleAmount * (2 * wobble - 1), 0.6, 1.6);
      const ringDistance = Math.abs(distance - localRadius);
      if (ringDistance > splash.thickness) continue;
      const falloff = smoothstep(1 - ringDistance / splash.thickness);
      const push = clamp(1 + settings.splashWobble * (2 * wobble - 1), 0.4, 2.2);
      const index = cellY * width + cellX;
      if (distance > 0 && force > 0) {
        fluid.velocityX[index] += (dx / distance) * force * push * falloff;
        fluid.velocityY[index] += (dy / distance) * force * push * falloff;
      }
      fluid.density[index] = clamp(fluid.density[index] + densityAdd * falloff, 0, 1);
    }
  }
};

const asciiWake = (root: HTMLElement, canvas: HTMLCanvasElement, settings: WakeSettings) => {
  const context = canvas.getContext("2d");
  const atlasCanvas = document.createElement("canvas");
  const atlasContext = atlasCanvas.getContext("2d");
  if (!context || !atlasContext) return null;

  const current = { ...settings };
  const glyphs = Array.from(current.charset);
  const spaceIndex = glyphs.indexOf(" ");
  let layout: { widthCss: number; heightCss: number; dpr: number; cols: number; rows: number; cellWidth: number; cellHeight: number; offsetX: number; offsetY: number; tileWidth: number; tileHeight: number } | null = null;
  let fluid: Fluid | null = null;
  let safeMask: Float32Array | null = null;
  let splashes: Splash[] = [];
  let atlasStyle = "";
  let canvasRect: DOMRect | null = null;
  let pointer: { x: number; y: number; time: number } | null = null;
  let press: { x: number; y: number; pointerId: number } | null = null;
  let animationFrame = 0;
  let lastFrameTime = 0;
  let lastStepTime = 0;
  let emptyFrames = 0;
  let isIdle = true;
  let inView = true;
  let isDestroyed = false;

  const readCanvasRect = () => {
    if (!canvasRect) canvasRect = canvas.getBoundingClientRect();
    return canvasRect;
  };

  const forgetCanvasRect = () => {
    canvasRect = null;
  };

  const readAtlasStyle = () => {
    const style = window.getComputedStyle(canvas);
    return { color: style.color, fontFamily: style.fontFamily, fontWeight: style.fontWeight };
  };

  const buildAtlas = () => {
    if (!layout) return;
    const style = readAtlasStyle();
    atlasStyle = `${style.fontWeight} ${style.fontFamily} ${style.color}`;
    const { tileWidth, tileHeight, dpr } = layout;
    const glyphPixels = current.fontSize * dpr;
    atlasCanvas.width = tileWidth * glyphs.length;
    atlasCanvas.height = tileHeight;
    atlasContext.clearRect(0, 0, atlasCanvas.width, atlasCanvas.height);
    atlasContext.font = `${style.fontWeight} ${glyphPixels}px ${style.fontFamily}`;
    atlasContext.textAlign = "center";
    atlasContext.textBaseline = "middle";
    atlasContext.fillStyle = style.color;
    glyphs.forEach((glyph, index) => {
      atlasContext.fillText(glyph, index * tileWidth + tileWidth / 2, tileHeight / 2 + glyphPixels * 0.05);
    });
  };

  const rebuildAtlasIfStyleChanged = () => {
    const style = readAtlasStyle();
    if (`${style.fontWeight} ${style.fontFamily} ${style.color}` !== atlasStyle) buildAtlas();
  };

  const collectSafeRects = (canvasBox: DOMRect) => {
    const range = document.createRange();
    const rects: { left: number; top: number; right: number; bottom: number }[] = [];
    for (const element of root.querySelectorAll("[data-ascii-cursor-safe]")) {
      range.selectNodeContents(element);
      for (const lineBox of range.getClientRects()) {
        if (lineBox.width < 1 || lineBox.height < 1) continue;
        rects.push({ left: lineBox.left - canvasBox.left, top: lineBox.top - canvasBox.top, right: lineBox.right - canvasBox.left, bottom: lineBox.bottom - canvasBox.top });
      }
    }
    return rects;
  };

  const buildSafeMask = () => {
    if (!layout) return;
    const { cols, rows, cellWidth, cellHeight, offsetX, offsetY } = layout;
    const safeRects = collectSafeRects(readCanvasRect());
    safeMask = new Float32Array(cols * rows);
    for (let row = 0; row < rows; row++) {
      const centerY = offsetY + (row + 0.5) * cellHeight;
      for (let col = 0; col < cols; col++) {
        const centerX = offsetX + (col + 0.5) * cellWidth;
        let alpha = 1;
        for (const safeRect of safeRects) {
          const gapX = centerX < safeRect.left ? safeRect.left - centerX : centerX > safeRect.right ? centerX - safeRect.right : 0;
          const gapY = centerY < safeRect.top ? safeRect.top - centerY : centerY > safeRect.bottom ? centerY - safeRect.bottom : 0;
          const gap = Math.hypot(gapX, gapY);
          const fade = current.safeFade > 0 ? smoothstep(gap / current.safeFade) : gap > 0 ? 1 : 0;
          if (fade < alpha) alpha = fade;
        }
        safeMask[row * cols + col] = alpha;
      }
    }
  };

  const measure = () => {
    forgetCanvasRect();
    const rect = readCanvasRect();
    const widthCss = Math.max(0, rect.width);
    const heightCss = Math.max(0, rect.height);
    if (!widthCss || !heightCss) {
      layout = null;
      return;
    }
    const dpr = Math.min(window.devicePixelRatio || 1, current.maxDpr);
    const cols = Math.max(1, Math.floor(widthCss / current.cellWidth));
    const rows = Math.max(1, Math.floor(heightCss / current.cellHeight));
    layout = {
      widthCss,
      heightCss,
      dpr,
      cols,
      rows,
      cellWidth: current.cellWidth,
      cellHeight: current.cellHeight,
      offsetX: (widthCss - cols * current.cellWidth) / 2,
      offsetY: (heightCss - rows * current.cellHeight) / 2,
      tileWidth: Math.ceil(current.cellWidth * dpr),
      tileHeight: Math.ceil(current.cellHeight * dpr),
    };
    canvas.width = Math.round(widthCss * dpr);
    canvas.height = Math.round(heightCss * dpr);
    context.imageSmoothingEnabled = false;
    fluid = createFluid(Math.max(2, Math.round(cols * current.fluidScale)), Math.max(2, Math.round(rows * current.fluidScale)));
    splashes = [];
    buildAtlas();
    buildSafeMask();
  };

  const glyphIndexFor = (cellIndex: number, visibility: number, flickerTick: number) => {
    if (current.glyphMode === "random") return Math.floor(randomForCell(cellIndex, flickerTick) * glyphs.length);
    const glyphIndex = Math.min(glyphs.length - 1, Math.floor(visibility * glyphs.length));
    if (glyphIndex === spaceIndex) return glyphIndex;
    if (current.flickerHz > 0 && randomForCell(cellIndex, flickerTick) < 0.12) {
      const shift = randomForCell(cellIndex + 7, flickerTick) < 0.5 ? -1 : 1;
      const shifted = clamp(glyphIndex + shift, 0, glyphs.length - 1);
      if (shifted !== spaceIndex) return shifted;
    }
    return glyphIndex;
  };

  const drawCells = (now: number) => {
    if (!layout || !fluid || !safeMask) return 0;
    const { cols, rows, cellWidth, cellHeight, dpr, tileWidth, tileHeight, offsetX, offsetY } = layout;
    context.clearRect(0, 0, canvas.width, canvas.height);
    const scaleX = fluid.width / cols;
    const scaleY = fluid.height / rows;
    const visibleRange = current.fullDensity - current.minDensity;
    const flickerTick = current.flickerHz > 0 ? Math.floor(now / (1000 / current.flickerHz)) : 0;
    let currentAlpha = 1;
    context.globalAlpha = 1;
    let drawn = 0;
    for (let row = 0; row < rows; row++) {
      const fluidY = (row + 0.5) * scaleY - 0.5;
      const deviceY = Math.round((offsetY + row * cellHeight) * dpr);
      for (let col = 0; col < cols; col++) {
        const cellIndex = row * cols + col;
        const safeAlpha = safeMask[cellIndex];
        if (safeAlpha <= 0) continue;
        const fluidX = (col + 0.5) * scaleX - 0.5;
        const density = sampleBilinear(fluid.density, fluidX, fluidY, fluid.width, fluid.height);
        if (density < current.minDensity) continue;
        const visibility = smoothstep((density - current.minDensity) / visibleRange);
        const glyphIndex = glyphIndexFor(cellIndex, visibility, flickerTick);
        if (glyphIndex === spaceIndex) continue;
        const alpha = safeAlpha * (Math.ceil(visibility * 4) / 4);
        if (alpha <= 0) continue;
        if (alpha !== currentAlpha) {
          context.globalAlpha = alpha;
          currentAlpha = alpha;
        }
        context.drawImage(atlasCanvas, glyphIndex * tileWidth, 0, tileWidth, tileHeight, Math.round((offsetX + col * cellWidth) * dpr), deviceY, tileWidth, tileHeight);
        drawn++;
      }
    }
    context.globalAlpha = 1;
    return drawn;
  };

  const applySplashes = (now: number, seconds: number) => {
    if (!splashes.length || !fluid) return;
    const frameScale = clamp(seconds / 0.01667, 0.5, 2);
    const target = fluid;
    splashes = splashes.filter((splash) => {
      const progress = (now - splash.start) / splash.duration;
      if (progress >= 1) return false;
      addSplashRing(target, splash, progress, current, frameScale);
      return true;
    });
  };

  const canRun = () => !isDestroyed && !document.hidden && inView && !!layout;

  const schedule = () => {
    if (animationFrame || isDestroyed) return;
    animationFrame = requestAnimationFrame(renderFrame);
  };

  const goIdle = () => {
    isIdle = true;
    emptyFrames = 0;
    fluid?.velocityX.fill(0);
    fluid?.velocityY.fill(0);
    fluid?.density.fill(0);
    context.clearRect(0, 0, canvas.width, canvas.height);
  };

  function renderFrame(now: number) {
    animationFrame = 0;
    if (!canRun() || !fluid) return;
    const interval = 1000 / current.fps;
    if (now - lastFrameTime < interval - 1) {
      schedule();
      return;
    }
    const seconds = lastStepTime ? clamp((now - lastStepTime) / 1000, 0.001, 0.1) : interval / 1000;
    lastFrameTime = now;
    lastStepTime = now;
    applySplashes(now, seconds);
    stepFluid(fluid, seconds, current);
    const drawn = drawCells(now);
    emptyFrames = drawn === 0 && !splashes.length ? emptyFrames + 1 : 0;
    if (emptyFrames >= IDLE_FRAMES_BEFORE_STOP) {
      goIdle();
      return;
    }
    schedule();
  }

  const wake = () => {
    if (!canRun()) return;
    if (isIdle) {
      isIdle = false;
      emptyFrames = 0;
      lastStepTime = 0;
      forgetCanvasRect();
      buildSafeMask();
    }
    schedule();
  };

  const pause = () => {
    if (animationFrame) cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    lastStepTime = 0;
  };

  const pointerAt = (x: number, y: number, time: number) => {
    if (!canRun() || !layout || !fluid) return;
    if (x < 0 || y < 0 || x > layout.widthCss || y > layout.heightCss) {
      pointer = null;
      return;
    }
    if (pointer) {
      const seconds = clamp((time - pointer.time) / 1000, 0.001, 0.05);
      const moveX = x - pointer.x;
      const moveY = y - pointer.y;
      const distance = Math.hypot(moveX, moveY);
      if (distance > 0) {
        const scaleX = fluid.width / layout.widthCss;
        const scaleY = fluid.height / layout.heightCss;
        const speed = distance / seconds;
        const radiusPx = current.hoverRadius + Math.min(current.speedRadiusMax, speed * current.speedRadius);
        addToFluid(fluid, x * scaleX, y * scaleY, radiusPx * Math.min(scaleX, scaleY), (moveX / seconds) * scaleX * current.forceScale, (moveY / seconds) * scaleY * current.forceScale, current.strength);
        wake();
      }
    }
    pointer = { x, y, time };
  };

  const splashAt = (x: number, y: number, time: number) => {
    if (!canRun() || !layout || !fluid) return;
    if (x < 0 || y < 0 || x > layout.widthCss || y > layout.heightCss) return;
    const scaleX = fluid.width / layout.widthCss;
    const scaleY = fluid.height / layout.heightCss;
    const farthestCorner = Math.max(Math.hypot(x, y), Math.hypot(layout.widthCss - x, y), Math.hypot(x, layout.heightCss - y), Math.hypot(layout.widthCss - x, layout.heightCss - y));
    const rangePx = Math.min(current.splashRange, farthestCorner);
    if (rangePx <= 0) return;
    const fluidScale = Math.min(scaleX, scaleY);
    splashes.push({ x: x * scaleX, y: y * scaleY, maxRadius: rangePx * fluidScale, thickness: Math.max(1, current.splashThickness * fluidScale), duration: Math.max(60, (rangePx / current.splashSpeed) * 1000), start: time, seed: Math.random() * 1000 });
    wake();
  };

  const localPoint = (event: PointerEvent) => {
    const rect = readCanvasRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const handlePointerMove = (event: PointerEvent) => {
    const point = localPoint(event);
    pointerAt(point.x, point.y, event.timeStamp);
  };

  const handlePointerDown = (event: PointerEvent) => {
    pointer = null;
    press = { ...localPoint(event), pointerId: event.pointerId };
  };

  const handlePointerUp = (event: PointerEvent) => {
    if (!press || press.pointerId !== event.pointerId) return;
    const point = localPoint(event);
    const moved = Math.hypot(point.x - press.x, point.y - press.y);
    press = null;
    if (moved < CLICK_MOVE_TOLERANCE_PX) splashAt(point.x, point.y, event.timeStamp);
  };

  const handleVisibilityChange = () => {
    if (document.hidden) pause();
    else if (!isIdle) wake();
  };

  const resizeObserver = new ResizeObserver(() => {
    measure();
    if (!isIdle) wake();
  });
  const viewObserver = new IntersectionObserver((entries) => {
    inView = entries.some((entry) => entry.isIntersecting);
    if (!inView) pause();
    else if (!isIdle) wake();
  });
  const themeObserver = new MutationObserver(rebuildAtlasIfStyleChanged);

  resizeObserver.observe(canvas);
  viewObserver.observe(canvas);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  window.addEventListener("pointermove", handlePointerMove, { passive: true });
  window.addEventListener("pointerdown", handlePointerDown, { passive: true });
  window.addEventListener("pointerup", handlePointerUp, { passive: true });
  window.addEventListener("pointercancel", handlePointerUp, { passive: true });
  window.addEventListener("scroll", forgetCanvasRect, { passive: true, capture: true });
  window.addEventListener("resize", forgetCanvasRect);
  document.addEventListener("visibilitychange", handleVisibilityChange);

  return () => {
    isDestroyed = true;
    pause();
    context.clearRect(0, 0, canvas.width, canvas.height);
    resizeObserver.disconnect();
    viewObserver.disconnect();
    themeObserver.disconnect();
    window.removeEventListener("pointermove", handlePointerMove);
    window.removeEventListener("pointerdown", handlePointerDown);
    window.removeEventListener("pointerup", handlePointerUp);
    window.removeEventListener("pointercancel", handlePointerUp);
    window.removeEventListener("scroll", forgetCanvasRect, { capture: true });
    window.removeEventListener("resize", forgetCanvasRect);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
  };
};

const GlyphFluidWake = ({ children, preset = "hexRain", ariaLabel, className = "" }: GlyphFluidWakeProps) => {
  const rootRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const destroy = asciiWake(root, canvas, ASCII_WAKE_PRESETS[preset]);
    return () => destroy?.();
  }, [preset]);

  return (
    <section ref={rootRef} aria-label={ariaLabel} data-ascii-cursor="" className={`relative isolate touch-none overflow-hidden ${className}`}>
      <canvas ref={canvasRef} data-ascii-cursor-canvas="" aria-hidden="true" className="pointer-events-none absolute inset-0 z-[-1] h-full w-full font-[family-name:var(--font-label,ui-monospace)] text-current opacity-80" />
      {children}
    </section>
  );
};

export default GlyphFluidWake;
