import { promises as fs } from "fs";
import os from "os";
import path from "path";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("utils/config/dashboard", () => ({
  invalidateDashboardData: vi.fn(),
}));

vi.mock("utils/config/hash", () => ({
  computeConfigHash: vi.fn(() => "mock-hash"),
}));

import {
  addBookmark,
  addGroup,
  addService,
  deleteBookmark,
  deleteGroup,
  deleteService,
  EditorError,
  getEditableBookmarks,
  getEditableServices,
  getEditableSettings,
  listBackups,
  renameGroup,
  reorderGroups,
  reorderItems,
  restoreBackup,
  updateBookmark,
  updateCustomAppearance,
  updateEditableSettings,
  updateGroupSettings,
  updateService,
} from "utils/config/editor";
import { loadYaml } from "utils/config/yaml";

describe("utils/config/editor", () => {
  let tmpDir;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "homepage-editor-test-"));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  const baseOptions = () => ({
    confDir: tmpDir,
    skipCacheInvalidation: true,
    skipHash: true,
  });

  describe("bookmarks.yaml AST editing", () => {
    const sampleBookmarks = `# bookmarks header comment
# keep me intact

- Developer:
    - GitHub:
        - abbr: GH
          icon: github # inline icon comment
          href: https://github.com/

- Media:
    - Docs:
        - href: https://example.org/docs
`;

    beforeEach(async () => {
      await fs.writeFile(path.join(tmpDir, "bookmarks.yaml"), sampleBookmarks, "utf8");
    });

    it("reads editable bookmarks without modifying the file", async () => {
      const data = await getEditableBookmarks({ confDir: tmpDir });
      expect(data.groups).toHaveLength(2);
      expect(data.groups[0].name).toBe("Developer");
      expect(data.groups[0].items[0]).toMatchObject({
        itemIndex: 0,
        name: "GitHub",
        abbr: "GH",
        icon: "github",
        href: "https://github.com/",
      });
    });

    it("adds a bookmark to an existing group and creates a backup while preserving comments", async () => {
      const outcome = await addBookmark(
        {
          group: "Developer",
          name: "MDN",
          href: "https://developer.mozilla.org/",
          icon: "mdi-web",
          description: "Web Docs",
        },
        baseOptions(),
      );

      expect(outcome.backupFile).toMatch(/^bookmarks\.yaml\.\d{8}-\d{6}-\d{3}\.bak$/);
      const updated = await fs.readFile(path.join(tmpDir, "bookmarks.yaml"), "utf8");
      expect(updated).toContain("# bookmarks header comment");
      expect(updated).toContain("# inline icon comment");

      const parsed = loadYaml(updated);
      expect(parsed[0].Developer).toHaveLength(2);
      expect(parsed[0].Developer[1].MDN[0]).toEqual({
        icon: "mdi-web",
        href: "https://developer.mozilla.org/",
        description: "Web Docs",
      });
    });

    it("updates a bookmark in place while preserving inline comments and supports moving groups", async () => {
      await updateBookmark(
        {
          originalGroup: "Developer",
          originalName: "GitHub",
          itemIndex: 0,
          group: "Media",
          name: "GitHub Home",
          href: "https://github.com/explore",
          icon: "github",
          abbr: "",
          description: "Explore",
          target: "_blank",
        },
        baseOptions(),
      );

      const updated = await fs.readFile(path.join(tmpDir, "bookmarks.yaml"), "utf8");
      expect(updated).toContain("# bookmarks header comment");
      expect(updated).toContain("# inline icon comment");

      const parsed = loadYaml(updated);
      // Developer became empty and should be pruned cleanly
      expect(parsed).toHaveLength(1);
      expect(Object.keys(parsed[0])[0]).toBe("Media");
      expect(parsed[0].Media).toHaveLength(2);
      expect(parsed[0].Media[1]["GitHub Home"][0]).toEqual({
        icon: "github",
        href: "https://github.com/explore",
        description: "Explore",
        target: "_blank",
      });
    });

    it("deletes a bookmark and prunes empty groups", async () => {
      await deleteBookmark({ group: "Media", name: "Docs", itemIndex: 0 }, baseOptions());

      const updated = await fs.readFile(path.join(tmpDir, "bookmarks.yaml"), "utf8");
      const parsed = loadYaml(updated);
      expect(parsed).toHaveLength(1);
      expect(Object.keys(parsed[0])[0]).toBe("Developer");
    });

    it("rejects unsafe or invalid URLs without writing", async () => {
      await expect(
        addBookmark(
          {
            group: "Developer",
            name: "Bad",
            href: "javascript:alert(1)",
          },
          baseOptions(),
        ),
      ).rejects.toBeInstanceOf(EditorError);

      const unchanged = await fs.readFile(path.join(tmpDir, "bookmarks.yaml"), "utf8");
      expect(unchanged).toBe(sampleBookmarks);
    });

    it("adds first bookmark cleanly to a comment-only file", async () => {
      await fs.writeFile(path.join(tmpDir, "bookmarks.yaml"), "# only comments here\n", "utf8");
      await addBookmark(
        { group: "Starter", name: "Example", href: "https://example.com" },
        baseOptions(),
      );
      const updated = await fs.readFile(path.join(tmpDir, "bookmarks.yaml"), "utf8");
      expect(updated).toContain("# only comments here");
      const parsed = loadYaml(updated);
      expect(parsed[0].Starter[0].Example[0].href).toBe("https://example.com");
    });
  });

  describe("services.yaml AST editing and widget preservation", () => {
    const sampleServices = `---
# services header comment

- Apps:
    - MediaServer:
        icon: emby
        href: http://10.0.0.2:8096
        server: local-docker # docker server comment
        container: mediaserver
        # lanUrl: http://10.0.0.2:8096
        widget:
          type: emby
          url: http://10.0.0.2:8096
          key: "super-secret-token"
          enableBlocks: true # keep widget inline comment
          fields: ["movies", "series"]
    - NestedGroup:
        - InnerApp:
            icon: home-assistant
            href: http://10.0.0.3:8123
`;

    beforeEach(async () => {
      await fs.writeFile(path.join(tmpDir, "services.yaml"), sampleServices, "utf8");
    });

    it("reads editable services with widget metadata but without exposing widget secrets", async () => {
      const data = await getEditableServices({ confDir: tmpDir });
      expect(data.groups).toHaveLength(1);
      const media = data.groups[0].items[0];
      expect(media).toMatchObject({
        name: "MediaServer",
        icon: "emby",
        server: "local-docker",
        container: "mediaserver",
        hasWidget: true,
        widgetTypes: ["emby"],
      });
      expect(JSON.stringify(data)).not.toContain("super-secret-token");
      expect(data.groups[0].groups[0].path).toEqual(["Apps", "NestedGroup"]);
      expect(data.groups[0].groups[0].items[0].name).toBe("InnerApp");
    });

    it("preserves widget config, comments, and document start when editing service fields", async () => {
      await updateService(
        {
          originalGroupPath: ["Apps"],
          originalName: "MediaServer",
          itemIndex: 0,
          groupPath: ["Apps"],
          name: "MediaServer Pro",
          href: "http://10.0.0.2:8096/web",
          icon: "emby",
          description: "Home media",
          server: "local-docker",
          container: "mediaserver",
          weight: "10",
        },
        baseOptions(),
      );

      const updated = await fs.readFile(path.join(tmpDir, "services.yaml"), "utf8");
      expect(updated.startsWith("---")).toBe(true);
      expect(updated).toContain("# services header comment");
      expect(updated).toContain("# docker server comment");
      expect(updated).toContain("# lanUrl: http://10.0.0.2:8096");
      expect(updated).toContain("# keep widget inline comment");

      const parsed = loadYaml(updated);
      const svc = parsed[0].Apps[0]["MediaServer Pro"];
      expect(svc.href).toBe("http://10.0.0.2:8096/web");
      expect(svc.description).toBe("Home media");
      expect(svc.weight).toBe(10);
      expect(svc.widget).toEqual({
        type: "emby",
        url: "http://10.0.0.2:8096",
        key: "super-secret-token",
        enableBlocks: true,
        fields: ["movies", "series"],
      });
    });

    it("preserves widget config when moving a service to a new group", async () => {
      await updateService(
        {
          originalGroupPath: ["Apps"],
          originalName: "MediaServer",
          itemIndex: 0,
          groupPath: ["Streaming"],
          name: "MediaServer",
          href: "http://10.0.0.2:8096",
          icon: "emby",
          server: "local-docker",
          container: "mediaserver",
        },
        baseOptions(),
      );

      const updated = await fs.readFile(path.join(tmpDir, "services.yaml"), "utf8");
      const parsed = loadYaml(updated);
      expect(parsed).toHaveLength(2);
      expect(parsed[1].Streaming[0].MediaServer.widget.key).toBe("super-secret-token");
    });

    it("adds and deletes services inside nested subgroups", async () => {
      await addService(
        {
          groupPath: ["Apps", "NestedGroup"],
          name: "NewSubSvc",
          href: "https://sub.example.com",
          icon: "nginx",
        },
        baseOptions(),
      );

      let parsed = loadYaml(await fs.readFile(path.join(tmpDir, "services.yaml"), "utf8"));
      expect(parsed[0].Apps[1].NestedGroup).toHaveLength(2);

      await deleteService(
        {
          groupPath: ["Apps", "NestedGroup"],
          name: "NewSubSvc",
          itemIndex: 1,
        },
        baseOptions(),
      );

      parsed = loadYaml(await fs.readFile(path.join(tmpDir, "services.yaml"), "utf8"));
      expect(parsed[0].Apps[1].NestedGroup).toHaveLength(1);
    });
  });

  describe("backup rotation", () => {
    it("retains only the latest 10 backups by default", async () => {
      await fs.writeFile(path.join(tmpDir, "bookmarks.yaml"), "- Group:\n    - Init:\n        - href: https://example.com\n", "utf8");

      for (let i = 0; i < 12; i += 1) {
        await addBookmark(
          { group: "Group", name: `Item ${i}`, href: `https://example.com/${i}` },
          { ...baseOptions(), maxBackups: 10 },
        );
        // Ensure distinct timestamps on fast disks
        await new Promise((resolve) => setTimeout(resolve, 5));
      }

      const backupFiles = (await fs.readdir(path.join(tmpDir, "backups"))).filter((f) =>
        f.startsWith("bookmarks.yaml.") && f.endsWith(".bak"),
      );
      expect(backupFiles).toHaveLength(10);
    });
  });

  describe("groups, reordering, settings.yaml, and backup restore", () => {
    it("manages groups and syncs settings.yaml layout on rename and reorder", async () => {
      await fs.writeFile(
        path.join(tmpDir, "bookmarks.yaml"),
        "# comment\n- Alpha:\n    - A1:\n        - href: https://a.example\n- Beta:\n    - B1:\n        - href: https://b.example\n",
        "utf8",
      );
      await fs.writeFile(
        path.join(tmpDir, "settings.yaml"),
        "# settings comment\ntitle: MyDash\nlayout:\n  Alpha:\n    style: column\n  Beta:\n    style: column\n",
        "utf8",
      );

      await addGroup("bookmarks", { name: "Gamma" }, baseOptions());
      await renameGroup("bookmarks", { oldName: "Alpha", newName: "AlphaNew" }, baseOptions());
      await reorderGroups("bookmarks", { orderedNames: ["Beta", "AlphaNew", "Gamma"] }, baseOptions());

      const bm = loadYaml(await fs.readFile(path.join(tmpDir, "bookmarks.yaml"), "utf8"));
      expect(bm.map((g) => Object.keys(g)[0])).toEqual(["Beta", "AlphaNew", "Gamma"]);

      const settingsRaw = await fs.readFile(path.join(tmpDir, "settings.yaml"), "utf8");
      expect(settingsRaw).toContain("# settings comment");
      const settingsParsed = loadYaml(settingsRaw);
      expect(Object.keys(settingsParsed.layout)).toEqual(["Beta", "AlphaNew"]);

      await deleteGroup("bookmarks", { name: "Gamma" }, baseOptions());
      const afterDelete = loadYaml(await fs.readFile(path.join(tmpDir, "bookmarks.yaml"), "utf8"));
      expect(afterDelete.map((g) => Object.keys(g)[0])).toEqual(["Beta", "AlphaNew"]);
    });

    it("reorders cards within a group and moves across groups preserving comments", async () => {
      await fs.writeFile(
        path.join(tmpDir, "bookmarks.yaml"),
        "- G1:\n    - One:\n        - href: https://1.example # one\n    - Two:\n        - href: https://2.example # two\n- G2:\n    - Three:\n        - href: https://3.example\n",
        "utf8",
      );

      await reorderItems("bookmarks", { sourceGroupPath: ["G1"], targetGroupPath: ["G1"], fromIndex: 0, toIndex: 1 }, baseOptions());
      let parsed = loadYaml(await fs.readFile(path.join(tmpDir, "bookmarks.yaml"), "utf8"));
      expect(parsed[0].G1.map((i) => Object.keys(i)[0])).toEqual(["Two", "One"]);

      await reorderItems("bookmarks", { sourceGroupPath: ["G1"], targetGroupPath: ["G2"], fromIndex: 1, toIndex: 0 }, baseOptions());
      const updatedRaw = await fs.readFile(path.join(tmpDir, "bookmarks.yaml"), "utf8");
      expect(updatedRaw).toContain("# one");
      parsed = loadYaml(updatedRaw);
      expect(parsed[1].G2.map((i) => Object.keys(i)[0])).toEqual(["One", "Three"]);
    });

    it("edits settings.yaml via AST while preserving comments and restores backups", async () => {
      const initialSettings = "---\n# keep top comment\nlanguage: zh-CN\ntitle: OldTitle\nbackground:\n  # keep bg comment\n  image: /old.png\n  brightness: 80\n";
      await fs.writeFile(path.join(tmpDir, "settings.yaml"), initialSettings, "utf8");

      const current = await getEditableSettings({ confDir: tmpDir });
      expect(current.title).toBe("OldTitle");
      expect(current.backgroundImage).toBe("/old.png");

      await updateEditableSettings(
        {
          ...current,
          title: "NewTitle",
          theme: "dark",
          color: "sky",
          backgroundImage: "/api/editor/assets/wallpaper/new.png",
          backgroundBlur: "sm",
          backgroundOpacity: "70",
          searchProvider: "google",
        },
        baseOptions(),
      );

      const updatedRaw = await fs.readFile(path.join(tmpDir, "settings.yaml"), "utf8");
      expect(updatedRaw).toContain("# keep top comment");
      expect(updatedRaw).toContain("# keep bg comment");
      const parsed = loadYaml(updatedRaw);
      expect(parsed.title).toBe("NewTitle");
      expect(parsed.theme).toBe("dark");
      expect(parsed.background.image).toBe("/api/editor/assets/wallpaper/new.png");
      expect(parsed.quicklaunch.provider).toBe("google");

      const backups = await listBackups({ confDir: tmpDir });
      expect(backups).toHaveLength(1);
      expect(backups[0].targetFile).toBe("settings.yaml");

      await restoreBackup(backups[0].filename, baseOptions());
      const restored = loadYaml(await fs.readFile(path.join(tmpDir, "settings.yaml"), "utf8"));
      expect(restored.title).toBe("OldTitle");
    });

    it("persists custom appearance presets and sliders into settings.yaml preserving comments", async () => {
      const initialSettings = "---\n# keep appearance comment\ntitle: MyDash\n";
      await fs.writeFile(path.join(tmpDir, "settings.yaml"), initialSettings, "utf8");

      const res = await updateCustomAppearance(
        {
          top_bar_style: "clock",
          card_theme: "dark",
          resource_style: "ring",
          header_opacity: 0.42,
          card_opacity: 0.78,
          bg_blur: 24,
          bg_overlay: 0.35,
          datetime_gap: 85,
          bubble_enabled: true,
          bubble_count: 35,
          bubble_speed: 0.65,
          bubble_size: 90,
          bubble_opacity: 0.7,
          bubble_palette: "aurora",
        },
        baseOptions(),
      );

      expect(res.backupFile).toMatch(/^settings\.yaml\..+\.bak$/);
      const updatedRaw = await fs.readFile(path.join(tmpDir, "settings.yaml"), "utf8");
      expect(updatedRaw).toContain("# keep appearance comment");
      const parsed = loadYaml(updatedRaw);
      expect(parsed.custom).toEqual({
        top_bar_style: "clock",
        card_theme: "dark",
        resource_style: "ring",
        header_opacity: 0.42,
        card_opacity: 0.78,
        bg_blur: 24,
        bg_overlay: 0.35,
        datetime_gap: 85,
        bubble_enabled: true,
        bubble_count: 35,
        bubble_speed: 0.65,
        bubble_size: 90,
        bubble_opacity: 0.7,
        bubble_palette: "aurora",
      });

      const editable = await getEditableSettings({ confDir: tmpDir });
      expect(editable.custom).toEqual(parsed.custom);
    });

    it("adds a group with icon/layout and updates group settings via AST", async () => {
      await fs.writeFile(
        path.join(tmpDir, "services.yaml"),
        "# services comment\n- Core:\n    - App1:\n        href: https://app1.example\n",
        "utf8",
      );
      await fs.writeFile(
        path.join(tmpDir, "settings.yaml"),
        "# layout comment\ntitle: Home\nlayout:\n  Core:\n    style: row\n    columns: 3\n",
        "utf8",
      );

      await addGroup(
        "services",
        { name: "Media", icon: "sh-emby", style: "row", columns: 4 },
        baseOptions(),
      );

      let settingsParsed = loadYaml(await fs.readFile(path.join(tmpDir, "settings.yaml"), "utf8"));
      expect(settingsParsed.layout.Media).toEqual({
        icon: "sh-emby",
        style: "row",
        columns: 4,
      });

      await updateGroupSettings(
        "services",
        { oldName: "Media", newName: "MediaHub", icon: "sh-jellyfin", style: "row", columns: 5 },
        baseOptions(),
      );

      const servicesParsed = loadYaml(await fs.readFile(path.join(tmpDir, "services.yaml"), "utf8"));
      expect(servicesParsed.map((g) => Object.keys(g)[0])).toEqual(["Core", "MediaHub"]);

      const settingsRaw = await fs.readFile(path.join(tmpDir, "settings.yaml"), "utf8");
      expect(settingsRaw).toContain("# layout comment");
      settingsParsed = loadYaml(settingsRaw);
      expect(settingsParsed.layout.Media).toBeUndefined();
      expect(settingsParsed.layout.MediaHub).toEqual({
        icon: "sh-jellyfin",
        style: "row",
        columns: 5,
      });
    });
  });
});
