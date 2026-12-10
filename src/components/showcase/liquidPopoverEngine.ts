type Point = { x: number; y: number };
type SpringSpec = Record<string, { value?: number; k: number; c: number; dist: number; speed: number }>;
type Rect = { left: number; top: number; width: number; height: number; right: number; bottom: number };
type Body = Rect & { cx: number; cy: number; hw: number; hh: number; r: number };
type Geometry = {
  placement: "top" | "bottom";
  neckK: number;
  trigger: Body;
  panel: Body;
  box: { left: number; top: number; width: number; height: number };
};
type LiquidRoot = HTMLElement & { liquid?: unknown };

const SUB_DT = 1 / 120;
const MAX_FRAME_DT = 1 / 30;
const WALK_STEP = 4;
const MAX_WALK_STEPS = 900;
const PATH_POINTS = 96;
const BLOB_PADDING = 44;
const VIEWPORT_PADDING = 20;

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const clampRange = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));
const format = (value: number) => Number(value.toFixed(2));

const sdRoundRect = (px: number, py: number, cx: number, cy: number, hw: number, hh: number, r: number) => {
  const w = Math.max(0.01, hw);
  const h = Math.max(0.01, hh);
  const safeR = clamp(r, 0, Math.min(w, h));
  const qx = Math.abs(px - cx) - w + safeR;
  const qy = Math.abs(py - cy) - h + safeR;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - safeR;
};

const smin = (a: number, b: number, k: number) => {
  if (k <= 0) return Math.min(a, b);
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * h * k) / 6;
};

const traceOutline = (field: (x: number, y: number) => number, seedX: number, seedY: number, maxRay: number) => {
  let inside = 0;
  let outside = -1;
  for (let i = 1; i <= 48; i += 1) {
    const distance = (i / 48) * maxRay;
    if (field(seedX + distance, seedY) >= 0) {
      outside = distance;
      break;
    }
    inside = distance;
  }
  if (outside < 0) outside = maxRay;
  for (let i = 0; i < 12; i += 1) {
    const mid = (inside + outside) / 2;
    if (field(seedX + mid, seedY) < 0) inside = mid;
    else outside = mid;
  }

  const startX = seedX + (inside + outside) / 2;
  const startY = seedY;
  const closeDistance = WALK_STEP * WALK_STEP * 1.44;
  const points: Point[] = [];
  let x = startX;
  let y = startY;

  for (let i = 0; i < MAX_WALK_STEPS; i += 1) {
    let gx = field(x + 0.5, y) - field(x - 0.5, y);
    let gy = field(x, y + 0.5) - field(x, y - 0.5);
    const length = Math.hypot(gx, gy) || 1;
    x += (-gy / length) * WALK_STEP;
    y += (gx / length) * WALK_STEP;

    for (let j = 0; j < 2; j += 1) {
      const distance = field(x, y);
      if (Math.abs(distance) < 0.05) break;
      gx = field(x + 0.5, y) - field(x - 0.5, y);
      gy = field(x, y + 0.5) - field(x, y - 0.5);
      const squared = gx * gx + gy * gy;
      if (squared < 1e-9) break;
      x -= (distance * gx) / squared;
      y -= (distance * gy) / squared;
    }

    points.push({ x, y });

    if (i > 4) {
      const dx = x - startX;
      const dy = y - startY;
      if (dx * dx + dy * dy < closeDistance) break;
    }
  }

  const count = points.length;
  if (count < 5) return points;

  const smoothed = points.map((point, index) => {
    const previous = points[(index - 1 + count) % count];
    const next = points[(index + 1) % count];
    return {
      x: point.x * 0.5 + (previous.x + next.x) * 0.25,
      y: point.y * 0.5 + (previous.y + next.y) * 0.25,
    };
  });
  const stride = Math.max(1, Math.round(count / PATH_POINTS));
  if (stride === 1) return smoothed;

  const decimated: Point[] = [];
  for (let i = 0; i < count; i += stride) decimated.push(smoothed[i]);
  return decimated;
};

