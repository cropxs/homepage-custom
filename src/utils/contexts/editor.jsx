import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { ColorContext } from "utils/contexts/color";
import { SettingsContext } from "utils/contexts/settings";
import { ThemeContext } from "utils/contexts/theme";

const noop = () => {};
const asyncNoop = async () => ({ ok: false });

export const EditorContext = createContext({
  enabled: false,
  webAccessPasswordEnabled: false,
  editMode: false,
  setEditMode: noop,
  toggleEditMode: noop,
  isModalOpen: false,
  activePanel: null,
  openPanel: noop,
  closePanel: noop,
  editableConfig: null,
  isLoadingConfig: false,
  iconCacheVersion: 0,
  bumpIconCacheVersion: noop,
  dragItem: null,
  setDragItem: noop,
  openAddBookmark: noop,
  openEditBookmark: noop,
  openDeleteBookmark: noop,
  openAddService: noop,
  openEditService: noop,
  openDeleteService: noop,
  findEditableBookmark: () => null,
  findEditableService: () => null,
  closeModal: noop,
  closeDeleteModal: noop,
  submitBookmark: asyncNoop,
  submitService: asyncNoop,
  confirmDelete: asyncNoop,
  manageGroup: asyncNoop,
  reorderCard: asyncNoop,
  saveSettings: asyncNoop,
  restoreBackup: asyncNoop,
  logoutWebAccess: asyncNoop,
  showToast: noop,
  modalState: null,
  deleteState: null,
  isSaving: false,
  toast: null,
  dismissToast: noop,
});

function samePath(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
  return a.every((seg, i) => seg === b[i]);
}

function findServiceGroupByPath(groups, targetPath) {
  if (!Array.isArray(groups) || !Array.isArray(targetPath) || targetPath.length === 0) return null;
  for (const group of groups) {
    if (samePath(group.path, targetPath)) {
      return group;
    }
    if (group.groups?.length) {
      const nested = findServiceGroupByPath(group.groups, targetPath);
      if (nested) return nested;
    }
  }
  return null;
}

