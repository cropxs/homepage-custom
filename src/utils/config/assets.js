import { createHash } from "crypto";
import { promises as fs } from "fs";
import path from "path";

import { CONF_DIR } from "utils/config/config";

const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;
const MAX_ICON_BYTES = 5 * 1024 * 1024; // 5MB
const MAX_WALLPAPER_BYTES = 10 * 1024 * 1024; // 10MB
const FETCH_TIMEOUT_MS = 8000;

const ALLOWED_ASSET_KINDS = new Set(["uploaded", "cached", "wallpaper"]);

const EXT_TO_MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".gif": "image/gif",
  ".avif": "image/avif",
};

const MIME_TO_EXT = {
  "image/png": ".png",
  "image/jpeg": ".jpg",
  "image/jpg": ".jpg",
  "image/webp": ".webp",
  "image/svg+xml": ".svg",
  "image/x-icon": ".ico",
  "image/vnd.microsoft.icon": ".ico",
  "image/gif": ".gif",
  "image/avif": ".avif",
};

const UPLOAD_ALLOWED_EXTS = {
  uploaded: new Set([".png", ".jpg", ".jpeg", ".webp", ".svg", ".ico"]),
  wallpaper: new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]),
};

export class AssetError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.name = "AssetError";
    this.statusCode = statusCode;
  }
}

export function getAssetDir(kind, confDir = CONF_DIR) {
  if (!ALLOWED_ASSET_KINDS.has(kind)) {
    throw new AssetError(`不支持的资源目录类型: ${kind}`, 400);
  }
  return path.join(confDir, "icons", kind);
}

export function sanitizeFilename(filename) {
  if (typeof filename !== "string" || !filename || filename.includes("..") || !SAFE_FILENAME_RE.test(filename)) {
    throw new AssetError("文件名非法", 400);
  }
  return filename;
}

function getSafePath(kind, filename, confDir = CONF_DIR) {
  const dir = path.resolve(getAssetDir(kind, confDir));
  const safeName = sanitizeFilename(filename);
  const fullPath = path.resolve(dir, safeName);
  if (!fullPath.startsWith(dir + path.sep)) {
    throw new AssetError("非法文件路径", 400);
  }
  return fullPath;
}

export function getMimeForExt(ext) {
  return EXT_TO_MIME[ext.toLowerCase()] || "application/octet-stream";
}

function detectExtFromBuffer(buffer) {
  if (!buffer || buffer.length < 4) return null;
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return ".png";
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return ".jpg";
  if (buffer[0] === 0x47 && buffer[1] === 0x49 && buffer[2] === 0x46) return ".gif";
  if (buffer[0] === 0x00 && buffer[1] === 0x00 && buffer[2] === 0x01 && buffer[3] === 0x00) return ".ico";
  if (
    buffer.length >= 12 &&
    buffer.toString("ascii", 0, 4) === "RIFF" &&
    buffer.toString("ascii", 8, 12) === "WEBP"
  ) {
    return ".webp";
  }
  const headText = buffer.toString("utf8", 0, Math.min(buffer.length, 512)).trimStart().toLowerCase();
  if (headText.startsWith("<svg") || (headText.startsWith("<?xml") && headText.includes("<svg"))) {
    return ".svg";
  }
  return null;
}

function looksLikeHtml(buffer) {
  if (!buffer || buffer.length === 0) return true;
  const head = buffer.toString("utf8", 0, Math.min(buffer.length, 256)).trimStart().toLowerCase();
  return head.startsWith("<!doctype html") || head.startsWith("<html") || head.startsWith("<head") || head.startsWith("<body");
}

function resolveRemoteImageExt(contentType, urlStr, buffer) {
  const cleanMime = String(contentType || "")
    .split(";")[0]
    .trim()
    .toLowerCase();
  if (cleanMime.startsWith("text/html") || cleanMime === "application/json") {
    return null;
  }

  const fromBuffer = detectExtFromBuffer(buffer);
  if (fromBuffer) return fromBuffer;

  if (MIME_TO_EXT[cleanMime]) {
    return MIME_TO_EXT[cleanMime];
  }

  try {
    const pathname = new URL(urlStr).pathname;
    const ext = path.extname(pathname).toLowerCase();
    if (EXT_TO_MIME[ext] && !looksLikeHtml(buffer)) {
      return ext;
    }
  } catch {
    // ignore URL parse fallback
  }

  if (cleanMime.startsWith("image/") && !looksLikeHtml(buffer)) {
    return ".png";
  }
  return null;
}

