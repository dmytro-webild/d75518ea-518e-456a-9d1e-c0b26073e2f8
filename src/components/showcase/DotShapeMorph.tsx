"use client";

import { useEffect, useRef } from "react";

export type DotShapeId = "analytics" | "security" | "speed" | "cloud";
export type DotShapeStyle = "turn" | "swarm" | "fountain";

type DotShapeMorphProps = {
  shape: DotShapeId;
  morphStyle?: DotShapeStyle;
  colors?: string[];
  ariaLabel?: string;
  className?: string;
};

type Pt = [number, number, number];
type Seg = Pt[];
type Rgb = [number, number, number];
type Pointer = { x: number; y: number; px: number; py: number; active: boolean };
type StageState = {
  width: number;
  height: number;
  dpr: number;
  cx: number;
  cy: number;
  scale: number;
  yaw: number;
  pitch: number;
  ramp: Rgb[];
  pointer: Pointer;
};
type Stage = { context: CanvasRenderingContext2D; state: StageState; readonly time: number; setColors: (colors: string[]) => void; dispose: () => void };
type Shared = { stage: Stage; current: () => DotShapeId };
type DotStyle = { count: number; select: (id: DotShapeId) => void; frame: (dt: number, time: number) => void; dispose: () => void };
type Bucket = { data: number[]; size: number };

const TAU = Math.PI * 2;
const RAMP_STEPS = 17;
const FADE = 450;
const DEFAULT_COLORS = ["#9ee7ff", "#38b6ff", "#5b6bff", "#8f5bff", "#d28bff"];

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const easeIn = (t: number) => t * t * t;
const clamp01 = (value: number) => Math.min(Math.max(value, 0), 1);

const curve = (steps: number, point: (t: number) => Pt): Seg => {
  const points: Seg = [];
  for (let index = 0; index <= steps; index += 1) points.push(point(index / steps));
  return points;
};

