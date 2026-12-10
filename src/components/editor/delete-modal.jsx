import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react";
import { useContext, useState } from "react";
import { MdWarningAmber } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

function DeleteModalDialog({ deleteState, closeDeleteModal, confirmDelete, isSaving }) {
  const [errorMsg, setErrorMsg] = useState("");
  const isBookmark = deleteState.kind === "bookmark";

  const handleConfirm = async () => {
    setErrorMsg("");
    const result = await confirmDelete();
    if (!result.ok) {
      setErrorMsg(result.error || "删除失败");
    }
  };

  return (
    <Dialog open onClose={closeDeleteModal} className="relative z-50">
      <DialogBackdrop className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity" />

      <div className="fixed inset-0 z-50 overflow-y-auto p-4">
        <div className="flex min-h-full items-center justify-center">
          <DialogPanel className="w-full max-w-md rounded-xl bg-theme-50 dark:bg-theme-800 border border-theme-200 dark:border-theme-700 shadow-2xl p-5 text-left">
            <div className="flex items-start gap-3">
              <div className="shrink-0 w-9 h-9 rounded-full bg-rose-100 dark:bg-rose-900/50 flex items-center justify-center text-rose-600 dark:text-rose-300">
                <MdWarningAmber className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <DialogTitle as="div" className="text-base font-semibold text-theme-800 dark:text-theme-100">
                  确认删除{isBookmark ? "书签" : "服务卡片"}
                </DialogTitle>
                <p className="mt-1.5 text-sm text-theme-600 dark:text-theme-300 break-all">
                  确定要从分组{" "}
                  <span className="font-semibold text-theme-800 dark:text-theme-100">{deleteState.group}</span> 中删除{" "}
                  <span className="font-semibold text-theme-800 dark:text-theme-100">「{deleteState.name}」</span> 吗？
                </p>

                {deleteState.hasWidget && (
                  <p className="mt-2 rounded-md bg-amber-50 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-700 px-2.5 py-1.5 text-xs text-amber-800 dark:text-amber-200">
                    注意：该服务附带 Widget 配置（{(deleteState.widgetTypes || []).join(", ")}），删除后将一并移除。
                  </p>
                )}

                <p className="mt-2 text-xs text-theme-500 dark:text-theme-400">
                  删除前系统会自动备份原 YAML 文件至配置目录的 backups/ 子目录，方便随时恢复。
                </p>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-3 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 px-3 py-2 text-xs text-rose-700 dark:text-rose-200"
              >
                {errorMsg}
              </div>
            )}

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeDeleteModal}
                disabled={isSaving}
                className="px-4 py-2 rounded-md text-xs font-medium text-theme-700 dark:text-theme-200 bg-theme-200/70 hover:bg-theme-200 dark:bg-theme-700 dark:hover:bg-theme-600 transition-colors cursor-pointer disabled:opacity-50"
              >
                取消
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={isSaving}
                className="px-4 py-2 rounded-md text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSaving ? "删除中..." : "确认删除"}
              </button>
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  );
}

export default function DeleteModal() {
  const { deleteState, closeDeleteModal, confirmDelete, isSaving } = useContext(EditorContext);

  if (!deleteState) return null;

  const dialogKey = `${deleteState.kind}-${deleteState.group}-${deleteState.name}-${deleteState.itemIndex}`;
  return (
    <DeleteModalDialog
      key={dialogKey}
      deleteState={deleteState}
      closeDeleteModal={closeDeleteModal}
      confirmDelete={confirmDelete}
      isSaving={isSaving}
    />
  );
}
