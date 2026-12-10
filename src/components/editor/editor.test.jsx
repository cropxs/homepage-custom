// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("components/resolvedicon", () => ({
  default: ({ icon }) => <div data-testid="resolved-icon" data-icon={icon} />,
}));

import BookmarkItem from "components/bookmarks/item";
import BookmarkList from "components/bookmarks/list";
import EditToggle from "components/editor/edit-toggle";
import EditorLayer from "components/editor/editor-layer";
import TopEditConsole from "components/editor/top-edit-console";
import ServiceItem from "components/services/item";
import ServiceList from "components/services/list";
import { EditorProvider } from "utils/contexts/editor";
import { SettingsContext } from "utils/contexts/settings";

describe("Web Editor UI", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    delete document.documentElement.dataset.appearanceActive;
    delete document.documentElement.dataset.topBarStyle;
    delete document.documentElement.dataset.cardTheme;
  });

  it("renders nothing when webEditEnabled is false", () => {
    const { container } = render(
      <EditorProvider enabled={false}>
        <TopEditConsole />
        <EditToggle />
        <EditorLayer />
      </EditorProvider>,
    );

    expect(container.innerHTML).toBe("");
  });

  it("toggles edit mode, submits a new bookmark via dashed placeholder, syncs hash, and mutates SWR", async () => {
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
            editable: {
              groups: [
                {
                  name: "Common",
                  path: ["Common"],
                  items: [{ itemIndex: 0, name: "Example", href: "https://example.com" }],
                },
              ],
            },
          }),
        };
      }
      return { ok: false, json: async () => ({ error: "unexpected" }) };
    });

    vi.stubGlobal("fetch", fetchMock);

    render(
      <SettingsContext.Provider value={{ settings: {}, setSettings: () => {} }}>
        <EditorProvider
          enabled
          mutateBookmarks={mutateBookmarks}
          mutateServices={mutateServices}
          mutateHash={mutateHash}
        >
          <TopEditConsole />
          <BookmarkList groupName="Common" bookmarks={[]} layout={{}} />
          <EditToggle />
          <EditorLayer />
        </EditorProvider>
      </SettingsContext.Provider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "进入编辑模式" }));

    await waitFor(() => {
      expect(screen.getByRole("region", { name: "可视化编辑工具栏" })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: "在 Common 中新增书签" }));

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

  it("updates CSS variables in real time and saves appearance settings via TopEditConsole", async () => {
    const fetchMock = vi.fn(async (url, opts) => {
      if (url.startsWith("/api/editor/config")) {
        return {
          ok: true,
          json: async () => ({
            bookmarks: { groups: [] },
            services: { groups: [] },
          }),
        };
      }
      if (url === "/api/editor/appearance" && opts?.method === "PUT") {
        const body = JSON.parse(opts.body);
        return {
          ok: true,
          json: async () => ({
            ok: true,
            hash: "appearance-hash-1",
            backupFile: "settings.yaml.20261210-120000-000.bak",
            settings: { custom: body },
          }),
        };
      }
      return { ok: false, json: async () => ({ error: "unexpected" }) };
    });

    vi.stubGlobal("fetch", fetchMock);

    render(
      <SettingsContext.Provider value={{ settings: {}, setSettings: () => {} }}>
        <EditorProvider enabled>
          <TopEditConsole />
          <ServiceList groupName="Apps" groupPath={["Apps"]} services={[]} layout={{}} header />
          <EditToggle />
          <EditorLayer />
        </EditorProvider>
      </SettingsContext.Provider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "进入编辑模式" }));

    await waitFor(() => {
      expect(screen.getByText(/编辑模式 \(已开启\)/)).toBeInTheDocument();
    });

    // Dashed service placeholder card is rendered
    expect(screen.getByRole("button", { name: "在 Apps 中新增服务" })).toBeInTheDocument();

    // Switch Top Bar style, Card Theme & Resource Monitor style presets
    fireEvent.click(screen.getByRole("radio", { name: /极简时钟/ }));
    fireEvent.click(screen.getByRole("radio", { name: /深色磨砂/ }));
    fireEvent.click(screen.getByRole("radio", { name: /环形仪表/ }));

    expect(document.documentElement.dataset.appearanceActive).toBe("true");
    expect(document.documentElement.dataset.topBarStyle).toBe("clock");
    expect(document.documentElement.dataset.cardTheme).toBe("dark");
    expect(document.documentElement.dataset.resourceStyle).toBe("ring");

    // Adjust sliders -> immediate :root CSS variable updates
    fireEvent.change(screen.getByLabelText("顶栏透明度"), { target: { value: "40" } });
    fireEvent.change(screen.getByLabelText("卡片透明度"), { target: { value: "80" } });
    fireEvent.change(screen.getByLabelText("毛玻璃模糊度"), { target: { value: "24" } });
    fireEvent.change(screen.getByLabelText("壁纸遮罩度"), { target: { value: "35" } });
    fireEvent.change(screen.getByLabelText("日期与搜索框间距"), { target: { value: "90" } });

    expect(document.documentElement.style.getPropertyValue("--header-opacity")).toBe("0.4");
    expect(document.documentElement.style.getPropertyValue("--card-opacity")).toBe("0.8");
    expect(document.documentElement.style.getPropertyValue("--bg-blur")).toBe("24px");
    expect(document.documentElement.style.getPropertyValue("--bg-overlay")).toBe("0.35");
    expect(document.documentElement.style.getPropertyValue("--datetime-search-gap")).toBe("90px");

    // Switch to dynamic bubbles tab and adjust bubble controls
    fireEvent.click(screen.getByRole("button", { name: "动态泡泡背景" }));
    fireEvent.click(screen.getByRole("radio", { name: "极光青蓝" }));
    fireEvent.change(screen.getByLabelText("泡泡数量"), { target: { value: "30" } });
    fireEvent.change(screen.getByLabelText("漂浮速度"), { target: { value: "0.8" } });
    fireEvent.change(screen.getByLabelText("最大尺寸"), { target: { value: "95" } });
    fireEvent.change(screen.getByLabelText("光斑亮度"), { target: { value: "65" } });

    // Save appearance
    fireEvent.click(screen.getByRole("button", { name: /保存修改/ }));

    await waitFor(() => {
      expect(screen.getByText(/已保存样式与透明度配置到 settings.yaml/)).toBeInTheDocument();
    });

    const appearanceCall = fetchMock.mock.calls.find(([u]) => u === "/api/editor/appearance");
    expect(appearanceCall).toBeTruthy();
    expect(JSON.parse(appearanceCall[1].body)).toEqual({
      top_bar_style: "clock",
      card_theme: "dark",
      resource_style: "ring",
      header_opacity: 0.4,
      card_opacity: 0.8,
      bg_blur: 24,
      bg_overlay: 0.35,
      datetime_gap: 90,
      bubble_enabled: true,
      bubble_count: 30,
      bubble_speed: 0.8,
      bubble_size: 95,
      bubble_opacity: 0.65,
      bubble_palette: "aurora",
    });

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
          <EditToggle />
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