const line = (a: Pt, b: Pt, steps = 160): Seg => curve(steps, (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);

const polygon = (vertices: [number, number][], steps = 120): Seg => {
  const points: Seg = [];
  for (let index = 0; index < vertices.length; index += 1) {
    const [ax, ay] = vertices[index];
    const [bx, by] = vertices[(index + 1) % vertices.length];
    for (let step = 0; step < steps; step += 1) {
      const t = step / steps;
      points.push([ax + (bx - ax) * t, ay + (by - ay) * t, 0]);
    }
  }
  points.push([...points[0]] as Pt);
  return points;
};

const quadratic = (a: [number, number], control: [number, number], b: [number, number], steps = 200): Seg =>
  curve(steps, (t) => [(1 - t) ** 2 * a[0] + 2 * (1 - t) * t * control[0] + t * t * b[0], (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * control[1] + t * t * b[1], 0]);

const relief = (outline: Seg, scales: number[], lift: number, centre: [number, number] = [0, 0]): Seg[] =>
  scales.map((scale) => outline.map(([x, y]): Pt => [centre[0] + (x - centre[0]) * scale, centre[1] + (y - centre[1]) * scale, (1 - scale) * lift]));

const dome = (segments: Seg[], height: number): Seg[] =>
  segments.map((segment) => segment.map(([x, y, z]): Pt => [x, y, z + height * Math.sqrt(Math.max(0, 1 - x * x - y * y))]));

const rotate = (segments: Seg[], [rx, ry, rz]: Pt): Seg[] => {
  const [cx, sx] = [Math.cos(rx), Math.sin(rx)];
  const [cy, sy] = [Math.cos(ry), Math.sin(ry)];
  const [cz, sz] = [Math.cos(rz), Math.sin(rz)];
  return segments.map((segment) =>
    segment.map(([x, y, z]): Pt => {
      const x1 = x * cz - y * sz;
      const y1 = x * sz + y * cz;
      const y2 = y1 * cx - z * sx;
      const z2 = y1 * sx + z * cx;
      return [x1 * cy + z2 * sy, y2, -x1 * sy + z2 * cy];
    }),
  );
};

const stroke = (points: [number, number][], width: number, z: number, steps = 100): Seg[] =>
  [-width / 2, 0, width / 2].map((offset) => {
    const thread: Seg = [];
    for (let index = 0; index < points.length - 1; index += 1) {
      const [ax, ay] = points[index];
      const [bx, by] = points[index + 1];
      const length = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / length) * offset;
      const ny = ((bx - ax) / length) * offset;
      thread.push(...line([ax + nx, ay + ny, z], [bx + nx, by + ny, z], steps));
    }
    return thread;
  });

const cloudOutline = (): Seg[] => {
  const circles: [number, number, number][] = [
    [-0.55, -0.05, 0.32],
    [-0.02, 0.2, 0.52],
    [0.52, -0.01, 0.36],
  ];
  const bottom = -0.37;
  const left = -0.55;
  const right = 0.52;
  const covered = (x: number, y: number, skip: number) =>
    circles.some(([cx, cy, r], index) => index !== skip && Math.hypot(x - cx, y - cy) < r - 1e-4) || (x > left && x < right && y > bottom + 1e-4 && y < -0.05);
  const segments: Seg[] = [];
  circles.forEach(([cx, cy, r], index) => {
    const runs: Seg[] = [];
    let run: Seg = [];
    const steps = 720;
    for (let step = 0; step <= steps; step += 1) {
      const angle = (step / steps) * TAU;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (y >= bottom - 1e-4 && !covered(x, y, index)) run.push([x, y, 0]);
      else if (run.length) {
        runs.push(run);
        run = [];
      }
    }
    if (run.length) runs.push(run);
    if (runs.length > 1) {
      const first = runs[0][0];
      const last = runs[runs.length - 1][runs[runs.length - 1].length - 1];
      if (Math.hypot(first[0] - last[0], first[1] - last[1]) < 0.01) runs[0] = [...(runs.pop() as Seg), ...runs[0]];
    }
    segments.push(...runs);
  });
  segments.push(line([left, bottom, 0], [right, bottom, 0], 200));
  return segments;
};

const SHAPES: Record<DotShapeId, () => Seg[]> = {
  analytics() {
    const segments: Seg[] = [];
    const base = -0.7;
    const heights = [0.5, 0.78, 0.62, 1.02, 1.36];
    const width = 0.24;
    const depth = 0.24;
    const gap = 0.46;
    heights.forEach((height, index) => {
      const centre = (index - 2) * gap;
      const x0 = centre - width / 2;
      const x1 = centre + width / 2;
      const z0 = -depth / 2;
      const z1 = depth / 2;
      const top = base + height;
      const corners: Pt[] = [
        [x0, base, z0],
        [x1, base, z0],
        [x1, top, z0],
        [x0, top, z0],
        [x0, base, z1],
        [x1, base, z1],
        [x1, top, z1],
        [x0, top, z1],
      ];
      const edges = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
        [4, 5],
        [5, 6],
        [6, 7],
        [7, 4],
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7],
      ];
      edges.forEach(([a, b]) => segments.push(line(corners[a], corners[b], 120)));
      for (let step = 1; step <= 2; step += 1) {
        const x = x0 + (width * step) / 3;
        segments.push(line([x, base, z1], [x, top, z1], 140));
      }
    });
    segments.push(line([-1.2, base, 0.2], [1.2, base, 0.2], 300));
    const markers: Pt[] = heights.map((height, index) => [(index - 2) * gap, base + height + 0.24, 0.2]);
    for (let index = 0; index < markers.length - 1; index += 1) segments.push(line(markers[index], markers[index + 1], 140));
    markers.forEach(([x, y, z]) => segments.push(curve(70, (t) => [x + Math.cos(t * TAU) * 0.06, y + Math.sin(t * TAU) * 0.06, z])));
    return rotate(segments, [0.2, -0.36, 0]);
  },

  security() {
    const half = 0.78;
    const outline: Seg = [
      ...curve(180, (t) => {
        const x = -half + t * 2 * half;
        return [x, 0.78 + 0.14 * (1 - (x / half) ** 2), 0];
      }),
      ...curve(80, (t) => [half, 0.78 - t * 0.63, 0] as Pt),
      ...quadratic([half, 0.15], [0.72, -0.62], [0, -1]),
      ...quadratic([0, -1], [-0.72, -0.62], [-half, 0.15]),
      ...curve(80, (t) => [-half, 0.15 + t * 0.63, 0] as Pt),
    ];
    const check = stroke(
      [
        [-0.34, 0.02],
        [-0.08, -0.26],
        [0.4, 0.32],
      ],
      0.08,
      0.3,
    );
    return dome([...relief(outline, [1, 0.82], 0.22), ...check], 0.22);
  },

  speed() {
    const bolt = polygon(
      [
        [0.1, 1],
        [-0.5, -0.1],
        [-0.05, -0.1],
        [-0.25, -1],
        [0.5, 0.2],
        [0.05, 0.2],
        [0.35, 1],
      ],
      140,
    );
    return relief(bolt, [1, 0.68, 0.36], 0.32, [0, 0.05]);
  },

  cloud() {
    const outline = cloudOutline();
    const centre = [0, -0.02];
    const inner = outline.map((segment) => segment.map(([x, y]): Pt => [centre[0] + (x - centre[0]) * 0.8, centre[1] + (y - centre[1]) * 0.8, 0.08]));
    const arrow = [
      ...stroke(
        [
          [0, -0.2],
          [0, 0.14],
        ],
        0.06,
        0.26,
      ),
      ...stroke(
        [
          [-0.14, 0],
          [0, 0.15],
          [0.14, 0],
        ],
        0.06,
        0.26,
      ),
    ];
    return dome([...outline, ...inner, ...arrow], 0.3);
  },
};

