"use client";

import { Fragment, useEffect, useId, useRef } from "react";
import mountLiquidPopover from "./liquidPopoverEngine";

const ICONS: Record<string, string[]> = {
  edit: ["M12 20h9", "M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"],
  duplicate: ["M10 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H10a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2Z", "M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"],
  archive: ["M3 3h18a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z", "M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8", "M10 12h4"],
  trash: ["M10 11v6", "M14 11v6", "M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6", "M3 6h18", "M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"],
  link: ["M10 13a5 5 0 0 0 7.5.5l2-2a5 5 0 0 0-7-7l-1 1", "M14 11a5 5 0 0 0-7.5-.5l-2 2a5 5 0 0 0 7 7l1-1"],
  mail: ["M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z", "M3 7l9 6 9-6"],
  code: ["m18 16 4-4-4-4", "m6 8-4 4 4 4", "m14.5 4-5 16"],
  user: ["M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2", "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z"],
  sliders: ["M20 7h-9", "M14 17H5", "M17 20a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z", "M7 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z"],
  card: ["M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z", "M2 10h20"],
  logout: ["M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4", "m16 17 5-5-5-5", "M21 12H9"],
  download: ["M12 3v12", "m7 10 5 5 5-5", "M5 21h14"],
  heart: ["M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"],
  smile: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z", "M8 14s1.5 2 4 2 4-2 4-2", "M9 9h.01", "M15 9h.01"],
  globe: ["M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20Z", "M2 12h20", "M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10Z"],
};

export type LiquidPopoverItem = { label: string; icon?: string; danger?: boolean; dividerBefore?: boolean };
export type LiquidPopoverReaction = { emoji: string; label: string };

interface LiquidPopoverProps {
  kind?: "menu" | "listbox" | "tooltip";
  trigger?: "dots" | "pill" | "round" | "field" | "avatar" | "reaction";
  triggerLabel?: string;
  triggerIcon?: string;
  fieldLabel?: string;
  initials?: string;
  placement?: "top" | "bottom";
  align?: "start" | "center" | "end";
  items?: LiquidPopoverItem[];
  selected?: string;
  reactions?: LiquidPopoverReaction[];
  account?: { name: string; meta: string };
  tipText?: string;
  tipDoneLabel?: string;
  tipAction?: "copy" | "toggle";
  onSelect?: (label: string) => void;
  className?: string;
  ariaLabel?: string;
}

