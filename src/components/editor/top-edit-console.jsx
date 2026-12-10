import classNames from "classnames";
import { useContext, useState } from "react";
import { EditorContext } from "utils/contexts/editor";

import {
  BUBBLE_PALETTE_PRESETS,
  CARD_THEME_PRESETS,
  RESOURCE_STYLE_PRESETS,
  TOP_BAR_PRESETS,
} from "utils/appearance";

const svgBase = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

function MonoIcon({ name, className = "w-3.5 h-3.5 shrink-0" }) {
  switch (name) {
    case "sliders":
      return (
        <svg {...svgBase} className={className}>
          <line x1="4" y1="6" x2="20" y2="6" />
          <circle cx="9" cy="6" r="2" fill="currentColor" stroke="none" />
          <line x1="4" y1="12" x2="20" y2="12" />
          <circle cx="15" cy="12" r="2" fill="currentColor" stroke="none" />
          <line x1="4" y1="18" x2="20" y2="18" />
          <circle cx="11" cy="18" r="2" fill="currentColor" stroke="none" />
        </svg>
      );
    case "save":
      return (
        <svg {...svgBase} className={className}>
          <path d="M5 4h11l3 3v12a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4z" />
          <path d="M8 4v5h7V4" />
          <rect x="8" y="14" width="8" height="6" rx="0.5" />
        </svg>
      );
    case "close":
      return (
        <svg {...svgBase} className={className}>
          <line x1="6" y1="6" x2="18" y2="18" />
          <line x1="18" y1="6" x2="6" y2="18" />
        </svg>
      );
    case "bento":
      return (
        <svg {...svgBase} className={className}>
          <rect x="3" y="3" width="8" height="8" rx="1.5" />
          <rect x="13" y="3" width="8" height="5" rx="1.5" />
          <rect x="13" y="10" width="8" height="11" rx="1.5" />
          <rect x="3" y="13" width="8" height="8" rx="1.5" />
        </svg>
      );
    case "clock":
      return (
        <svg {...svgBase} className={className}>
          <circle cx="12" cy="12" r="9" />
          <polyline points="12 7 12 12 15.5 14" />
        </svg>
      );
    case "compact":
      return (
        <svg {...svgBase} className={className}>
          <rect x="3" y="8" width="18" height="8" rx="4" />
          <line x1="7" y1="12" x2="11" y2="12" />
          <line x1="14" y1="12" x2="17" y2="12" />
        </svg>
      );
    case "flat":
      return (
        <svg {...svgBase} className={className}>
          <line x1="4" y1="10" x2="20" y2="10" />
          <line x1="4" y1="15" x2="14" y2="15" />
        </svg>
      );
    case "glass":
      return (
        <svg {...svgBase} className={className}>
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <line x1="8" y1="16" x2="16" y2="8" />
          <line x1="8" y1="11" x2="11" y2="8" />
        </svg>
      );
    case "solid":
      return (
        <svg {...svgBase} className={className}>
          <rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" fillOpacity="0.22" />
          <rect x="4" y="4" width="16" height="16" rx="2.5" />
        </svg>
      );
    case "transparent":
      return (
        <svg {...svgBase} className={className}>
          <rect x="4" y="4" width="16" height="16" rx="3" strokeDasharray="3 2.5" />
        </svg>
      );
    case "dark":
      return (
        <svg {...svgBase} className={className}>
          <path d="M19.5 14.5A7.5 7.5 0 0 1 9.5 4.5a7.5 7.5 0 1 0 10 10z" />
        </svg>
      );
    case "default":
      return (
        <svg {...svgBase} className={className}>
          <rect x="4" y="6" width="16" height="4" rx="1" />
          <line x1="4" y1="15" x2="20" y2="15" />
          <line x1="4" y1="19" x2="14" y2="19" />
        </svg>
      );
    case "capsule":
      return (
        <svg {...svgBase} className={className}>
          <rect x="3" y="6" width="18" height="12" rx="6" />
          <circle cx="9" cy="12" r="2.2" />
          <line x1="13.5" y1="10.5" x2="17.5" y2="10.5" />
          <line x1="13.5" y1="13.5" x2="16.5" y2="13.5" />
        </svg>
      );
    case "ring":
      return (
        <svg {...svgBase} className={className}>
          <circle cx="12" cy="12" r="8.5" strokeOpacity="0.3" />
          <path d="M12 3.5a8.5 8.5 0 1 1-6.5 14" />
          <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
        </svg>
      );
    case "neon":
      return (
        <svg {...svgBase} className={className}>
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <polyline points="7 14 10 10 13 13 17 9" />
        </svg>
      );
    case "plus":
      return (
        <svg {...svgBase} className={className}>
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      );
    case "sort":
      return (
        <svg {...svgBase} className={className}>
          <polyline points="7 8 10 5 13 8" />
          <line x1="10" y1="5" x2="10" y2="19" />
          <polyline points="11 16 14 19 17 16" />
          <line x1="14" y1="5" x2="14" y2="19" />
        </svg>
      );
    case "wallpaper":
      return (
        <svg {...svgBase} className={className}>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <circle cx="8.5" cy="10" r="1.5" />
          <path d="M21 15l-4.5-4.5L9 18" />
        </svg>
      );
    case "refresh":
      return (
        <svg {...svgBase} className={className}>
          <path d="M20 11a8 8 0 0 0-14.5-4.5L4 8" />
          <polyline points="4 4 4 8 8 8" />
          <path d="M4 13a8 8 0 0 0 14.5 4.5L20 16" />
          <polyline points="20 20 20 16 16 16" />
        </svg>
      );
    case "backup":
      return (
        <svg {...svgBase} className={className}>
          <path d="M3 12a9 9 0 1 0 3-6.7L4 7" />
          <polyline points="4 3 4 7 8 7" />
          <polyline points="12 7 12 12 15 14" />
        </svg>
      );
    case "settings":
      return (
        <svg {...svgBase} className={className}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
        </svg>
      );
    default:
      return null;
  }
}