const normalise = (segments: Seg[]): Seg[] => {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  segments.forEach((segment) =>
    segment.forEach((point) =>
      point.forEach((value, axis) => {
        min[axis] = Math.min(min[axis], value);
        max[axis] = Math.max(max[axis], value);
      }),
    ),
  );
  const centre = min.map((value, axis) => (value + max[axis]) / 2);
  let reach = 0;
  segments.forEach((segment) =>
    segment.forEach((point) => {
      reach = Math.max(reach, Math.hypot(point[0] - centre[0], point[1] - centre[1], point[2] - centre[2]));
    }),
  );
  return segments.map((segment) => segment.map((point): Pt => [(point[0] - centre[0]) / reach, (point[1] - centre[1]) / reach, (point[2] - centre[2]) / reach]));
};

const resample = (segments: Seg[], count: number): Float32Array => {
  const tables = segments.map((segment) => {
    const lengths = [0];
    for (let index = 1; index < segment.length; index += 1) {
      const [ax, ay, az] = segment[index - 1];
      const [bx, by, bz] = segment[index];
      lengths.push(lengths[index - 1] + Math.hypot(bx - ax, by - ay, bz - az));
    }
    return lengths;
  });
  const totals = tables.map((lengths) => lengths[lengths.length - 1]);
  const total = totals.reduce((sum, value) => sum + value, 0);
  const positions = new Float32Array(count * 3);
  let segmentIndex = 0;
  let offset = 0;
  for (let index = 0; index < count; index += 1) {
    let distance = ((index + 0.5) / count) * total;
    while (segmentIndex < segments.length - 1 && distance > offset + totals[segmentIndex]) {
      offset += totals[segmentIndex];
      segmentIndex += 1;
    }
    distance -= offset;
    const lengths = tables[segmentIndex];
    const segment = segments[segmentIndex];
    let low = 0;
    let high = lengths.length - 1;
    while (low < high - 1) {
      const middle = (low + high) >> 1;
      if (lengths[middle] < distance) low = middle;
      else high = middle;
    }
    const span = lengths[high] - lengths[low] || 1;
    const t = clamp01((distance - lengths[low]) / span);
    const a = segment[low];
    const b = segment[high];
    positions[index * 3] = a[0] + (b[0] - a[0]) * t;
    positions[index * 3 + 1] = a[1] + (b[1] - a[1]) * t;
    positions[index * 3 + 2] = a[2] + (b[2] - a[2]) * t;
  }
  return positions;
};

const createProjector = (distance = 3.4) => {
  let cy = 1;
  let sy = 0;
  let cp = 1;
  let sp = 0;
  return {
    setView(yaw: number, pitch: number) {
      cy = Math.cos(yaw);
      sy = Math.sin(yaw);
      cp = Math.cos(pitch);
      sp = Math.sin(pitch);
    },
    project(x: number, y: number, z: number, state: StageState, out: number[]) {
      const x1 = x * cy + z * sy;
      const z1 = -x * sy + z * cy;
      const y2 = y * cp - z1 * sp;
      const z2 = y * sp + z1 * cp;
      const f = distance / (distance - z2);
      out[0] = state.cx + x1 * f * state.scale;
      out[1] = state.cy - y2 * f * state.scale;
      out[2] = clamp01((z2 + 1) / 2);
      out[3] = f;
      return out;
    },
  };
};

const sizeUnit = (state: StageState) => Math.min(Math.max(state.scale / 260, 0.7), 1.2);

const createRepel = (count: number, radius = 96, strength = 26) => {
  const offsetX = new Float32Array(count);
  const offsetY = new Float32Array(count);
  const lift = new Float32Array(count);
  let ease = 0;
  let reach = radius;
  let push = strength;
  return {
    begin(dt: number, state: StageState) {
      ease = 1 - Math.exp(-dt / 140);
      reach = radius * sizeUnit(state);
      push = strength * sizeUnit(state);
    },
    apply(index: number, x: number, y: number, pointer: Pointer, out: number[]) {
      let goalX = 0;
      let goalY = 0;
      let goalLift = 0;
      if (pointer.active) {
        const dx = x - pointer.px;
        const dy = y - pointer.py;
        const distance = Math.hypot(dx, dy);
        if (distance < reach && distance > 0.01) {
          const falloff = (1 - distance / reach) ** 2;
          goalX = (dx / distance) * falloff * push;
          goalY = (dy / distance) * falloff * push;
          goalLift = falloff;
        }
      }
      offsetX[index] += (goalX - offsetX[index]) * ease;
      offsetY[index] += (goalY - offsetY[index]) * ease;
      lift[index] += (goalLift - lift[index]) * ease;
      out[0] = x + offsetX[index];
      out[1] = y + offsetY[index];
      out[2] = lift[index];
      return out;
    },
  };
};

