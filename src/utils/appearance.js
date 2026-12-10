export const DEFAULT_APPEARANCE = {
  top_bar_style: "bento",
  card_theme: "glass",
  header_opacity: 0.52,
  card_opacity: 0.65,
  bg_blur: 16,
  bg_overlay: 0.2,
  datetime_offset: 60,
};

export const TOP_BAR_PRESETS = [
  { id: "bento", label: "Bento玻璃" },
  { id: "clock", label: "极简时钟" },
  { id: "compact", label: "紧凑微标" },
  { id: "flat", label: "极简扁平" },
];

export const CARD_THEME_PRESETS = [
  { id: "glass", label: "默认毛玻璃" },
  { id: "solid", label: "经典实体" },
  { id: "transparent", label: "超薄高透" },
  { id: "dark", label: "深色磨砂" },
];

function clamp(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

export function normalizeAppearance(raw) {
  if (!raw || typeof raw !== "object") {
    return { ...DEFAULT_APPEARANCE };
  }
  const topBarValid = TOP_BAR_PRESETS.some((p) => p.id === raw.top_bar_style);
  const cardThemeValid = CARD_THEME_PRESETS.some((p) => p.id === raw.card_theme);

  return {
    top_bar_style: topBarValid ? raw.top_bar_style : DEFAULT_APPEARANCE.top_bar_style,
    card_theme: cardThemeValid ? raw.card_theme : DEFAULT_APPEARANCE.card_theme,
    header_opacity: Math.round(clamp(raw.header_opacity, 0, 1, DEFAULT_APPEARANCE.header_opacity) * 100) / 100,
    card_opacity: Math.round(clamp(raw.card_opacity, 0, 1, DEFAULT_APPEARANCE.card_opacity) * 100) / 100,
    bg_blur: Math.round(clamp(raw.bg_blur, 0, 32, DEFAULT_APPEARANCE.bg_blur)),
    bg_overlay: Math.round(clamp(raw.bg_overlay, 0, 0.8, DEFAULT_APPEARANCE.bg_overlay) * 100) / 100,
    datetime_offset: Math.round(clamp(raw.datetime_offset, -200, 200, DEFAULT_APPEARANCE.datetime_offset)),
  };
}

export function applyAppearanceToDocument(appearance, active = true) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;

  if (!active) {
    html.removeAttribute("data-appearance-active");
    html.removeAttribute("data-top-bar-style");
    html.removeAttribute("data-card-theme");
    html.style.removeProperty("--header-opacity");
    html.style.removeProperty("--card-opacity");
    html.style.removeProperty("--bg-blur");
    html.style.removeProperty("--bg-overlay");
    html.style.removeProperty("--datetime-offset");
    return;
  }

  const normalized = normalizeAppearance(appearance);
  html.setAttribute("data-appearance-active", "true");
  html.setAttribute("data-top-bar-style", normalized.top_bar_style);
  html.setAttribute("data-card-theme", normalized.card_theme);
  html.style.setProperty("--header-opacity", String(normalized.header_opacity));
  html.style.setProperty("--card-opacity", String(normalized.card_opacity));
  html.style.setProperty("--bg-blur", `${normalized.bg_blur}px`);
  html.style.setProperty("--bg-overlay", String(normalized.bg_overlay));
  html.style.setProperty("--datetime-offset", `${normalized.datetime_offset}px`);
}