const buildPath = (points: Point[], dx: number, dy: number) => {
  const length = points.length;
  if (!length) return "";
  let path = `M ${format(points[0].x + dx)} ${format(points[0].y + dy)}`;

  for (let index = 0; index < length; index += 1) {
    const previous = points[(index - 1 + length) % length];
    const current = points[index];
    const next = points[(index + 1) % length];
    const afterNext = points[(index + 2) % length];
    const cp1x = current.x + (next.x - previous.x) / 6;
    const cp1y = current.y + (next.y - previous.y) / 6;
    const cp2x = next.x - (afterNext.x - current.x) / 6;
    const cp2y = next.y - (afterNext.y - current.y) / 6;

    path += ` C ${format(cp1x + dx)} ${format(cp1y + dy)} ${format(cp2x + dx)} ${format(cp2y + dy)} ${format(next.x + dx)} ${format(next.y + dy)}`;
  }

  return `${path} Z`;
};

const createSprings = (spec: SpringSpec) => {
  const keys = Object.keys(spec);
  const value: Record<string, number> = {};
  const velocity: Record<string, number> = {};
  const target: Record<string, number> = {};
  keys.forEach((key) => {
    value[key] = spec[key].value ?? 0;
    target[key] = value[key];
    velocity[key] = 0;
  });

  return {
    value,
    set(next: Record<string, number>) {
      for (const key in next) {
        if (key in target) target[key] = next[key];
      }
    },
    snap() {
      keys.forEach((key) => {
        value[key] = target[key];
        velocity[key] = 0;
      });
    },
    step(h: number) {
      keys.forEach((key) => {
        const { k, c } = spec[key];
        velocity[key] += (k * (target[key] - value[key]) - c * velocity[key]) * h;
        value[key] += velocity[key] * h;
      });
    },
    atRest() {
      return keys.every((key) => {
        const { dist, speed } = spec[key];
        return Math.abs(target[key] - value[key]) < dist && Math.abs(velocity[key]) < speed;
      });
    },
  };
};

const rectSpring = (k: number, c: number) => ({ k, c, dist: 0.1, speed: 1 });
const unitSpring = (k: number, c: number) => ({ k, c, dist: 0.002, speed: 0.02 });

const SPRINGS: SpringSpec = {
  cx: rectSpring(400, 28),
  cy: rectSpring(400, 28),
  hw: rectSpring(240, 22),
  hh: rectSpring(400, 28),
  r: rectSpring(400, 28),
  shape: unitSpring(160, 25),
};

const morphRadius = (progress: number, radius: number, hw: number, hh: number) => {
  const maxR = Math.max(0, Math.min(hw, hh));
  const baseR = clamp(radius, 0, maxR);
  const resolve = clamp((progress - 0.3) / 0.55);
  const ease = resolve * resolve * (3 - 2 * resolve);
  const extra = Math.sin(Math.PI * clamp(progress)) * (1 - ease);
  return baseR + (maxR - baseR) * extra;
};

const offsetWithin = (element: HTMLElement, ancestor: HTMLElement) => {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = element;
  while (node && node !== ancestor) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return { x, y };
};