const createTraits = (count: number, looseShare: number) => {
  const jitter = new Float32Array(count * 3);
  const size = new Float32Array(count);
  const phase = new Float32Array(count);
  for (let index = 0; index < count; index += 1) {
    const loose = Math.random() < looseShare ? 6 : 1;
    const u = Math.random() * 2 - 1;
    const angle = Math.random() * TAU;
    const radius = Math.cbrt(Math.random()) * loose;
    const ring = Math.sqrt(1 - u * u);
    jitter[index * 3] = ring * Math.cos(angle) * radius;
    jitter[index * 3 + 1] = ring * Math.sin(angle) * radius;
    jitter[index * 3 + 2] = u * radius;
    size[index] = 0.7 + Math.random() * 0.8;
    phase[index] = Math.random() * TAU;
  }
  return { jitter, size, phase };
};

const dotWobble = (time: number, phase: number) => Math.sin(time * 0.0011 + phase) * 0.006;

const gradientPosition = (state: StageState, x: number, y: number, time: number) => {
  const t = 0.5 + ((x - state.cx) * 0.8 + (y - state.cy) * 0.6) / (state.scale * 2.4) + Math.sin(time * 0.00025) * 0.06;
  return clamp01(t);
};

const rgba = ([r, g, b]: Rgb, alpha: number) => `rgba(${r}, ${g}, ${b}, ${alpha})`;

const fillDots = (context: CanvasRenderingContext2D, bucket: Bucket, style: string) => {
  context.fillStyle = style;
  context.beginPath();
  for (let item = 0; item < bucket.size; item += 1) {
    const x = bucket.data[item * 3];
    const y = bucket.data[item * 3 + 1];
    const radius = bucket.data[item * 3 + 2];
    context.moveTo(x + radius, y);
    context.arc(x, y, radius, 0, TAU);
  }
  context.fill();
  bucket.size = 0;
};

const createGradientBatch = (levels = 6) => {
  const buckets: Bucket[] = Array.from({ length: RAMP_STEPS * levels }, () => ({ data: [], size: 0 }));
  return {
    add(x: number, y: number, radius: number, alpha: number, t: number) {
      const step = Math.min(RAMP_STEPS - 1, Math.max(0, Math.round(t * (RAMP_STEPS - 1))));
      const level = Math.min(levels - 1, Math.max(0, Math.round(alpha * (levels - 1))));
      const bucket = buckets[step * levels + level];
      const offset = bucket.size * 3;
      bucket.data[offset] = x;
      bucket.data[offset + 1] = y;
      bucket.data[offset + 2] = radius;
      bucket.size += 1;
    },
    draw(context: CanvasRenderingContext2D, state: StageState) {
      buckets.forEach((bucket, index) => {
        if (!bucket.size) return;
        const alpha = ((index % levels) / (levels - 1)) * 0.92 + 0.08;
        fillDots(context, bucket, rgba(state.ramp[Math.floor(index / levels)], alpha));
      });
    },
  };
};

const strokeLines = (context: CanvasRenderingContext2D, lines: number[], style: string) => {
  if (!lines.length) return;
  context.strokeStyle = style;
  context.beginPath();
  for (let index = 0; index < lines.length; index += 4) {
    context.moveTo(lines[index], lines[index + 1]);
    context.lineTo(lines[index + 2], lines[index + 3]);
  }
  context.stroke();
  lines.length = 0;
};

const buildRamp = (stops: Rgb[], steps: number): Rgb[] => {
  const list = stops.length === 1 ? [stops[0], stops[0]] : stops;
  return Array.from({ length: steps }, (_, step) => {
    const position = (step / (steps - 1)) * (list.length - 1);
    const index = Math.min(list.length - 2, Math.floor(position));
    const mix = position - index;
    return list[index].map((value, channel) => Math.round(value + (list[index + 1][channel] - value) * mix)) as Rgb;
  });
};

