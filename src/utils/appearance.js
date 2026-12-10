export const DEFAULT_APPEARANCE = {
  top_bar_style: "bento",
  card_theme: "glass",
  resource_style: "default",
  header_opacity: 0.52,
  card_opacity: 0.65,
  bg_blur: 16,
  bg_overlay: 0.2,
  datetime_gap: 48,
  bubble_enabled: true,
  bubble_count: 50,
  bubble_speed: 0.3,
  bubble_size: 75,
  bubble_opacity: 0.5,
  bubble_palette: "pastel",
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

export const RESOURCE_STYLE_PRESETS = [
  { id: "default", label: "经典原版" },
  { id: "capsule", label: "液态胶囊" },
  { id: "ring", label: "环形仪表" },
  { id: "neon", label: "极客仪盘" },
];

export const BUBBLE_PALETTE_PRESETS = [
  { id: "pastel", label: "柔和粉彩" },
  { id: "aurora", label: "极光青蓝" },
  { id: "sunset", label: "晚霞暖橘" },
  { id: "mono", label: "纯白微光" },
];

export const BUBBLE_PALETTE_MAP = {
  pastel: ["153, 255, 204", "255, 239, 213", "255, 255, 255"],
  aurora: ["56, 189, 248", "167, 139, 250", "52, 211, 153"],
  sunset: ["251, 146, 60", "244, 114, 182", "253, 224, 71"],
  mono: ["255, 255, 255", "226, 232, 240", "241, 245, 249"],
};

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
  const resourceStyleValid = RESOURCE_STYLE_PRESETS.some((p) => p.id === raw.resource_style);
  const paletteValid = BUBBLE_PALETTE_PRESETS.some((p) => p.id === raw.bubble_palette);

  return {
    top_bar_style: topBarValid ? raw.top_bar_style : DEFAULT_APPEARANCE.top_bar_style,
    card_theme: cardThemeValid ? raw.card_theme : DEFAULT_APPEARANCE.card_theme,
    resource_style: resourceStyleValid ? raw.resource_style : DEFAULT_APPEARANCE.resource_style,
    header_opacity: Math.round(clamp(raw.header_opacity, 0, 1, DEFAULT_APPEARANCE.header_opacity) * 100) / 100,
    card_opacity: Math.round(clamp(raw.card_opacity, 0, 1, DEFAULT_APPEARANCE.card_opacity) * 100) / 100,
    bg_blur: Math.round(clamp(raw.bg_blur, 0, 32, DEFAULT_APPEARANCE.bg_blur)),
    bg_overlay: Math.round(clamp(raw.bg_overlay, 0, 0.8, DEFAULT_APPEARANCE.bg_overlay) * 100) / 100,
    datetime_gap: Math.round(clamp(raw.datetime_gap, 0, 300, DEFAULT_APPEARANCE.datetime_gap)),
    bubble_enabled: raw.bubble_enabled === undefined ? DEFAULT_APPEARANCE.bubble_enabled : Boolean(raw.bubble_enabled),
    bubble_count: Math.round(clamp(raw.bubble_count, 0, 120, DEFAULT_APPEARANCE.bubble_count)),
    bubble_speed: Math.round(clamp(raw.bubble_speed, 0.1, 2.0, DEFAULT_APPEARANCE.bubble_speed) * 100) / 100,
    bubble_size: Math.round(clamp(raw.bubble_size, 15, 140, DEFAULT_APPEARANCE.bubble_size)),
    bubble_opacity: Math.round(clamp(raw.bubble_opacity, 0.1, 1, DEFAULT_APPEARANCE.bubble_opacity) * 100) / 100,
    bubble_palette: paletteValid ? raw.bubble_palette : DEFAULT_APPEARANCE.bubble_palette,
  };
}

export function applyAppearanceToDocument(appearance, active = true) {
  if (typeof document === "undefined") return;
  const html = document.documentElement;

  if (!active) {
    html.removeAttribute("data-appearance-active");
    html.removeAttribute("data-top-bar-style");
    html.removeAttribute("data-card-theme");
    html.removeAttribute("data-resource-style");
    html.style.removeProperty("--header-opacity");
    html.style.removeProperty("--card-opacity");
    html.style.removeProperty("--bg-blur");
    html.style.removeProperty("--bg-overlay");
    html.style.removeProperty("--datetime-search-gap");
    return;
  }

  const normalized = normalizeAppearance(appearance);
  html.setAttribute("data-appearance-active", "true");
  html.setAttribute("data-top-bar-style", normalized.top_bar_style);
  html.setAttribute("data-card-theme", normalized.card_theme);
  html.setAttribute("data-resource-style", normalized.resource_style);
  html.style.setProperty("--header-opacity", String(normalized.header_opacity));
  html.style.setProperty("--card-opacity", String(normalized.card_opacity));
  html.style.setProperty("--bg-blur", `${normalized.bg_blur}px`);
  html.style.setProperty("--bg-overlay", String(normalized.bg_overlay));
  html.style.setProperty("--datetime-search-gap", `${normalized.datetime_gap}px`);
}
