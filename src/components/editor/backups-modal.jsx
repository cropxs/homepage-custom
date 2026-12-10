import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import classNames from "classnames";
import { useContext, useEffect, useState } from "react";
import { MdClose, MdHistory, MdRestore } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

function formatBytes(bytes) {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

const FILE_BADGE_COLORS = {
  "bookmarks.yaml": "bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200",
  "services.yaml": "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/60 dark:text-emerald-200",
  "settings.yaml": "bg-amber-100 text-amber-800 dark:bg-amber-900/60 dark:text-amber-200",
};

function BackupsModalDialog({ closePanel, restoreBackup, isSaving }) {
  const [loading, setLoading] = useState(true);
  const [backups, setBackups] = useState([]);
  const [filterFile, setFilterFile] = useState("all");
  const [confirmFile, setConfirmFile] = useState(null);

  useEffect(() => {
    let active = true;
    fetch("/api/editor/backups", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active) return;
        if (data?.backups) setBackups(data.backups);
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filtered = filterFile === "all" ? backups : backups.filter((b) => b.targetFile === filterFile);

  const handleRestore = async (filename) => {
    if (confirmFile !== filename) {
      setConfirmFile(filename);
      return;
    }
    const res = await restoreBackup(filename);
    if (res.ok) {
      if (res.backups) setBackups(res.backups);
      setConfirmFile(null);
    }
  };

  return (
    <Dialog open onClose={closePanel} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-xs" />

      <div className="fixed inset-0 z-50 overflow-y-auto p-4 sm:p-6">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-xl rounded-xl bg-theme-50 dark:bg-theme-800 border border-theme-200 dark:border-theme-700 shadow-2xl overflow-hidden text-left">
            <div className="flex items-center justify-between px-5 py-4 border-b border-theme-200 dark:border-theme-700">
              <DialogTitle as="div" className="flex items-center gap-2 text-base font-semibold text-theme-800 dark:text-theme-100">
                <MdHistory className="w-5 h-5 text-sky-600 dark:text-sky-400" />
                <span>配置快照与一键回滚 (backups/)</span>
              </DialogTitle>
              <button
                type="button"
                onClick={closePanel}
                disabled={isSaving}
                aria-label="关闭备份管理"
                className="p-1 rounded-md text-theme-500 hover:text-theme-800 dark:text-theme-400 dark:hover:text-theme-100 hover:bg-theme-200/60 dark:hover:bg-theme-700/60 cursor-pointer"
              >
                <MdClose className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap gap-1.5 text-xs">
                {[
                  { id: "all", label: `全部 (${backups.length})` },
                  { id: "services.yaml", label: "services.yaml" },
                  { id: "bookmarks.yaml", label: "bookmarks.yaml" },
                  { id: "settings.yaml", label: "settings.yaml" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setFilterFile(tab.id);
                      setConfirmFile(null);
                    }}
                    className={classNames(
                      "px-2.5 py-1 rounded-full border transition-colors cursor-pointer",
                      filterFile === tab.id
                        ? "border-sky-500 bg-sky-600 text-white font-medium"
                        : "border-theme-300 dark:border-theme-600 text-theme-600 dark:text-theme-300 hover:border-sky-400",
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {loading ? (
                <div className="py-8 text-center text-xs text-theme-500 dark:text-theme-400">正在加载历史快照...</div>
              ) : filtered.length === 0 ? (
                <div className="py-8 text-center text-xs text-theme-500 dark:text-theme-400">
                  暂无匹配的历史快照（每次通过编辑器保存配置时会自动生成 .bak 快照）
                </div>
              ) : (
                <div className="space-y-2 max-h-[55vh] overflow-y-auto pr-1">
                  {filtered.map((item) => {
                    const isConfirming = confirmFile === item.filename;
                    return (
                      <div
                        key={item.filename}
                        className="rounded-lg border border-theme-200 dark:border-theme-700 bg-white/80 dark:bg-theme-900/60 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={classNames(
                                "px-1.5 py-0.5 rounded text-[10px] font-semibold",
                                FILE_BADGE_COLORS[item.targetFile] || "bg-theme-200 text-theme-700",
                              )}
                            >
                              {item.targetFile}
                            </span>
                            <span className="text-xs font-medium text-theme-800 dark:text-theme-100">
                              {item.displayTime}
                            </span>
                            <span className="text-[11px] text-theme-500 dark:text-theme-400">
                              {formatBytes(item.size)}
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-theme-500 dark:text-theme-400 truncate">
                            {item.filename}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isConfirming ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setConfirmFile(null)}
                                className="px-2.5 py-1 rounded text-xs bg-theme-200 dark:bg-theme-700 text-theme-700 dark:text-theme-200 cursor-pointer"
                              >
                                取消
                              </button>
                              <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => handleRestore(item.filename)}
                                className="px-2.5 py-1 rounded text-xs font-medium bg-amber-600 hover:bg-amber-500 text-white cursor-pointer disabled:opacity-50"
                              >
                                {isSaving ? "恢复中..." : "确认回滚"}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={() => handleRestore(item.filename)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-theme-200/80 hover:bg-sky-600 hover:text-white dark:bg-theme-700 dark:hover:bg-sky-600 text-theme-800 dark:text-theme-100 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <MdRestore className="w-3.5 h-3.5" />
                              <span>回滚</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              <p className="text-[11px] text-theme-500 dark:text-theme-400">
                提示：执行回滚前会自动把当前线上配置也备份一份到 backups/，且会先校验 YAML 合法性再恢复，无需担心覆盖丢失。
              </p>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export default function BackupsModal() {
  const { activePanel, closePanel, restoreBackup, isSaving } = useContext(EditorContext);

  if (activePanel !== "backups") return null;

  return <BackupsModalDialog closePanel={closePanel} restoreBackup={restoreBackup} isSaving={isSaving} />;
}
