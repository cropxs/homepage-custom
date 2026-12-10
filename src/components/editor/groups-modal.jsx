import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import classNames from "classnames";
import { useContext, useState } from "react";
import {
  MdAdd,
  MdArrowDownward,
  MdArrowUpward,
  MdCheck,
  MdClose,
  MdDeleteOutline,
  MdDragIndicator,
  MdEdit,
  MdWarningAmber,
} from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

function GroupsModalDialog({ editableConfig, manageGroup, closePanel, isSaving }) {
  const [kind, setKind] = useState("services");
  const [newGroupName, setNewGroupName] = useState("");
  const [renamingName, setRenamingName] = useState(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmDeleteGroup, setConfirmDeleteGroup] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);

  const groups = kind === "bookmarks" ? editableConfig?.bookmarks?.groups || [] : editableConfig?.services?.groups || [];

  const handleAddGroup = async (e) => {
    e.preventDefault();
    const trimmed = newGroupName.trim();
    if (!trimmed) return;
    const res = await manageGroup("POST", { kind, name: trimmed }, `已新建分组「${trimmed}」`);
    if (res.ok) {
      setNewGroupName("");
    }
  };

  const handleRenameSubmit = async (oldName) => {
    const trimmed = renameDraft.trim();
    if (!trimmed || trimmed === oldName) {
      setRenamingName(null);
      return;
    }
    const res = await manageGroup("PUT", { kind, oldName, newName: trimmed }, `已重命名分组「${oldName}」→「${trimmed}」`);
    if (res.ok) {
      setRenamingName(null);
    }
  };

  const handleMove = async (fromIdx, toIdx) => {
    if (toIdx < 0 || toIdx >= groups.length || fromIdx === toIdx) return;
    const names = groups.map((g) => g.name);
    const [moved] = names.splice(fromIdx, 1);
    names.splice(toIdx, 0, moved);
    await manageGroup("PATCH", { kind, orderedNames: names }, "已调整分组排序");
  };

  const handleDelete = async (groupObj) => {
    const count = (groupObj.items?.length || 0) + (groupObj.groups?.length || 0);
    if (count > 0 && confirmDeleteGroup !== groupObj.name) {
      setConfirmDeleteGroup(groupObj.name);
      return;
    }
    const res = await manageGroup("DELETE", { kind, name: groupObj.name }, `已删除分组「${groupObj.name}」`);
    if (res.ok) {
      setConfirmDeleteGroup(null);
    }
  };

  return (
    <Dialog open onClose={closePanel} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-xs" />

      <div className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-lg rounded-xl bg-theme-50 dark:bg-theme-800 border border-theme-200 dark:border-theme-700 shadow-2xl overflow-hidden text-left">
            <div className="flex items-center justify-between px-5 py-4 border-b border-theme-200 dark:border-theme-700">
              <DialogTitle as="div" className="text-base font-semibold text-theme-800 dark:text-theme-100">
                分组管理
              </DialogTitle>
              <button
                type="button"
                onClick={closePanel}
                disabled={isSaving}
                aria-label="关闭分组管理"
                className="p-1 rounded-md text-theme-500 hover:text-theme-800 dark:text-theme-400 dark:hover:text-theme-100 hover:bg-theme-200/60 dark:hover:bg-theme-700/60 cursor-pointer"
              >
                <MdClose className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Tab switch */}
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-theme-200/70 dark:bg-theme-900/70 p-1 text-xs font-medium">
                {[
                  { id: "services", label: `服务分组 (${editableConfig?.services?.groups?.length || 0})` },
                  { id: "bookmarks", label: `书签分组 (${editableConfig?.bookmarks?.groups?.length || 0})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setKind(tab.id);
                      setRenamingName(null);
                      setConfirmDeleteGroup(null);
                    }}
                    className={classNames(
                      "py-1.5 rounded-md transition-colors cursor-pointer",
                      kind === tab.id
                        ? "bg-white dark:bg-theme-700 text-theme-900 dark:text-white shadow-xs"
                        : "text-theme-600 dark:text-theme-400 hover:text-theme-800 dark:hover:text-theme-200",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Add group form */}
              <form onSubmit={handleAddGroup} className="flex gap-2">
                <input
                  type="text"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  placeholder={kind === "services" ? "输入新服务分组名称..." : "输入新书签分组名称..."}
                  className="flex-1 rounded-md border border-theme-300 dark:border-theme-600 bg-white dark:bg-theme-900/80 px-3 py-2 text-sm text-theme-800 dark:text-theme-100 placeholder-theme-400 focus:border-sky-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isSaving || !newGroupName.trim()}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-md text-xs font-medium bg-sky-600 hover:bg-sky-500 text-white transition-colors cursor-pointer disabled:opacity-50"
                >
                  <MdAdd className="w-4 h-4" />
                  <span>新建</span>
                </button>
              </form>

              {/* Group list */}
              <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
                {groups.length === 0 ? (
                  <div className="text-center py-8 text-xs text-theme-500 dark:text-theme-400">暂无分组，请在上方新建</div>
                ) : (
                  groups.map((group, idx) => {
                    const itemCount = (group.items?.length || 0) + (group.groups?.length || 0);
                    const isRenaming = renamingName === group.name;
                    const isConfirmingDelete = confirmDeleteGroup === group.name;

                    return (
                      <div
                        key={group.name}
                        draggable={!isRenaming && !isSaving}
                        onDragStart={() => setDragIndex(idx)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dragOverIndex !== idx) setDragOverIndex(idx);
                        }}
                        onDragEnd={() => {
                          setDragIndex(null);
                          setDragOverIndex(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          if (dragIndex !== null && dragIndex !== idx) {
                            handleMove(dragIndex, idx);
                          }
                          setDragIndex(null);
                          setDragOverIndex(null);
                        }}
                        className={classNames(
                          "rounded-lg border px-3 py-2.5 transition-all bg-white/80 dark:bg-theme-900/60",
                          dragOverIndex === idx
                            ? "border-sky-500 ring-1 ring-sky-500"
                            : "border-theme-200 dark:border-theme-700",
                        )}
                      >
                        <div className="flex items-center gap-2">
                          <MdDragIndicator className="w-4 h-4 text-theme-400 shrink-0 cursor-grab" />

                          {isRenaming ? (
                            <div className="flex-1 flex items-center gap-1.5">
                              <input
                                type="text"
                                value={renameDraft}
                                onChange={(e) => setRenameDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") handleRenameSubmit(group.name);
                                  if (e.key === "Escape") setRenamingName(null);
                                }}
                                autoFocus
                                className="flex-1 rounded border border-sky-500 bg-white dark:bg-theme-900 px-2 py-1 text-xs text-theme-900 dark:text-white focus:outline-none"
                              />
                              <button
                                type="button"
                                onClick={() => handleRenameSubmit(group.name)}
                                disabled={isSaving}
                                aria-label="保存新分组名"
                                className="p-1 rounded bg-sky-600 text-white hover:bg-sky-500 cursor-pointer"
                              >
                                <MdCheck className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setRenamingName(null)}
                                aria-label="取消重命名"
                                className="p-1 rounded bg-theme-200 dark:bg-theme-700 text-theme-700 dark:text-theme-200 cursor-pointer"
                              >
                                <MdClose className="w-4 h-4" />
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="flex-1 min-w-0">
                                <span className="text-sm font-medium text-theme-800 dark:text-theme-100 truncate block">
                                  {group.name}
                                </span>
                                <span className="text-[11px] text-theme-500 dark:text-theme-400">
                                  {itemCount} 个条目
                                </span>
                              </div>

                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={isSaving || idx === 0}
                                  onClick={() => handleMove(idx, idx - 1)}
                                  title="上移"
                                  aria-label={`上移分组 ${group.name}`}
                                  className="p-1 rounded hover:bg-theme-200 dark:hover:bg-theme-700 text-theme-600 dark:text-theme-300 disabled:opacity-30 cursor-pointer"
                                >
                                  <MdArrowUpward className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving || idx === groups.length - 1}
                                  onClick={() => handleMove(idx, idx + 1)}
                                  title="下移"
                                  aria-label={`下移分组 ${group.name}`}
                                  className="p-1 rounded hover:bg-theme-200 dark:hover:bg-theme-700 text-theme-600 dark:text-theme-300 disabled:opacity-30 cursor-pointer"
                                >
                                  <MdArrowDownward className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => {
                                    setRenamingName(group.name);
                                    setRenameDraft(group.name);
                                    setConfirmDeleteGroup(null);
                                  }}
                                  title="重命名"
                                  aria-label={`重命名分组 ${group.name}`}
                                  className="p-1 rounded hover:bg-theme-200 dark:hover:bg-theme-700 text-theme-600 dark:text-theme-300 hover:text-sky-600 cursor-pointer"
                                >
                                  <MdEdit className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={isSaving}
                                  onClick={() => handleDelete(group)}
                                  title="删除分组"
                                  aria-label={`删除分组 ${group.name}`}
                                  className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950/60 text-theme-600 dark:text-theme-300 hover:text-rose-600 cursor-pointer"
                                >
                                  <MdDeleteOutline className="w-4 h-4" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>

                        {isConfirmingDelete && (
                          <div className="mt-2 pt-2 border-t border-rose-200 dark:border-rose-800 flex items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300">
                            <span className="inline-flex items-center gap-1">
                              <MdWarningAmber className="w-4 h-4 shrink-0" />
                              该分组内仍有 {itemCount} 个条目，确认连同卡片一起删除？
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteGroup(null)}
                                className="px-2 py-1 rounded bg-theme-200 dark:bg-theme-700 text-theme-700 dark:text-theme-200 cursor-pointer"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleDelete(group)}
                                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                              >
                                确认删除
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <p className="text-[11px] text-theme-500 dark:text-theme-400">
                提示：支持拖拽或点击上下箭头调整分组顺序，系统会自动同步更新 settings.yaml 中的 layout 排版顺序。
              </p>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export default function GroupsModal() {
  const { activePanel, closePanel, editableConfig, manageGroup, isSaving } = useContext(EditorContext);

  if (activePanel !== "groups") return null;

  return (
    <GroupsModalDialog
      editableConfig={editableConfig}
      manageGroup={manageGroup}
      closePanel={closePanel}
      isSaving={isSaving}
    />
  );
}
