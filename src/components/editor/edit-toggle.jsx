import { useContext } from "react";
import { EditorContext } from "utils/contexts/editor";

export default function EditToggle() {
  const { enabled, editMode, toggleEditMode } = useContext(EditorContext);

  if (!enabled || editMode) {
    return null;
  }

  return (
    <div id="web-edit-footer-area" className="w-full mt-auto pt-24 pb-10 flex justify-center">
      <button
        id="web-edit-toggle"
        type="button"
        onClick={toggleEditMode}
        title="进入编辑模式"
        aria-label="进入编辑模式"
        aria-pressed={false}
        className="relative px-2.5 py-1 rounded-md flex items-center justify-center overflow-hidden bg-white/25 hover:bg-white/40 dark:bg-white/10 dark:hover:bg-white/20 backdrop-blur-xl backdrop-saturate-150 border border-white/55 dark:border-white/25 text-xs font-medium leading-tight text-theme-800 dark:text-white shadow-[0_6px_20px_rgba(0,0,0,0.12),inset_0_1px_1px_rgba(255,255,255,0.75)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.4),inset_0_1px_1px_rgba(255,255,255,0.25)] hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-md bg-gradient-to-br from-white/50 via-white/10 to-transparent dark:from-white/20 dark:via-transparent dark:to-transparent"
        />
        <span className="relative z-10">编辑</span>
      </button>
    </div>
  );
}
