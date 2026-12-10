import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import classNames from "classnames";
import { useContext, useState } from "react";
import { MdClose } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

import IconPicker from "./icon-picker";

const inputBaseClass =
  "w-full rounded-md border border-theme-300 dark:border-theme-600 bg-white dark:bg-theme-900/80 px-3 py-2 text-sm text-theme-800 dark:text-theme-100 placeholder-theme-400 focus:border-sky-500 focus:outline-none focus:ring-1 focus:ring-sky-500";

const labelBaseClass = "block text-xs font-medium text-theme-700 dark:text-theme-300 mb-1";

function AddGroupModalDialog({ closePanel, manageGroup, isSaving }) {
  const [kind, setKind] = useState("services");
  const [name, setName] = useState("");
  const [icon, setIcon] = useState("");
  const [style, setStyle] = useState("row");
  const [columns, setColumns] = useState("4");
  const [errorMsg, setErrorMsg] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");
    const trimmed = name.trim();
    if (!trimmed) {
      setErrorMsg("请输入分组名称");
      return;
    }

    const res = await manageGroup(
      "POST",
      {
        kind,
        name: trimmed,
        icon: icon.trim(),
        style,
        columns: style === "row" ? columns : "",
      },
      `已添加${kind === "services" ? "服务" : "书签"}分组「${trimmed}」`,
    );

    if (!res.ok) {
      setErrorMsg(res.error || "添加分组失败");
      return;
    }
    closePanel();
  };

  return (
    <Dialog open onClose={closePanel} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-xs" />

      <div className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-md rounded-xl bg-theme-50 dark:bg-theme-800 border border-theme-200 dark:border-theme-700 shadow-2xl overflow-hidden text-left">
            <div className="flex items-center justify-between px-5 py-4 border-b border-theme-200 dark:border-theme-700">
              <DialogTitle as="div" className="text-base font-semibold text-theme-800 dark:text-theme-100">
                添加新分组
              </DialogTitle>
              <button
                type="button"
                onClick={closePanel}
                disabled={isSaving}
                aria-label="关闭添加分组弹窗"
                className="p-1 rounded-md text-theme-500 hover:text-theme-800 dark:text-theme-400 dark:hover:text-theme-100 cursor-pointer"
              >
                <MdClose className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
                >
                  {errorMsg}
                </div>
              )}

              <div>
                <div className={labelBaseClass}>分组类型</div>
                <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-theme-200/70 dark:bg-theme-900/70 p-1 text-xs font-medium">
                  {[
                    { id: "services", label: "服务组 (services.yaml)" },
                    { id: "bookmarks", label: "书签组 (bookmarks.yaml)" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setKind(opt.id);
                        setStyle(opt.id === "services" ? "row" : "column");
                      }}
                      className={classNames(
                        "py-1.5 rounded-md transition-colors cursor-pointer",
                        kind === opt.id
                          ? "bg-white dark:bg-theme-700 text-theme-900 dark:text-white shadow-xs"
                          : "text-theme-600 dark:text-theme-400",
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="add-group-name" className={labelBaseClass}>
                  分组名称 <span className="text-rose-500">*</span>
                </label>
                <input
                  id="add-group-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="例如：影音娱乐、常用工具"
                  className={inputBaseClass}
                  autoFocus
                  required
                />
              </div>

              <IconPicker value={icon} onChange={setIcon} href="" fallbackText={name} inputClassName={inputBaseClass} />

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="add-group-style" className={labelBaseClass}>
                    排版样式
                  </label>
                  <select
                    id="add-group-style"
                    value={style}
                    onChange={(e) => setStyle(e.target.value)}
                    className={inputBaseClass}
                  >
                    <option value="row">横向网格 (row)</option>
                    <option value="column">竖向列表 (column)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="add-group-cols" className={labelBaseClass}>
                    每行列数
                  </label>
                  <select
                    id="add-group-cols"
                    value={columns}
                    disabled={style !== "row"}
                    onChange={(e) => setColumns(e.target.value)}
                    className={classNames(inputBaseClass, style !== "row" && "opacity-50")}
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                      <option key={n} value={String(n)}>
                        {n} 列
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-theme-200 dark:border-theme-700">
                <button
                  type="button"
                  onClick={closePanel}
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
                  {isSaving ? "创建中..." : "确认添加"}
                </button>
              </div>
            </form>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export default function AddGroupModal() {
  const { activePanel, closePanel, manageGroup, isSaving } = useContext(EditorContext);

  if (activePanel !== "add-group") return null;

  return <AddGroupModalDialog closePanel={closePanel} manageGroup={manageGroup} isSaving={isSaving} />;
}
