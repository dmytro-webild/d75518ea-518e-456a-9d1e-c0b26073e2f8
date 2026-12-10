"use client";

import { useEffect, useId, useRef } from "react";
import mountChapterVideoPlayer from "./chapterVideoPlayerEngine";

export type ChapterVideoPlayerChapter = { start: number; title: string };

interface ChapterVideoPlayerProps {
  videoSrc: string;
  openLabel?: string;
  chapters?: ChapterVideoPlayerChapter[];
  defaultSpeed?: number;
  className?: string;
  ariaLabel?: string;
}

const STYLE = `
.cvp,.cvp *,.cvp *::before,.cvp *::after{box-sizing:border-box}
.cvp button{border:0;padding:0;font:inherit;color:inherit;background:none;cursor:pointer;-webkit-tap-highlight-color:transparent}
.cvp p{margin:0}
.cvp{--corner-shape:superellipse(1.2);--box-shadow:0px 4px 4px 0px hsla(0,0%,0%,.039),0px 0px 1px 0px hsla(0,0%,0%,.62);--ease-out-quart:cubic-bezier(.165,.84,.44,1);--ease-out-expo:cubic-bezier(.19,1,.22,1);--white:#fff;--black:#050505;--control:26px;--icon:20px;--icon-stroke:2;--gap:12px;--inset:22px;--bottom:16px;--timeline-bottom:50px;--time-size:14px;--time-width:88px;--volume-range:54px;--volume-open:calc(var(--control) + var(--volume-range) + var(--gap));--track-height:4px;--track-gap:3px;position:fixed;inset:0;z-index:60;display:grid;place-items:center;padding:24px;color:var(--white);-webkit-user-select:none;user-select:none}
.cvp[hidden]{display:none}
.cvp.is-player-open .backdrop{opacity:1}
.cvp.is-player-open .shell{opacity:1;transform:translateY(0) scale(1);clip-path:inset(0 round 12px)}
.cvp.has-preview .seek .preview,.cvp.is-scrubbing .seek .preview{opacity:1;transform:translateX(-50%) translateY(0) scale(1)}
.cvp.is-scrubbing .video{filter:blur(3px) brightness(.72);transform:scale(1)}
.cvp:not(.is-scrubbing) .timeline:hover .scrubber,.cvp:not(.is-scrubbing) .timeline:focus-visible .scrubber{width:14px;height:14px}
.cvp.is-preview-fallback .seek .preview{width:190px}
.cvp.is-preview-fallback .seek .preview .thumb{display:none}
.cvp.is-muted .controls .volume-icon{display:none}
.cvp.is-muted .controls .muted{display:block}
.cvp.is-volume-low .controls .volume-icon,.cvp.is-volume-mid .controls .volume-icon,.cvp.is-volume-high .controls .volume-icon{display:none}
.cvp.is-volume-low .controls .volume-low,.cvp.is-volume-mid .controls .volume-mid,.cvp.is-volume-high .controls .volume-high{display:block}
.cvp.is-fullscreen{--bottom:24px;--timeline-bottom:58px}
.cvp.is-fullscreen .controls .enter{display:none}
.cvp.is-fullscreen .controls .exit{display:block}
.cvp:not(.is-chrome-visible):not(.has-preview):not(.is-scrubbing) .shade,.cvp:not(.is-chrome-visible):not(.has-preview):not(.is-scrubbing) .seek,.cvp:not(.is-chrome-visible):not(.has-preview):not(.is-scrubbing) .controls{opacity:0;pointer-events:none}
.cvp:not(.is-chrome-visible):not(.has-preview):not(.is-scrubbing) .seek,.cvp:not(.is-chrome-visible):not(.has-preview):not(.is-scrubbing) .controls{transform:translateY(6px)}
.cvp.is-loading .video{opacity:0}
.cvp.is-loading .loader{opacity:1;transform:translate(-50%,-50%) scale(1)}
.cvp.is-loading .shade,.cvp.is-loading .seek,.cvp.is-loading .controls{opacity:0;pointer-events:none;visibility:hidden}
.cvp .backdrop{position:absolute;inset:0;background:rgba(0,0,0,.45);backdrop-filter:blur(10px);opacity:0;transition:opacity 360ms var(--ease-out-quart);cursor:default}
.cvp .frame{position:relative;z-index:1;width:min(940px,100%,calc((100dvh - 48px) * var(--video-ratio-number,1.7778)));aspect-ratio:var(--video-ratio,16 / 9);max-height:calc(100dvh - 48px);transition:width 520ms var(--ease-out-expo),aspect-ratio 520ms var(--ease-out-expo)}
.cvp .shell{position:relative;z-index:1;width:100%;height:100%;border-radius:12px;overflow:hidden;border:1px solid rgba(119,119,119,.31);box-shadow:var(--box-shadow);opacity:0;transform:translateY(20px) scale(.95);clip-path:inset(8% round 12px);transition:opacity 420ms var(--ease-out-quart),transform 520ms var(--ease-out-expo),clip-path 520ms var(--ease-out-expo)}
.cvp .shell:fullscreen{width:100vw;height:100vh;max-width:none;border-radius:0;aspect-ratio:auto}
.cvp .shell:fullscreen .stage{height:100vh}
.cvp .shell:fullscreen .video{object-fit:contain}
.cvp .stage,.cvp .video{width:100%;height:100%}
.cvp .stage{position:relative;background:var(--black)}
.cvp .video{object-fit:cover;opacity:1;filter:blur(0) brightness(1);transform:scale(1);transition:opacity 280ms ease,filter 180ms ease,transform 180ms ease}
.cvp .loader{position:absolute;top:50%;left:50%;z-index:3;width:42px;height:42px;display:grid;place-items:center;color:rgba(255,255,255,.82);opacity:0;transform:translate(-50%,-50%) scale(.92);pointer-events:none;transition:opacity 220ms ease,transform 260ms var(--ease-out-quart)}
.cvp .loader svg{width:24px;height:24px;fill:none;stroke:currentColor;animation:cvp-spin 900ms linear infinite}
.cvp .shade{position:absolute;inset:auto 0 0;height:52%;opacity:1;pointer-events:none;background:linear-gradient(180deg,transparent 0%,rgba(0,0,0,.36) 28%,rgba(0,0,0,.88) 100%);transition:opacity 260ms ease}
.cvp .pulse{position:absolute;top:50%;left:50%;z-index:2;width:80px;height:80px;display:grid;place-items:center;border-radius:999px;corner-shape:var(--corner-shape);background:rgba(86,86,86,.28);color:var(--white);opacity:0;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);transform:translate(-50%,-50%) scale(.72);pointer-events:none}
.cvp .pulse svg{width:42px;height:42px;fill:currentColor}
.cvp .pulse .pulse-play{transform:translateX(2px)}
.cvp .pulse .pulse-pause{display:none}
.cvp .pulse.show-play,.cvp .pulse.show-pause{animation:cvp-pulse 1500ms var(--ease-out-expo) both}
.cvp .pulse.show-pause .pulse-play{display:none}
.cvp .pulse.show-pause .pulse-pause{display:block}
.cvp .center-toggle{display:none}
.cvp .center-pause{display:none}
.cvp.is-playing .center-play{display:none}
.cvp.is-playing .center-pause{display:block}
@keyframes cvp-pulse{0%{opacity:0;filter:blur(10px);transform:translate(-50%,-50%) scale(.72)}32%{opacity:1;filter:blur(0);transform:translate(-50%,-50%) scale(1)}72%{opacity:1;filter:blur(0);transform:translate(-50%,-50%) scale(1)}100%{opacity:0;filter:blur(0);transform:translate(-50%,-50%) scale(1.08)}}
@keyframes cvp-spin{to{transform:rotate(360deg)}}
.cvp .close{position:absolute;top:-58px;left:50%;z-index:2;width:44px;height:44px;display:grid;place-items:center;border-radius:999px;corner-shape:var(--corner-shape);background:rgba(53,53,53,.498);color:var(--white);backdrop-filter:blur(10px);opacity:0;pointer-events:none;transform:translate(-50%,54px);transition:opacity 500ms ease-out,transform 360ms var(--ease-out-expo),background 180ms ease,scale 180ms ease}
.cvp .close:hover{background:rgba(37,37,37,.598)}
.cvp .close:active{scale:.94}
.cvp .close svg{width:18px;height:auto;fill:none;stroke:currentColor;stroke-width:2.1;stroke-linecap:round;stroke-linejoin:round}
.cvp.is-player-open.is-close-ready .close{opacity:1;pointer-events:auto;transform:translate(-50%,0)}
.cvp.is-closing .shade,.cvp.is-closing .seek,.cvp.is-closing .controls{opacity:0;visibility:hidden;pointer-events:none;transition:none}
.cvp.is-closing .close{transition:background 180ms ease,scale 180ms ease}
.cvp .seek{position:absolute;left:var(--inset);right:var(--inset);bottom:var(--timeline-bottom);z-index:3;height:34px;display:flex;align-items:flex-end;opacity:1;transition:opacity 240ms ease,transform 240ms ease}
.cvp .seek .timeline{position:relative;width:100%;height:18px;display:flex;align-items:center;cursor:pointer;touch-action:none}
.cvp .seek .timeline .track{position:relative;width:100%;height:var(--track-height);display:flex;align-items:center;border-radius:999px;gap:var(--track-gap);corner-shape:var(--corner-shape);transform-origin:center;transition:transform 180ms var(--ease-out-quart)}
.cvp .seek .timeline .track .chapter{position:relative;min-width:10px;height:100%;flex-basis:0;flex-grow:var(--chapter-grow,1);overflow:hidden;corner-shape:var(--corner-shape);background:rgba(255,255,255,.22);transform-origin:center;transition:transform 180ms var(--ease-out-quart)}
.cvp .seek .timeline .track .chapter .fill{position:absolute;inset:0 auto 0 0;width:var(--chapter-progress,0%);border-radius:inherit;corner-shape:inherit;background:rgba(255,255,255,.76)}
.cvp .seek .timeline:hover .track,.cvp .seek .timeline:focus-visible .track{transform:scaleY(1.5)}
.cvp .seek .timeline:hover .chapter:hover,.cvp .seek .timeline:hover .chapter.is-hovered,.cvp .seek .timeline:focus-visible .chapter:hover,.cvp .seek .timeline:focus-visible .chapter.is-hovered{transform:scaleY(1.34)}
.cvp .seek .timeline .scrubber{position:absolute;top:50%;left:var(--scrubber-left,0%);width:10px;height:10px;border-radius:999px;corner-shape:var(--corner-shape);background:var(--white);transform:translate(-50%,-50%);pointer-events:none;transition:width 180ms var(--ease-out-quart),height 180ms var(--ease-out-quart)}
.cvp .seek .preview{position:absolute;left:50%;bottom:84px;width:clamp(150px,22vw,230px);opacity:0;transform:translateX(-50%) translateY(8px) scale(.96);pointer-events:none;transition:opacity 160ms ease,transform 160ms ease}
.cvp .seek .preview .thumb{display:block;width:100%;aspect-ratio:var(--video-ratio,16 / 9);border:0;border-radius:10px;corner-shape:var(--corner-shape);object-fit:cover;background:#111;box-shadow:var(--box-shadow)}
.cvp .seek .preview .meta{position:absolute;top:calc(100% + 7px);left:50%;max-width:min(100%,240px);display:flex;align-items:center;justify-content:center;gap:8px;padding:7px 12px 8px;border-radius:999px;corner-shape:var(--corner-shape);background:rgba(86,86,86,.28);backdrop-filter:blur(10px);color:rgba(255,255,255,.96);font-size:14px;line-height:1;filter:drop-shadow(0 1px 8px rgba(0,0,0,.72));white-space:nowrap;transform:translateX(-50%)}
.cvp .seek .preview .meta p:first-child{flex:0 0 auto}
.cvp .seek .preview .meta p:last-child{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:rgba(255,255,255,.9)}
.cvp .seek .preview:not(.has-title) .meta{min-width:0}
.cvp .seek .preview:not(.has-title) [data-media-preview-title]{display:none}
.cvp.is-scrubbing .seek .timeline .scrubber{width:17px;height:17px}
.cvp .controls{position:absolute;left:var(--inset);right:var(--inset);bottom:var(--bottom);z-index:4;display:flex;align-items:center;gap:var(--gap);pointer-events:none;opacity:1;transition:opacity 240ms ease,transform 240ms ease}
.cvp .controls .control,.cvp .controls .time,.cvp .controls .volume,.cvp .controls .speed{pointer-events:auto;background:transparent;box-shadow:none}
.cvp .controls .control{width:var(--control);height:var(--control);display:grid;place-items:center;flex:0 0 auto;border-radius:8px;corner-shape:var(--corner-shape);color:var(--white);opacity:.96;filter:drop-shadow(0 2px 8px rgba(0,0,0,.5));transition:opacity 180ms ease,scale 180ms ease}
.cvp .controls .control svg{width:var(--icon);height:var(--icon);fill:currentColor}
.cvp .controls .control:hover{opacity:1}
.cvp .controls .control:active{scale:.95}
.cvp .controls .control:disabled{opacity:.38;pointer-events:none}
.cvp .controls .play{position:relative;width:30px;overflow:visible}
.cvp .controls .play svg{position:absolute;inset:0;width:31px;height:31px;margin:auto}
.cvp .controls .morph{fill:currentColor;overflow:visible;transform:translateX(1px)}
.cvp .controls .volume-icon,.cvp .controls .exit{display:none}
.cvp .controls .volume-high{display:block}
.cvp .controls .volume{width:var(--control);height:var(--control);display:flex;align-items:center;flex:0 0 auto;overflow:hidden;border-radius:8px;corner-shape:var(--corner-shape);transition:width 260ms var(--ease-out-quart)}
.cvp .controls .volume:hover,.cvp .controls .volume:focus-within{width:var(--volume-open)}
.cvp .controls .volume .control{background:transparent;box-shadow:none;backdrop-filter:none}
.cvp .controls .volume .range{width:var(--volume-range);height:20px;margin:0 0 0 var(--gap);opacity:0;appearance:none;background:transparent;cursor:pointer;transition:opacity 180ms ease}
.cvp .controls .volume .range::-webkit-slider-runnable-track{height:3px;border:0;border-radius:999px;background:linear-gradient(90deg,var(--white) 0 var(--volume-percent,100%),rgba(255,255,255,.42) var(--volume-percent,100%) 100%)}
.cvp .controls .volume .range::-webkit-slider-thumb{width:10px;height:10px;margin-top:-3.5px;appearance:none;border:0;border-radius:999px;background:var(--white)}
.cvp .controls .volume .range::-moz-range-track{height:3px;border:0;border-radius:999px;background:linear-gradient(90deg,var(--white) 0 var(--volume-percent,100%),rgba(255,255,255,.42) var(--volume-percent,100%) 100%)}
.cvp .controls .volume .range::-moz-range-thumb{width:10px;height:10px;border:0;border-radius:999px;background:var(--white)}
.cvp .controls .volume:hover .range,.cvp .controls .volume:focus-within .range{opacity:1}
.cvp .controls .time{height:var(--control);min-width:var(--time-width);margin-left:-2px;padding:0 2px;display:inline-flex;align-items:center;justify-content:center;gap:7px;flex:0 0 auto;border-radius:999px;font-size:var(--time-size);line-height:1;font-variant-numeric:tabular-nums;color:var(--white);filter:drop-shadow(0 2px 8px rgba(0,0,0,.5))}
.cvp .controls .speed{position:relative;margin-left:auto}
.cvp .controls .pip{margin-right:2px}
.cvp .controls .speed-toggle{width:auto;min-width:42px;padding:0 4px;font-size:var(--time-size);font-variant-numeric:tabular-nums}
.cvp .controls .speed-menu{position:absolute;right:0;bottom:calc(100% + 10px);display:flex;align-items:center;gap:2px;padding:4px;overflow:hidden;border-radius:999px;corner-shape:var(--corner-shape);background:rgba(86,86,86,.28);-webkit-backdrop-filter:blur(24px) saturate(1.35);backdrop-filter:blur(24px) saturate(1.35)}
.cvp .controls .speed-menu[hidden]{display:none}
.cvp .controls .speed-menu button{height:24px;padding:0 8px;border-radius:999px;corner-shape:var(--corner-shape);color:rgba(255,255,255,.72);font-size:var(--time-size);font-variant-numeric:tabular-nums;white-space:nowrap;transition:background 160ms ease,color 160ms ease}
.cvp .controls .speed-menu button:hover,.cvp .controls .speed-menu button.is-active{background:rgba(255,255,255,.16);color:var(--white)}
.cvp .controls .mute svg,.cvp .controls .pip svg,.cvp .controls .full svg{fill:none;stroke:currentColor;stroke-width:var(--icon-stroke);stroke-linecap:round;stroke-linejoin:round}
.cvp .controls .pip svg{width:calc(var(--icon) - 1px);height:calc(var(--icon) - 1px);stroke-width:1.85}
.cvp .controls .full svg{width:calc(var(--icon) - 2px);height:calc(var(--icon) - 2px)}
@media (max-width:760px){
.cvp{--control:30px;--gap:8px;--icon:20px;--time-size:14px;--time-width:98px;--inset:16px;--bottom:14px;--timeline-bottom:48px;padding:14px}
.cvp .frame{width:min(100%,calc((100dvh - 28px) * var(--video-ratio-number,1.7778)));max-height:calc(100dvh - 28px);aspect-ratio:var(--video-ratio,16 / 9)}
.cvp .seek{height:30px}
}
@media (hover:none) and (pointer:coarse){
.cvp.is-chrome-visible:not(.is-loading):not(.has-preview):not(.is-scrubbing) .center-toggle{opacity:1;visibility:visible;pointer-events:auto}
.cvp .pulse{width:58px;height:58px}
.cvp .pulse svg{width:30px;height:30px}
.cvp .center-toggle{position:absolute;top:50%;left:50%;z-index:4;width:58px;height:58px;display:grid;place-items:center;border-radius:999px;corner-shape:var(--corner-shape);isolation:isolate;overflow:hidden;background:transparent;color:var(--white);opacity:0;visibility:hidden;pointer-events:none;transform:translate(-50%,calc(-50% - 18px)) scale(1)}
.cvp .center-toggle::before{content:"";position:absolute;inset:0;z-index:0;border-radius:inherit;background:rgba(86,86,86,.42);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}
.cvp .center-toggle svg{position:absolute;inset:0;z-index:1;width:30px;height:30px;margin:auto;fill:currentColor}
.cvp .center-toggle .center-play{transform:translateX(2px)}
.cvp .seek .preview{left:50%!important;bottom:clamp(74px,18vh,132px);width:max-content;max-width:min(560px,calc(100vw - 48px))}
.cvp .seek .preview .thumb{display:none}
.cvp .seek .preview .meta{position:static;max-width:100%;padding:10px 16px 11px;gap:10px;background:rgba(86,86,86,.28);-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);transform:none}
.cvp .controls .play,.cvp .controls .volume,.cvp .controls .pip{display:none}
.cvp .controls .full{margin-left:4px}
.cvp .controls .range{display:none}
.cvp .controls .volume:hover,.cvp .controls .volume:focus-within{width:var(--control)}
}
@media (prefers-reduced-motion:reduce){.cvp .shell,.cvp .backdrop,.cvp .close,.cvp .frame{transition:none}.cvp .pulse.show-play,.cvp .pulse.show-pause{animation-duration:1ms}}
`;

