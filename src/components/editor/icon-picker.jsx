import classNames from "classnames";
import ResolvedIcon from "components/resolvedicon";
import { useEffect, useMemo, useRef, useState } from "react";
import { MdCloudUpload, MdLanguage, MdSearch, MdUploadFile } from "react-icons/md";

import selfhstIcons from "utils/selfhst-icons";

const CURATED_ICONS = [
  "emby",
  "jellyfin",
  "plex",
  "home-assistant",
  "docker",
  "portainer",
  "proxmox",
  "truenas",
  "synology",
  "openwrt",
  "adguard-home",
  "pihole",
  "nginx",
  "caddy",
  "traefik",
  "cloudflare",
  "tailscale",
  "wireguard",
  "qbittorrent",
  "transmission",
  "sonarr",
  "radarr",
  "bazarr",
  "prowlarr",
  "overseerr",
  "immich",
  "nextcloud",
  "alist",
  "vaultwarden",
  "bitwarden",
  "1password",
  "github",
  "gitlab",
  "gitea",
  "grafana",
  "prometheus",
  "uptime-kuma",
  "komga",
  "calibre-web",
  "memos",
  "notion",
  "google",
  "gmail",
  "bing",
  "youtube",
  "netflix",
  "reddit",
  "telegram",
  "discord",
  "si-openai",
  "si-anthropic",
  "mdi-home",
  "mdi-server",
  "mdi-router-wireless",
  "mdi-nas",
  "mdi-cloud",
  "mdi-web",
  "mdi-shield-lock",
  "mdi-folder",
  "mdi-play-circle",
];

const ALL_BUILTIN_ICONS = Array.from(
  new Set([
    ...CURATED_ICONS,
    ...Array.from(selfhstIcons)
      .filter((n) => !n.endsWith("-light"))
      .map((n) => `sh-${n}`),
  ]),
);

const ACCEPTED_ICON_EXTS = ".png,.jpg,.jpeg,.webp,.svg,.ico";
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("读取本地文件失败"));
    reader.readAsDataURL(file);
  });
}