const STYLE = `
[data-liquid]{--liquid-text:var(--foreground);--liquid-muted:var(--muted-foreground);--liquid-fill:var(--card);--liquid-stroke:color-mix(in srgb,var(--liquid-text) 9%,transparent);--hover-fill:color-mix(in srgb,var(--liquid-text) 9%,var(--liquid-fill));--item-color:var(--liquid-text);--item-muted:var(--liquid-muted);--danger:#ff6467;--liquid-ease:cubic-bezier(0.19,1,0.22,1);--item-height:42px;--panel-min:188px;--pop-y:14px;position:relative;display:inline-grid;place-items:center;isolation:isolate}
@media (max-width:640px){[data-liquid]{--item-height:40px}}
[data-liquid][data-placement=bottom]{--pop-y:-14px}
[data-liquid].is-open,[data-liquid].is-closing{z-index:1}
[data-liquid],[data-liquid] *,[data-liquid] *::before,[data-liquid] *::after{box-sizing:border-box}
[data-liquid] button{margin:0;padding:0;border:0;background:transparent;color:inherit;font:inherit;cursor:pointer}
[data-liquid] p{margin:0}
[data-liquid] .blob{position:absolute;z-index:1;max-width:none;overflow:visible;pointer-events:none}
[data-liquid] .blob path{fill:var(--liquid-fill);stroke:var(--liquid-stroke);stroke-width:1px;vector-effect:non-scaling-stroke}
[data-liquid] .icon{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
[data-liquid] .trigger{position:relative;z-index:3;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border-radius:999px;corner-shape:superellipse(1.2);background:var(--liquid-fill);color:var(--liquid-text);font-size:15px;line-height:1;transition:transform .3s var(--liquid-ease),color .2s ease}
[data-liquid] .trigger:focus-visible{outline:2px solid var(--liquid-text);outline-offset:6px}
[data-liquid] .trigger:active{transform:scale(.96)}
[data-liquid] .trigger.is-icon .dots,[data-liquid] .trigger.is-pill>*,[data-liquid] .trigger.is-round>.icon,[data-liquid] .trigger.is-avatar .initials{opacity:.5;transition:opacity .2s ease}
[data-liquid] .trigger.is-icon:hover .dots,[data-liquid] .trigger.is-icon:focus-visible .dots,[data-liquid] .trigger.is-pill:hover>*,[data-liquid] .trigger.is-pill:focus-visible>*,[data-liquid] .trigger.is-avatar:hover .initials,[data-liquid] .trigger.is-avatar:focus-visible .initials,[data-liquid] .trigger.is-round:hover>.icon,[data-liquid] .trigger.is-round:focus-visible>.icon,[data-liquid] .trigger.is-round[aria-pressed=true]>.icon{opacity:1}
[data-liquid] .trigger.is-icon{width:52px;height:52px;min-height:0;padding:0;border-radius:50%}
[data-liquid] .trigger.is-icon .dots{display:flex;gap:4px}
[data-liquid] .trigger.is-icon .dot{width:4px;height:4px;border-radius:50%;background:currentColor}
[data-liquid] .trigger.is-pill{padding-inline:28px}
[data-liquid] .trigger.is-round{width:44px;height:44px;padding:0;border-radius:50%}
[data-liquid] .trigger.is-round[aria-pressed=true] .icon{fill:currentColor}
[data-liquid] .trigger.is-field{justify-content:flex-start;width:200px;padding:0 14px 0 16px}
[data-liquid] .trigger.is-field .field-label{color:var(--liquid-muted)}
[data-liquid] .trigger.is-field .field-value{flex:1;min-width:0;overflow:hidden;text-align:left;text-overflow:ellipsis;white-space:nowrap}
[data-liquid] .trigger.is-field .chevron{flex:none;color:var(--liquid-muted);transition:rotate .3s var(--liquid-ease)}
[data-liquid].is-open .trigger.is-icon .dots,[data-liquid].is-open .trigger.is-pill>*,[data-liquid].is-open .trigger.is-round>.icon,[data-liquid].is-open .trigger.is-avatar .initials{opacity:1}
[data-liquid].is-open .trigger .chevron{rotate:180deg}
[data-liquid] .trigger.is-avatar{width:56px;height:56px}
[data-liquid] .trigger.is-avatar .initials{font-size:17px}
[data-liquid] .trigger.is-reaction .picked{display:none;font-size:22px;line-height:1}
[data-liquid] .trigger.is-reaction[data-picked]>.icon{display:none}
[data-liquid] .trigger.is-reaction[data-picked] .picked{display:block}
[data-liquid] .panel{position:absolute;top:0;left:0;z-index:2;display:grid;width:max-content;min-width:max(var(--panel-min),var(--trigger-match,0px));max-width:min(320px,100vw - 40px);padding:4px;border-radius:20px;corner-shape:superellipse(1.2);font-size:15px;color:var(--liquid-text);pointer-events:none;isolation:isolate}
[data-liquid] .panel[hidden]{display:none}
[data-liquid] .panel.is-measuring{visibility:hidden}
[data-liquid] .panel::before{content:"";position:absolute;top:0;left:0;z-index:0;width:var(--hover-w,0px);height:var(--hover-h,0px);border-radius:var(--hover-r,17px);corner-shape:superellipse(1.2);background:var(--hover-fill);opacity:0;pointer-events:none;transform:translate3d(var(--hover-x,0px),var(--hover-y,0px),0);transition:transform .32s var(--liquid-ease),width .32s var(--liquid-ease),height .32s var(--liquid-ease),opacity .16s ease}
[data-liquid] .panel.is-hover-instant::before{transition:none}
[data-liquid] .panel.is-hover-visible::before{opacity:1}
[data-liquid] .panel>*{position:relative;z-index:1}
[data-liquid].is-open .panel{pointer-events:auto}
[data-liquid][data-content=in] .panel>*{animation:liquid-pop-motion .38s cubic-bezier(.34,1.56,.64,1) both,liquid-pop-visual .22s var(--liquid-ease) both;animation-delay:var(--in-delay,0ms)}
@media (hover:none),(pointer:coarse){[data-liquid][data-content=in] .panel>*{animation-name:liquid-pop-motion,liquid-pop-opacity}}
[data-liquid][data-content=out] .panel>*{animation:liquid-pop-out .22s ease both;animation-delay:var(--out-delay,0ms)}
@media (hover:none),(pointer:coarse){[data-liquid][data-content=out] .panel>*{animation-name:liquid-pop-out-mobile}}
[data-liquid] .item{display:grid;grid-template-columns:20px minmax(0,1fr);align-items:center;gap:10px;width:100%;min-height:var(--item-height);padding:0 10px;border-radius:17px;corner-shape:superellipse(1.2);color:var(--item-color);line-height:1;text-align:left;white-space:nowrap;transition:background-color .2s ease,color .2s ease,transform .2s ease}
[data-liquid] .item:focus-visible{background:var(--hover-fill);outline:2px solid color-mix(in srgb,var(--liquid-text) 28%,transparent);outline-offset:-2px}
[data-liquid] .item:active{transform:scale(.985)}
[data-liquid] .item .icon{color:var(--item-muted)}
[data-liquid] .item.is-danger,[data-liquid] .item.is-danger .icon{color:var(--danger)}
[data-liquid] .item.option{grid-template-columns:minmax(0,1fr) 18px}
[data-liquid] .item.option .check{width:16px;height:16px;color:var(--item-color);stroke-width:2.2;opacity:0}
[data-liquid] .item.option[aria-selected=true] .check{opacity:1}
[data-liquid] .divider{display:block;height:1px;margin:4px 8px;background:color-mix(in srgb,var(--liquid-text) 12%,transparent)}
[data-liquid] .tip{--panel-min:0px;padding:9px 12px;border-radius:14px;font-size:14px;line-height:1.1;white-space:nowrap}
[data-liquid] .visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
[data-liquid] .panel .title{font-size:15px;line-height:1.2}
[data-liquid] .panel .meta{color:var(--liquid-muted);font-size:13px;line-height:1.2}
[data-liquid] .account{--panel-min:230px}
[data-liquid] .account .who{display:grid;gap:5px;padding:10px 10px 8px}
[data-liquid] .reactions{--panel-min:0px;display:flex;padding:4px;border-radius:999px}
[data-liquid] .reactions .reaction{display:grid;width:40px;height:40px;place-items:center;border-radius:999px;font-size:22px;line-height:1}
[data-liquid] .reactions .reaction p{transition:scale .25s cubic-bezier(.19,1,.22,1)}
[data-liquid] .reactions .reaction:hover p,[data-liquid] .reactions .reaction:focus-visible p{scale:1.18}
[data-liquid] .reactions .reaction:focus-visible{background:var(--hover-fill);outline:2px solid color-mix(in srgb,var(--liquid-text) 28%,transparent);outline-offset:-2px}
@keyframes liquid-pop-motion{from{translate:0 var(--pop-y)}to{translate:0 0}}
@keyframes liquid-pop-visual{from{opacity:0;filter:blur(8px)}to{opacity:1;filter:blur(0)}}
@keyframes liquid-pop-opacity{from{opacity:0}to{opacity:1}}
@keyframes liquid-pop-out{from{opacity:1;filter:blur(0);translate:0 0}to{opacity:0;filter:blur(8px);translate:0 var(--pop-y)}}
@keyframes liquid-pop-out-mobile{from{opacity:1;translate:0 0}to{opacity:0;translate:0 var(--pop-y)}}
@media (prefers-reduced-motion:reduce){[data-liquid] .panel>*{animation:none!important}}
`;