const DEFAULT_CHAPTERS: ChapterVideoPlayerChapter[] = [
  { start: 0, title: "Opening" },
  { start: 2.5, title: "Calibre" },
  { start: 5.5, title: "Bracelet" },
  { start: 8.5, title: "Try it on" },
  { start: 11, title: "Contact" },
];

const SPEEDS = [1, 1.25, 1.5, 1.75, 2];

const ChapterVideoPlayer = ({ videoSrc, openLabel = "Open video player", chapters = DEFAULT_CHAPTERS, defaultSpeed = 1, className = "", ariaLabel = "Video player" }: ChapterVideoPlayerProps) => {
  const id = useId();
  const openRef = useRef<HTMLButtonElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const opener = openRef.current;
    if (!root || !opener) return;
    return mountChapterVideoPlayer(root, [opener], id);
  }, [id]);

  return (
    <>
      <style>{STYLE}</style>
      <button
        ref={openRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded="false"
        className={`inline-flex h-[3rem] cursor-pointer items-center gap-[0.75rem] rounded-full bg-card px-[1.5rem] text-[0.875rem] text-foreground outline-none transition-[scale] duration-[260ms] ease-[cubic-bezier(0.165,0.84,0.44,1)] active:scale-[0.96] focus-visible:ring-2 focus-visible:ring-foreground focus-visible:ring-offset-2 ${className}`}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="size-[1rem]">
          <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
          <rect x="2" y="6" width="14" height="12" rx="2" />
        </svg>
        <p className="m-0 leading-none">{openLabel}</p>
      </button>

      <div ref={rootRef} className="cvp" data-media-modal="" role="dialog" aria-modal="true" aria-label={ariaLabel} hidden>
        <div className="backdrop" data-media-close="" aria-hidden="true" />

        <div className="frame">
          <button className="close" type="button" data-media-close="" aria-label="Close video player">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>

          <section className="shell" data-media-shell="">
            <div className="stage" data-media-stage="">
              <video className="video" data-media-video="" data-default-speed={defaultSpeed} data-src={videoSrc} preload="none" playsInline />

              <div className="loader" aria-hidden="true">
                <svg viewBox="0 0 19 19">
                  <path d="M9.5 2.938v2.625m0 7.875v2.624M2.938 9.5h2.625m7.875 0h2.624M4.86 4.86l1.856 1.856m5.569 5.568 1.856 1.856m-9.28 0 1.855-1.856m5.569-5.568L14.14 4.86" strokeLinecap="round" strokeWidth="1.875" />
                </svg>
              </div>

              <div className="shade" aria-hidden="true" />
              <div className="pulse" data-media-pulse="" aria-hidden="true">
                <svg className="pulse-play" viewBox="0 0 36 36">
                  <path d="M11.45 8.68C9.7 7.78 7.7 9 7.7 10.96V25.04C7.7 27 9.7 28.22 11.45 27.32L23.95 20.86C25.96 19.82 27.9 19.12 27.9 18C27.9 16.88 25.96 16.18 23.95 15.14L11.45 8.68Z" />
                </svg>
                <svg className="pulse-pause" viewBox="0 0 36 36">
                  <rect x="10" y="8" width="6.5" height="20" rx="1.75" />
                  <rect x="19.5" y="8" width="6.5" height="20" rx="1.75" />
                </svg>
              </div>

              <button className="center-toggle" type="button" data-media-center-toggle="" aria-label="Play video">
                <svg className="center-play" viewBox="0 0 36 36" aria-hidden="true">
                  <path d="M11.45 8.68C9.7 7.78 7.7 9 7.7 10.96V25.04C7.7 27 9.7 28.22 11.45 27.32L23.95 20.86C25.96 19.82 27.9 19.12 27.9 18C27.9 16.88 25.96 16.18 23.95 15.14L11.45 8.68Z" />
                </svg>
                <svg className="center-pause" viewBox="0 0 36 36" aria-hidden="true">
                  <rect x="10" y="8" width="6.5" height="20" rx="1.75" />
                  <rect x="19.5" y="8" width="6.5" height="20" rx="1.75" />
                </svg>
              </button>

              <div className="seek">
                <div className="preview" data-media-preview-card="" aria-hidden="true">
                  <video className="thumb" data-media-preview-video="" data-src={videoSrc} preload="none" playsInline muted />
                  <div className="meta">
                    <p data-media-preview-time="">0:00</p>
                    <p data-media-preview-title="">Opening</p>
                  </div>
                </div>

                <div className="timeline" data-media-timeline="" role="slider" tabIndex={0} aria-label="Seek video" aria-valuemin={0} aria-valuemax={0} aria-valuenow={0} aria-valuetext="0:00">
                  <div className="track" data-media-chapter-track="" />
                  <div className="scrubber" data-media-scrubber="" />
                </div>
              </div>

              <div className="controls">
                <button className="control play" type="button" data-media-play="" aria-label="Play video">
                  <svg className="morph" viewBox="0 0 36 36" aria-hidden="true">
                    <defs>
                      <filter id={`${id}-round`} data-media-round-filter="" x="-18%" y="-18%" width="136%" height="136%" colorInterpolationFilters="sRGB">
                        <feGaussianBlur in="SourceGraphic" stdDeviation="0.7" result="blur" />
                        <feColorMatrix in="blur" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -10" />
                      </filter>
                    </defs>
                    <path data-media-play-path="" d="M 11 10 L 18 13.74 L 18 22.28 L 11 26 Z M 18 13.74 L 26 18 L 26 18 L 18 22.28 Z" />
                  </svg>
                </button>

                <div className="volume">
                  <button className="control mute" type="button" data-media-mute="" aria-label="Mute video">
                    <svg className="volume-icon volume-low" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
                    </svg>
                    <svg className="volume-icon volume-mid" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
                      <path d="M16 9a5 5 0 0 1 0 6" />
                    </svg>
                    <svg className="volume-icon volume-high" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
                      <path d="M16 9a5 5 0 0 1 0 6" />
                      <path d="M19.364 18.364a9 9 0 0 0 0-12.728" />
                    </svg>
                    <svg className="volume-icon muted" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M11 4.702a.705.705 0 0 0-1.203-.498L6.413 7.587A1.4 1.4 0 0 1 5.416 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.416a1.4 1.4 0 0 1 .997.413l3.383 3.384A.705.705 0 0 0 11 19.298z" />
                      <line x1="22" x2="16" y1="9" y2="15" />
                      <line x1="16" x2="22" y1="9" y2="15" />
                    </svg>
                  </button>
                  <input className="range" data-media-volume="" type="range" min="0" max="1" step="0.01" defaultValue="1" aria-label="Volume" />
                </div>

                <div className="time" aria-live="off">
                  <p data-media-current="">0:00</p>
                  <p aria-hidden="true">/</p>
                  <p data-media-duration="">0:00</p>
                </div>

                <div className="speed" data-media-speed="">
                  <button className="control speed-toggle" type="button" data-media-speed-toggle="" aria-label="Playback speed" aria-expanded="false">
                    <p data-media-speed-label="">1x</p>
                  </button>
                  <div className="speed-menu" data-media-speed-menu="" hidden>
                    {SPEEDS.map((speed) => (
                      <button key={speed} type="button" data-media-speed-option="" data-speed={speed}>
                        {speed}x
                      </button>
                    ))}
                  </div>
                </div>

                <button className="control pip" type="button" data-media-pip="" aria-label="Enter picture in picture">
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M21 9V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v10c0 1.1.9 2 2 2h4" />
                    <rect width="10" height="7" x="12" y="13" rx="2" />
                  </svg>
                </button>

                <button className="control full" type="button" data-media-fullscreen="" aria-label="Enter fullscreen">
                  <svg className="enter" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M8 3H5a2 2 0 0 0-2 2v3" />
                    <path d="M21 8V5a2 2 0 0 0-2-2h-3" />
                    <path d="M3 16v3a2 2 0 0 0 2 2h3" />
                    <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
                  </svg>
                  <svg className="exit" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5" />
                  </svg>
                </button>
              </div>
            </div>

            <ul className="chapters" hidden>
              {chapters.map((chapter) => (
                <li key={chapter.start} data-media-chapter="" data-start={chapter.start} data-title={chapter.title} />
              ))}
            </ul>
          </section>
        </div>
      </div>
    </>
  );
};

export default ChapterVideoPlayer;
