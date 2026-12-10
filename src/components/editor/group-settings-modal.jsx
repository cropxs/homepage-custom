import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import classNames from "classnames";
import { useContext, useState } from "react";
import { MdClose, MdDeleteOutline, MdWarningAmber } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

import IconPicker from "./icon-picker";

const inputBaseClass =
  "w-full rounded-md border border-theme-300 dark:border-theme-600 bg-white dark:bg-theme-900/80 px-3 py-2 text-sm text-theme-800 dark:text-theme-100 placeholder-theme-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500";

const labelBaseClass = "block text-xs font-medium text-theme-700 dark:text-theme-300 mb-1";

function GroupSettingsDialog({ target, closeGroupSettings, manageGroup, isSaving }) {
  const [newName, setNewName] = useState(target.name || "");
  const [icon, setIcon] = useState(target.layout?.icon || "");
  const [style, setStyle] = useState(target.layout?.style || "");
  const [columns, setColumns] = useState(target.layout?.columns ? String(target.layout.columns) : "");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const handleSave = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const trimmed = newName.trim();
    if (!trimmed) {
      setErrorMsg("分组名称不能为空");
      return;
    }

    const res = await manageGroup(
      "PUT",
      {
        kind: target.kind,
        oldName: target.name,
        newName: trimmed,
        icon: icon.trim(),
        style,
        columns: style === "row" ? columns : "",
      },
      `已更新分组「${trimmed}」设置`,
    );

    if (!res.ok) {
      setErrorMsg(res.error || "保存分组设置失败");
      return;
    }
    closeGroupSettings();
  };

  const handleDelete = async () => {
    if (target.itemCount > 0 && !confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    const res = await manageGroup(
      "DELETE",
      { kind: target.kind, name: target.name },
      `已删除分组「${target.name}」`,
    );
    if (res.ok) {
      closeGroupSettings();
    } else {
      setErrorMsg(res.error || "删除分组失败");
    }
  };

  return (
    <Dialog open onClose={closeGroupSettings} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-xs" />

      <div className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-md rounded-xl bg-theme-50 dark:bg-theme-800 border border-theme-200 dark:border-theme-700 shadow-2xl overflow-hidden text-left">
            <div className="flex items-center justify-between px-5 py-4 border-b border-theme-200 dark:border-theme-700">
              <DialogTitle as="div" className="text-base font-semibold text-theme-800 dark:text-theme-100">
                分组设置：{target.name}
              </DialogTitle>
              <button
                type="button"
                onClick={closeGroupSettings}
                disabled={isSaving}
                aria-label="关闭分组设置"
                className="p-1 rounded-md text-theme-500 hover:text-theme-800 dark:text-theme-400 dark:hover:text-theme-100 cursor-pointer"
              >
                <MdClose className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
                >
                  {errorMsg}
                </div>
              )}

              <div>
                <label htmlFor="group-settings-name" className={labelBaseClass}>
                  分组名称 <span className="text-rose-500">*</span>
                </label>
                <input
                  id="group-settings-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className={inputBaseClass}
                  required
                />
              </div>

              <IconPicker value={icon} onChange={setIcon} href="" fallbackText={newName} inputClassName={inputBaseClass} />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="group-settings-style" className={labelBaseClass}>
                    排版样式 (style)
                  </label>
                  <select
                    id="group-settings-style"
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className={inputBaseClass}
                  >
                    <option value="">默认</option>
                    <option value="row">横向网格 (row)</option>
                    <option value="column">竖向列表 (column)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="group-settings-cols" className={labelBaseClass}>
                    每行列数 (columns)
                  </label>
                  <select
                    id="group-settings-cols"
                    value={columns}
                    disabled={style !== "row"}
                    onChange={(e) => setColumns(e.target.value)}
                    className={classNames(inputBaseClass, style !== "row" && "opacity-50")}
                  >
                    <option value="">自动</option>
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={String(n)}>
                        {n} 列
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {confirmDelete && (
                <div className="rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 p-3 text-xs text-rose-700 dark:text-rose-200 space-y-2">
                  <div className="flex items-center gap-1.5 font-medium">
                    <MdWarningAmber className="w-4 h-4 shrink-0" />
                    <span>该分组包含 {target.itemCount} 个条目，确认连同卡片一起删除？</span>
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1 rounded bg-theme-200 dark:bg-theme-700 text-theme-700 dark:text-theme-200 cursor-pointer"
                    >
                      取消
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={handleDelete}
                      className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white cursor-pointer"
                    >
                      确认删除分组
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-3 border-t border-theme-200 dark:border-theme-700">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-md text-xs font-medium text-rose-700 dark:text-rose-200 bg-rose-100/80 hover:bg-rose-200/80 dark:bg-rose-950/70 cursor-pointer disabled:opacity-50"
                >
                  <MdDeleteOutline className="w-4 h-4" />
                  <span>删除分组</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeGroupSettings}
                    disabled={isSaving}
                    className="px-4 py-2 rounded-md text-xs font-medium text-theme-700 dark:text-theme-200 bg-theme-200/70 hover:bg-theme-200 dark:bg-theme-700 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="px-4 py-2 rounded-md text-xs font-medium text-white bg-sky-600 hover:bg-sky-500 cursor-pointer disabled:opacity-50"
                  >
                    {isSaving ? "保存中..." : "保存设置"}
                  </button>
                </div>
              </div>
            </form>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export default function GroupSettingsModal() {
  const { groupSettingsTarget, closeGroupSettings, manageGroup, isSaving } = useContext(EditorContext);

  if (!groupSettingsTarget) return null;

  return (
    <GroupSettingsDialog
      key={`${groupSettingsTarget.kind}-${groupSettingsTarget.name}`}
      target={groupSettingsTarget}
      closeGroupSettings={closeGroupSettings}
      manageGroup={manageGroup}
      isSaving={isSaving}
    />
  );
}