const Icon = ({ name, className = "icon" }: { name: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    {(ICONS[name] || []).map((d) => (
      <path key={d} d={d} />
    ))}
  </svg>
);

const LiquidPopover = ({
  kind = "menu",
  trigger = "dots",
  triggerLabel = "Open actions",
  triggerIcon = "link",
  fieldLabel,
  initials = "JD",
  placement = "top",
  align = "center",
  items = [],
  selected,
  reactions,
  account,
  tipText = "Copy link",
  tipDoneLabel,
  tipAction,
  onSelect,
  className = "",
  ariaLabel,
}: LiquidPopoverProps) => {
  const id = useId();
  const panelId = `${id}-panel`;
  const rootRef = useRef<HTMLDivElement>(null);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return mountLiquidPopover(root, (label) => onSelectRef.current?.(label));
  }, []);

  const current = selected ?? items[0]?.label;
  const isTooltip = kind === "tooltip";
  const isListbox = kind === "listbox";
  const triggerClass = { dots: "is-icon", pill: "is-pill", round: "is-round", field: "is-field", avatar: "is-round is-avatar", reaction: "is-round is-reaction" }[trigger];

  return (
    <div ref={rootRef} data-liquid="" data-liquid-kind={kind} data-placement={placement} data-align={align} data-tip-action={tipAction} className={className}>
      <style>{STYLE}</style>
      <svg className="blob" data-liquid-blob="" aria-hidden="true" focusable="false">
        <path />
      </svg>
      <button
        type="button"
        data-liquid-trigger=""
        data-open-label={trigger === "dots" ? triggerLabel : undefined}
        data-close-label={trigger === "dots" ? "Close actions" : undefined}
        aria-label={isListbox ? undefined : isTooltip ? undefined : triggerLabel}
        aria-labelledby={isTooltip ? panelId : isListbox ? `${id}-label ${id}-value` : undefined}
        aria-haspopup={isTooltip ? undefined : isListbox ? "listbox" : "menu"}
        aria-expanded={isTooltip ? undefined : false}
        aria-controls={isTooltip ? undefined : panelId}
        aria-pressed={tipAction === "toggle" ? false : undefined}
        className={`trigger ${triggerClass}`}
      >
        {trigger === "dots" && (
          <div className="dots" aria-hidden="true">
            <div className="dot" />
            <div className="dot" />
            <div className="dot" />
          </div>
        )}
        {trigger === "pill" && <p>{triggerLabel}</p>}
        {trigger === "round" && <Icon name={triggerIcon} />}
        {trigger === "avatar" && (
          <p className="initials" aria-hidden="true">
            {initials}
          </p>
        )}
        {trigger === "reaction" && (
          <>
            <Icon name="smile" />
            <p className="picked" data-picked="" aria-hidden="true" />
          </>
        )}
        {trigger === "field" && (
          <>
            {triggerIcon && !fieldLabel && <Icon name={triggerIcon} />}
            {fieldLabel ? (
              <p className="field-label" id={`${id}-label`}>
                {fieldLabel}
              </p>
            ) : (
              <p className="visually-hidden" id={`${id}-label`}>
                {triggerLabel}
              </p>
            )}
            <p className="field-value" id={`${id}-value`} data-liquid-value="">
              {current}
            </p>
            <svg className="icon chevron" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </>
        )}
      </button>
      {isTooltip ? (
        <div className="panel tip" id={panelId} data-liquid-panel="" role="tooltip" hidden>
          <p data-tip-text="" data-done-label={tipDoneLabel}>
            {tipText}
          </p>
        </div>
      ) : (
        <div
          className={`panel${account ? " account" : ""}${reactions ? " reactions" : ""}`}
          id={panelId}
          data-liquid-panel=""
          data-orientation={reactions ? "horizontal" : undefined}
          aria-orientation={reactions ? "horizontal" : undefined}
          role={isListbox ? "listbox" : "menu"}
          aria-label={ariaLabel ?? triggerLabel}
          hidden
        >
          {account && (
            <div className="who">
              <p className="title">{account.name}</p>
              <p className="meta">{account.meta}</p>
            </div>
          )}
          {reactions
            ? reactions.map((reaction) => (
                <button key={reaction.label} className="reaction" type="button" role="menuitem" tabIndex={-1} aria-label={reaction.label} data-emoji={reaction.emoji} data-liquid-item="" data-liquid-close="">
                  <p aria-hidden="true">{reaction.emoji}</p>
                </button>
              ))
            : items.map((item) => (
                <Fragment key={item.label}>
                  {item.dividerBefore && <div className="divider" aria-hidden="true" />}
                  {isListbox ? (
                    <button className="item option" type="button" role="option" tabIndex={-1} aria-selected={item.label === current} data-label={item.label} data-liquid-item="" data-liquid-close="">
                      <p>{item.label}</p>
                      <svg className="icon check" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                        <path d="M20 6 9 17l-5-5" />
                      </svg>
                    </button>
                  ) : (
                    <button className={`item${item.danger ? " is-danger" : ""}`} type="button" role="menuitem" tabIndex={-1} data-label={item.label} data-liquid-item="" data-liquid-close="">
                      {item.icon ? <Icon name={item.icon} /> : <div />}
                      <p>{item.label}</p>
                    </button>
                  )}
                </Fragment>
              ))}
        </div>
      )}
    </div>
  );
};

export default LiquidPopover;
