import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import createMockRes from "test-utils/create-mock-res";

const {
  getEditableBookmarks,
  getEditableServices,
  addBookmark,
  updateBookmark,
  deleteBookmark,
  addService,
  updateService,
  deleteService,
  bookmarksResponse,
  servicesResponse,
} = vi.hoisted(() => ({
  getEditableBookmarks: vi.fn(),
  getEditableServices: vi.fn(),
  addBookmark: vi.fn(),
  updateBookmark: vi.fn(),
  deleteBookmark: vi.fn(),
  addService: vi.fn(),
  updateService: vi.fn(),
  deleteService: vi.fn(),
  bookmarksResponse: vi.fn(),
  servicesResponse: vi.fn(),
}));

vi.mock("utils/logger", () => ({
  default: () => ({ error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() }),
}));

vi.mock("utils/config/api-response", () => ({
  bookmarksResponse,
  servicesResponse,
}));

vi.mock("utils/config/editor", async () => {
  const actual = await vi.importActual("utils/config/editor");
  return {
    EditorError: actual.EditorError,
    getEditableBookmarks,
    getEditableServices,
    addBookmark,
    updateBookmark,
    deleteBookmark,
    addService,
    updateService,
    deleteService,
  };
});

import bookmarksHandler from "pages/api/editor/bookmarks";
import configHandler from "pages/api/editor/config";
import servicesHandler from "pages/api/editor/services";
import { EditorError } from "utils/config/editor";

function makeReq(overrides = {}) {
  return {
    method: "GET",
    query: {},
    body: {},
    headers: { host: "localhost:3000" },
    cookies: {},
    ...overrides,
  };
}

describe("Web Editor API routes", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("PORT", "3000");
    vi.stubEnv("HOMEPAGE_AUTH_ENABLED", "false");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  describe("ENABLE_WEB_EDIT guard", () => {
    it("rejects all editor endpoints with 403 when ENABLE_WEB_EDIT is not true", async () => {
      vi.stubEnv("ENABLE_WEB_EDIT", "false");

      for (const [handler, method] of [
        [configHandler, "GET"],
        [bookmarksHandler, "POST"],
        [servicesHandler, "POST"],
      ]) {
        const res = createMockRes();
        await handler(makeReq({ method }), res);
        expect(res.statusCode).toBe(403);
        expect(res.body).toEqual({ error: "Web editor is disabled" });
      }
    });
  });

  describe("when ENABLE_WEB_EDIT=true", () => {
    beforeEach(() => {
      vi.stubEnv("ENABLE_WEB_EDIT", "true");
    });

    it("returns editable bookmarks and services from GET /api/editor/config", async () => {
      getEditableBookmarks.mockResolvedValueOnce({ groups: [{ name: "Links", items: [] }] });
      getEditableServices.mockResolvedValueOnce({ groups: [{ name: "Apps", items: [], groups: [] }] });

      const res = createMockRes();
      await configHandler(makeReq({ method: "GET", query: { type: "all" } }), res);

      expect(res.statusCode).toBe(200);
      expect(res.body.bookmarks.groups[0].name).toBe("Links");
      expect(res.body.services.groups[0].name).toBe("Apps");
    });

    it("rejects non-GET methods on /api/editor/config", async () => {
      const res = createMockRes();
      await configHandler(makeReq({ method: "POST" }), res);
      expect(res.statusCode).toBe(405);
    });

    it("handles POST/PUT/DELETE on /api/editor/bookmarks and returns refreshed data + hash", async () => {
      addBookmark.mockResolvedValueOnce({
        hash: "hash-1",
        backupFile: "bookmarks.yaml.20261210.bak",
        result: { group: "Dev", name: "GitHub", itemIndex: 0 },
      });
      bookmarksResponse.mockResolvedValueOnce([{ name: "Dev", bookmarks: [{ name: "GitHub", href: "https://github.com" }] }]);
      getEditableBookmarks.mockResolvedValueOnce({ groups: [{ name: "Dev", items: [{ name: "GitHub" }] }] });

      const res = createMockRes();
      await bookmarksHandler(
        makeReq({ method: "POST", body: { group: "Dev", name: "GitHub", href: "https://github.com" } }),
        res,
      );

      expect(res.statusCode).toBe(200);
      expect(res.body).toMatchObject({
        ok: true,
        hash: "hash-1",
        backupFile: "bookmarks.yaml.20261210.bak",
      });
      expect(res.body.bookmarks).toHaveLength(1);
    });

    it("maps EditorError status codes cleanly on /api/editor/services", async () => {
      updateService.mockRejectedValueOnce(new EditorError("未找到目标服务", 404));

      const res = createMockRes();
      await servicesHandler(makeReq({ method: "PUT", body: { name: "Missing" } }), res);

      expect(res.statusCode).toBe(404);
      expect(res.body).toEqual({ error: "未找到目标服务" });
    });

    it("handles DELETE on /api/editor/services", async () => {
      deleteService.mockResolvedValueOnce({
        hash: "hash-2",
        backupFile: "services.yaml.20261210.bak",
        result: { groupPath: ["Apps"], deletedName: "OldApp" },
      });
      servicesResponse.mockResolvedValueOnce([]);
      getEditableServices.mockResolvedValueOnce({ groups: [] });

      const res = createMockRes();
      await servicesHandler(
        makeReq({ method: "DELETE", body: { groupPath: ["Apps"], name: "OldApp", itemIndex: 0 } }),
        res,
      );

      expect(res.statusCode).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(res.body.hash).toBe("hash-2");
    });
  });
});
