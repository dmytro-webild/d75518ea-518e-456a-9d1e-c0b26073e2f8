type WebkitVideo = HTMLVideoElement & {
  webkitPreservesPitch?: boolean;
  webkitSetPresentationMode?: (mode: string) => void;
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitPresentationMode?: string;
  webkitEnterFullscreen?: () => void;
};
type Chapter = { start: number; end: number; title: string };
type Segment = Chapter & { element: HTMLElement; fill: HTMLElement };

const PLAY_SHAPES = {
  play: [
    [[11, 10], [18, 13.74], [18, 22.28], [11, 26]],
    [[18, 13.74], [26, 18], [26, 18], [18, 22.28]],
  ],
  pause: [
    [[11, 10], [17, 10], [17, 26], [11, 26]],
    [[20, 10], [26, 10], [26, 26], [20, 26]],
  ],
};

const mountChapterVideoPlayer = (root: HTMLElement, openButtons: HTMLElement[], playerId: string) => {
  const q = <T extends Element = HTMLElement>(selector: string) => root.querySelector<T>(selector);
  const modal = root;
  const shell = q("[data-media-shell]");
  const stage = q("[data-media-stage]");
  const video = q<WebkitVideo>("[data-media-video]");
  const previewVideo = q<HTMLVideoElement>("[data-media-preview-video]");
  const playButton = q<HTMLButtonElement>("[data-media-play]");
  const muteButton = q<HTMLButtonElement>("[data-media-mute]");
  const volumeInput = q<HTMLInputElement>("[data-media-volume]");
  const speedRoot = q("[data-media-speed]");
  const speedButton = q<HTMLButtonElement>("[data-media-speed-toggle]");
  const speedMenu = q("[data-media-speed-menu]");
  const speedLabel = q("[data-media-speed-label]");
  const speedOptions = [...root.querySelectorAll<HTMLElement>("[data-media-speed-option]")];
  const pipButton = q<HTMLButtonElement>("[data-media-pip]");
  const fullscreenButton = q<HTMLButtonElement>("[data-media-fullscreen]");
  const centerButton = q<HTMLButtonElement>("[data-media-center-toggle]");
  const currentTimeNode = q("[data-media-current]");
  const durationNode = q("[data-media-duration]");
  const timeline = q("[data-media-timeline]");
  const chapterTrack = q("[data-media-chapter-track]");
  const scrubber = q("[data-media-scrubber]");
  const previewCard = q("[data-media-preview-card]");
  const previewTimeNode = q("[data-media-preview-time]");
  const previewTitleNode = q("[data-media-preview-title]");
  const closeButtons = [...root.querySelectorAll<HTMLElement>("[data-media-close]")];
  const playPath = q<SVGPathElement>("[data-media-play-path]");
  const roundFilter = q<SVGFilterElement>("[data-media-round-filter]");
  const pulse = q("[data-media-pulse]");

  if (!shell || !stage || !video || !previewVideo || !playButton || !muteButton || !volumeInput || !speedRoot || !speedButton || !speedMenu || !speedLabel || !speedOptions.length || !pipButton || !fullscreenButton || !centerButton || !timeline || !chapterTrack || !scrubber || !pulse) {
    return () => {};
  }

  const controller = new AbortController();
  const { signal } = controller;
  let activeBeforeOpen: Element | null = null;
  let closeTimer = 0;
  let closeRevealTimer = 0;
  let focusTimer = 0;
  let chromeTimer = 0;
  let previewFrame = 0;
  let isPointerOverStage = false;
  let isDragging = false;
  let activePointerId: number | null = null;
  let pendingScrubTime: number | null = null;
  let resumeAfterScrub = false;
  let lastPointerWasTouch = false;
  let touchStageHadChrome = false;
  let lastCenterTouchToggle = 0;
  let lastVolume = Number(volumeInput.value) || 1;
  let chapters: Chapter[] = [];
  let segmentParts: Segment[] = [];
  let playIconFrame = 0;
  let playIconProgress = 0;
  let playIconTarget: number | null = null;
  let isMediaLoaded = false;
  let currentSpeed = parseSpeed(video.getAttribute("data-default-speed")) || 1;
  const volumeClasses = ["is-volume-low", "is-volume-mid", "is-volume-high"];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (roundFilter && playPath) {
    const safeId = playerId.replace(/[^a-zA-Z0-9_-]/g, "-");
    const filterId = `cvp-round-icon-${safeId}`;
    roundFilter.id = filterId;
    playPath.setAttribute("filter", `url(#${filterId})`);
  }

  previewVideo.muted = true;
  previewVideo.playsInline = true;

  function parseSpeed(value: unknown) {
    const speed = Number(value);
    return Number.isFinite(speed) && speed > 0 ? speed : null;
  }

  const shouldUseIosSource = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  const getMediaSource = (media: HTMLVideoElement) => {
    const source = media.getAttribute("data-src");
    const iosSource = media.getAttribute("data-ios-src");
    return shouldUseIosSource() && iosSource ? iosSource : source;
  };

  const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

  const formatTime = (value: number) => {
    if (!Number.isFinite(value)) return "0:00";
    const total = Math.max(0, Math.floor(value));
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    const paddedSeconds = String(seconds).padStart(2, "0");
    if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${paddedSeconds}`;
    return `${minutes}:${paddedSeconds}`;
  };

  const formatSpeed = (value: number) => `${Number(value.toFixed(2))}x`;

  const setPlaybackSpeed = (speed: number, { includeDefault = false } = {}) => {
    try {
      if (includeDefault) video.defaultPlaybackRate = speed;
      video.preservesPitch = true;
      video.webkitPreservesPitch = true;
    } catch {
      return;
    }
    video.playbackRate = speed;
  };

  const loadMedia = () => {
    if (isMediaLoaded) return;
    isMediaLoaded = true;
    ([[video, "auto"], [previewVideo, "metadata"]] as [HTMLVideoElement, "auto" | "metadata"][]).forEach(([media, preload]) => {
      const source = getMediaSource(media);
      if (source && !media.getAttribute("src")) media.setAttribute("src", source);
      media.preload = preload;
      if (source || media.getAttribute("src")) media.load();
    });
    setPlaybackSpeed(currentSpeed, { includeDefault: true });
  };

  const getDuration = () => (Number.isFinite(video.duration) ? video.duration : 0);
  const isVideoPlaying = () => !video.paused && !video.ended;
  const isTouchInteraction = (event: { pointerType?: string } | null = null) => event?.pointerType === "touch" || lastPointerWasTouch;

  const clearHoveredChapter = () => {
    segmentParts.forEach((part) => part.element.classList.remove("is-hovered"));
  };

  const closeSpeedMenu = () => {
    speedMenu.hidden = true;
    speedButton.setAttribute("aria-expanded", "false");
  };

  const hideChrome = ({ allowInside = false, clearPreview = false } = {}) => {
    if (clearPreview) root.classList.remove("has-preview");
    if (isDragging || (!allowInside && isPointerOverStage) || !speedMenu.hidden || root.classList.contains("has-preview")) return;
    root.classList.remove("is-chrome-visible");
  };

  const scheduleChromeHide = (delay = 0, options = {}) => {
    clearTimeout(chromeTimer);
    if (delay <= 0) {
      hideChrome(options);
      return;
    }
    chromeTimer = window.setTimeout(() => hideChrome(options), delay);
  };

  const showChrome = (shouldAutoHide = false) => {
    clearTimeout(chromeTimer);
    if (modal.hidden || root.classList.contains("is-closing")) return;
    root.classList.add("is-chrome-visible");
    if (shouldAutoHide && isVideoPlaying()) scheduleChromeHide(4000, { allowInside: true, clearPreview: true });
  };

  const showTouchChrome = () => {
    showChrome(false);
    scheduleChromeHide(3000, { allowInside: true, clearPreview: true });
  };

  const hideTouchChrome = () => {
    clearTimeout(chromeTimer);
    closeSpeedMenu();
    root.classList.remove("is-chrome-visible", "has-preview");
    clearHoveredChapter();
  };

  const beginClosingVisualState = () => {
    clearTimeout(chromeTimer);
    root.classList.add("is-closing");
    root.classList.remove("is-chrome-visible", "has-preview");
    clearHoveredChapter();
  };

  const easeOutQuart = (progress: number) => 1 - Math.pow(1 - progress, 4);

  const getSubpath = (points: number[][]) => `${points.map((point, index) => `${index === 0 ? "M" : "L"} ${point[0].toFixed(2)} ${point[1].toFixed(2)}`).join(" ")} Z`;

  const renderPlayIcon = (progress: number) => {
    if (!playPath) return;
    const subpaths = PLAY_SHAPES.play.map((playPoints, pathIndex) => {
      const pausePoints = PLAY_SHAPES.pause[pathIndex];
      const points = playPoints.map((point, pointIndex) => {
        const pausePoint = pausePoints[pointIndex];
        return [point[0] + (pausePoint[0] - point[0]) * progress, point[1] + (pausePoint[1] - point[1]) * progress];
      });
      return getSubpath(points);
    });
    playPath.setAttribute("d", subpaths.join(" "));
  };

  const morphPlayIcon = (isPlaying: boolean) => {
    const target = isPlaying ? 1 : 0;
    if (playIconTarget === target) return;
    playIconTarget = target;
    cancelAnimationFrame(playIconFrame);

    const startProgress = playIconProgress;
    const distance = target - startProgress;
    const startTime = performance.now();
    const duration = reduced.matches ? 1 : 240;

    const tick = (now: number) => {
      const elapsed = Math.min((now - startTime) / duration, 1);
      playIconProgress = startProgress + distance * easeOutQuart(elapsed);
      renderPlayIcon(playIconProgress);
      if (elapsed < 1) {
        playIconFrame = requestAnimationFrame(tick);
      } else {
        playIconProgress = target;
        renderPlayIcon(playIconProgress);
      }
    };

    playIconFrame = requestAnimationFrame(tick);
  };

  const readChapters = () => {
    const duration = getDuration();
    const data = [...root.querySelectorAll("[data-media-chapter]")]
      .map((item) => ({ start: Number(item.getAttribute("data-start")), title: item.getAttribute("data-title") || "" }))
      .filter((item) => Number.isFinite(item.start) && item.start >= 0)
      .sort((left, right) => left.start - right.start);

    if (!data.length || data[0].start > 0) data.unshift({ start: 0, title: "" });

    const deduped = data.filter((item, index, list) => index === 0 || item.start !== list[index - 1].start);

    chapters = deduped
      .filter((item) => !duration || item.start < duration)
      .map((item, index, list) => ({ start: item.start, end: list[index + 1]?.start ?? duration, title: item.title }))
      .filter((item) => !duration || item.end > item.start);
  };

  const getVisualProgressPercent = (time: number) => {
    const duration = getDuration();
    const trackRect = chapterTrack.getBoundingClientRect();
    const fallback = duration ? (time / duration) * 100 : 0;
    if (!duration || !trackRect.width || !segmentParts.length) return fallback;

    const segment =
      segmentParts.find((part, index) => {
        const isLast = index === segmentParts.length - 1;
        return time >= part.start && (time < part.end || isLast);
      }) || segmentParts[0];
    const segmentRect = segment.element.getBoundingClientRect();
    if (!segmentRect.width) return fallback;

    const segmentDuration = Math.max(segment.end - segment.start, 0.01);
    const segmentProgress = clamp((time - segment.start) / segmentDuration, 0, 1);
    const x = segmentRect.left - trackRect.left + segmentRect.width * segmentProgress;
    return clamp((x / trackRect.width) * 100, 0, 100);
  };

  const updateTimeline = (time?: number) => {
    const duration = getDuration();
    const renderTime = time ?? (isDragging && pendingScrubTime !== null ? pendingScrubTime : video.currentTime);
    const current = clamp(renderTime || 0, 0, duration || 0);
    const percent = getVisualProgressPercent(current);

    scrubber.style.setProperty("--scrubber-left", `${percent}%`);

    segmentParts.forEach((segment) => {
      const segmentDuration = Math.max(segment.end - segment.start, 0.01);
      const segmentPercent = clamp(((current - segment.start) / segmentDuration) * 100, 0, 100);
      segment.fill.style.setProperty("--chapter-progress", `${segmentPercent}%`);
    });

    if (currentTimeNode) currentTimeNode.textContent = formatTime(current);
    if (durationNode) durationNode.textContent = formatTime(duration);

    timeline.setAttribute("aria-valuemax", String(Math.floor(duration || 0)));
    timeline.setAttribute("aria-valuenow", String(Math.floor(current)));
    timeline.setAttribute("aria-valuetext", `${formatTime(current)} of ${formatTime(duration)}`);
  };

  const renderChapters = () => {
    const duration = getDuration();
    readChapters();
    chapterTrack.textContent = "";
    segmentParts = [];

    if (!duration || !chapters.length) {
      const segment = document.createElement("div");
      const fill = document.createElement("div");
      segment.className = "chapter";
      fill.className = "fill";
      segment.append(fill);
      chapterTrack.append(segment);
      segmentParts.push({ start: 0, end: duration || 1, title: "", element: segment, fill });
      updateTimeline();
      return;
    }

    chapters.forEach((chapter) => {
      const segment = document.createElement("div");
      const fill = document.createElement("div");
      const segmentDuration = Math.max(chapter.end - chapter.start, 0.01);
      segment.className = "chapter";
      fill.className = "fill";
      segment.style.setProperty("--chapter-grow", String(segmentDuration));
      segment.append(fill);
      chapterTrack.append(segment);
      segmentParts.push({ ...chapter, element: segment, fill });
    });

    updateTimeline();
  };

  const syncVideoRatio = () => {
    const width = video.videoWidth;
    const height = video.videoHeight;
    if (!width || !height) return;
    root.style.setProperty("--video-ratio", `${width} / ${height}`);
    root.style.setProperty("--video-ratio-number", String(width / height));
  };

  const hasReadyFrame = () => Boolean(video.readyState >= 2 && video.videoWidth && video.videoHeight);

  const syncMediaReadyState = () => {
    const isReady = hasReadyFrame();
    const isLoading = !isReady && !modal.hidden;
    if (video.readyState >= 1) syncVideoRatio();
    root.classList.toggle("is-media-ready", isReady);
    root.classList.toggle("is-loading", isLoading);
    root.setAttribute("aria-busy", String(isLoading));
    return isReady;
  };

  const getChapterAt = (time: number) => {
    for (let index = chapters.length - 1; index >= 0; index -= 1) {
      if (time >= chapters[index].start) return chapters[index];
    }
    return chapters[0] || { title: "", start: 0, end: getDuration() };
  };

  const syncPlayState = () => {
    const isPlaying = isVideoPlaying();
    root.classList.toggle("is-playing", isPlaying);
    morphPlayIcon(isPlaying);
    playButton.setAttribute("aria-label", isPlaying ? "Pause video" : "Play video");
    centerButton.setAttribute("aria-label", isPlaying ? "Pause video" : "Play video");
    if (isPlaying && isPointerOverStage) showChrome(true);
    else clearTimeout(chromeTimer);
  };

  const syncVolumeState = () => {
    const volume = video.muted ? 0 : video.volume;
    const isMuted = video.muted || video.volume === 0;
    const volumeClass = volume <= 0.33 ? "is-volume-low" : volume <= 0.66 ? "is-volume-mid" : "is-volume-high";
    if (!video.muted && video.volume > 0) lastVolume = video.volume;
    root.classList.remove(...volumeClasses);
    root.classList.toggle("is-muted", isMuted);
    if (!isMuted) root.classList.add(volumeClass);
    muteButton.setAttribute("aria-label", isMuted ? "Unmute video" : "Mute video");
    volumeInput.value = String(volume);
    volumeInput.style.setProperty("--volume-percent", `${volume * 100}%`);
  };

  const syncFullscreenState = () => {
    const isFullscreen = document.fullscreenElement === shell;
    root.classList.toggle("is-fullscreen", isFullscreen);
    fullscreenButton.setAttribute("aria-label", isFullscreen ? "Exit fullscreen" : "Enter fullscreen");
  };

  const supportsPictureInPicture = () => {
    const supportsStandard = document.pictureInPictureEnabled && typeof video.requestPictureInPicture === "function";
    const supportsWebkit = typeof video.webkitSetPresentationMode === "function" && typeof video.webkitSupportsPresentationMode === "function" && video.webkitSupportsPresentationMode("picture-in-picture");
    return Boolean(supportsStandard || supportsWebkit);
  };

  const isPictureInPicture = () => document.pictureInPictureElement === video || video.webkitPresentationMode === "picture-in-picture";

  const syncPictureInPictureState = () => {
    const isSupported = supportsPictureInPicture();
    const isActive = isPictureInPicture();
    pipButton.disabled = !isSupported;
    pipButton.setAttribute("aria-disabled", String(!isSupported));
    pipButton.setAttribute("aria-label", isActive ? "Exit picture in picture" : "Enter picture in picture");
    root.classList.toggle("is-pip", isActive);
  };

  const openSpeedMenu = () => {
    speedMenu.hidden = false;
    speedButton.setAttribute("aria-expanded", "true");
    showChrome(false);
  };

  const toggleSpeedMenu = () => {
    if (speedMenu.hidden) openSpeedMenu();
    else closeSpeedMenu();
  };

  const syncSpeedOptions = (speed: number) => {
    speedLabel.textContent = formatSpeed(speed);
    speedOptions.forEach((option) => {
      const isActive = parseSpeed(option.getAttribute("data-speed")) === speed;
      option.classList.toggle("is-active", isActive);
      option.setAttribute("aria-pressed", String(isActive));
    });
  };

  const syncSpeedState = (speed = video.playbackRate) => {
    const nextSpeed = parseSpeed(speed) || 1;
    currentSpeed = nextSpeed;
    setPlaybackSpeed(nextSpeed, { includeDefault: true });
    syncSpeedOptions(nextSpeed);
  };

  const changePlaybackSpeed = async (speed: number) => {
    const nextSpeed = parseSpeed(speed);
    if (!nextSpeed) return;

    const wasPlaying = isVideoPlaying();
    const duration = getDuration();
    const currentTime = Number.isFinite(video.currentTime) ? video.currentTime : 0;
    const restoreTime = duration ? clamp(currentTime + 0.001, 0, Math.max(duration - 0.001, 0)) : currentTime;

    if (wasPlaying) video.pause();

    currentSpeed = nextSpeed;
    setPlaybackSpeed(nextSpeed);
    syncSpeedOptions(nextSpeed);

    if (Number.isFinite(restoreTime)) {
      try {
        video.currentTime = restoreTime;
      } catch {
        updateTimeline(currentTime);
      }
      updateTimeline(currentTime);
    }

    if (wasPlaying) {
      try {
        await video.play();
      } catch {
        syncPlayState();
      }
    }
  };

  const clearPulse = () => pulse.classList.remove("show-play", "show-pause");

  const showPulse = (type: "play" | "pause") => {
    clearPulse();
    void (pulse as HTMLElement).offsetWidth;
    pulse.classList.add(type === "pause" ? "show-pause" : "show-play");
  };

  const togglePlay = async ({ showFeedback = false } = {}) => {
    if (video.paused || video.ended) {
      if (showFeedback) showPulse("play");
      try {
        await video.play();
      } catch {
        syncPlayState();
      }
    } else {
      if (showFeedback) showPulse("pause");
      video.pause();
    }
  };

  const onStageClick = (event: MouseEvent) => {
    const interactive = (event.target as Element | null)?.closest?.("button, input, .controls, [data-media-timeline]");
    if (interactive) return;

    if (isTouchInteraction(event as unknown as PointerEvent)) {
      if (touchStageHadChrome) hideTouchChrome();
      else showTouchChrome();
      return;
    }

    showChrome();
    togglePlay({ showFeedback: true }).catch(syncPlayState);
  };

  const togglePictureInPicture = async () => {
    if (!supportsPictureInPicture()) return;

    if (document.pictureInPictureElement === video) {
      await document.exitPictureInPicture();
      return;
    }

    if (document.pictureInPictureElement) await document.exitPictureInPicture();

    if (document.pictureInPictureEnabled && typeof video.requestPictureInPicture === "function") {
      await video.requestPictureInPicture();
      return;
    }

    if (typeof video.webkitSetPresentationMode === "function") {
      video.webkitSetPresentationMode(video.webkitPresentationMode === "picture-in-picture" ? "inline" : "picture-in-picture");
    }
  };

  const toggleMute = () => {
    if (video.muted || video.volume === 0) {
      video.muted = false;
      video.volume = lastVolume || 0.8;
    } else {
      video.muted = true;
    }
    syncVolumeState();
  };

  const seekTo = (time: number) => {
    const duration = getDuration();
    if (!duration) return;
    video.currentTime = clamp(time, 0, duration);
    updateTimeline(video.currentTime);
  };

  const getTimelinePoint = (event: PointerEvent) => {
    const duration = getDuration();
    const rect = timeline.getBoundingClientRect();
    const x = clamp(event.clientX - rect.left, 0, rect.width);
    const percent = rect.width ? x / rect.width : 0;
    return { x, percent, time: duration * percent };
  };

  const markPreviewFallback = () => root.classList.add("is-preview-fallback");

  const setHoveredChapter = (time: number) => {
    const activeSegment =
      segmentParts.find((part, index) => {
        const isLast = index === segmentParts.length - 1;
        return time >= part.start && (time < part.end || isLast);
      }) || null;
    segmentParts.forEach((part) => part.element.classList.toggle("is-hovered", part === activeSegment));
  };

  const updatePreviewVideo = (time: number) => {
    if (!Number.isFinite(time)) return;
    if (previewVideo.readyState < 1) return;

    cancelAnimationFrame(previewFrame);
    previewFrame = requestAnimationFrame(() => {
      try {
        previewVideo.pause();
        if (Math.abs(previewVideo.currentTime - time) > 0.12) previewVideo.currentTime = time;
      } catch {
        markPreviewFallback();
      }
    });
  };

  const showPreview = (event: PointerEvent, time: number) => {
    if (modal.hidden || root.classList.contains("is-closing")) return;

    const duration = getDuration();
    if (!duration) return;

    const timelineRect = timeline.getBoundingClientRect();
    const wrapRect = (timeline.parentElement as HTMLElement).getBoundingClientRect();
    const previewWidth = (previewCard as HTMLElement | null)?.offsetWidth || 236;
    const left = clamp(event.clientX - wrapRect.left, previewWidth / 2, wrapRect.width - previewWidth / 2);
    const chapter = getChapterAt(time);
    setHoveredChapter(time);

    if (!isTouchInteraction(event) && previewCard) (previewCard as HTMLElement).style.left = `${left}px`;

    if (previewTimeNode) previewTimeNode.textContent = formatTime(time);
    if (previewTitleNode) previewTitleNode.textContent = chapter.title;
    if (previewCard) previewCard.classList.toggle("has-title", Boolean(chapter.title.trim()));

    root.classList.add("has-preview");
    showChrome(false);
    if (!isTouchInteraction(event)) updatePreviewVideo(clamp(time, 0, duration));

    if (timelineRect.width) {
      timeline.style.setProperty("--preview-percent", `${((event.clientX - timelineRect.left) / timelineRect.width) * 100}%`);
    }
  };

  const hidePreview = () => {
    root.classList.remove("has-preview");
    clearHoveredChapter();
    scheduleChromeHide(300);
  };

  const setTriggersExpanded = (isExpanded: boolean) => {
    openButtons.forEach((button) => {
      button.setAttribute("aria-expanded", String(isExpanded));
      button.classList.toggle("is-media-open", isExpanded);
    });
  };

  const openModal = (trigger: Element | null = null) => {
    clearTimeout(closeTimer);
    clearTimeout(closeRevealTimer);
    clearTimeout(focusTimer);
    loadMedia();
    activeBeforeOpen = trigger || document.activeElement;
    clearPulse();
    closeSpeedMenu();
    modal.hidden = false;
    root.classList.remove("is-close-ready", "is-closing");
    syncMediaReadyState();
    setTriggersExpanded(true);
    video.pause();
    showChrome(false);
    syncPlayState();

    requestAnimationFrame(() => {
      root.classList.add("is-player-open");
      updateTimeline();
    });

    closeRevealTimer = window.setTimeout(() => root.classList.add("is-close-ready"), 130);

    focusTimer = window.setTimeout(() => {
      const focusTarget = hasReadyFrame() ? playButton : closeButtons.find((button) => button.classList.contains("close"));
      (focusTarget || playButton).focus({ preventScroll: true });
    }, 160);
  };

  const closeModal = async () => {
    clearTimeout(closeTimer);
    clearTimeout(closeRevealTimer);
    clearTimeout(focusTimer);
    beginClosingVisualState();

    if (document.fullscreenElement === shell) {
      try {
        await document.exitFullscreen();
      } catch {
        clearPulse();
      }
    }

    video.pause();
    hidePreview();
    clearTimeout(chromeTimer);
    clearPulse();
    closeSpeedMenu();
    isPointerOverStage = false;
    isDragging = false;
    activePointerId = null;
    pendingScrubTime = null;
    resumeAfterScrub = false;
    root.classList.remove("is-player-open", "is-close-ready", "is-loading", "is-scrubbing", "is-chrome-visible");
    root.setAttribute("aria-busy", "false");
    setTriggersExpanded(false);

    closeTimer = window.setTimeout(() => {
      modal.hidden = true;
      root.classList.remove("is-closing");

      if (activeBeforeOpen && document.contains(activeBeforeOpen)) (activeBeforeOpen as HTMLElement).focus({ preventScroll: true });
      else if (openButtons[0]) openButtons[0].focus({ preventScroll: true });
    }, 360);
  };

  const trapFocus = (event: KeyboardEvent) => {
    const focusables = [...modal.querySelectorAll<HTMLElement>('button:not([disabled]):not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])')].filter((node) => node.offsetParent !== null);
    if (!focusables.length) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const onDocumentKeydown = (event: KeyboardEvent) => {
    if (modal.hidden) return;

    const target = event.target;
    const isEditable = target instanceof HTMLElement && (target.matches("input, textarea, select") || target.isContentEditable);
    const isInteractive = target instanceof HTMLElement && target.closest("button, a, input, textarea, select, [role='button']");

    if (!isEditable && event.key.toLowerCase() === "m") {
      event.preventDefault();
      event.stopImmediatePropagation();
      toggleMute();
      return;
    }

    if (!isEditable && !isInteractive && event.key === " ") {
      event.preventDefault();
      event.stopImmediatePropagation();
      togglePlay()
        .catch(syncPlayState)
        .finally(() => {
          if (isTouchInteraction()) showTouchChrome();
        });
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      event.stopImmediatePropagation();

      if (!speedMenu.hidden) {
        closeSpeedMenu();
        speedButton.focus({ preventScroll: true });
        return;
      }

      closeModal();
      return;
    }

    if (event.key === "Tab") {
      event.stopImmediatePropagation();
      trapFocus(event);
    }
  };

  const onTimelineKeydown = (event: KeyboardEvent) => {
    const duration = getDuration();
    if (!duration) return;

    let nextTime: number | null = null;
    if (event.key === "ArrowLeft") nextTime = video.currentTime - 5;
    if (event.key === "ArrowRight") nextTime = video.currentTime + 5;
    if (event.key === "ArrowDown") nextTime = video.currentTime - 15;
    if (event.key === "ArrowUp") nextTime = video.currentTime + 15;
    if (event.key === "Home") nextTime = 0;
    if (event.key === "End") nextTime = duration;

    if (nextTime !== null) {
      event.preventDefault();
      seekTo(nextTime);
    }
  };

  const startScrub = (event: PointerEvent) => {
    const duration = getDuration();
    if (!duration) return;

    const point = getTimelinePoint(event);

    activePointerId = event.pointerId;
    isDragging = true;
    pendingScrubTime = point.time;
    resumeAfterScrub = isVideoPlaying();

    if (resumeAfterScrub) video.pause();

    root.classList.add("is-scrubbing");
    showChrome(false);
    timeline.setPointerCapture?.(event.pointerId);
    updateTimeline(point.time);
    showPreview(event, point.time);
    event.preventDefault();
  };

  const moveScrub = (event: PointerEvent) => {
    const duration = getDuration();
    if (!duration) return;
    if (event.pointerType === "touch" && !isDragging) return;

    const point = getTimelinePoint(event);

    if (isDragging) {
      if (event.pointerId !== activePointerId) return;
      pendingScrubTime = point.time;
      updateTimeline(point.time);
    }

    showPreview(event, point.time);
  };

  const endScrub = (event: PointerEvent) => {
    if (!isDragging && pendingScrubTime === null) return;
    if (activePointerId !== null && event.pointerId !== activePointerId) return;

    const commitTime = pendingScrubTime;
    const shouldResume = resumeAfterScrub;

    isDragging = false;
    activePointerId = null;
    pendingScrubTime = null;
    resumeAfterScrub = false;
    root.classList.remove("is-scrubbing");

    if (commitTime !== null) seekTo(commitTime);

    if (event.pointerType === "touch") {
      root.classList.remove("has-preview");
      clearHoveredChapter();

      if (shouldResume) video.play().catch(syncPlayState).finally(showTouchChrome);
      else showTouchChrome();

      return;
    }

    if (shouldResume) video.play().catch(syncPlayState);

    scheduleChromeHide(300);
  };

  const onDocumentPointerDown = (event: PointerEvent) => {
    if (modal.hidden || speedMenu.hidden) return;
    if (speedRoot.contains(event.target as Node)) return;
    closeSpeedMenu();
  };

  const toggleFullscreen = async () => {
    if (document.fullscreenElement === shell) {
      await document.exitFullscreen();
      return;
    }

    if (shell.requestFullscreen) {
      await shell.requestFullscreen();
      return;
    }

    video.webkitEnterFullscreen?.();
  };

  openButtons.forEach((button) => {
    button.addEventListener("pointerenter", loadMedia, { signal });
    button.addEventListener("focus", loadMedia, { signal });
    button.addEventListener("pointerdown", loadMedia, { signal, passive: true });
    button.addEventListener("click", () => openModal(button), { signal });
  });
  closeButtons.forEach((button) => {
    button.addEventListener("pointerdown", beginClosingVisualState, { signal });
    button.addEventListener("click", closeModal, { signal });
  });
  playButton.addEventListener(
    "click",
    () => {
      const shouldUseTouchChrome = isTouchInteraction();
      if (shouldUseTouchChrome) showTouchChrome();
      togglePlay()
        .catch(syncPlayState)
        .finally(() => {
          if (shouldUseTouchChrome) showTouchChrome();
        });
    },
    { signal },
  );
  centerButton.addEventListener(
    "pointerup",
    (event) => {
      if (event.pointerType !== "touch") return;
      event.preventDefault();
      event.stopPropagation();
      lastCenterTouchToggle = performance.now();
      showTouchChrome();
      togglePlay().catch(syncPlayState).finally(showTouchChrome);
    },
    { signal },
  );
  centerButton.addEventListener(
    "click",
    (event) => {
      event.stopPropagation();
      if (performance.now() - lastCenterTouchToggle < 500) return;
      showTouchChrome();
      togglePlay().catch(syncPlayState).finally(showTouchChrome);
    },
    { signal },
  );
  centerButton.addEventListener("pointerdown", (event) => event.stopPropagation(), { signal });
  muteButton.addEventListener("click", toggleMute, { signal });
  speedButton.addEventListener("click", toggleSpeedMenu, { signal });
  speedOptions.forEach((option) => {
    option.addEventListener(
      "click",
      (event) => {
        const shouldUseTouchChrome = isTouchInteraction(event as unknown as PointerEvent);
        const speed = parseSpeed(option.getAttribute("data-speed"));

        event.preventDefault();
        event.stopPropagation();
        closeSpeedMenu();

        if (shouldUseTouchChrome) showTouchChrome();
        else speedButton.focus({ preventScroll: true });

        if (speed) {
          changePlaybackSpeed(speed)
            .catch(syncPlayState)
            .finally(() => {
              if (shouldUseTouchChrome) showTouchChrome();
            });
        }
      },
      { signal },
    );
  });
  pipButton.addEventListener("click", () => togglePictureInPicture().catch(syncPictureInPictureState), { signal });
  fullscreenButton.addEventListener("click", () => toggleFullscreen().catch(syncFullscreenState), { signal });

  volumeInput.addEventListener(
    "input",
    () => {
      const volume = Number(volumeInput.value);
      video.volume = clamp(Number.isFinite(volume) ? volume : 1, 0, 1);
      video.muted = video.volume === 0;
      syncVolumeState();
    },
    { signal },
  );

  video.addEventListener(
    "loadedmetadata",
    () => {
      setPlaybackSpeed(currentSpeed, { includeDefault: true });
      syncVideoRatio();
      syncMediaReadyState();
      renderChapters();
    },
    { signal },
  );
  video.addEventListener("loadeddata", syncMediaReadyState, { signal });
  video.addEventListener("canplay", syncMediaReadyState, { signal });
  video.addEventListener("durationchange", renderChapters, { signal });
  video.addEventListener("timeupdate", () => updateTimeline(), { signal });
  video.addEventListener("play", syncPlayState, { signal });
  video.addEventListener("pause", syncPlayState, { signal });
  video.addEventListener("ended", syncPlayState, { signal });
  video.addEventListener("volumechange", syncVolumeState, { signal });
  video.addEventListener("enterpictureinpicture", syncPictureInPictureState, { signal });
  video.addEventListener("leavepictureinpicture", syncPictureInPictureState, { signal });
  video.addEventListener("webkitpresentationmodechanged", syncPictureInPictureState, { signal });
  pulse.addEventListener("animationend", clearPulse, { signal });
  previewVideo.addEventListener("error", markPreviewFallback, { signal });

  stage.addEventListener(
    "pointerdown",
    (event) => {
      if (event.pointerType !== "touch") return;
      touchStageHadChrome = root.classList.contains("is-chrome-visible");
    },
    { signal },
  );
  const onStagePointer = (event: PointerEvent) => {
    isPointerOverStage = true;
    if (event.pointerType === "touch") {
      showTouchChrome();
      return;
    }
    showChrome(isVideoPlaying());
  };
  stage.addEventListener("pointerenter", onStagePointer, { signal });
  stage.addEventListener("pointermove", onStagePointer, { signal });
  stage.addEventListener(
    "pointerleave",
    (event) => {
      isPointerOverStage = false;
      if (event.pointerType === "touch") return;
      hidePreview();
      hideChrome();
    },
    { signal },
  );
  stage.addEventListener("click", onStageClick, { signal });
  root.addEventListener(
    "pointerdown",
    (event) => {
      lastPointerWasTouch = event.pointerType === "touch";
      if (lastPointerWasTouch && (event.target as Element | null)?.closest?.(".controls, .seek")) showTouchChrome();
    },
    { signal, capture: true },
  );
  root.addEventListener(
    "focusin",
    (event) => {
      if ((event.target as Element | null)?.closest?.("[data-media-close]")) return;
      showChrome(false);
    },
    { signal },
  );
  root.addEventListener(
    "focusout",
    (event) => {
      if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
      scheduleChromeHide();
    },
    { signal },
  );

  timeline.addEventListener("pointerdown", startScrub as EventListener, { signal });
  timeline.addEventListener("pointermove", moveScrub as EventListener, { signal });
  timeline.addEventListener(
    "pointerleave",
    () => {
      if (!isDragging) hidePreview();
    },
    { signal },
  );
  timeline.addEventListener("pointerup", endScrub as EventListener, { signal });
  timeline.addEventListener("pointercancel", endScrub as EventListener, { signal });
  timeline.addEventListener("lostpointercapture", endScrub as EventListener, { signal });
  timeline.addEventListener("keydown", onTimelineKeydown as EventListener, { signal });

  document.addEventListener("keydown", onDocumentKeydown, { signal, capture: true });
  document.addEventListener("pointerdown", onDocumentPointerDown, { signal, capture: true });
  document.addEventListener("fullscreenchange", syncFullscreenState, { signal });
  window.addEventListener("resize", () => updateTimeline(), { signal });

  syncSpeedState(currentSpeed);

  if (video.readyState >= 1) {
    syncVideoRatio();
    renderChapters();
  } else {
    updateTimeline();
  }

  syncMediaReadyState();
  syncPlayState();
  syncVolumeState();
  syncFullscreenState();
  syncPictureInPictureState();

  return () => {
    clearTimeout(closeTimer);
    clearTimeout(closeRevealTimer);
    clearTimeout(focusTimer);
    clearTimeout(chromeTimer);
    cancelAnimationFrame(previewFrame);
    cancelAnimationFrame(playIconFrame);
    controller.abort();
  };
};

export default mountChapterVideoPlayer;