export default function IconPicker({ value, onChange, href, fallbackText, inputClassName }) {
  const [activeTab, setActiveTab] = useState("manual");
  const [fetching, setFetching] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [uploadedList, setUploadedList] = useState([]);
  const [loadedUploads, setLoadedUploads] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (activeTab !== "upload" || loadedUploads) return;
    fetch("/api/editor/upload?kind=uploaded", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.items) setUploadedList(data.items);
        setLoadedUploads(true);
      })
      .catch(() => setLoadedUploads(true));
  }, [activeTab, loadedUploads]);

  const filteredBuiltinIcons = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return ALL_BUILTIN_ICONS.slice(0, 36);
    const matches = ALL_BUILTIN_ICONS.filter((name) => name.toLowerCase().includes(q)).slice(0, 36);
    // Also allow previewing custom sh-/si-/mdi- prefix directly if not in preset list
    if (!matches.includes(q) && /^(sh-|si-|mdi-)[a-z0-9-]+$/i.test(q)) {
      matches.unshift(q);
    }
    return matches;
  }, [searchQuery]);

  const handleFetchFavicon = async () => {
    const targetHref = (href || "").trim();
    if (!targetHref || targetHref === "#") {
      setStatusMsg({ type: "error", text: "请先在上方填写有效的链接地址 (href)" });
      return;
    }
    setFetching(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/editor/fetch-favicon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: targetHref }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "抓取图标失败");
      }
      onChange(data.iconUrl);
      setStatusMsg({ type: "success", text: "已抓取并缓存网站图标到本地" });
    } catch (err) {
      setStatusMsg({ type: "error", text: err.message || "抓取图标失败" });
    } finally {
      setFetching(false);
    }
  };

  const handleFileUpload = async (file) => {
    if (!file) return;
    if (file.size > MAX_UPLOAD_BYTES) {
      setStatusMsg({ type: "error", text: "图标文件不能超过 5MB" });
      return;
    }
    setUploading(true);
    setStatusMsg(null);
    try {
      const dataBase64 = await readFileAsDataUrl(file);
      const res = await fetch("/api/editor/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: "uploaded",
          filename: file.name,
          dataBase64,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "上传失败");
      }
      onChange(data.url);
      setUploadedList((prev) => [{ filename: data.filename, url: data.url, size: data.size }, ...prev]);
      setStatusMsg({ type: "success", text: `上传成功：${data.filename}` });
    } catch (err) {
      setStatusMsg({ type: "error", text: err.message || "上传图标失败" });
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const trimmedIcon = (value || "").trim();

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor="editor-item-icon" className="block text-xs font-medium text-theme-700 dark:text-theme-300">
          图标 (icon)
        </label>
        <div className="inline-flex rounded-md bg-theme-200/70 dark:bg-theme-900/70 p-0.5 text-[11px]">
          {[
            { id: "manual", label: "链接 / 抓取" },
            { id: "upload", label: "本地上传" },
            { id: "library", label: "内置图标库" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setStatusMsg(null);
              }}
              className={classNames(
                "px-2 py-0.5 rounded transition-colors cursor-pointer",
                activeTab === tab.id
                  ? "bg-white dark:bg-theme-700 text-theme-900 dark:text-white font-medium shadow-2xs"
                  : "text-theme-600 dark:text-theme-400 hover:text-theme-800 dark:hover:text-theme-200",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main input + live preview + quick fetch */}
      <div className="flex items-center gap-2">
        <input
          id="editor-item-icon"
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="输入图标名 (github / sh-plex / si-docker) 或 URL"
          className={inputClassName}
        />
        <button
          type="button"
          onClick={handleFetchFavicon}
          disabled={fetching}
          title="根据上方链接地址自动抓取网站图标并缓存到本地"
          className="shrink-0 inline-flex items-center gap-1 px-2.5 py-2 rounded-md text-xs font-medium bg-theme-200/80 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer disabled:opacity-50"
        >
          <MdLanguage className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
          <span>{fetching ? "抓取中..." : "抓取图标"}</span>
        </button>
        <div
          title="图标实时预览"
          className="shrink-0 w-10 h-10 rounded-md border border-theme-300 dark:border-theme-600 bg-theme-100/70 dark:bg-theme-900/80 flex items-center justify-center overflow-hidden"
        >
          {trimmedIcon ? (
            <div className="w-6 h-6 flex items-center justify-center">
              <ResolvedIcon icon={trimmedIcon} width={24} height={24} alt="preview" />
            </div>
          ) : (
            <span className="text-[11px] font-medium text-theme-400">{(fallbackText || "?").slice(0, 2)}</span>
          )}
        </div>
      </div>

      {statusMsg && (
        <p
          className={classNames(
            "text-[11px]",
            statusMsg.type === "error" ? "text-rose-600 dark:text-rose-400" : "text-emerald-600 dark:text-emerald-400",
          )}
        >
          {statusMsg.text}
        </p>
      )}

      {/* Upload tab */}
      {activeTab === "upload" && (
        <div className="rounded-lg border border-theme-200 dark:border-theme-700 bg-white/60 dark:bg-theme-900/50 p-3 space-y-2.5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer?.files?.[0];
              if (file) handleFileUpload(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={classNames(
              "flex flex-col items-center justify-center gap-1 rounded-md border-2 border-dashed py-4 px-3 text-center transition-colors cursor-pointer",
              dragging
                ? "border-sky-500 bg-sky-50/70 dark:bg-sky-950/40"
                : "border-theme-300 dark:border-theme-600 hover:border-sky-400",
            )}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_ICON_EXTS}
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handleFileUpload(file);
              }}
            />
            {uploading ? (
              <MdCloudUpload className="w-6 h-6 text-sky-500 animate-bounce" />
            ) : (
              <MdUploadFile className="w-6 h-6 text-theme-500 dark:text-theme-400" />
            )}
            <span className="text-xs font-medium text-theme-700 dark:text-theme-200">
              {uploading ? "上传中..." : "点击选择或拖拽图标文件到此处"}
            </span>
            <span className="text-[11px] text-theme-500 dark:text-theme-400">
              支持 PNG / JPG / WEBP / SVG / ICO，最大 5MB，持久化保存在配置目录内
            </span>
          </div>

          {uploadedList.length > 0 && (
            <div>
              <div className="text-[11px] font-medium text-theme-500 dark:text-theme-400 mb-1.5">已上传图标（点击选用）</div>
              <div className="grid grid-cols-7 sm:grid-cols-9 gap-1.5 max-h-24 overflow-y-auto pr-1">
                {uploadedList.map((item) => (
                  <button
                    key={item.filename}
                    type="button"
                    title={item.filename}
                    onClick={() => onChange(item.url)}
                    className={classNames(
                      "w-9 h-9 rounded-md border flex items-center justify-center p-1 transition-all cursor-pointer bg-white/80 dark:bg-theme-800/80",
                      trimmedIcon === item.url
                        ? "border-sky-500 ring-1 ring-sky-500"
                        : "border-theme-200 dark:border-theme-700 hover:border-sky-400",
                    )}
                  >
                    <ResolvedIcon icon={item.url} width={22} height={22} alt={item.filename} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Built-in icon library search tab */}
      {activeTab === "library" && (
        <div className="rounded-lg border border-theme-200 dark:border-theme-700 bg-white/60 dark:bg-theme-900/50 p-3 space-y-2">
          <div className="relative">
            <MdSearch className="w-4 h-4 text-theme-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索内置图标（如 emby、docker、sh-plex、si-github、mdi-home）"
              className="w-full rounded-md border border-theme-300 dark:border-theme-600 bg-white dark:bg-theme-900 pl-8 pr-3 py-1.5 text-xs text-theme-800 dark:text-theme-100 placeholder-theme-400 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-6 sm:grid-cols-8 gap-1.5 max-h-36 overflow-y-auto pr-1">
            {filteredBuiltinIcons.map((iconName) => (
              <button
                key={iconName}
                type="button"
                title={iconName}
                onClick={() => onChange(iconName)}
                className={classNames(
                  "flex flex-col items-center justify-center gap-0.5 rounded-md border p-1.5 transition-all cursor-pointer bg-white/80 dark:bg-theme-800/80",
                  trimmedIcon === iconName
                    ? "border-sky-500 ring-1 ring-sky-500"
                    : "border-theme-200 dark:border-theme-700 hover:border-sky-400",
                )}
              >
                <div className="w-5 h-5 flex items-center justify-center">
                  <ResolvedIcon icon={iconName} width={20} height={20} alt={iconName} />
                </div>
                <span className="text-[9px] leading-tight text-theme-600 dark:text-theme-300 truncate w-full text-center">
                  {iconName.replace(/^(sh-|si-|mdi-)/, "")}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
