import classNames from "classnames";
import Item from "components/bookmarks/item";
import { useContext } from "react";
import { MdAdd } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

import { columnMap } from "../../utils/layout/columns";

export default function List({ groupName, bookmarks, layout, bookmarksStyle }) {
  const { editMode, openAddBookmark } = useContext(EditorContext);
  const iconOnly = layout?.iconsOnly || bookmarksStyle === "icons";

  let classes = layout?.style === "row" ? `grid ${columnMap[layout?.columns]} gap-x-2` : "flex flex-col bookmark-list";
  const style = {};
  if (iconOnly) {
    classes = "grid gap-2 bookmark-list";
    style.gridTemplateColumns = "repeat(auto-fill, minmax(60px, 1fr))";
  }
  return (
    <ul className={classNames(classes, "mb-2", layout?.header === false ? "" : "mt-3")} style={style}>
      {bookmarks.map((bookmark, index) => (
        <Item
          key={`${bookmark.name}-${bookmark.href}-${index}`}
          groupName={groupName}
          itemIndex={index}
          totalItems={bookmarks.length}
          bookmark={bookmark}
          iconOnly={iconOnly}
        />
      ))}
      {editMode && (
        <li className={classNames("bookmark-add-placeholder", iconOnly ? "grid" : "block w-full mb-3")}>
          <button
            type="button"
            onClick={() => openAddBookmark(groupName)}
            title={`在「${groupName}」中新增书签`}
            aria-label={`在 ${groupName} 中新增书签`}
            className={classNames(
              "flex items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-theme-400/70 dark:border-theme-500/60 bg-white/30 dark:bg-theme-900/30 hover:border-sky-500 hover:bg-sky-500/10 hover:text-sky-600 dark:hover:text-sky-300 text-theme-600 dark:text-theme-300 transition-all cursor-pointer",
              iconOnly ? "h-[60px] w-[60px]" : "w-full py-2.5 text-xs font-medium",
            )}
          >
            <MdAdd className="w-4 h-4 shrink-0" />
            {!iconOnly && <span>新增书签</span>}
          </button>
        </li>
      )}
    </ul>
  );
}
