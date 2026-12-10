import { Disclosure, Transition } from "@headlessui/react";
import classNames from "classnames";
import List from "components/bookmarks/list";
import ErrorBoundary from "components/errorboundry";
import ResolvedIcon from "components/resolvedicon";
import { useContext, useEffect, useRef, useState } from "react";
import { MdDragIndicator, MdKeyboardArrowDown, MdSettings } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

export default function BookmarksGroup({
  bookmarks,
  layout,
  disableCollapse,
  groupsInitiallyCollapsed,
  bookmarksStyle,
  maxGroupColumns,
}) {
  const panel = useRef();
  const { editMode, editableConfig, dragGroup, setDragGroup, manageGroup, openGroupSettings } =
    useContext(EditorContext);
  const [isGroupDragOver, setIsGroupDragOver] = useState(false);

  useEffect(() => {
    if (layout?.initiallyCollapsed ?? groupsInitiallyCollapsed) panel.current.style.height = `0`;
  }, [layout, groupsInitiallyCollapsed]);

  const handleGroupDragStart = (e) => {
    if (!editMode) return;
    e.stopPropagation();
    e.dataTransfer.effectAllowed = "move";
    setDragGroup({ kind: "bookmarks", name: bookmarks.name });
  };

  const handleGroupDragOver = (e) => {
    if (!editMode || dragGroup?.kind !== "bookmarks" || dragGroup.name === bookmarks.name) return;
    e.preventDefault();
    if (!isGroupDragOver) setIsGroupDragOver(true);
  };

  const handleGroupDrop = (e) => {
    if (!editMode || dragGroup?.kind !== "bookmarks" || dragGroup.name === bookmarks.name) return;
    e.preventDefault();
    setIsGroupDragOver(false);
    const groups = editableConfig?.bookmarks?.groups || [];
    const names = groups.map((g) => g.name);
    const fromIdx = names.indexOf(dragGroup.name);
    const toIdx = names.indexOf(bookmarks.name);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const [moved] = names.splice(fromIdx, 1);
    names.splice(toIdx, 0, moved);
    manageGroup("PATCH", { kind: "bookmarks", orderedNames: names }, "已调整书签分组排序");
  };

  return (
    <div
      key={bookmarks.name}
      onDragOver={handleGroupDragOver}
      onDragLeave={() => setIsGroupDragOver(false)}
      onDrop={handleGroupDrop}
      className={classNames(
        "bookmark-group flex-1 overflow-hidden",
        layout?.style === "row" ? "basis-full" : "basis-full md:basis-1/4 lg:basis-1/5 xl:basis-1/6",
        layout?.style !== "row" && maxGroupColumns && parseInt(maxGroupColumns, 10) > 6
          ? `3xl:basis-1/${maxGroupColumns}`
          : "",
        layout?.header === false ? "px-1" : "p-1 pb-0",
        isGroupDragOver && "ring-2 ring-sky-500/80 rounded-lg",
      )}
    >
      <Disclosure defaultOpen={!(layout?.initiallyCollapsed ?? groupsInitiallyCollapsed)}>
        {({ open }) => (
          <>
            {layout?.header !== false &&
              (editMode ? (
                <div className="flex w-full items-center gap-1">
                  <span
                    draggable
                    onDragStart={handleGroupDragStart}
                    onDragEnd={() => {
                      setIsGroupDragOver(false);
                      setDragGroup(null);
                    }}
                    title={`拖拽排序分组「${bookmarks.name}」`}
                    aria-label={`拖拽排序分组 ${bookmarks.name}`}
                    className="shrink-0 p-1 rounded-md text-theme-500 dark:text-theme-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-theme-200/60 dark:hover:bg-theme-700/60 cursor-grab active:cursor-grabbing transition-colors"
                  >
                    <MdDragIndicator className="w-4 h-4" />
                  </span>
                  <Disclosure.Button
                    disabled={disableCollapse}
                    className="flex flex-1 min-w-0 select-none items-center group"
                  >
                    {layout?.icon && (
                      <div className="shrink-0 mr-2 w-7 h-7 bookmark-group-icon">
                        <ResolvedIcon icon={layout.icon} />
                      </div>
                    )}
                    <h2 className="text-theme-800 dark:text-theme-300 text-xl font-medium bookmark-group-name">
                      {bookmarks.name}
                    </h2>
                    <MdKeyboardArrowDown
                      className={classNames(
                        disableCollapse ? "hidden" : "",
                        "transition-all opacity-0 group-hover:opacity-100 ml-auto text-theme-800 dark:text-theme-300 text-xl",
                        open ? "" : "rotate-180",
                      )}
                    />
                  </Disclosure.Button>
                  <button
                    type="button"
                    onClick={() =>
                      openGroupSettings({
                        kind: "bookmarks",
                        name: bookmarks.name,
                        layout,
                        itemCount: bookmarks.bookmarks?.length || 0,
                      })
                    }
                    title={`设置分组「${bookmarks.name}」`}
                    aria-label={`设置分组 ${bookmarks.name}`}
                    className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md text-xs text-theme-600 dark:text-theme-300 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-theme-200/60 dark:hover:bg-theme-700/60 transition-colors cursor-pointer"
                  >
                    <MdSettings className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <Disclosure.Button disabled={disableCollapse} className="flex w-full select-none items-center group">
                  {layout?.icon && (
                    <div className="shrink-0 mr-2 w-7 h-7 bookmark-group-icon">
                      <ResolvedIcon icon={layout.icon} />
                    </div>
                  )}
                  <h2 className="text-theme-800 dark:text-theme-300 text-xl font-medium bookmark-group-name">
                    {bookmarks.name}
                  </h2>
                  <MdKeyboardArrowDown
                    className={classNames(
                      disableCollapse ? "hidden" : "",
                      "transition-all opacity-0 group-hover:opacity-100 ml-auto text-theme-800 dark:text-theme-300 text-xl",
                      open ? "" : "rotate-180",
                    )}
                  />
                </Disclosure.Button>
              ))}
            <Transition
              // Otherwise the transition group does display: none and cancels animation
              className="block!"
              unmount={false}
              beforeLeave={() => {
                panel.current.style.height = `${panel.current.scrollHeight}px`;
                setTimeout(() => {
                  panel.current.style.height = `0`;
                }, 1);
              }}
              beforeEnter={() => {
                panel.current.style.height = `0px`;
                setTimeout(() => {
                  panel.current.style.height = `${panel.current.scrollHeight}px`;
                }, 1);
              }}
            >
              <Disclosure.Panel className="transition-all overflow-hidden duration-300 ease-out" ref={panel} static>
                <ErrorBoundary>
                  <List
                    groupName={bookmarks.name}
                    bookmarks={bookmarks.bookmarks}
                    layout={layout}
                    bookmarksStyle={bookmarksStyle}
                  />
                </ErrorBoundary>
              </Disclosure.Panel>
            </Transition>
          </>
        )}
      </Disclosure>
    </div>
  );
}