export function EditorProvider({
  enabled = false,
  webAccessPasswordEnabled = false,
  mutateBookmarks,
  mutateServices,
  mutateHash,
  children,
}) {
  const { setSettings } = useContext(SettingsContext) || {};
  const { setTheme } = useContext(ThemeContext) || {};
  const { setColor } = useContext(ColorContext) || {};

  const [editMode, setEditModeState] = useState(false);
  const [activePanel, setActivePanel] = useState(null);
  const [editableConfig, setEditableConfig] = useState(null);
  const [isLoadingConfig, setIsLoadingConfig] = useState(false);
  const [iconCacheVersion, setIconCacheVersion] = useState(0);
  const [dragItem, setDragItem] = useState(null);
  const [modalState, setModalState] = useState(null);
  const [deleteState, setDeleteState] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((type, message, detail = "") => {
    if (toastTimerRef.current) {
      clearTimeout(toastTimerRef.current);
    }
    setToast({ type, message, detail });
    toastTimerRef.current = setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4500);
  }, []);

  useEffect(
    () => () => {
      if (toastTimerRef.current) {
        clearTimeout(toastTimerRef.current);
      }
    },
    [],
  );

  const bumpIconCacheVersion = useCallback((version) => {
    setIconCacheVersion(version || Date.now());
  }, []);

  const fetchEditableConfig = useCallback(async () => {
    if (!enabled) return null;
    setIsLoadingConfig(true);
    try {
      const res = await fetch("/api/editor/config?type=all", { cache: "no-store" });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "读取配置失败");
      }
      setEditableConfig(data);
      return data;
    } catch (err) {
      showToast("error", "无法读取可编辑配置", err.message);
      return null;
    } finally {
      setIsLoadingConfig(false);
    }
  }, [enabled, showToast]);

  const setEditMode = useCallback(
    (next) => {
      if (!enabled) return;
      const resolved = typeof next === "function" ? next(editMode) : Boolean(next);
      setEditModeState(resolved);
      if (resolved) {
        fetchEditableConfig();
      } else {
        setModalState(null);
        setDeleteState(null);
        setActivePanel(null);
        setDragItem(null);
      }
    },
    [enabled, editMode, fetchEditableConfig],
  );

  const toggleEditMode = useCallback(() => {
    setEditMode(!editMode);
  }, [editMode, setEditMode]);

  const openPanel = useCallback(
    (panelName) => {
      if (!enabled) return;
      setModalState(null);
      setDeleteState(null);
      setActivePanel(panelName);
      if (!editableConfig) {
        fetchEditableConfig();
      }
    },
    [enabled, editableConfig, fetchEditableConfig],
  );

  const closePanel = useCallback(() => {
    if (!isSaving) {
      setActivePanel(null);
    }
  }, [isSaving]);

  const syncHash = useCallback(
    (newHash) => {
      if (!newHash) return;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("hash", newHash);
      }
      mutateHash?.({ hash: newHash }, { revalidate: false });
    },
    [mutateHash],
  );

  const applySettingsUpdate = useCallback(
    (nextSettings) => {
      if (!nextSettings) return;
      setSettings?.(nextSettings);
      if (nextSettings.theme) {
        setTheme?.(nextSettings.theme);
      }
      if (nextSettings.color) {
        setColor?.(nextSettings.color);
      }
    },
    [setColor, setSettings, setTheme],
  );

  const findEditableBookmark = useCallback(
    (groupName, bookmark, fallbackIndex) => {
      const groups = editableConfig?.bookmarks?.groups;
      if (!groups) return null;
      const group = groups.find((g) => g.name === groupName);
      if (!group) return null;

      if (
        Number.isInteger(fallbackIndex) &&
        group.items[fallbackIndex] &&
        group.items[fallbackIndex].name === bookmark?.name
      ) {
        return { ...group.items[fallbackIndex], group: group.name };
      }

      const exact = group.items.find(
        (item) => item.name === bookmark?.name && (!bookmark?.href || item.href === bookmark.href),
      );
      if (exact) return { ...exact, group: group.name };

      const byName = group.items.find((item) => item.name === bookmark?.name);
      return byName ? { ...byName, group: group.name } : null;
    },
    [editableConfig],
  );

  const findEditableService = useCallback(
    (groupPath, service) => {
      const groups = editableConfig?.services?.groups;
      if (!groups) return null;
      const normalizedPath = Array.isArray(groupPath) ? groupPath : [groupPath];
      const group = findServiceGroupByPath(groups, normalizedPath);
      if (!group) return null;

      const byNameAndContainer = group.items.find(
        (item) => item.name === service?.name && (!service?.container || item.container === service.container),
      );
      if (byNameAndContainer) return { ...byNameAndContainer, groupPath: group.path };

      const byName = group.items.find((item) => item.name === service?.name);
      return byName ? { ...byName, groupPath: group.path } : null;
    },
    [editableConfig],
  );

  const openAddBookmark = useCallback(
    (defaultGroup = "") => {
      if (!enabled) return;
      setActivePanel(null);
      setModalState({
        kind: "bookmark",
        mode: "add",
        initialData: {
          group: defaultGroup,
          name: "",
          href: "",
          icon: "",
          abbr: "",
          description: "",
          target: "",
        },
      });
    },
    [enabled],
  );

  const openEditBookmark = useCallback(
    (groupName, bookmark, fallbackIndex) => {
      if (!enabled) return;
      setActivePanel(null);
      const matched = findEditableBookmark(groupName, bookmark, fallbackIndex);
      setModalState({
        kind: "bookmark",
        mode: "edit",
        initialData: {
          group: matched?.group ?? groupName,
          originalGroup: matched?.group ?? groupName,
          originalName: matched?.name ?? bookmark?.name ?? "",
          itemIndex: matched?.itemIndex ?? fallbackIndex ?? -1,
          name: matched?.name ?? bookmark?.name ?? "",
          href: matched?.href ?? bookmark?.href ?? "",
          icon: matched?.icon ?? bookmark?.icon ?? "",
          abbr: matched?.abbr ?? bookmark?.abbr ?? "",
          description: matched?.description ?? bookmark?.description ?? "",
          target: matched?.target ?? bookmark?.target ?? "",
        },
      });
    },
    [enabled, findEditableBookmark],
  );

  const openDeleteBookmark = useCallback(
    (groupName, bookmark, fallbackIndex) => {
      if (!enabled) return;
      const matched = findEditableBookmark(groupName, bookmark, fallbackIndex);
      setDeleteState({
        kind: "bookmark",
        group: matched?.group ?? groupName,
        name: matched?.name ?? bookmark?.name ?? "",
        itemIndex: matched?.itemIndex ?? fallbackIndex ?? -1,
        hasWidget: false,
      });
    },
    [enabled, findEditableBookmark],
  );

  const openAddService = useCallback(
    (defaultGroupPath = []) => {
      if (!enabled) return;
      setActivePanel(null);
      const pathArr = Array.isArray(defaultGroupPath)
        ? defaultGroupPath.filter(Boolean)
        : defaultGroupPath
          ? [defaultGroupPath]
          : [];
      setModalState({
        kind: "service",
        mode: "add",
        initialData: {
          groupPath: pathArr,
          name: "",
          href: "",
          icon: "",
          description: "",
          server: "",
          container: "",
          ping: "",
          siteMonitor: "",
          target: "",
          weight: "",
          hasWidget: false,
          widgetTypes: [],
        },
      });
    },
    [enabled],
  );

  const openEditService = useCallback(
    (groupPath, service) => {
      if (!enabled) return;
      setActivePanel(null);
      const normalizedPath = Array.isArray(groupPath) ? groupPath : [groupPath];
      const matched = findEditableService(normalizedPath, service);
      if (!matched) {
        showToast("error", "该服务无法通过 Web 编辑器修改", "可能是 Docker / Kubernetes 自动发现的服务");
        return;
      }
      setModalState({
        kind: "service",
        mode: "edit",
        initialData: {
          groupPath: matched.groupPath,
          originalGroupPath: matched.groupPath,
          originalName: matched.name,
          itemIndex: matched.itemIndex,
          name: matched.name,
          href: matched.href,
          icon: matched.icon,
          description: matched.description,
          server: matched.server,
          container: matched.container,
          ping: matched.ping,
          siteMonitor: matched.siteMonitor,
          target: matched.target,
          weight: matched.weight,
          hasWidget: matched.hasWidget,
          widgetTypes: matched.widgetTypes || [],
        },
      });
    },
    [enabled, findEditableService, showToast],
  );

  const openDeleteService = useCallback(
    (groupPath, service) => {
      if (!enabled) return;
      const normalizedPath = Array.isArray(groupPath) ? groupPath : [groupPath];
      const matched = findEditableService(normalizedPath, service);
      if (!matched) {
        showToast("error", "该服务无法通过 Web 编辑器删除", "可能是 Docker / Kubernetes 自动发现的服务");
        return;
      }
      setDeleteState({
        kind: "service",
        groupPath: matched.groupPath,
        group: matched.groupPath.join(" / "),
        name: matched.name,
        itemIndex: matched.itemIndex,
        hasWidget: matched.hasWidget,
        widgetTypes: matched.widgetTypes || [],
      });
    },
    [enabled, findEditableService, showToast],
  );

  const closeModal = useCallback(() => {
    if (!isSaving) {
      setModalState(null);
    }
  }, [isSaving]);

  const closeDeleteModal = useCallback(() => {
    if (!isSaving) {
      setDeleteState(null);
    }
  }, [isSaving]);

  const submitBookmark = useCallback(
    async (mode, payload) => {
      setIsSaving(true);
      try {
        const res = await fetch("/api/editor/bookmarks", {
          method: mode === "edit" ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "保存书签失败");
        }

        syncHash(data.hash);
        if (data.bookmarks) {
          await mutateBookmarks?.(data.bookmarks, { revalidate: false });
        } else {
          await mutateBookmarks?.();
        }
        if (data.editable) {
          setEditableConfig((prev) => ({ ...(prev || {}), bookmarks: data.editable }));
        }

        setModalState(null);
        showToast(
          "success",
          mode === "edit" ? `已更新书签「${payload.name}」` : `已添加书签「${payload.name}」`,
          data.backupFile ? `自动备份：backups/${data.backupFile}` : "",
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message || "保存书签失败" };
      } finally {
        setIsSaving(false);
      }
    },
    [mutateBookmarks, showToast, syncHash],
  );

  const submitService = useCallback(
    async (mode, payload) => {
      setIsSaving(true);
      try {
        const res = await fetch("/api/editor/services", {
          method: mode === "edit" ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "保存服务失败");
        }

        syncHash(data.hash);
        if (data.services) {
          await mutateServices?.(data.services, { revalidate: false });
        } else {
          await mutateServices?.();
        }
        if (data.editable) {
          setEditableConfig((prev) => ({ ...(prev || {}), services: data.editable }));
        }

        setModalState(null);
        showToast(
          "success",
          mode === "edit" ? `已更新服务「${payload.name}」` : `已添加服务「${payload.name}」`,
          data.backupFile ? `自动备份：backups/${data.backupFile}` : "",
        );
        return { ok: true };
      } catch (err) {
        return { ok: false, error: err.message || "保存服务失败" };
      } finally {
        setIsSaving(false);
      }
    },
    [mutateServices, showToast, syncHash],
  );

  const confirmDelete = useCallback(async () => {
    if (!deleteState) return { ok: false };
    setIsSaving(true);
    try {
      const isBookmark = deleteState.kind === "bookmark";
      const endpoint = isBookmark ? "/api/editor/bookmarks" : "/api/editor/services";
      const body = isBookmark
        ? { group: deleteState.group, name: deleteState.name, itemIndex: deleteState.itemIndex }
        : { groupPath: deleteState.groupPath, name: deleteState.name, itemIndex: deleteState.itemIndex };

      const res = await fetch(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "删除失败");
      }

      syncHash(data.hash);
      if (isBookmark) {
        if (data.bookmarks) {
          await mutateBookmarks?.(data.bookmarks, { revalidate: false });
        } else {
          await mutateBookmarks?.();
        }
        if (data.editable) {
          setEditableConfig((prev) => ({ ...(prev || {}), bookmarks: data.editable }));
        }
      } else {
        if (data.services) {
          await mutateServices?.(data.services, { revalidate: false });
        } else {
          await mutateServices?.();
        }
        if (data.editable) {
          setEditableConfig((prev) => ({ ...(prev || {}), services: data.editable }));
        }
      }

      const deletedTitle = deleteState.name;
      setDeleteState(null);
      showToast(
        "success",
        isBookmark ? `已删除书签「${deletedTitle}」` : `已删除服务「${deletedTitle}」`,
        data.backupFile ? `自动备份：backups/${data.backupFile}` : "",
      );
      return { ok: true };
    } catch (err) {
      return { ok: false, error: err.message || "删除失败" };
    } finally {
      setIsSaving(false);
    }
  }, [deleteState, mutateBookmarks, mutateServices, showToast, syncHash]);

  const manageGroup = useCallback(
    async (method, payload, successMessage) => {
      setIsSaving(true);
      try {
        const res = await fetch("/api/editor/groups", {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "分组操作失败");
        }

        syncHash(data.hash);
        if (data.bookmarks) {
          await mutateBookmarks?.(data.bookmarks, { revalidate: false });
          if (data.editable) {
            setEditableConfig((prev) => ({ ...(prev || {}), bookmarks: data.editable }));
          }
        }
        if (data.services) {
          await mutateServices?.(data.services, { revalidate: false });
          if (data.editable) {
            setEditableConfig((prev) => ({ ...(prev || {}), services: data.editable }));
          }
        }
        if (data.settings) {
          applySettingsUpdate(data.settings);
        }

        if (successMessage) {
          showToast("success", successMessage, data.backupFile ? `自动备份：backups/${data.backupFile}` : "");
        }
        return { ok: true, data };
      } catch (err) {
        showToast("error", "分组操作失败", err.message);
        return { ok: false, error: err.message };
      } finally {
        setIsSaving(false);
      }
    },
    [applySettingsUpdate, mutateBookmarks, mutateServices, showToast, syncHash],
  );

  const reorderCard = useCallback(
    async (kind, payload) => {
      setIsSaving(true);
      try {
        const res = await fetch("/api/editor/reorder", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ kind, ...payload }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "排序保存失败");
        }

        syncHash(data.hash);
        if (data.bookmarks) {
          await mutateBookmarks?.(data.bookmarks, { revalidate: false });
          if (data.editable) {
            setEditableConfig((prev) => ({ ...(prev || {}), bookmarks: data.editable }));
          }
        }
        if (data.services) {
          await mutateServices?.(data.services, { revalidate: false });
          if (data.editable) {
            setEditableConfig((prev) => ({ ...(prev || {}), services: data.editable }));
          }
        }

        showToast("success", "已更新卡片顺序", data.backupFile ? `自动备份：backups/${data.backupFile}` : "");
        return { ok: true };
      } catch (err) {
        showToast("error", "排序保存失败", err.message);
        return { ok: false, error: err.message };
      } finally {
        setIsSaving(false);
        setDragItem(null);
      }
    },
    [mutateBookmarks, mutateServices, showToast, syncHash],
  );

  const saveSettings = useCallback(
    async (payload) => {
      setIsSaving(true);
      try {
        const res = await fetch("/api/editor/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "保存全局设置失败");
        }

        syncHash(data.hash);
        if (data.settings) {
          applySettingsUpdate(data.settings);
        }

        showToast(
          "success",
          "已保存全局与外观设置",
          data.backupFile ? `自动备份：backups/${data.backupFile}` : "",
        );
        return { ok: true, data };
      } catch (err) {
        return { ok: false, error: err.message || "保存全局设置失败" };
      } finally {
        setIsSaving(false);
      }
    },
    [applySettingsUpdate, showToast, syncHash],
  );

  const restoreBackup = useCallback(
    async (filename) => {
      setIsSaving(true);
      try {
        const res = await fetch("/api/editor/backups", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filename }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || "恢复备份失败");
        }

        syncHash(data.hash);
        if (data.bookmarks) {
          await mutateBookmarks?.(data.bookmarks, { revalidate: false });
        }
        if (data.services) {
          await mutateServices?.(data.services, { revalidate: false });
        }
        if (data.editable) {
          setEditableConfig(data.editable);
        }
        if (data.settings) {
          applySettingsUpdate(data.settings);
        }

        showToast(
          "success",
          `已从快照恢复 ${data.targetFile}`,
          data.safetyBackupFile ? `原文件已安全备份为 ${data.safetyBackupFile}` : "",
        );
        return { ok: true, backups: data.backups };
      } catch (err) {
        showToast("error", "恢复快照失败", err.message);
        return { ok: false, error: err.message };
      } finally {
        setIsSaving(false);
      }
    },
    [applySettingsUpdate, mutateBookmarks, mutateServices, showToast, syncHash],
  );

  const logoutWebAccess = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      window.location.reload();
    } catch {
      showToast("error", "退出登录失败", "请重试");
    }
  }, [showToast]);

  const isModalOpen = Boolean(modalState || deleteState || activePanel);

  const value = useMemo(
    () => ({
      enabled,
      webAccessPasswordEnabled,
      editMode: enabled && editMode,
      setEditMode,
      toggleEditMode,
      isModalOpen,
      activePanel,
      openPanel,
      closePanel,
      editableConfig,
      isLoadingConfig,
      iconCacheVersion,
      bumpIconCacheVersion,
      dragItem,
      setDragItem,
      openAddBookmark,
      openEditBookmark,
      openDeleteBookmark,
      openAddService,
      openEditService,
      openDeleteService,
      findEditableBookmark,
      findEditableService,
      closeModal,
      closeDeleteModal,
      submitBookmark,
      submitService,
      confirmDelete,
      manageGroup,
      reorderCard,
      saveSettings,
      restoreBackup,
      logoutWebAccess,
      showToast,
      modalState,
      deleteState,
      isSaving,
      toast,
      dismissToast,
    }),
    [
      enabled,
      webAccessPasswordEnabled,
      editMode,
      setEditMode,
      toggleEditMode,
      isModalOpen,
      activePanel,
      openPanel,
      closePanel,
      editableConfig,
      isLoadingConfig,
      iconCacheVersion,
      bumpIconCacheVersion,
      dragItem,
      openAddBookmark,
      openEditBookmark,
      openDeleteBookmark,
      openAddService,
      openEditService,
      openDeleteService,
      findEditableBookmark,
      findEditableService,
      closeModal,
      closeDeleteModal,
      submitBookmark,
      submitService,
      confirmDelete,
      manageGroup,
      reorderCard,
      saveSettings,
      restoreBackup,
      logoutWebAccess,
      showToast,
      modalState,
      deleteState,
      isSaving,
      toast,
      dismissToast,
    ],
  );

  return <EditorContext.Provider value={value}>{children}</EditorContext.Provider>;
}
