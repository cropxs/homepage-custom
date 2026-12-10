import { promises as fs } from "fs";
import os from "os";
import path from "path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  AssetError,
  fetchWebsiteFavicon,
  getIconCacheStats,
  getOrFetchCachedIcon,
  listUploadedAssets,
  readAssetFile,
  refreshAllCachedIcons,
  saveUploadedAsset,
} from "utils/config/assets";

// Minimal 1x1 PNG bytes
const TINY_PNG = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex",
);

describe("utils/config/assets", () => {
  let tmpDir;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "homepage-assets-test-"));
  });

  afterEach(async () => {
    vi.unstubAllGlobals();
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it("saves, lists, and reads uploaded icons and wallpapers under <confDir>/icons/", async () => {
    const savedIcon = await saveUploadedAsset({
      kind: "uploaded",
      filename: "my-logo.png",
      dataBase64: `data:image/png;base64,${TINY_PNG.toString("base64")}`,
      confDir: tmpDir,
    });
    expect(savedIcon.url).toMatch(/^\/api\/editor\/assets\/uploaded\/\d+-my-logo\.png$/);

    const listed = await listUploadedAssets("uploaded", { confDir: tmpDir });
    expect(listed).toHaveLength(1);
    expect(listed[0].url).toBe(savedIcon.url);

    const readBack = await readAssetFile("uploaded", savedIcon.filename, { confDir: tmpDir });
    expect(readBack.contentType).toBe("image/png");
    expect(readBack.buffer.equals(TINY_PNG)).toBe(true);

    const savedWp = await saveUploadedAsset({
      kind: "wallpaper",
      filename: "bg.png",
      dataBase64: TINY_PNG.toString("base64"),
      confDir: tmpDir,
    });
    expect(savedWp.url).toMatch(/^\/api\/editor\/assets\/wallpaper\/\d+-bg\.png$/);
  });

  it("rejects path traversal and invalid image files", async () => {
    await expect(readAssetFile("uploaded", "../secret.yaml", { confDir: tmpDir })).rejects.toBeInstanceOf(AssetError);
    await expect(
      saveUploadedAsset({
        kind: "uploaded",
        filename: "bad.exe",
        dataBase64: Buffer.from("not-an-image").toString("base64"),
        confDir: tmpDir,
      }),
    ).rejects.toBeInstanceOf(AssetError);
  });

  it("caches remote icons locally on miss, serves from disk on hit, and refreshes all icons", async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      headers: new Headers({ "content-type": "image/png" }),
      arrayBuffer: async () => TINY_PNG.buffer.slice(TINY_PNG.byteOffset, TINY_PNG.byteOffset + TINY_PNG.byteLength),
    }));
    vi.stubGlobal("fetch", fetchMock);

    const first = await getOrFetchCachedIcon("https://cdn.example.com/icon.png", { confDir: tmpDir });
    expect(first.hit).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await getOrFetchCachedIcon("https://cdn.example.com/icon.png", { confDir: tmpDir });
    expect(second.hit).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const stats = await getIconCacheStats({ confDir: tmpDir });
    expect(stats.count).toBe(1);
    expect(stats.totalBytes).toBe(TINY_PNG.length);

    const summary = await refreshAllCachedIcons(["https://cdn.example.com/icon.png"], { confDir: tmpDir });
    expect(summary.succeeded).toBe(1);
    expect(summary.count).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("fetches website apple-touch-icon from HTML and caches it locally", async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url === "https://site.example/") {
        return {
          ok: true,
          url: "https://site.example/",
          headers: new Headers({ "content-type": "text/html" }),
          text: async () => '<html><head><link rel="apple-touch-icon" href="/apple-icon.png"></head></html>',
        };
      }
      if (url === "https://site.example/apple-icon.png") {
        return {
          ok: true,
          status: 200,
          headers: new Headers({ "content-type": "image/png" }),
          arrayBuffer: async () => TINY_PNG.buffer.slice(TINY_PNG.byteOffset, TINY_PNG.byteOffset + TINY_PNG.byteLength),
        };
      }
      return { ok: false, status: 404, headers: new Headers() };
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await fetchWebsiteFavicon("https://site.example/", { confDir: tmpDir });
    expect(res.iconUrl).toBe("https://site.example/apple-icon.png");
    expect(res.previewUrl).toContain("/api/editor/icon-cache?url=");
  });
});
