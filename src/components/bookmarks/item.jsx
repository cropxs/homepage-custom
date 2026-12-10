import classNames from "classnames";
import ResolvedIcon from "components/resolvedicon";
import { useContext, useState } from "react";
import { MdDeleteOutline, MdDragIndicator, MdEdit } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";
import { SettingsContext } from "utils/contexts/settings";

export default function Item({ bookmark, groupName, itemIndex, iconOnly = false }) {
  const description = bookmark.description ?? new URL(bookmark.href).hostname;
  const { settings } = useContext(SettingsContext);
  const {
    editMode,
    openEditBookmark,
    openDeleteBookmark,
    dragItem,
    setDragItem,
    reorderCard,
    findEditableBookmark,
  } = useContext(EditorContext);
  const [isDragOver, setIsDragOver] = useState(false);

  const cardStyle =
    settings.cardStyle === "hairline"
      ? "shadow-xs inset-ring inset-ring-black/5 dark:inset-ring-white/5 hover:inset-ring-black/10 dark:hover:inset-ring-white/10"
      : "shadow-md shadow-theme-900/10 dark:shadow-theme-900/20";

  const editableMatch = editMode ? findEditableBookmark(groupName, bookmark, itemIndex) : null;
  const resolvedIndex = editableMatch?.itemIndex ?? itemIndex;

  const handleLinkClick = (e) => {
    if (editMode) {
      e.preventDefault();
      openEditBookmark(groupName, bookmark, resolvedIndex);
    }
  };

  const handleDragStart = (e) => {
    if (!editMode) return;
    e.stopPropagation();
    e.dataTransfer.effectAllowed = "move";
    setDragItem({
      kind: "bookmarks",
      sourceGroupPath: [groupName],
      fromIndex: resolvedIndex,
      itemName: editableMatch?.name ?? bookmark.name,
    });
  };

  const handleDragOver = (e) => {
    if (!editMode || dragItem?.kind !== "bookmarks") return;
    e.preventDefault();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDrop = (e) => {
    if (!editMode || dragItem?.kind !== "bookmarks") return;
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    const sameGroup = dragItem.sourceGroupPath?.[0] === groupName;
    if (sameGroup && dragItem.fromIndex === resolvedIndex) return;
    reorderCard("bookmarks", {
      sourceGroupPath: dragItem.sourceGroupPath,
      targetGroupPath: [groupName],
      fromIndex: dragItem.fromIndex,
      toIndex: resolvedIndex,
      itemName: dragItem.itemName,
    });
  };

  return (
    <li
      key={bookmark.name}
      id={bookmark.id}
      draggable={editMode}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragOver(false)}
      onDragEnd={() => {
        setIsDragOver(false);
        setDragItem(null);
      }}
      onDrop={handleDrop}
      className={classNames("bookmark", iconOnly && "grid", editMode && "relative group/edit-bookmark")}
      data-name={bookmark.name}
    >
      <a
        href={bookmark.href}
        title={editMode ? `点击编辑或拖拽排序「${bookmark.name}」` : bookmark.name}
        rel="noreferrer"
        target={bookmark.target ?? settings.target ?? "_blank"}
        onClick={handleLinkClick}
        className={classNames(
          settings.cardBlur !== undefined && `backdrop-blur${settings.cardBlur.length ? "-" : ""}${settings.cardBlur}`,
          cardStyle,
          "text-left cursor-pointer transition-all rounded-md font-medium text-theme-700 dark:text-theme-200 dark:hover:text-theme-300 bg-theme-100/20 hover:bg-theme-300/20 dark:bg-white/5 dark:hover:bg-white/10",
          iconOnly ? "h-[60px] w-[60px] grid" : "block w-full mb-3",
          editMode && "ring-1 ring-sky-500/40 hover:ring-sky-500 cursor-grab",
          isDragOver && "ring-2 ring-sky-500 scale-[1.01]",
        )}
      >
        {iconOnly ? (
          <div className="flex items-center justify-center text-theme-700 hover:text-theme-700 dark:text-theme-200 text-xl font-medium rounded-md bookmark-icon py-0.5">
            {bookmark.icon && (
              <div className="w-7 h-7">
                <ResolvedIcon icon={bookmark.icon} alt={bookmark.abbr} />
              </div>
            )}
            {!bookmark.icon && bookmark.abbr}
          </div>
        ) : (
          <div className="flex">
            {editMode && (
              <div
                aria-hidden="true"
                className="shrink-0 flex items-center justify-center pl-1 text-theme-400 dark:text-theme-500 cursor-grab"
              >
                <MdDragIndicator className="w-3.5 h-3.5" />
              </div>
            )}
            <div className="shrink-0 flex items-center justify-center w-11 bg-theme-500/10 dark:bg-theme-900/50 text-theme-700 hover:text-theme-700 dark:text-theme-200 text-sm font-medium rounded-l-md bookmark-icon">
              {bookmark.icon && (
                <div className="shrink-0 w-5 h-5">
                  <ResolvedIcon icon={bookmark.icon} alt={bookmark.abbr} />
                </div>
              )}
              {!bookmark.icon && bookmark.abbr}
            </div>
            <div
              className={classNames(
                "flex-1 overflow-hidden flex items-center justify-between rounded-r-md bookmark-text",
                editMode && "pr-14",
              )}
            >
              <div className="pl-3 py-2 text-xs bookmark-name truncate">{bookmark.name}</div>
              <div className="shrink truncate px-2 py-2 text-theme-500 dark:text-theme-300 text-xs bookmark-description">
                {description}
              </div>
            </div>
          </div>
        )}
      </a>

      {editMode && (
        <div
          className={classNames(
            "absolute z-20 flex items-center gap-0.5",
            iconOnly ? "-top-1.5 -right-1.5" : "top-1 right-1",
          )}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openEditBookmark(groupName, bookmark, resolvedIndex);
            }}
            title={`编辑书签「${bookmark.name}」`}
            aria-label={`编辑书签 ${bookmark.name}`}
            className="p-1 rounded-md bg-white/95 dark:bg-theme-800/95 text-theme-700 dark:text-theme-200 hover:text-sky-600 dark:hover:text-sky-400 border border-theme-300/80 dark:border-theme-600/80 shadow-xs transition-colors cursor-pointer"
          >
            <MdEdit className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openDeleteBookmark(groupName, bookmark, resolvedIndex);
            }}
            title={`删除书签「${bookmark.name}」`}
            aria-label={`删除书签 ${bookmark.name}`}
            className="p-1 rounded-md bg-white/95 dark:bg-theme-800/95 text-theme-700 dark:text-theme-200 hover:text-rose-600 dark:hover:text-rose-400 border border-theme-300/80 dark:border-theme-600/80 shadow-xs transition-colors cursor-pointer"
          >
            <MdDeleteOutline className="w-3 h-3" />
          </button>
        </div>
      )}
    </li>
  );
}