export function validateRemoteImageUrl(rawUrl) {
  if (typeof rawUrl !== "string" || !rawUrl.trim()) {
    throw new AssetError("图标 URL 不能为空", 400);
  }
  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new AssetError("图标 URL 格式无效", 400);
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new AssetError("仅支持 http:// 或 https:// 协议的图标地址", 400);
  }
  return parsed.toString();
}

export function hashRemoteUrl(urlStr) {
  return createHash("sha256").update(urlStr).digest("hex");
}

export async function saveUploadedAsset({ kind, filename, dataBase64, confDir = CONF_DIR }) {
  if (!["uploaded", "wallpaper"].includes(kind)) {
    throw new AssetError("上传类型仅支持 uploaded 或 wallpaper", 400);
  }
  if (typeof dataBase64 !== "string" || !dataBase64.trim()) {
    throw new AssetError("上传内容不能为空", 400);
  }

  const rawName = String(filename || "image.png");
  const rawExt = path.extname(rawName).toLowerCase();
  const allowedExts = UPLOAD_ALLOWED_EXTS[kind];

  const stripped = dataBase64.includes(",") ? dataBase64.slice(dataBase64.indexOf(",") + 1) : dataBase64;
  const buffer = Buffer.from(stripped, "base64");
  if (!buffer || buffer.length === 0) {
    throw new AssetError("文件内容无效或为空", 400);
  }

  const maxBytes = kind === "wallpaper" ? MAX_WALLPAPER_BYTES : MAX_ICON_BYTES;
  if (buffer.length > maxBytes) {
    throw new AssetError(`文件大小超出限制（最大 ${Math.round(maxBytes / (1024 * 1024))}MB）`, 413);
  }

  const detectedExt = detectExtFromBuffer(buffer);
  const finalExt = allowedExts.has(rawExt) ? rawExt : detectedExt && allowedExts.has(detectedExt) ? detectedExt : null;
  if (!finalExt) {
    throw new AssetError(`不支持的图片格式，允许: ${Array.from(allowedExts).join(", ")}`, 400);
  }

  if (finalExt === ".svg") {
    const text = buffer.toString("utf8").toLowerCase();
    if (!text.includes("<svg")) {
      throw new AssetError("无效的 SVG 文件", 400);
    }
  } else if (looksLikeHtml(buffer)) {
    throw new AssetError("文件内容不是有效的图片", 400);
  }

  const baseSlug = path
    .basename(rawName, path.extname(rawName))
    .replace(/[^a-zA-Z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 40) || "asset";

  const uniqueName = `${Date.now()}-${baseSlug}${finalExt}`;
  const dir = getAssetDir(kind, confDir);
  await fs.mkdir(dir, { recursive: true });
  const targetPath = getSafePath(kind, uniqueName, confDir);
  await fs.writeFile(targetPath, buffer);

  return {
    filename: uniqueName,
    url: `/api/editor/assets/${kind}/${uniqueName}`,
    size: buffer.length,
  };
}

export async function listUploadedAssets(kind, { confDir = CONF_DIR } = {}) {
  if (!["uploaded", "wallpaper"].includes(kind)) {
    throw new AssetError("仅支持列出 uploaded 或 wallpaper 资源", 400);
  }
  const dir = getAssetDir(kind, confDir);
  let names;
  try {
    names = await fs.readdir(dir);
  } catch (err) {
    if (err?.code === "ENOENT") return [];
    throw err;
  }

  const allowedExts = UPLOAD_ALLOWED_EXTS[kind];
  const validNames = names.filter((n) => SAFE_FILENAME_RE.test(n) && allowedExts.has(path.extname(n).toLowerCase()));

  const entries = await Promise.all(
    validNames.map(async (name) => {
      const stat = await fs.stat(path.join(dir, name));
      return {
        filename: name,
        url: `/api/editor/assets/${kind}/${name}`,
        size: stat.size,
        mtimeMs: stat.mtimeMs,
      };
    }),
  );

  entries.sort((a, b) => b.mtimeMs - a.mtimeMs);
  return entries;
}

export async function readAssetFile(kind, filename, { confDir = CONF_DIR } = {}) {
  const fullPath = getSafePath(kind, filename, confDir);
  try {
    const buffer = await fs.readFile(fullPath);
    const ext = path.extname(filename).toLowerCase();
    return {
      buffer,
      contentType: getMimeForExt(ext),
      isSvg: ext === ".svg",
    };
  } catch (err) {
    if (err?.code === "ENOENT") {
      return null;
    }
    throw err;
  }
}

async function findCachedFileByHash(cacheDir, hash) {
  let entries;
  try {
    entries = await fs.readdir(cacheDir);
  } catch (err) {
    if (err?.code === "ENOENT") return null;
    throw err;
  }
  const match = entries.find((name) => name.startsWith(`${hash}.`) && SAFE_FILENAME_RE.test(name));
  if (!match) return null;

  const fullPath = path.join(cacheDir, match);
  const buffer = await fs.readFile(fullPath);
  const ext = path.extname(match).toLowerCase();
  return {
    hit: true,
    filename: match,
    buffer,
    contentType: getMimeForExt(ext),
    isSvg: ext === ".svg",
  };
}

export async function getOrFetchCachedIcon(rawUrl, { confDir = CONF_DIR, forceRefresh = false } = {}) {
  const normalizedUrl = validateRemoteImageUrl(rawUrl);
  const hash = hashRemoteUrl(normalizedUrl);
  const cacheDir = getAssetDir("cached", confDir);

  if (!forceRefresh) {
    const existing = await findCachedFileByHash(cacheDir, hash);
    if (existing) return existing;
  }

  const res = await fetch(normalizedUrl, {
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; HomepageIconCache/1.0)",
      Accept: "image/avif,image/webp,image/png,image/svg+xml,image/*,*/*;q=0.8",
    },
  });

  if (!res.ok) {
    throw new AssetError(`远程图标请求失败 (HTTP ${res.status})`, 502);
  }

  const arrayBuffer = await res.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);
  if (buffer.length === 0 || buffer.length > MAX_ICON_BYTES) {
    throw new AssetError("远程图标大小无效或超过 5MB 限制", 422);
  }

  const ext = resolveRemoteImageExt(res.headers.get("content-type"), normalizedUrl, buffer);
  if (!ext) {
    throw new AssetError("远程地址返回的不是有效图片", 422);
  }

  await fs.mkdir(cacheDir, { recursive: true });
  const filename = `${hash}${ext}`;
  const fullPath = getSafePath("cached", filename, confDir);
  await fs.writeFile(fullPath, buffer);

  return {
    hit: false,
    filename,
    buffer,
    contentType: getMimeForExt(ext),
    isSvg: ext === ".svg",
  };
}