const createEngine = (root: HTMLElement, canvas: HTMLCanvasElement, reduce: boolean) => {
  const small = window.matchMedia("(max-width: 640px)").matches;
  const speed = reduce ? 0.02 : 1;
  const built = new Map<DotShapeId, Seg[]>();
  const sampled = new Map<string, Float32Array>();

  const getShape = (id: DotShapeId, count: number) => {
    const key = `${id}:${count}`;
    let result = sampled.get(key);
    if (!result) {
      let segments = built.get(id);
      if (!segments) {
        segments = normalise(SHAPES[id]());
        built.set(id, segments);
      }
      result = resample(segments, count);
      sampled.set(key, result);
    }
    return result;
  };

  const preload = (ids: DotShapeId[], count: number) => {
    const useIdle = typeof window.requestIdleCallback === "function";
    const schedule = useIdle ? (callback: () => void) => window.requestIdleCallback(callback, { timeout: 300 }) : (callback: () => void) => window.setTimeout(callback, 20);
    let index = 0;
    let job = 0;
    const step = () => {
      getShape(ids[index], count);
      index += 1;
      if (index < ids.length) job = schedule(step);
    };
    job = schedule(step);
    return () => {
      if (useIdle) window.cancelIdleCallback(job);
      else window.clearTimeout(job);
    };
  };

  const probe = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const parseColor = (value: string): Rgb => {
    if (!probe) return [255, 255, 255];
    probe.clearRect(0, 0, 1, 1);
    probe.fillStyle = "#000";
    probe.fillStyle = value.trim() || "#000";
    probe.fillRect(0, 0, 1, 1);
    const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
    return [r, g, b];
  };

  const createStage = (draw: (dt: number, time: number) => void): Stage => {
    const context = canvas.getContext("2d") as CanvasRenderingContext2D;
    const state: StageState = {
      width: 0,
      height: 0,
      dpr: 1,
      cx: 0,
      cy: 0,
      scale: 1,
      yaw: 0,
      pitch: 0,
      ramp: [],
      pointer: { x: 0, y: 0, px: 0, py: 0, active: false },
    };
    const lean = { x: 0, y: 0 };

    const setColors = (colors: string[]) => {
      state.ramp = buildRamp(colors.map(parseColor), RAMP_STEPS);
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      state.dpr = Math.min(window.devicePixelRatio || 1, 2);
      state.width = rect.width;
      state.height = rect.height;
      canvas.width = Math.round(rect.width * state.dpr);
      canvas.height = Math.round(rect.height * state.dpr);
      state.cx = rect.width / 2;
      state.cy = rect.height / 2;
      state.scale = Math.min(rect.width, rect.height) * 0.36;
    };

    const onMove = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      state.pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      state.pointer.y = ((event.clientY - rect.top) / rect.height) * 2 - 1;
      state.pointer.px = event.clientX - rect.left;
      state.pointer.py = event.clientY - rect.top;
      state.pointer.active = true;
    };
    const onLeave = () => {
      state.pointer.active = false;
    };
    root.addEventListener("pointermove", onMove, { passive: true });
    root.addEventListener("pointerleave", onLeave);

    let frame = 0;
    let last: number | null = null;
    let time = 0;
    let visible = false;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      const dt = last === null ? 16 : Math.min(now - last, 64);
      last = now;
      time += dt;
      const ease = 1 - Math.exp(-dt / 420);
      lean.x += ((state.pointer.active && !reduce ? state.pointer.x * 0.55 : 0) - lean.x) * ease;
      lean.y += ((state.pointer.active && !reduce ? state.pointer.y * 0.32 : 0) - lean.y) * ease;
      const sway = reduce ? 0 : 1;
      state.yaw = Math.sin(time * 0.00031) * 0.25 * sway + lean.x;
      state.pitch = -0.1 + Math.sin(time * 0.00023) * 0.1 * sway + lean.y;
      context.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
      context.clearRect(0, 0, state.width, state.height);
      draw(dt, time);
    };

    const syncPlayback = () => {
      cancelAnimationFrame(frame);
      last = null;
      if (visible && !document.hidden) frame = requestAnimationFrame(tick);
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas);
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    });
    visibility.observe(canvas);
    document.addEventListener("visibilitychange", syncPlayback);
    resize();

    return {
      context,
      state,
      get time() {
        return time;
      },
      setColors,
      dispose() {
        cancelAnimationFrame(frame);
        document.removeEventListener("visibilitychange", syncPlayback);
        resizeObserver.disconnect();
        visibility.disconnect();
        root.removeEventListener("pointermove", onMove);
        root.removeEventListener("pointerleave", onLeave);
      },
    };
  };

  const createSwarm = ({ stage, current }: Shared): DotStyle => {
    const count = small ? 1100 : 1700;
    const traits = createTraits(count, 0.06);
    const projector = createProjector();
    const paint = createGradientBatch();
    const repel = createRepel(count);
    const spread = 0.022;
    const duration = 1250 * speed;
    const stagger = 900 * speed;
    const from = new Float32Array(count * 3);
    const control = new Float32Array(count * 3);
    const to = new Float32Array(count * 3);
    const position = new Float32Array(count * 3);
    const wander = new Float32Array(count * 3);
    for (let index = 0; index < count * 3; index += 1) {
      wander[index] = (Math.random() * 2 - 1) * 0.6;
      from[index] = (Math.random() * 2 - 1) * 1.8;
    }

    let shape = getShape(current(), count);
    let start = -1;
    let morphing = true;
    let drawn = false;
    let pending: DotShapeId | null = null;

    const aim = () => {
      for (let index = 0; index < count * 3; index += 1) {
        to[index] = shape[index] + traits.jitter[index] * spread;
        control[index] = (from[index] + to[index]) / 2 + wander[index];
      }
    };
    aim();

    const point = [0, 0, 0, 1];
    const pushed = [0, 0, 0];
    return {
      count,
      select(id) {
        pending = id;
      },
      frame(dt, time) {
        const { state, context } = stage;
        if (pending) {
          if (drawn) from.set(position);
          shape = getShape(pending, count);
          pending = null;
          aim();
          start = time;
          morphing = true;
        }
        if (start < 0) start = time;
        projector.setView(state.yaw, state.pitch);
        repel.begin(dt, state);
        const elapsed = time - start;
        const unit = sizeUnit(state);
        for (let index = 0; index < count; index += 1) {
          const k = index * 3;
          if (morphing) {
            const local = easeInOut(clamp01((elapsed - (index / count) * stagger) / duration));
            const a = (1 - local) * (1 - local);
            const b = 2 * (1 - local) * local;
            const c = local * local;
            position[k] = a * from[k] + b * control[k] + c * to[k];
            position[k + 1] = a * from[k + 1] + b * control[k + 1] + c * to[k + 1];
            position[k + 2] = a * from[k + 2] + b * control[k + 2] + c * to[k + 2];
          }
          const wobble = dotWobble(time, traits.phase[index]);
          projector.project(position[k] + wobble, position[k + 1] - wobble, position[k + 2], state, point);
          repel.apply(index, point[0], point[1], state.pointer, pushed);
          const radius = Math.max(0.5, 1.1 * traits.size[index] * point[3] * unit * (1 + pushed[2] * 0.6));
          const alpha = Math.min(1, 0.16 + 0.84 * point[2] ** 1.4 + pushed[2] * 0.3);
          paint.add(pushed[0], pushed[1], radius, alpha, gradientPosition(state, pushed[0], pushed[1], time));
        }
        drawn = true;
        if (morphing && elapsed > duration + stagger) morphing = false;
        paint.draw(context, state);
      },
      dispose() {},
    };
  };

  const createFountain = ({ stage, current }: Shared): DotStyle => {
    const count = small ? 900 : 1400;
    const traits = createTraits(count, 0.03);
    const projector = createProjector();
    const paint = createGradientBatch();
    const repel = createRepel(count);
    const spread = 0.02;
    const drain = 760 * speed;
    const fall = 460 * speed;
    const rise = 980 * speed;
    const jetRadius = 1.2;
    const jetAlpha = 0.9;

    const rest = new Float32Array(count * 3);
    const waitRest = new Float32Array(count * 3);
    const waitScreen = new Float32Array(count * 4);
    const waitIsScreen = new Uint8Array(count);
    const delay = new Float32Array(count);
    const spray = new Float32Array(count * 2);
    const screen = new Float32Array(count * 4);
    const order = new Uint32Array(count);
    const distance = new Float32Array(count);
    for (let index = 0; index < count * 2; index += 1) spray[index] = Math.random() * 2 - 1;

    let pending: DotShapeId | null = null;
    let start: number | null = null;
    let elapsed = 0;
    let mouthX = 0;
    let mouthY = 0;
    const pour = (id: DotShapeId) => {
      const fromMouth = start === null;
      const canvasRect = stage.context.canvas.getBoundingClientRect();
      mouthX = canvasRect.width / 2;
      mouthY = canvasRect.height * 0.9;
      const shape = getShape(id, count);

      for (let dot = 0; dot < count; dot += 1) order[dot] = dot;
      if (!fromMouth) {
        waitScreen.set(screen);
        for (let dot = 0; dot < count; dot += 1) distance[dot] = Math.hypot(screen[dot * 4] - mouthX, screen[dot * 4 + 1] - mouthY);
        order.sort((a, b) => distance[a] - distance[b]);
      }

      for (let rank = 0; rank < count; rank += 1) {
        const dot = order[rank];
        const local = elapsed - delay[dot];
        if (fromMouth) {
          waitIsScreen[dot] = 1;
          waitScreen[dot * 4] = mouthX + spray[dot * 2] * 6;
          waitScreen[dot * 4 + 1] = mouthY;
          waitScreen[dot * 4 + 2] = jetRadius;
          waitScreen[dot * 4 + 3] = jetAlpha;
        } else if (local >= fall + rise) {
          waitIsScreen[dot] = 0;
          for (let axis = 0; axis < 3; axis += 1) waitRest[dot * 3 + axis] = rest[dot * 3 + axis];
        } else if (local > 0) {
          waitIsScreen[dot] = 1;
        }
        for (let axis = 0; axis < 3; axis += 1) rest[dot * 3 + axis] = shape[rank * 3 + axis] + traits.jitter[rank * 3 + axis] * spread;
        delay[dot] = (rank / count) * drain - (fromMouth ? fall : 0);
      }
      start = stage.time;
    };

    const point = [0, 0, 0, 1];
    const pushed = [0, 0, 0];
    return {
      count,
      select(id) {
        pending = id;
      },
      frame(dt, time) {
        const { state, context } = stage;
        if (start === null || pending) {
          pour(pending ?? current());
          pending = null;
        }
        projector.setView(state.yaw, state.pitch);
        repel.begin(dt, state);
        elapsed = time - (start as number);
        const unit = sizeUnit(state);
        for (let dot = 0; dot < count; dot += 1) {
          const local = elapsed - delay[dot];
          const k = dot * 3;
          const p = dot * 4;
          let x: number;
          let y: number;
          let radius: number;
          let alpha: number;
          if (local < fall && waitIsScreen[dot]) {
            x = waitScreen[p];
            y = waitScreen[p + 1];
            radius = waitScreen[p + 2];
            alpha = waitScreen[p + 3];
          } else {
            const pose = local < fall ? waitRest : rest;
            const wobble = dotWobble(time, traits.phase[dot]);
            projector.project(pose[k] + wobble, pose[k + 1] - wobble, pose[k + 2], state, point);
            x = point[0];
            y = point[1];
            radius = 1.1 * traits.size[dot] * point[3] * unit;
            alpha = 0.16 + 0.84 * point[2] ** 1.4;
          }
          const jetX = mouthX + spray[dot * 2] * 6;
          if (local > 0 && local < fall) {
            const e = easeIn(local / fall);
            x += (jetX - x) * e * e;
            y = (1 - e) ** 2 * y + 2 * (1 - e) * e * (mouthY - 40) + e * e * mouthY;
            radius += (jetRadius - radius) * e;
            alpha += (jetAlpha - alpha) * e;
          } else if (local >= fall && local < fall + rise) {
            const e = easeOut((local - fall) / rise);
            const controlX = mouthX + spray[dot * 2] * 34;
            const controlY = y - 30 + spray[dot * 2 + 1] * 20;
            x = (1 - e) ** 2 * jetX + 2 * (1 - e) * e * controlX + e * e * x;
            y = (1 - e) ** 2 * mouthY + 2 * (1 - e) * e * controlY + e * e * y;
            const settle = clamp01((e - 0.7) / 0.3);
            radius = jetRadius + (radius - jetRadius) * settle;
            alpha = jetAlpha + (alpha - jetAlpha) * settle;
          }
          screen[p] = x;
          screen[p + 1] = y;
          screen[p + 2] = radius;
          screen[p + 3] = alpha;
          repel.apply(dot, x, y, state.pointer, pushed);
          radius = Math.max(0.5, radius * (1 + pushed[2] * 0.6));
          alpha = Math.min(1, alpha + pushed[2] * 0.3);
          paint.add(pushed[0], pushed[1], radius, alpha, gradientPosition(state, pushed[0], pushed[1], time));
        }
        paint.draw(context, state);
      },
      dispose() {},
    };
  };

  const createTurn = ({ stage, current }: Shared): DotStyle => {
    const count = small ? 1100 : 1700;
    const traits = createTraits(count, 0.04);
    const projector = createProjector();
    const paint = createGradientBatch();
    const repel = createRepel(count);
    const spread = 0.018;
    const duration = 1300 * speed;
    const before = new Float32Array(count * 3);
    const after = new Float32Array(count * 3);
    const offset = new Float32Array(count);
    const previous = new Float32Array(count * 2);
    const streaks: number[][] = Array.from({ length: RAMP_STEPS }, () => []);
    for (let index = 0; index < count; index += 1) offset[index] = (Math.random() * 2 - 1) * 0.08;

    let targetId: DotShapeId | null = null;
    let pending: DotShapeId | null = current();
    let queued: DotShapeId | null = null;
    let turnStart = 0;
    let hasPrevious = false;

    const place = (target: Float32Array, source: Float32Array) => {
      for (let index = 0; index < count * 3; index += 1) target[index] = source[index] + traits.jitter[index] * spread;
    };
    place(before, getShape(pending, count));

    const turnTo = (id: DotShapeId, time: number) => {
      if (targetId) {
        queued = id === targetId ? null : id;
        return;
      }
      targetId = id;
      place(after, getShape(id, count));
      turnStart = time;
    };

    const point = [0, 0, 0, 1];
    const pushed = [0, 0, 0];
    return {
      count,
      select(id) {
        pending = id;
      },
      frame(dt, time) {
        const { state, context } = stage;
        if (pending) {
          turnTo(pending, time);
          pending = null;
        }
        repel.begin(dt, state);
        const e = targetId ? easeInOut(clamp01((time - turnStart) / duration)) : 0;
        projector.setView(state.yaw + Math.PI * e, state.pitch);
        const streakLength = 2.4 * Math.sin(Math.PI * e);
        const unit = sizeUnit(state);
        for (let index = 0; index < count; index += 1) {
          const k = index * 3;
          const wobble = dotWobble(time, traits.phase[index]);
          let x = before[k] + wobble;
          let y = before[k + 1];
          let z = before[k + 2];
          if (targetId) {
            const s = clamp01((e - 0.32 - offset[index]) / 0.3);
            const blend = s * s * (3 - 2 * s);
            x += (-(after[k] + wobble) - x) * blend;
            y += (after[k + 1] - y) * blend;
            z += (-after[k + 2] - z) * blend;
          }
          projector.project(x, y - wobble, z, state, point);
          repel.apply(index, point[0], point[1], state.pointer, pushed);
          const sx = pushed[0];
          const sy = pushed[1];
          const radius = Math.max(0.5, 1.1 * traits.size[index] * point[3] * unit * (1 + pushed[2] * 0.6));
          const alpha = Math.min(1, 0.16 + 0.84 * point[2] ** 1.4 + pushed[2] * 0.3);
          const dx = sx - previous[index * 2];
          const dy = sy - previous[index * 2 + 1];
          previous[index * 2] = sx;
          previous[index * 2 + 1] = sy;
          const t = gradientPosition(state, sx, sy, time);
          paint.add(sx, sy, radius, alpha, t);
          if (hasPrevious && targetId) {
            const travel = Math.hypot(dx, dy);
            if (travel > 2) {
              const trail = streakLength * (1 - 2 / travel);
              streaks[Math.round(t * (RAMP_STEPS - 1))].push(sx - dx * trail, sy - dy * trail, sx, sy);
            }
          }
        }
        hasPrevious = true;

        context.lineCap = "butt";
        context.lineWidth = 2 * unit;
        streaks.forEach((lines, step) => strokeLines(context, lines, rgba(state.ramp[step], 0.8)));
        paint.draw(context, state);

        if (targetId && e >= 1) {
          before.set(after);
          targetId = null;
          if (queued) {
            const id: DotShapeId = queued;
            queued = null;
            turnTo(id, time);
          }
        }
      },
      dispose() {},
    };
  };

  const STYLES: Record<DotShapeStyle, (shared: Shared) => DotStyle> = { swarm: createSwarm, fountain: createFountain, turn: createTurn };
  const ids = Object.keys(SHAPES) as DotShapeId[];

  let active: DotShapeId = "security";
  let style: DotStyle | null = null;
  let styleName: DotShapeStyle | "" = "";
  let fading: DotStyle | null = null;
  let fadeStart = 0;
  let cancelPreload: (() => void) | undefined;

  const stage: Stage = createStage((dt, time) => {
    const { context } = stage;
    const t = fading ? easeInOut(clamp01((time - fadeStart) / (FADE * speed + 1))) : 1;
    if (fading) {
      context.globalAlpha = 1 - t;
      fading.frame(dt, time);
      if (t >= 1) {
        fading.dispose();
        fading = null;
      }
    }
    context.globalAlpha = t;
    style?.frame(dt, time);
    context.globalAlpha = 1;
  });
  const shared: Shared = { stage, current: () => active };

  const applyStyle = (name: DotShapeStyle) => {
    styleName = name;
    fading?.dispose();
    fading = style;
    style = STYLES[name](shared);
    fadeStart = stage.time;
    cancelPreload?.();
    cancelPreload = preload(ids, style.count);
  };

  return {
    sync(id: DotShapeId, name: DotShapeStyle, colors: string[]) {
      stage.setColors(colors);
      const changed = id !== active;
      if (changed) active = id;
      if (name !== styleName) applyStyle(name);
      else if (changed) style?.select(active);
    },
    dispose() {
      cancelPreload?.();
      style?.dispose();
      fading?.dispose();
      stage.dispose();
    },
  };
};

const DotShapeMorph = ({ shape, morphStyle = "turn", colors = DEFAULT_COLORS, ariaLabel, className = "" }: DotShapeMorphProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<ReturnType<typeof createEngine> | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas || !canvas.getContext("2d")) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const engine = createEngine(root, canvas, reduce);
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const colorKey = colors.join(",");
  useEffect(() => {
    engineRef.current?.sync(shape, morphStyle, colorKey.split(","));
  }, [shape, morphStyle, colorKey]);

  return (
    <div ref={rootRef} role="img" aria-label={ariaLabel} className={`relative aspect-[4/3] w-full overflow-hidden ${className}`}>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 block h-full w-full" />
    </div>
  );
};

export default DotShapeMorph;
