import { useContext } from "react";
import { MdEdit } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

export default function EditToggle() {
  const { enabled, editMode, toggleEditMode } = useContext(EditorContext);

  if (!enabled || editMode) {
    return null;
  }

  return (
    <button
      id="web-edit-toggle"
      type="button"
      onClick={toggleEditMode}
      title="进入编辑模式"
      aria-label="进入编辑模式"
      aria-pressed={false}
      className="fixed bottom-5 right-5 z-40 w-11 h-11 rounded-full flex items-center justify-center overflow-hidden bg-white/25 hover:bg-white/40 dark:bg-white/10 dark:hover:bg-white/20 backdrop-blur-xl backdrop-saturate-150 border border-white/55 dark:border-white/25 text-theme-800 dark:text-white shadow-[0_8px_28px_rgba(0,0,0,0.14),inset_0_1px_1px_rgba(255,255,255,0.75)] dark:shadow-[0_8px_28px_rgba(0,0,0,0.42),inset_0_1px_1px_rgba(255,255,255,0.25)] hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-br from-white/50 via-white/10 to-transparent dark:from-white/20 dark:via-transparent dark:to-transparent"
      />
      <MdEdit className="relative z-10 w-5 h-5 drop-shadow-xs" />
    </button>
  );
}