export async function getIconCacheStats({ confDir = CONF_DIR } = {}) {
  const cacheDir = getAssetDir("cached", confDir);
  let names;
  try {
    names = await fs.readdir(cacheDir);
  } catch (err) {
    if (err?.code === "ENOENT") {
      return { count: 0, totalBytes: 0 };
    }
    throw err;
  }

  const valid = names.filter((n) => SAFE_FILENAME_RE.test(n));
  let totalBytes = 0;
  await Promise.all(
    valid.map(async (name) => {
      try {
        const stat = await fs.stat(path.join(cacheDir, name));
        if (stat.isFile()) {
          totalBytes += stat.size;
        }
      } catch {
        // ignore race
      }
    }),
  );

  return { count: valid.length, totalBytes };
}

export async function clearIconCache({ confDir = CONF_DIR } = {}) {
  const cacheDir = getAssetDir("cached", confDir);
  let names;
  try {
    names = await fs.readdir(cacheDir);
  } catch (err) {
    if (err?.code === "ENOENT") return;
    throw err;
  }
  await Promise.all(
    names
      .filter((n) => SAFE_FILENAME_RE.test(n))
      .map((name) => fs.unlink(path.join(cacheDir, name)).catch(() => {})),
  );
}

export async function refreshAllCachedIcons(urls, { confDir = CONF_DIR } = {}) {
  await clearIconCache({ confDir });

  const uniqueUrls = [...new Set((urls || []).filter((u) => typeof u === "string" && /^https?:\/\//i.test(u.trim())).map((u) => u.trim()))];

  let succeeded = 0;
  let failed = 0;
  const concurrency = 6;
  let cursor = 0;

  async function worker() {
    while (cursor < uniqueUrls.length) {
      const idx = cursor;
      cursor += 1;
      const targetUrl = uniqueUrls[idx];
      try {
        await getOrFetchCachedIcon(targetUrl, { confDir, forceRefresh: true });
        succeeded += 1;
      } catch {
        failed += 1;
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, uniqueUrls.length) }, () => worker()));

  const stats = await getIconCacheStats({ confDir });
  return {
    total: uniqueUrls.length,
    succeeded,
    failed,
    count: stats.count,
    totalBytes: stats.totalBytes,
    version: Date.now(),
  };
}

function extractLinkIconsFromHtml(html, baseUrl) {
  const candidates = [];
  const linkRegex = /<link\b[^>]*>/gi;
  let match;

  while ((match = linkRegex.exec(html)) !== null) {
    const tag = match[0];
    const relMatch = tag.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const hrefMatch = tag.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    const rel = (relMatch?.[1] || relMatch?.[2] || relMatch?.[3] || "").toLowerCase();
    const href = (hrefMatch?.[1] || hrefMatch?.[2] || hrefMatch?.[3] || "").trim();

    if (!href || href.startsWith("data:") || !rel) continue;

    let priority = 0;
    if (rel.includes("apple-touch-icon")) priority = 3;
    else if (rel === "icon" || rel === "shortcut icon" || rel.split(/\s+/).includes("icon")) priority = 2;

    if (priority > 0) {
      try {
        const resolved = new URL(href, baseUrl).toString();
        if (/^https?:\/\//i.test(resolved)) {
          candidates.push({ url: resolved, priority });
        }
      } catch {
        // ignore invalid href
      }
    }
  }

  candidates.sort((a, b) => b.priority - a.priority);
  return candidates.map((c) => c.url);
}

export async function fetchWebsiteFavicon(targetUrl, { confDir = CONF_DIR } = {}) {
  const normalizedUrl = validateRemoteImageUrl(targetUrl);
  const parsed = new URL(normalizedUrl);
  const candidates = [];

  try {
    const pageRes = await fetch(normalizedUrl, {
      redirect: "follow",
      signal: AbortSignal.timeout(6000),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; HomepageFaviconFetcher/1.0)",
        Accept: "text/html,application/xhtml+xml,*/*;q=0.8",
      },
    });
    if (pageRes.ok) {
      const contentType = String(pageRes.headers.get("content-type") || "").toLowerCase();
      if (contentType.includes("text/html") || contentType.includes("application/xhtml")) {
        const html = (await pageRes.text()).slice(0, 120000);
        candidates.push(...extractLinkIconsFromHtml(html, pageRes.url || normalizedUrl));
      }
    }
  } catch {
    // Fallback to standard origin favicon paths
  }

  candidates.push(`${parsed.origin}/apple-touch-icon.png`);
  candidates.push(`${parsed.origin}/favicon.ico`);

  const deduped = [...new Set(candidates)];

  for (const candidateUrl of deduped) {
    try {
      await getOrFetchCachedIcon(candidateUrl, { confDir });
      return {
        iconUrl: candidateUrl,
        previewUrl: `/api/editor/icon-cache?url=${encodeURIComponent(candidateUrl)}`,
      };
    } catch {
      // try next candidate
    }
  }

  throw new AssetError("未能从目标网站抓取到可用图标，请尝试手动上传或填写图标链接", 404);
}
