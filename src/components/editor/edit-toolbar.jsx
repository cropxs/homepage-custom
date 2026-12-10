import { useContext } from "react";
import {
  MdAdd,
  MdBookmarkAdd,
  MdCheck,
  MdDns,
  MdFolderCopy,
  MdHistory,
  MdSettings,
} from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

export default function EditToolbar() {
  const {
    enabled,
    editMode,
    setEditMode,
    openAddBookmark,
    openAddService,
    openPanel,
    isLoadingConfig,
  } = useContext(EditorContext);

  if (!enabled || !editMode) {
    return null;
  }

  return (
    <div
      id="web-editor-toolbar"
      role="region"
      aria-label="可视化编辑工具栏"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-[95vw] flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 px-3.5 py-2 rounded-full bg-white/90 dark:bg-theme-800/95 backdrop-blur-xl backdrop-saturate-150 border border-white/60 dark:border-theme-600/70 shadow-2xl text-theme-800 dark:text-theme-100"
    >
      <div className="hidden sm:flex items-center gap-1.5 pr-2 mr-0.5 border-r border-theme-200 dark:border-theme-700 text-xs font-semibold">
        <span className="inline-block w-2 h-2 rounded-full bg-sky-500 animate-pulse" />
        <span>{isLoadingConfig ? "加载中..." : "编辑模式"}</span>
      </div>

      <button
        type="button"
        onClick={() => openAddBookmark("")}
        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium bg-theme-100/90 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
      >
        <MdBookmarkAdd className="w-4 h-4 text-sky-600 dark:text-sky-400" />
        <span>新增书签</span>
      </button>

      <button
        type="button"
        onClick={() => openAddService([])}
        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium bg-theme-100/90 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
      >
        <MdDns className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
        <MdAdd className="w-3 h-3 -ml-1 text-emerald-600 dark:text-emerald-400" />
        <span>新增服务</span>
      </button>

      <button
        type="button"
        onClick={() => openPanel("groups")}
        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium bg-theme-100/90 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
      >
        <MdFolderCopy className="w-3.5 h-3.5 text-violet-600 dark:text-violet-400" />
        <span>分组管理</span>
      </button>

      <button
        type="button"
        onClick={() => openPanel("settings")}
        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium bg-theme-100/90 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
      >
        <MdSettings className="w-4 h-4 text-amber-600 dark:text-amber-400" />
        <span>系统设置</span>
      </button>

      <button
        type="button"
        onClick={() => openPanel("backups")}
        className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-medium bg-theme-100/90 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer"
      >
        <MdHistory className="w-4 h-4 text-teal-600 dark:text-teal-400" />
        <span>备份管理</span>
      </button>

      <button
        type="button"
        onClick={() => setEditMode(false)}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer"
      >
        <MdCheck className="w-4 h-4" />
        <span>完成编辑</span>
      </button>
    </div>
  );
}
