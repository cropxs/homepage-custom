// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("components/resolvedicon", () => ({
  default: ({ icon }) => <div data-testid="resolved-icon" data-icon={icon} />,
}));

import EditorLayer from "components/editor/editor-layer";
import BookmarkItem from "components/bookmarks/item";
import ServiceItem from "components/services/item";
import { EditorProvider } from "utils/contexts/editor";
import { SettingsContext } from "utils/contexts/settings";

describe("Web Editor UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it("renders nothing when webEditEnabled is false", () => {
    const { container } = render(
      <EditorProvider enabled={false}>
        <EditorLayer />
      </EditorProvider>,
    );

    expect(container.innerHTML).toBe("");
  });

  it("toggles edit mode, submits a new bookmark, syncs hash, and mutates SWR without reload", async () => {
    const mutateBookmarks = vi.fn();
    const mutateServices = vi.fn();
    const mutateHash = vi.fn();

    const fetchMock = vi.fn(async (url, opts) => {
      if (url.startsWith("/api/editor/config")) {
        return {
          ok: true,
          json: async () => ({
            bookmarks: { groups: [{ name: "Common", path: ["Common"], items: [] }] },
            services: { groups: [{ name: "Apps", path: ["Apps"], items: [], groups: [] }] },
          }),
        };
      }
      if (url === "/api/editor/bookmarks" && opts?.method === "POST") {
        return {
          ok: true,
          json: async () => ({
            ok: true,
            hash: "updated-hash-123",
            backupFile: "bookmarks.yaml.20261210-120000-000.bak",
            bookmarks: [{ name: "Common", bookmarks: [{ name: "Example", href: "https://example.com" }] }],
            editable: { groups: [{ name: "Common", path: ["Common"], items: [{ itemIndex: 0, name: "Example", href: "https://example.com" }] }] },
          }),
        };
      }
      return { ok: false, json: async () => ({ error: "unexpected" }) };
    });

    vi.stubGlobal("fetch", fetchMock);

    render(
      <EditorProvider
        enabled
        mutateBookmarks={mutateBookmarks}
        mutateServices={mutateServices}
        mutateHash={mutateHash}
      >
        <EditorLayer />
      </EditorProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "进入编辑模式" }));

    await waitFor(() => {
      expect(screen.getByRole("region", { name: "可视化编辑工具栏" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "新增书签" }));

    await waitFor(() => {
      expect(screen.getByLabelText(/书签名称/)).toBeInTheDocument();
    });

    fireEvent.change(screen.getByLabelText(/书签名称/), { target: { value: "Example" } });
    fireEvent.change(screen.getByLabelText(/链接地址/), { target: { value: "https://example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "确认添加" }));

    await waitFor(() => {
      expect(mutateBookmarks).toHaveBeenCalledWith(
        [{ name: "Common", bookmarks: [{ name: "Example", href: "https://example.com" }] }],
        { revalidate: false },
      );
    });

    expect(localStorage.getItem("hash")).toBe("updated-hash-123");
    expect(mutateHash).toHaveBeenCalledWith({ hash: "updated-hash-123" }, { revalidate: false });
    expect(screen.getByText(/已添加书签「Example」/)).toBeInTheDocument();

    vi.unstubAllGlobals();
  });

  it("shows edit/delete controls on cards in edit mode and marks auto-discovered services read-only", async () => {
    const fetchMock = vi.fn(async (url) => {
      if (url.startsWith("/api/editor/config")) {
        return {
          ok: true,
          json: async () => ({
            bookmarks: {
              groups: [
                {
                  name: "Links",
                  path: ["Links"],
                  items: [{ itemIndex: 0, name: "Docs", href: "https://example.org", icon: "", abbr: "D", description: "", target: "" }],
                },
              ],
            },
            services: {
              groups: [
                {
                  name: "Apps",
                  path: ["Apps"],
                  items: [
                    {
                      itemIndex: 0,
                      name: "Emby",
                      href: "http://10.0.0.2:8096",
                      icon: "emby",
                      description: "",
                      server: "",
                      container: "",
                      ping: "",
                      siteMonitor: "",
                      target: "",
                      weight: "",
                      hasWidget: true,
                      widgetTypes: ["emby"],
                    },
                  ],
                  groups: [],
                },
              ],
            },
          }),
        };
      }
      return { ok: false, json: async () => ({}) };
    });

    vi.stubGlobal("fetch", fetchMock);

    render(
      <SettingsContext.Provider value={{ settings: {}, setSettings: () => {} }}>
        <EditorProvider enabled>
          <ul>
            <BookmarkItem
              groupName="Links"
              itemIndex={0}
              bookmark={{ name: "Docs", href: "https://example.org", abbr: "D" }}
            />
            <ServiceItem
              groupName="Apps"
              groupPath={["Apps"]}
              service={{ name: "Emby", href: "http://10.0.0.2:8096", widgets: [] }}
            />
            <ServiceItem
              groupName="Apps"
              groupPath={["Apps"]}
              service={{ name: "DockerOnly", href: "http://10.0.0.3:8080", widgets: [] }}
            />
          </ul>
          <EditorLayer />
        </EditorProvider>
      </SettingsContext.Provider>,
    );

    // Before entering edit mode, edit buttons should not exist
    expect(screen.queryByRole("button", { name: "编辑书签 Docs" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "进入编辑模式" }));

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "编辑服务 Emby" })).toBeInTheDocument();
    });

    expect(screen.getByRole("button", { name: "编辑书签 Docs" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "删除书签 Docs" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "删除服务 Emby" })).toBeInTheDocument();
    expect(screen.getByText("自动发现")).toBeInTheDocument();

    // Opening edit on a service with widget shows the widget preservation notice
    fireEvent.click(screen.getByRole("button", { name: "编辑服务 Emby" }));
    await waitFor(() => {
      expect(screen.getByText(/原有 Widget 参数及 YAML 注释将被完整保留/)).toBeInTheDocument();
    });

    vi.unstubAllGlobals();
  });
});
