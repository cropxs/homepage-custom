import classNames from "classnames";
import { useContext } from "react";
import { MdCheckCircle, MdClose, MdErrorOutline } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

export default function EditorToast() {
  const { toast, dismissToast } = useContext(EditorContext);

  if (!toast) return null;

  const isError = toast.type === "error";

  return (
    <div
      role="status"
      aria-live="polite"
      className={classNames(
        "fixed bottom-20 right-5 z-50 max-w-sm rounded-lg border px-3.5 py-2.5 shadow-xl backdrop-blur-md flex items-start gap-2.5 text-xs",
        isError
          ? "bg-rose-50/95 dark:bg-rose-950/95 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-100"
          : "bg-white/95 dark:bg-theme-800/95 border-emerald-300 dark:border-emerald-700 text-theme-800 dark:text-theme-100",
      )}
    >
      {isError ? (
        <MdErrorOutline className="w-4 h-4 shrink-0 mt-0.5 text-rose-600 dark:text-rose-400" />
      ) : (
        <MdCheckCircle className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
      )}
      <div className="flex-1 min-w-0">
        <div className="font-medium">{toast.message}</div>
        {toast.detail && <div className="mt-0.5 opacity-75 break-all">{toast.detail}</div>}
      </div>
      <button
        type="button"
        onClick={dismissToast}
        aria-label="关闭通知"
        className="shrink-0 opacity-60 hover:opacity-100 cursor-pointer"
      >
        <MdClose className="w-4 h-4" />
      </button>
    </div>
  );
}