export default function TopEditConsole() {
  const {
    enabled,
    editMode,
    setEditMode,
    isLoadingConfig,
    isSaving,
    isRefreshingIcons,
    refreshIconCache,
    appearanceDraft,
    appearanceDirty,
    updateAppearanceDraft,
    saveAppearance,
    openPanel,
    openAddBookmark,
    openAddService,
  } = useContext(EditorContext);
  const [sliderTab, setSliderTab] = useState("appearance");

  if (!enabled || !editMode) {
    return null;
  }

  const headerOpacityPct = Math.round((appearanceDraft.header_opacity ?? 0.52) * 100);
  const cardOpacityPct = Math.round((appearanceDraft.card_opacity ?? 0.65) * 100);
  const bgBlurPx = Math.round(appearanceDraft.bg_blur ?? 16);
  const bgOverlayPct = Math.round((appearanceDraft.bg_overlay ?? 0.2) * 100);
  const datetimeGapPx = Math.round(appearanceDraft.datetime_gap ?? 48);
  const bubbleEnabled = appearanceDraft.bubble_enabled !== false;
  const bubbleCount = Math.round(appearanceDraft.bubble_count ?? 50);
  const bubbleSpeed = Number(appearanceDraft.bubble_speed ?? 0.3);
  const bubbleSize = Math.round(appearanceDraft.bubble_size ?? 75);
  const bubbleOpacityPct = Math.round((appearanceDraft.bubble_opacity ?? 0.5) * 100);
  const bubblePalette = appearanceDraft.bubble_palette || "pastel";

  return (
    <section
      id="web-editor-toolbar"
      role="region"
      aria-label="可视化编辑工具栏"
      className="mx-5 sm:mx-9 mt-3 z-30 rounded-2xl border border-white/60 dark:border-white/15 bg-white/85 dark:bg-theme-900/85 backdrop-blur-xl backdrop-saturate-150 shadow-xl text-theme-800 dark:text-theme-100 p-4 space-y-3.5"
    >
      {/* Header Row: Status + Save / Exit */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-theme-200/80 dark:border-theme-700/80">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
          </span>
          <MonoIcon name="sliders" className="w-4 h-4 text-theme-700 dark:text-theme-200 shrink-0" />
          <span className="text-sm font-semibold text-theme-900 dark:text-white">编辑模式 (已开启)</span>
          {isLoadingConfig && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-theme-200/80 dark:bg-theme-700 text-theme-600 dark:text-theme-300">
              同步配置中...
            </span>
          )}
          {appearanceDirty && (
            <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-200 font-medium">
              样式已修改 · 待保存
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={saveAppearance}
            className={classNames(
              "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer disabled:opacity-50",
              appearanceDirty
                ? "bg-emerald-600 hover:bg-emerald-500 text-white shadow-md shadow-emerald-600/20"
                : "bg-sky-600 hover:bg-sky-500 text-white shadow-sm",
            )}
          >
            <MonoIcon name="save" className="w-3.5 h-3.5 shrink-0" />
            <span>{isSaving ? "保存中..." : "保存修改"}</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => setEditMode(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-theme-200/80 hover:bg-rose-100 hover:text-rose-700 dark:bg-theme-700/80 dark:hover:bg-rose-950/70 dark:hover:text-rose-200 text-theme-700 dark:text-theme-200 transition-colors cursor-pointer"
          >
            <MonoIcon name="close" className="w-3.5 h-3.5 shrink-0" />
            <span>退出编辑</span>
          </button>
        </div>
      </div>

      {/* Bento 2-Column Body: Style Switcher + Real-time Sliders */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
        {/* Left Bento Tile: Style Preset Switcher */}
        <div className="rounded-xl border border-theme-200/80 dark:border-theme-700/80 bg-white/65 dark:bg-theme-800/55 p-3 space-y-2.5">
          <div>
            <div className="text-[11px] font-semibold text-theme-600 dark:text-theme-300 mb-1.5">顶栏风格预设</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="radiogroup" aria-label="顶栏风格选择">
              {TOP_BAR_PRESETS.map((preset) => {
                const selected = appearanceDraft.top_bar_style === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => updateAppearanceDraft({ top_bar_style: preset.id })}
                    className={classNames(
                      "inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer truncate",
                      selected
                        ? "border-sky-500 bg-sky-600 text-white shadow-xs"
                        : "border-theme-200 dark:border-theme-700 bg-white/80 dark:bg-theme-900/60 text-theme-700 dark:text-theme-200 hover:border-sky-400",
                    )}
                  >
                    <MonoIcon name={preset.id} className="w-3.5 h-3.5 shrink-0 opacity-85" />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-theme-600 dark:text-theme-300 mb-1.5">卡片主题预设</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="radiogroup" aria-label="卡片主题选择">
              {CARD_THEME_PRESETS.map((preset) => {
                const selected = appearanceDraft.card_theme === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => updateAppearanceDraft({ card_theme: preset.id })}
                    className={classNames(
                      "inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer truncate",
                      selected
                        ? "border-sky-500 bg-sky-600 text-white shadow-xs"
                        : "border-theme-200 dark:border-theme-700 bg-white/80 dark:bg-theme-900/60 text-theme-700 dark:text-theme-200 hover:border-sky-400",
                    )}
                  >
                    <MonoIcon name={preset.id} className="w-3.5 h-3.5 shrink-0 opacity-85" />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="text-[11px] font-semibold text-theme-600 dark:text-theme-300 mb-1.5">资源监控风格</div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="radiogroup" aria-label="资源监控风格选择">
              {RESOURCE_STYLE_PRESETS.map((preset) => {
                const selected = (appearanceDraft.resource_style || "default") === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    onClick={() => updateAppearanceDraft({ resource_style: preset.id })}
                    className={classNames(
                      "inline-flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer truncate",
                      selected
                        ? "border-sky-500 bg-sky-600 text-white shadow-xs"
                        : "border-theme-200 dark:border-theme-700 bg-white/80 dark:bg-theme-900/60 text-theme-700 dark:text-theme-200 hover:border-sky-400",
                    )}
                  >
                    <MonoIcon name={preset.id} className="w-3.5 h-3.5 shrink-0 opacity-85" />
                    <span className="truncate">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Bento Tile: Tabbed Real-time Controls (Appearance & Layout / Dynamic Bubbles) */}
        <div className="rounded-xl border border-theme-200/80 dark:border-theme-700/80 bg-white/65 dark:bg-theme-800/55 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg bg-theme-200/70 dark:bg-theme-900/70 p-0.5 text-[11px] font-medium">
              <button
                type="button"
                onClick={() => setSliderTab("appearance")}
                className={classNames(
                  "px-2.5 py-1 rounded-md transition-colors cursor-pointer",
                  sliderTab === "appearance"
                    ? "bg-white dark:bg-theme-700 text-theme-900 dark:text-white shadow-xs"
                    : "text-theme-600 dark:text-theme-400 hover:text-theme-800 dark:hover:text-theme-200",
                )}
              >
                透明与布局
              </button>
              <button
                type="button"
                onClick={() => setSliderTab("bubbles")}
                className={classNames(
                  "px-2.5 py-1 rounded-md transition-colors cursor-pointer",
                  sliderTab === "bubbles"
                    ? "bg-white dark:bg-theme-700 text-theme-900 dark:text-white shadow-xs"
                    : "text-theme-600 dark:text-theme-400 hover:text-theme-800 dark:hover:text-theme-200",
                )}
              >
                动态泡泡背景
              </button>
            </div>

            {sliderTab === "bubbles" && (
              <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-theme-700 dark:text-theme-200 cursor-pointer select-none">
                <input
                  id="toggle-bubble-enabled"
                  type="checkbox"
                  checked={bubbleEnabled}
                  onChange={(e) => updateAppearanceDraft({ bubble_enabled: e.target.checked })}
                  className="rounded accent-sky-600 cursor-pointer"
                />
                <span>{bubbleEnabled ? "已开启" : "已关闭"}</span>
              </label>
            )}
          </div>

          {sliderTab === "appearance" ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2.5">
              <div>
                <div className="flex items-center justify-between text-[11px] font-medium text-theme-700 dark:text-theme-200 mb-1">
                  <label htmlFor="slider-header-opacity">顶栏透明度</label>
                  <span className="tabular-nums font-semibold text-sky-600 dark:text-sky-400">{headerOpacityPct}%</span>
                </div>
                <input
                  id="slider-header-opacity"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={headerOpacityPct}
                  onChange={(e) => updateAppearanceDraft({ header_opacity: Number(e.target.value) / 100 })}
                  className="w-full accent-sky-600 cursor-pointer h-1.5"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-medium text-theme-700 dark:text-theme-200 mb-1">
                  <label htmlFor="slider-card-opacity">卡片透明度</label>
                  <span className="tabular-nums font-semibold text-sky-600 dark:text-sky-400">{cardOpacityPct}%</span>
                </div>
                <input
                  id="slider-card-opacity"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={cardOpacityPct}
                  onChange={(e) => updateAppearanceDraft({ card_opacity: Number(e.target.value) / 100 })}
                  className="w-full accent-sky-600 cursor-pointer h-1.5"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-medium text-theme-700 dark:text-theme-200 mb-1">
                  <label htmlFor="slider-bg-blur">毛玻璃模糊度</label>
                  <span className="tabular-nums font-semibold text-sky-600 dark:text-sky-400">{bgBlurPx}px</span>
                </div>
                <input
                  id="slider-bg-blur"
                  type="range"
                  min="0"
                  max="32"
                  step="1"
                  value={bgBlurPx}
                  onChange={(e) => updateAppearanceDraft({ bg_blur: Number(e.target.value) })}
                  className="w-full accent-sky-600 cursor-pointer h-1.5"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-[11px] font-medium text-theme-700 dark:text-theme-200 mb-1">
                  <label htmlFor="slider-bg-overlay">壁纸遮罩度</label>
                  <span className="tabular-nums font-semibold text-sky-600 dark:text-sky-400">{bgOverlayPct}%</span>
                </div>
                <input
                  id="slider-bg-overlay"
                  type="range"
                  min="0"
                  max="80"
                  step="1"
                  value={bgOverlayPct}
                  onChange={(e) => updateAppearanceDraft({ bg_overlay: Number(e.target.value) / 100 })}
                  className="w-full accent-sky-600 cursor-pointer h-1.5"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex items-center justify-between text-[11px] font-medium text-theme-700 dark:text-theme-200 mb-1">
                  <label htmlFor="slider-datetime-gap">日期与搜索框间距</label>
                  <div className="flex items-center gap-2">
                    <span className="tabular-nums font-semibold text-sky-600 dark:text-sky-400">{datetimeGapPx}px</span>
                    {datetimeGapPx !== 48 && (
                      <button
                        type="button"
                        onClick={() => updateAppearanceDraft({ datetime_gap: 48 })}
                        className="text-[10px] px-1.5 py-0.5 rounded bg-theme-200/70 hover:bg-theme-300/70 dark:bg-theme-700/70 dark:hover:bg-theme-600/70 text-theme-600 dark:text-theme-300 cursor-pointer"
                      >
                        默认
                      </button>
                    )}
                  </div>
                </div>
                <input
                  id="slider-datetime-gap"
                  type="range"
                  min="0"
                  max="300"
                  step="1"
                  value={datetimeGapPx}
                  onChange={(e) => updateAppearanceDraft({ datetime_gap: Number(e.target.value) })}
                  className="w-full accent-sky-600 cursor-pointer h-1.5"
                />
              </div>
            </div>
          ) : (
            <div className={classNames("space-y-2.5", !bubbleEnabled && "opacity-50 pointer-events-none")}>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5" role="radiogroup" aria-label="动态泡泡配色选择">
                {BUBBLE_PALETTE_PRESETS.map((preset) => {
                  const selected = bubblePalette === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => updateAppearanceDraft({ bubble_palette: preset.id })}
                      className={classNames(
                        "px-2 py-1 rounded-lg text-[11px] font-medium border transition-all cursor-pointer truncate",
                        selected
                          ? "border-sky-500 bg-sky-600 text-white shadow-xs"
                          : "border-theme-200 dark:border-theme-700 bg-white/80 dark:bg-theme-900/60 text-theme-700 dark:text-theme-200 hover:border-sky-400",
                      )}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-2">
                <div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-theme-700 dark:text-theme-200 mb-1">
                    <label htmlFor="slider-bubble-count">泡泡数量</label>
                    <span className="tabular-nums font-semibold text-sky-600 dark:text-sky-400">{bubbleCount} 个</span>
                  </div>
                  <input
                    id="slider-bubble-count"
                    type="range"
                    min="0"
                    max="120"
                    step="1"
                    value={bubbleCount}
                    onChange={(e) => updateAppearanceDraft({ bubble_count: Number(e.target.value) })}
                    className="w-full accent-sky-600 cursor-pointer h-1.5"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-theme-700 dark:text-theme-200 mb-1">
                    <label htmlFor="slider-bubble-speed">漂浮速度</label>
                    <span className="tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                      {bubbleSpeed.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    id="slider-bubble-speed"
                    type="range"
                    min="0.1"
                    max="2.0"
                    step="0.05"
                    value={bubbleSpeed}
                    onChange={(e) => updateAppearanceDraft({ bubble_speed: Number(e.target.value) })}
                    className="w-full accent-sky-600 cursor-pointer h-1.5"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-theme-700 dark:text-theme-200 mb-1">
                    <label htmlFor="slider-bubble-size">最大尺寸</label>
                    <span className="tabular-nums font-semibold text-sky-600 dark:text-sky-400">{bubbleSize}px</span>
                  </div>
                  <input
                    id="slider-bubble-size"
                    type="range"
                    min="15"
                    max="140"
                    step="5"
                    value={bubbleSize}
                    onChange={(e) => updateAppearanceDraft({ bubble_size: Number(e.target.value) })}
                    className="w-full accent-sky-600 cursor-pointer h-1.5"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between text-[11px] font-medium text-theme-700 dark:text-theme-200 mb-1">
                    <label htmlFor="slider-bubble-opacity">光斑亮度</label>
                    <span className="tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                      {bubbleOpacityPct}%
                    </span>
                  </div>
                  <input
                    id="slider-bubble-opacity"
                    type="range"
                    min="10"
                    max="100"
                    step="5"
                    value={bubbleOpacityPct}
                    onChange={(e) => updateAppearanceDraft({ bubble_opacity: Number(e.target.value) / 100 })}
                    className="w-full accent-sky-600 cursor-pointer h-1.5"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Quick Action Bar */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => openPanel("add-group")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-theme-100 hover:bg-theme-200 dark:bg-theme-800 dark:hover:bg-theme-700 border border-theme-200/80 dark:border-theme-700 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
        >
          <MonoIcon name="plus" className="w-3.5 h-3.5 opacity-75" />
          <span>添加分组</span>
        </button>

        <button
          type="button"
          onClick={() => openPanel("groups")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-theme-100 hover:bg-theme-200 dark:bg-theme-800 dark:hover:bg-theme-700 border border-theme-200/80 dark:border-theme-700 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
        >
          <MonoIcon name="sort" className="w-3.5 h-3.5 opacity-75" />
          <span>分组排序</span>
        </button>

        <button
          type="button"
          onClick={() => openPanel("wallpaper")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-theme-100 hover:bg-theme-200 dark:bg-theme-800 dark:hover:bg-theme-700 border border-theme-200/80 dark:border-theme-700 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
        >
          <MonoIcon name="wallpaper" className="w-3.5 h-3.5 opacity-75" />
          <span>壁纸设置</span>
        </button>

        <button
          type="button"
          disabled={isRefreshingIcons}
          onClick={refreshIconCache}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-theme-100 hover:bg-theme-200 dark:bg-theme-800 dark:hover:bg-theme-700 border border-theme-200/80 dark:border-theme-700 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer disabled:opacity-50"
        >
          <MonoIcon name="refresh" className={classNames("w-3.5 h-3.5 opacity-75", isRefreshingIcons && "animate-spin")} />
          <span>{isRefreshingIcons ? "刷新中..." : "刷新图标缓存"}</span>
        </button>

        <button
          type="button"
          onClick={() => openPanel("backups")}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-theme-100 hover:bg-theme-200 dark:bg-theme-800 dark:hover:bg-theme-700 border border-theme-200/80 dark:border-theme-700 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
        >
          <MonoIcon name="backup" className="w-3.5 h-3.5 opacity-75" />
          <span>备份管理</span>
        </button>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openAddBookmark("")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-theme-100 hover:bg-theme-200 dark:bg-theme-800 dark:hover:bg-theme-700 border border-theme-200/80 dark:border-theme-700 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
          >
            <MonoIcon name="plus" className="w-3.5 h-3.5 opacity-75" />
            <span>新增书签</span>
          </button>

          <button
            type="button"
            onClick={() => openAddService([])}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-theme-100 hover:bg-theme-200 dark:bg-theme-800 dark:hover:bg-theme-700 border border-theme-200/80 dark:border-theme-700 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
          >
            <MonoIcon name="plus" className="w-3.5 h-3.5 opacity-75" />
            <span>新增服务</span>
          </button>

          <button
            type="button"
            onClick={() => openPanel("settings")}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-theme-100 hover:bg-theme-200 dark:bg-theme-800 dark:hover:bg-theme-700 border border-theme-200/80 dark:border-theme-700 text-theme-700 dark:text-theme-200 transition-colors cursor-pointer"
          >
            <MonoIcon name="settings" className="w-3.5 h-3.5 opacity-75" />
            <span>系统设置</span>
          </button>
        </div>
      </div>
    </section>
  );
}
