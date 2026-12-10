import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import classNames from "classnames";
import { useContext, useEffect, useRef, useState } from "react";
import {
  MdClose,
  MdCloudUpload,
  MdDeleteOutline,
  MdLogout,
  MdRefresh,
  MdWallpaper,
} from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

import themes from "utils/styles/themes";

const inputBaseClass =
  "w-full rounded-md border border-theme-300 dark:border-theme-600 bg-white dark:bg-theme-900/80 px-3 py-2 text-sm text-theme-800 dark:text-theme-100 placeholder-theme-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500";

const labelBaseClass = "block text-xs font-medium text-theme-700 dark:text-theme-300 mb-1";

const COLOR_OPTIONS = Object.entries(themes).map(([key, val]) => ({
  key,
  swatch: val.dark === "#ffffff" ? "#e2e8f0" : val.dark,
}));

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  let val = bytes;
  let idx = 0;
  while (val >= 1024 && idx < units.length - 1) {
    val /= 1024;
    idx += 1;
  }
  return `${val.toFixed(idx === 0 ? 0 : 1)} ${units[idx]}`;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("读取本地文件失败"));
    reader.readAsDataURL(file);
  });
}

function SettingsModalDialog({
  focusWallpaper = false,
  closePanel,
  saveSettings,
  isSaving,
  bumpIconCacheVersion,
  webAccessPasswordEnabled,
  logoutWebAccess,
  showToast,
}) {
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    title: "",
    theme: "",
    color: "",
    backgroundImage: "",
    backgroundBlur: "",
    backgroundOpacity: "",
    backgroundBrightness: "",
    cardBlur: "",
    fiveColumns: false,
    maxGroupColumns: "",
    fullWidth: false,
    hideVersion: false,
    target: "",
    searchProvider: "",
  });
  const [wallpapers, setWallpapers] = useState([]);
  const [uploadingWallpaper, setUploadingWallpaper] = useState(false);
  const [cacheStats, setCacheStats] = useState({ count: 0, totalBytes: 0 });
  const [refreshingCache, setRefreshingCache] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const wallpaperInputRef = useRef(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/editor/settings", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/editor/upload?kind=wallpaper", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
      fetch("/api/editor/icon-cache/manage", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([settingsData, wallpaperData, cacheData]) => {
        if (!active) return;
        if (settingsData?.settings) {
          setForm((prev) => ({ ...prev, ...settingsData.settings }));
        }
        if (wallpaperData?.items) {
          setWallpapers(wallpaperData.items);
        }
        if (cacheData && typeof cacheData.count === "number") {
          setCacheStats(cacheData);
        }
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const updateField = (key, val) => {
    setForm((prev) => ({ ...prev, [key]: val }));
  };

  const handleWallpaperUpload = async (file) => {
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setErrorMsg("壁纸文件不能超过 10MB");
      return;
    }
    setUploadingWallpaper(true);
    setErrorMsg("");
    try {
      const dataBase64 = await readFileAsDataUrl(file);
      const res = await fetch("/api/editor/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind: "wallpaper", filename: file.name, dataBase64 }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "上传壁纸失败");
      }
      updateField("backgroundImage", data.url);
      setWallpapers((prev) => [{ filename: data.filename, url: data.url, size: data.size }, ...prev]);
      showToast("success", "壁纸已上传", "点击底部「保存设置」即可应用到 settings.yaml");
    } catch (err) {
      setErrorMsg(err.message || "上传壁纸失败");
    } finally {
      setUploadingWallpaper(false);
      if (wallpaperInputRef.current) wallpaperInputRef.current.value = "";
    }
  };

  const handleRefreshIconCache = async () => {
    setRefreshingCache(true);
    setErrorMsg("");
    try {
      const res = await fetch("/api/editor/icon-cache/manage", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "refresh" }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "刷新图标缓存失败");
      }
      setCacheStats({ count: data.count, totalBytes: data.totalBytes });
      bumpIconCacheVersion(data.version);
      showToast(
        "success",
        `图标缓存已刷新（成功 ${data.succeeded}/${data.total}）`,
        data.failed > 0 ? `${data.failed} 个远程图标无法访问，已自动降级` : "全部远程图标已缓存到本地",
      );
    } catch (err) {
      setErrorMsg(err.message || "刷新图标缓存失败");
    } finally {
      setRefreshingCache(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const res = await saveSettings(form);
    if (!res.ok) {
      setErrorMsg(res.error || "保存失败");
      return;
    }
    closePanel();
  };

  return (
    <Dialog open onClose={closePanel} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-xs" />

      <div className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-2xl rounded-xl bg-theme-50 dark:bg-theme-800 border border-theme-200 dark:border-theme-700 shadow-2xl overflow-hidden text-left">
            <div className="flex items-center justify-between px-5 py-4 border-b border-theme-200 dark:border-theme-700">
              <DialogTitle as="div" className="text-base font-semibold text-theme-800 dark:text-theme-100">
                {focusWallpaper ? "壁纸与外观设置 (settings.yaml)" : "系统与外观设置 (settings.yaml)"}
              </DialogTitle>
              <button
                type="button"
                onClick={closePanel}
                disabled={isSaving}
                aria-label="关闭系统设置"
                className="p-1 rounded-md text-theme-500 hover:text-theme-800 dark:text-theme-400 dark:hover:text-theme-100 hover:bg-theme-200/60 dark:hover:bg-theme-700/60 cursor-pointer"
              >
                <MdClose className="w-5 h-5" />
              </button>
            </div>

            {loading ? (
              <div className="p-10 text-center text-sm text-theme-500 dark:text-theme-400">正在加载系统配置...</div>
            ) : (
              <form onSubmit={handleSubmit} className="p-5 space-y-5 max-h-[80vh] overflow-y-auto">
                {errorMsg && (
                  <div
                    role="alert"
                    className="rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
                  >
                    {errorMsg}
                  </div>
                )}

                {/* Basic & Theme */}
                <section className="space-y-3">
                  <div className="text-xs font-semibold uppercase tracking-wider text-theme-500 dark:text-theme-400">
                    基础与主题
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="settings-title" className={labelBaseClass}>
                        站点标题 (title)
                      </label>
                      <input
                        id="settings-title"
                        type="text"
                        value={form.title}
                        onChange={(e) => updateField("title", e.target.value)}
                        placeholder="Homepage"
                        className={inputBaseClass}
                      />
                    </div>

                    <div>
                      <label htmlFor="settings-theme" className={labelBaseClass}>
                        亮暗模式 (theme)
                      </label>
                      <select
                        id="settings-theme"
                        value={form.theme}
                        onChange={(e) => updateField("theme", e.target.value)}
                        className={inputBaseClass}
                      >
                        <option value="">自动（由前端切换）</option>
                        <option value="light">浅色模式 (light)</option>
                        <option value="dark">暗色模式 (dark)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="settings-search" className={labelBaseClass}>
                        默认搜索引擎 (quicklaunch.provider)
                      </label>
                      <select
                        id="settings-search"
                        value={form.searchProvider}
                        onChange={(e) => updateField("searchProvider", e.target.value)}
                        className={inputBaseClass}
                      >
                        <option value="">跟随搜索组件设置</option>
                        <option value="google">Google</option>
                        <option value="bing">Bing</option>
                        <option value="baidu">百度 (Baidu)</option>
                        <option value="duckduckgo">DuckDuckGo</option>
                        <option value="brave">Brave</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="settings-target" className={labelBaseClass}>
                        默认打开方式 (target)
                      </label>
                      <select
                        id="settings-target"
                        value={form.target}
                        onChange={(e) => updateField("target", e.target.value)}
                        className={inputBaseClass}
                      >
                        <option value="">默认 (_blank)</option>
                        <option value="_blank">新标签页 (_blank)</option>
                        <option value="_self">当前标签页 (_self)</option>
                        <option value="_top">顶层窗口 (_top)</option>
                      </select>
                    </div>
                  </div>

                  {/* Color swatches */}
                  <div>
                    <div className={labelBaseClass}>主题配色 (color)</div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateField("color", "")}
                        className={classNames(
                          "px-2 py-1 rounded text-[11px] border cursor-pointer",
                          form.color === ""
                            ? "border-sky-500 bg-sky-50 dark:bg-sky-950/60 text-sky-700 dark:text-sky-200 font-medium"
                            : "border-theme-300 dark:border-theme-600 text-theme-600 dark:text-theme-300",
                        )}
                      >
                        默认
                      </button>
                      {COLOR_OPTIONS.map((c) => (
                        <button
                          key={c.key}
                          type="button"
                          title={c.key}
                          aria-label={`选择配色 ${c.key}`}
                          onClick={() => updateField("color", c.key)}
                          className={classNames(
                            "w-6 h-6 rounded-full border-2 transition-transform cursor-pointer",
                            form.color === c.key
                              ? "border-sky-500 scale-110 ring-2 ring-sky-500/40"
                              : "border-white/70 dark:border-theme-700 hover:scale-105",
                          )}
                          style={{ backgroundColor: c.swatch }}
                        />
                      ))}
                    </div>
                  </div>
                </section>

                {/* Background Wallpaper */}
                <section className="space-y-3 border-t border-theme-200 dark:border-theme-700 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-theme-500 dark:text-theme-400">
                    背景壁纸与毛玻璃
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      id="settings-bg-image"
                      type="text"
                      value={form.backgroundImage}
                      onChange={(e) => updateField("backgroundImage", e.target.value)}
                      placeholder="/api/editor/assets/wallpaper/... 或 https://..."
                      className={inputBaseClass}
                    />
                    <input
                      ref={wallpaperInputRef}
                      type="file"
                      accept=".png,.jpg,.jpeg,.webp,.svg"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleWallpaperUpload(file);
                      }}
                    />
                    <button
                      type="button"
                      disabled={uploadingWallpaper}
                      onClick={() => wallpaperInputRef.current?.click()}
                      className="shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-md text-xs font-medium bg-theme-200/80 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 text-theme-800 dark:text-theme-100 cursor-pointer disabled:opacity-50"
                    >
                      {uploadingWallpaper ? (
                        <MdCloudUpload className="w-4 h-4 animate-bounce text-sky-500" />
                      ) : (
                        <MdWallpaper className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                      )}
                      <span>{uploadingWallpaper ? "上传中..." : "上传壁纸"}</span>
                    </button>
                    {form.backgroundImage && (
                      <button
                        type="button"
                        title="清除背景壁纸"
                        aria-label="清除背景壁纸"
                        onClick={() => updateField("backgroundImage", "")}
                        className="shrink-0 p-2 rounded-md bg-theme-200/80 hover:bg-rose-100 dark:bg-theme-700 dark:hover:bg-rose-950/60 text-theme-700 dark:text-theme-200 hover:text-rose-600 cursor-pointer"
                      >
                        <MdDeleteOutline className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {wallpapers.length > 0 && (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {wallpapers.slice(0, 12).map((wp) => (
                        <button
                          key={wp.filename}
                          type="button"
                          title={wp.filename}
                          onClick={() => updateField("backgroundImage", wp.url)}
                          className={classNames(
                            "h-12 rounded-md overflow-hidden border-2 bg-cover bg-center cursor-pointer transition-all",
                            form.backgroundImage === wp.url
                              ? "border-sky-500 ring-1 ring-sky-500"
                              : "border-theme-200 dark:border-theme-700 hover:border-sky-400",
                          )}
                          style={{ backgroundImage: `url('${wp.url}')` }}
                        />
                      ))}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    <div>
                      <label htmlFor="settings-bg-blur" className={labelBaseClass}>
                        背景模糊 (blur)
                      </label>
                      <select
                        id="settings-bg-blur"
                        value={form.backgroundBlur}
                        onChange={(e) => updateField("backgroundBlur", e.target.value)}
                        className={inputBaseClass}
                      >
                        <option value="">关闭</option>
                        <option value="xs">极轻 (xs)</option>
                        <option value="sm">轻度 (sm)</option>
                        <option value="md">中度 (md)</option>
                        <option value="lg">较强 (lg)</option>
                        <option value="xl">强 (xl)</option>
                        <option value="2xl">极强 (2xl)</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="settings-bg-opacity" className={labelBaseClass}>
                        壁纸可见度 ({form.backgroundOpacity === "" ? "默认" : `${form.backgroundOpacity}%`})
                      </label>
                      <input
                        id="settings-bg-opacity"
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={form.backgroundOpacity === "" ? 100 : Number(form.backgroundOpacity)}
                        onChange={(e) => updateField("backgroundOpacity", e.target.value)}
                        className="w-full mt-2 accent-sky-600 cursor-pointer"
                      />
                    </div>

                    <div>
                      <label htmlFor="settings-bg-brightness" className={labelBaseClass}>
                        背景亮度 (brightness)
                      </label>
                      <select
                        id="settings-bg-brightness"
                        value={form.backgroundBrightness}
                        onChange={(e) => updateField("backgroundBrightness", e.target.value)}
                        className={inputBaseClass}
                      >
                        <option value="">默认</option>
                        <option value="50">50%</option>
                        <option value="75">75%</option>
                        <option value="80">80%</option>
                        <option value="90">90%</option>
                        <option value="95">95%</option>
                        <option value="100">100%</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="settings-card-blur" className={labelBaseClass}>
                        卡片模糊 (cardBlur)
                      </label>
                      <select
                        id="settings-card-blur"
                        value={form.cardBlur}
                        onChange={(e) => updateField("cardBlur", e.target.value)}
                        className={inputBaseClass}
                      >
                        <option value="">关闭</option>
                        <option value="xs">xs</option>
                        <option value="sm">sm</option>
                        <option value="md">md</option>
                        <option value="lg">lg</option>
                        <option value="xl">xl</option>
                      </select>
                    </div>
                  </div>
                </section>

                {/* Layout */}
                <section className="space-y-3 border-t border-theme-200 dark:border-theme-700 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-theme-500 dark:text-theme-400">
                    排版与列数
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                    <div>
                      <label htmlFor="settings-max-cols" className={labelBaseClass}>
                        大屏最大分组列数 (maxGroupColumns)
                      </label>
                      <select
                        id="settings-max-cols"
                        value={form.maxGroupColumns}
                        onChange={(e) => updateField("maxGroupColumns", e.target.value)}
                        className={inputBaseClass}
                      >
                        <option value="">默认</option>
                        {[3, 4, 5, 6, 7, 8].map((n) => (
                          <option key={n} value={String(n)}>
                            {n} 列
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex flex-wrap gap-4 pt-3 sm:pt-5 text-xs text-theme-700 dark:text-theme-200">
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.fiveColumns}
                          onChange={(e) => updateField("fiveColumns", e.target.checked)}
                          className="rounded border-theme-300 text-sky-600 focus:ring-sky-500"
                        />
                        <span>五列模式 (fiveColumns)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.fullWidth}
                          onChange={(e) => updateField("fullWidth", e.target.checked)}
                          className="rounded border-theme-300 text-sky-600 focus:ring-sky-500"
                        />
                        <span>宽屏铺满 (fullWidth)</span>
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.hideVersion}
                          onChange={(e) => updateField("hideVersion", e.target.checked)}
                          className="rounded border-theme-300 text-sky-600 focus:ring-sky-500"
                        />
                        <span>隐藏版本号</span>
                      </label>
                    </div>
                  </div>
                </section>

                {/* Icon Cache Management */}
                <section className="space-y-2 border-t border-theme-200 dark:border-theme-700 pt-4">
                  <div className="text-xs font-semibold uppercase tracking-wider text-theme-500 dark:text-theme-400">
                    网站图标本地缓存
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-theme-200 dark:border-theme-700 bg-white/70 dark:bg-theme-900/60 px-3.5 py-2.5">
                    <div className="text-xs text-theme-700 dark:text-theme-200">
                      已本地缓存 <span className="font-semibold text-sky-600 dark:text-sky-400">{cacheStats.count}</span>{" "}
                      个远程图标，共占用 <span className="font-semibold">{formatBytes(cacheStats.totalBytes)}</span>
                    </div>
                    <button
                      type="button"
                      disabled={refreshingCache}
                      onClick={handleRefreshIconCache}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium bg-theme-200/80 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 text-theme-800 dark:text-theme-100 cursor-pointer disabled:opacity-50"
                    >
                      <MdRefresh className={classNames("w-4 h-4", refreshingCache && "animate-spin")} />
                      <span>{refreshingCache ? "刷新抓取中..." : "刷新图标缓存"}</span>
                    </button>
                  </div>
                </section>

                {/* Footer Actions + Logout */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-theme-200 dark:border-theme-700">
                  <div>
                    {webAccessPasswordEnabled && (
                      <button
                        type="button"
                        onClick={logoutWebAccess}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-medium text-rose-700 dark:text-rose-200 bg-rose-100/80 hover:bg-rose-200/80 dark:bg-rose-950/70 dark:hover:bg-rose-900/70 transition-colors cursor-pointer"
                      >
                        <MdLogout className="w-4 h-4" />
                        <span>退出登录</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={closePanel}
                      disabled={isSaving}
                      className="px-4 py-2 rounded-md text-xs font-medium text-theme-700 dark:text-theme-200 bg-theme-200/70 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 cursor-pointer disabled:opacity-50"
                    >
                      取消
                    </button>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="px-4 py-2 rounded-md text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 cursor-pointer disabled:opacity-50"
                    >
                      {isSaving ? "保存中..." : "保存设置"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export default function SettingsModal() {
  const {
    activePanel,
    closePanel,
    saveSettings,
    isSaving,
    bumpIconCacheVersion,
    webAccessPasswordEnabled,
    logoutWebAccess,
    showToast,
  } = useContext(EditorContext);

  if (activePanel !== "settings" && activePanel !== "wallpaper") return null;

  return (
    <SettingsModalDialog
      key={activePanel}
      focusWallpaper={activePanel === "wallpaper"}
      closePanel={closePanel}
      saveSettings={saveSettings}
      isSaving={isSaving}
      bumpIconCacheVersion={bumpIconCacheVersion}
      webAccessPasswordEnabled={webAccessPasswordEnabled}
      logoutWebAccess={logoutWebAccess}
      showToast={showToast}
    />
  );
}