const mountLiquidPopover = (root: LiquidRoot, onSelect?: (label: string) => void) => {
  if (root.liquid) return () => {};
  const trigger = root.querySelector<HTMLElement>("[data-liquid-trigger]");
  const panel = root.querySelector<HTMLElement>("[data-liquid-panel]");
  const blob = root.querySelector<SVGSVGElement>("[data-liquid-blob]");
  const blobPath = blob?.querySelector("path");
  if (!trigger || !panel || !blob || !blobPath) return () => {};

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const kind = root.dataset.liquidKind || "menu";
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  const listeners = new AbortController();
  const on = (target: EventTarget, type: string, handler: (event: never) => void, options: AddEventListenerOptions = {}) =>
    target.addEventListener(type, handler as EventListener, { ...options, signal: listeners.signal });

  const managesLabel = trigger.hasAttribute("data-open-label") || trigger.hasAttribute("data-close-label");
  const openLabel = trigger.dataset.openLabel || trigger.getAttribute("aria-label") || "";
  const closeLabel = trigger.dataset.closeLabel || openLabel;

  const springs = createSprings(SPRINGS);
  let geometry: Geometry | null = null;
  let frame = 0;
  let resizeFrame = 0;
  let lastTime = 0;
  let hovered: HTMLElement | null = null;
  let hoverCanSlide = false;
  let hoverTimer = 0;
  let labelTimer = 0;

  const isOpen = () => root.classList.contains("is-open");
  const isClosing = () => root.classList.contains("is-closing");
  const isVisible = () => root.getClientRects().length > 0;

  const measurePanel = () => {
    if (!panel.hidden) return { width: panel.offsetWidth, height: panel.offsetHeight };
    panel.classList.add("is-measuring");
    panel.hidden = false;
    const size = { width: panel.offsetWidth, height: panel.offsetHeight };
    panel.hidden = true;
    panel.classList.remove("is-measuring");
    return size;
  };

  const readRadius = (element: HTMLElement, width: number, height: number) => {
    const raw = getComputedStyle(element).borderTopLeftRadius.split(" ")[0];
    const parsed = Number.parseFloat(raw);
    let radius = 0;
    if (Number.isFinite(parsed)) {
      radius = raw.trim().endsWith("%") ? (parsed / 100) * Math.min(width, height) : parsed;
    }
    return clamp(radius, 0, Math.min(width, height) / 2);
  };

  const measure = () => {
    const placement = root.dataset.placement === "bottom" ? "bottom" : "top";
    const align = ["start", "end"].includes(root.dataset.align || "") ? root.dataset.align : "center";
    const gap = 12;

    const rootBounds = root.getBoundingClientRect();
    const triggerBounds = trigger.getBoundingClientRect();
    const width = trigger.offsetWidth || triggerBounds.width;
    const height = trigger.offsetHeight || triggerBounds.height;
    const left = triggerBounds.left + triggerBounds.width / 2 - rootBounds.left - width / 2;
    const top = triggerBounds.top + triggerBounds.height / 2 - rootBounds.top - height / 2;
    const t: Rect = { left, top, width, height, right: left + width, bottom: top + height };

    panel.style.setProperty("--trigger-match", `${width}px`);
    const size = measurePanel();
    let panelLeft = t.left + (width - size.width) / 2;
    if (align === "start") panelLeft = t.left;
    if (align === "end") panelLeft = t.right - size.width;
    let panelTop = placement === "bottom" ? t.bottom + gap : t.top - gap - size.height;

    panelLeft = clampRange(panelLeft, VIEWPORT_PADDING - rootBounds.left, window.innerWidth - VIEWPORT_PADDING - rootBounds.left - size.width);
    panelTop = clampRange(panelTop, VIEWPORT_PADDING - rootBounds.top, window.innerHeight - VIEWPORT_PADDING - rootBounds.top - size.height);

    const p: Rect = {
      left: panelLeft,
      top: panelTop,
      width: size.width,
      height: size.height,
      right: panelLeft + size.width,
      bottom: panelTop + size.height,
    };

    const boxLeft = Math.min(t.left, p.left) - BLOB_PADDING;
    const boxTop = Math.min(t.top, p.top) - BLOB_PADDING;
    const boxRight = Math.max(t.right, p.right) + BLOB_PADDING;
    const boxBottom = Math.max(t.bottom, p.bottom) + BLOB_PADDING;

    geometry = {
      placement,
      neckK: Math.max(8, Math.min(width, height) * 0.8),
      trigger: { ...t, cx: t.left + width / 2, cy: t.top + height / 2, hw: width / 2, hh: height / 2, r: readRadius(trigger, width, height) },
      panel: { ...p, cx: p.left + p.width / 2, cy: p.top + p.height / 2, hw: p.width / 2, hh: p.height / 2, r: readRadius(panel, p.width, p.height) },
      box: { left: boxLeft, top: boxTop, width: Math.ceil(boxRight - boxLeft), height: Math.ceil(boxBottom - boxTop) },
    };

    blob.setAttribute("viewBox", `0 0 ${geometry.box.width} ${geometry.box.height}`);
    blob.style.left = `${boxLeft}px`;
    blob.style.top = `${boxTop}px`;
    blob.style.width = `${geometry.box.width}px`;
    blob.style.height = `${geometry.box.height}px`;
    panel.style.left = `${p.left}px`;
    panel.style.top = `${p.top}px`;
  };

  const setTarget = (open: boolean) => {
    if (!geometry) return;
    const { cx, cy, hw, hh, r } = open ? geometry.panel : geometry.trigger;
    springs.set({ cx, cy, hw, hh, r, shape: open ? 1 : 0 });
  };

  const render = () => {
    if (!geometry) return;
    const s = springs.value;
    const t = geometry.trigger;
    const p = clamp(s.shape);
    const neck = geometry.neckK * 4 * p * (1 - p);
    const radius = morphRadius(p, s.r, s.hw, s.hh);
    const field = (x: number, y: number) =>
      smin(sdRoundRect(x, y, t.cx, t.cy, t.hw, t.hh, t.r), sdRoundRect(x, y, s.cx, s.cy, s.hw, s.hh, radius), neck);
    const { box, panel: bounds } = geometry;
    const points = traceOutline(field, s.cx, s.cy, Math.hypot(box.width, box.height) + WALK_STEP);
    blobPath.setAttribute("d", buildPath(points, -box.left, -box.top));
    panel.style.clipPath = `path("${buildPath(points, -bounds.left, -bounds.top)}")`;
  };

  const setPanelHidden = (hidden: boolean) => {
    panel.hidden = hidden;
    panel.inert = hidden;
  };

  const finishClose = () => {
    root.classList.remove("is-closing");
    delete root.dataset.content;
    setPanelHidden(true);
  };

  const tick = (now: number) => {
    frame = 0;
    const dt = Math.min((now - lastTime) / 1000, MAX_FRAME_DT) || SUB_DT;
    lastTime = now;
    const steps = Math.max(1, Math.ceil(dt / SUB_DT));
    const h = dt / steps;

    for (let i = 0; i < steps; i += 1) springs.step(h);

    if (springs.atRest()) {
      springs.snap();
      render();
      if (!isOpen() && isClosing()) finishClose();
      return;
    }

    render();
    frame = window.requestAnimationFrame(tick);
  };

  const kick = () => {
    if (reduceMotion.matches) {
      window.cancelAnimationFrame(frame);
      frame = 0;
      springs.snap();
      render();
      if (isClosing()) finishClose();
      return;
    }
    if (frame) return;
    lastTime = performance.now();
    frame = window.requestAnimationFrame(tick);
  };

  const setTriggerOpen = (open: boolean) => {
    if (kind !== "tooltip") trigger.setAttribute("aria-expanded", open ? "true" : "false");
    if (managesLabel) trigger.setAttribute("aria-label", open ? closeLabel : openLabel);
  };

  const reveal = (state: "in" | "out") => {
    if (state === "in" && geometry) {
      const children = [...panel.children] as HTMLElement[];
      const opensBelow = geometry.placement === "bottom";
      children.forEach((child, index) => {
        const farRank = opensBelow ? children.length - index : index + 1;
        const nearRank = opensBelow ? index + 1 : children.length - index;
        child.style.setProperty("--in-delay", `${8 + Math.min(farRank, 8) * 12}ms`);
        child.style.setProperty("--out-delay", `${Math.min(nearRank, 8) * 16}ms`);
      });
    }
    root.dataset.content = state;
  };

  const navTargets = () =>
    [...panel.querySelectorAll<HTMLButtonElement>("[data-liquid-item]")].filter((item) => !item.hidden && !item.disabled && item.getClientRects().length);

  const focusInside = (which: string | null) => {
    if (!which) return;
    const items = navTargets();
    let item: HTMLElement | undefined;
    if (which === "initial") {
      item = items.find((option) => option.getAttribute("aria-selected") === "true") || items[0];
    } else {
      item = which === "last" ? items[items.length - 1] : items[0];
    }
    item?.focus({ preventScroll: true });
  };

  const moveFocus = (direction: number) => {
    const items = navTargets();
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    if (index < 0) return focusInside(direction > 0 ? "first" : "last");
    items[(index + direction + items.length) % items.length].focus({ preventScroll: true });
  };

  const placeHover = (item: HTMLElement) => {
    hovered = item;
    const { x, y } = offsetWithin(item, panel);
    panel.style.setProperty("--hover-x", `${x}px`);
    panel.style.setProperty("--hover-y", `${y}px`);
    panel.style.setProperty("--hover-w", `${item.offsetWidth}px`);
    panel.style.setProperty("--hover-h", `${item.offsetHeight}px`);
    panel.style.setProperty("--hover-r", getComputedStyle(item).borderTopLeftRadius);
  };

  const snapHover = (item: HTMLElement) => {
    panel.classList.add("is-hover-instant");
    placeHover(item);
    void panel.offsetHeight;
    panel.classList.remove("is-hover-instant");
  };

  const activateHover = (item: HTMLElement) => {
    if (item === hovered) return;
    if (hoverCanSlide) {
      placeHover(item);
    } else {
      panel.classList.remove("is-hover-visible");
      snapHover(item);
    }
    panel.classList.add("is-hover-visible");
    hoverCanSlide = true;
  };

  const resetHover = () => {
    hoverCanSlide = false;
    hovered = null;
    panel.classList.remove("is-hover-instant", "is-hover-visible");
  };

  const open = ({ focus = null }: { focus?: string | null } = {}) => {
    window.clearTimeout(hoverTimer);
    if (isOpen()) {
      focusInside(focus);
      return;
    }

    root.classList.remove("is-closing");
    measure();

    if (!frame) {
      setTarget(false);
      springs.snap();
      render();
    }

    setPanelHidden(false);
    root.classList.add("is-open");
    setTriggerOpen(true);

    setTarget(true);
    reveal("in");
    kick();
    focusInside(focus);
  };

  const close = ({ restoreFocus = false, instant = false } = {}) => {
    window.clearTimeout(hoverTimer);
    if (!isOpen() && !(instant && isClosing())) return;
    resetHover();
    root.classList.remove("is-open");
    root.classList.add("is-closing");
    setTriggerOpen(false);
    if (restoreFocus) trigger.focus({ preventScroll: true });
    panel.inert = true;
    reveal("out");
    setTarget(false);

    if (instant) {
      window.cancelAnimationFrame(frame);
      frame = 0;
      springs.snap();
      render();
      finishClose();
    } else {
      kick();
    }
  };

  const refresh = (animate = false) => {
    if (!isVisible()) return;
    measure();
    setTarget(isOpen());
    if (animate && (isOpen() || isClosing())) kick();
    else if (!frame) {
      springs.snap();
      render();
    }
    if (hovered?.isConnected) snapHover(hovered);
  };

  const destroy = () => {
    listeners.abort();
    window.cancelAnimationFrame(frame);
    window.cancelAnimationFrame(resizeFrame);
    window.clearTimeout(hoverTimer);
    window.clearTimeout(labelTimer);
    resetHover();
    root.classList.remove("is-open");
    setTriggerOpen(false);
    finishClose();
    blobPath.removeAttribute("d");
    delete root.liquid;
  };

  if (kind === "tooltip") {
    const schedule = (action: () => void, delay: number) => {
      window.clearTimeout(hoverTimer);
      hoverTimer = window.setTimeout(action, delay);
    };
    on(trigger, "pointerenter", (event: PointerEvent) => {
      if (event.pointerType !== "touch") schedule(() => open(), 60);
    });
    on(trigger, "pointerleave", () => schedule(() => close(), 90));
    on(trigger, "focus", () => {
      if (trigger.matches(":focus-visible")) open();
    });
    on(trigger, "blur", () => close());

    const text = panel.querySelector<HTMLElement>("[data-tip-text]");
    const label = text?.dataset.label || text?.textContent || "";
    if (text) text.dataset.label = label;
    on(trigger, "click", async () => {
      open();
      if (!text) return;
      if (root.dataset.tipAction === "toggle") {
        const pressed = trigger.getAttribute("aria-pressed") !== "true";
        trigger.setAttribute("aria-pressed", String(pressed));
        text.textContent = pressed ? text.dataset.doneLabel || label : label;
      } else if (root.dataset.tipAction === "copy") {
        let message: string;
        try {
          await navigator.clipboard.writeText(window.location.href);
          message = text.dataset.doneLabel || label;
        } catch {
          message = "Could not copy link";
        }
        if (listeners.signal.aborted) return;
        text.textContent = message;
        window.clearTimeout(labelTimer);
        labelTimer = window.setTimeout(() => {
          text.textContent = label;
          refresh(true);
        }, 1400);
      }
      refresh(true);
    });
    listeners.signal.addEventListener(
      "abort",
      () => {
        if (text && root.dataset.tipAction === "copy") text.textContent = label;
      },
      { once: true },
    );
  } else {
    on(trigger, "click", (event: MouseEvent) => {
      if (isOpen()) close();
      else open({ focus: event.detail === 0 ? "initial" : null });
    });
    on(trigger, "keydown", (event: KeyboardEvent) => {
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
      event.preventDefault();
      open({ focus: event.key === "ArrowUp" ? "last" : kind === "menu" ? "first" : "initial" });
    });
  }

  if (finePointer.matches) {
    on(panel, "pointerover", (event: PointerEvent) => {
      if (!isOpen() || !(event.target instanceof Element)) return;
      const item = event.target.closest<HTMLElement>("[data-liquid-item]");
      if (item && panel.contains(item)) activateHover(item);
    });
    on(panel, "pointerleave", () => resetHover());
  }

  on(panel, "mousedown", (event: MouseEvent) => {
    if (event.target instanceof Element && !event.target.closest("input, textarea, select")) event.preventDefault();
  });

  on(panel, "click", (event: MouseEvent) => {
    const item = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-liquid-close]") : null;
    if (!item || !panel.contains(item)) return;
    if (item.matches('[role="option"]')) {
      panel.querySelectorAll('[role="option"]').forEach((option) => {
        option.setAttribute("aria-selected", String(option === item));
      });
      const value = root.querySelector("[data-liquid-value]");
      const label = item.dataset.label || item.textContent?.trim() || "";
      if (value) value.textContent = label;
      onSelect?.(label);
    } else if (item.hasAttribute("data-emoji")) {
      const picked = trigger.querySelector("[data-picked]");
      const same = trigger.dataset.picked === item.dataset.emoji;
      if (same) delete trigger.dataset.picked;
      else trigger.dataset.picked = item.dataset.emoji;
      if (picked) picked.textContent = same ? "" : item.dataset.emoji || "";
      trigger.setAttribute("aria-label", same ? "Add reaction" : `Reaction: ${item.getAttribute("aria-label")}`);
      onSelect?.(item.getAttribute("aria-label") || "");
    } else {
      onSelect?.(item.dataset.label || item.textContent?.trim() || "");
    }
    close({ restoreFocus: true });
  });

  on(panel, "keydown", (event: KeyboardEvent) => {
    const horizontal = panel.dataset.orientation === "horizontal";
    const previousKey = horizontal ? "ArrowLeft" : "ArrowUp";
    const nextKey = horizontal ? "ArrowRight" : "ArrowDown";
    if (event.key === previousKey || event.key === nextKey) {
      event.preventDefault();
      moveFocus(event.key === previousKey ? -1 : 1);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      focusInside(event.key === "End" ? "last" : "first");
    }
  });

  on(root, "focusout", (event: FocusEvent) => {
    if (!isOpen() || kind === "tooltip") return;
    const next = event.relatedTarget;
    if (next instanceof Node && root.contains(next)) return;
    close();
  });

  on(document, "pointerdown", (event: PointerEvent) => {
    if (!isOpen() || !(event.target instanceof Node)) return;
    if (!root.contains(event.target)) close();
  });

  on(document, "keydown", (event: KeyboardEvent) => {
    if (event.key !== "Escape" || !isOpen()) return;
    event.preventDefault();
    close({ restoreFocus: root.contains(document.activeElement) });
  });

  const queueRefresh = () => {
    if (resizeFrame || listeners.signal.aborted) return;
    resizeFrame = window.requestAnimationFrame(() => {
      resizeFrame = 0;
      refresh();
    });
  };
  on(window, "resize", queueRefresh, { passive: true });
  document.fonts?.ready.then(queueRefresh);

  setPanelHidden(true);
  setTriggerOpen(false);

  root.liquid = { close, refresh, destroy };
  refresh();
  return destroy;
};

export default mountLiquidPopover;
