import { Disclosure, Transition } from "@headlessui/react";
import classNames from "classnames";
import ResolvedIcon from "components/resolvedicon";
import List from "components/services/list";
import { useContext, useEffect, useRef, useState } from "react";
import { MdAdd, MdDragIndicator, MdKeyboardArrowDown, MdSettings } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

import { columnMap } from "../../utils/layout/columns";

export default function ServicesGroup({
  group,
  layout,
  maxGroupColumns,
  disableCollapse,
  useEqualHeights,
  groupsInitiallyCollapsed,
  isSubgroup,
  parentGroupPath,
}) {
  const panel = useRef();
  const { editMode, editableConfig, dragGroup, setDragGroup, manageGroup, openAddService, openGroupSettings } =
    useContext(EditorContext);
  const [isGroupDragOver, setIsGroupDragOver] = useState(false);
  const currentGroupPath = parentGroupPath ? [...parentGroupPath, group.name] : [group.name];

  useEffect(() => {
    if (layout?.initiallyCollapsed ?? groupsInitiallyCollapsed) panel.current.style.height = `0`;
  }, [layout, groupsInitiallyCollapsed]);

  const handleGroupDragStart = (e) => {
    if (!editMode || isSubgroup) return;
    e.stopPropagation();
    e.dataTransfer.effectAllowed = "move";
    setDragGroup({ kind: "services", name: group.name });
  };

  const handleGroupDragOver = (e) => {
    if (!editMode || isSubgroup || dragGroup?.kind !== "services" || dragGroup.name === group.name) return;
    e.preventDefault();
    if (!isGroupDragOver) setIsGroupDragOver(true);
  };

  const handleGroupDrop = (e) => {
    if (!editMode || isSubgroup || dragGroup?.kind !== "services" || dragGroup.name === group.name) return;
    e.preventDefault();
    setIsGroupDragOver(false);
    const groups = editableConfig?.services?.groups || [];
    const names = groups.map((g) => g.name);
    const fromIdx = names.indexOf(dragGroup.name);
    const toIdx = names.indexOf(group.name);
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    const [moved] = names.splice(fromIdx, 1);
    names.splice(toIdx, 0, moved);
    manageGroup("PATCH", { kind: "services", orderedNames: names }, "已调整服务分组排序");
  };

  let groupPadding = layout?.header === false ? "px-1" : "p-1 pb-0";
  if (isSubgroup) groupPadding = "";

  return (
    <div
      key={group.name}
      onDragOver={handleGroupDragOver}
      onDragLeave={() => setIsGroupDragOver(false)}
      onDrop={handleGroupDrop}
      className={classNames(
        "services-group flex-1",
        layout?.style === "row" ? "basis-full" : "basis-full md:basis-1/2 lg:basis-1/3 xl:basis-1/4",
        layout?.style !== "row" && maxGroupColumns ? `3xl:basis-1/${maxGroupColumns}` : "",
        groupPadding,
        isSubgroup ? "subgroup" : "",
        isGroupDragOver && "ring-2 ring-sky-500/80 rounded-lg",
      )}
    >
      <Disclosure defaultOpen={!(layout?.initiallyCollapsed ?? groupsInitiallyCollapsed)}>
        {({ open }) => (
          <>
            {layout?.header !== false &&
              (editMode ? (
                <div className="flex w-full items-center gap-1">
                  {!isSubgroup && (
                    <span
                      draggable
                      onDragStart={handleGroupDragStart}
                      onDragEnd={() => {
                        setIsGroupDragOver(false);
                        setDragGroup(null);
                      }}
                      title={`拖拽排序分组「${group.name}」`}
                      aria-label={`拖拽排序分组 ${group.name}`}
                      className="shrink-0 p-1 rounded-md text-theme-500 dark:text-theme-400 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-theme-200/60 dark:hover:bg-theme-700/60 cursor-grab active:cursor-grabbing transition-colors"
                    >
                      <MdDragIndicator className="w-4 h-4" />
                    </span>
                  )}
                  <Disclosure.Button
                    disabled={disableCollapse}
                    className="flex flex-1 min-w-0 select-none items-center group"
                  >
                    {layout?.icon && (
                      <div className="shrink-0 mr-2 w-7 h-7 service-group-icon">
                        <ResolvedIcon icon={layout.icon} />
                      </div>
                    )}
                    <h2 className="flex text-theme-800 dark:text-theme-300 text-xl font-medium service-group-name">
                      {group.name}
                    </h2>
                    <MdKeyboardArrowDown
                      className={classNames(
                        disableCollapse ? "hidden" : "",
                        "transition-all opacity-0 group-hover:opacity-100 ml-auto text-theme-800 dark:text-theme-300 text-xl",
                        open ? "" : "rotate-180",
                      )}
                    />
                  </Disclosure.Button>
                  {isSubgroup ? (
                    <button
                      type="button"
                      onClick={() => openAddService(currentGroupPath)}
                      title={`在「${currentGroupPath.join(" / ")}」中新增服务`}
                      aria-label={`在 ${group.name} 中新增服务`}
                      className="shrink-0 p-1 rounded-md text-theme-600 dark:text-theme-300 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-theme-200/60 dark:hover:bg-theme-700/60 transition-colors cursor-pointer"
                    >
                      <MdAdd className="w-5 h-5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        openGroupSettings({
                          kind: "services",
                          name: group.name,
                          layout,
                          itemCount: (group.services?.length || 0) + (group.groups?.length || 0),
                        })
                      }
                      title={`设置分组「${group.name}」`}
                      aria-label={`设置分组 ${group.name}`}
                      className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-1 rounded-md text-xs text-theme-600 dark:text-theme-300 hover:text-sky-600 dark:hover:text-sky-400 hover:bg-theme-200/60 dark:hover:bg-theme-700/60 transition-colors cursor-pointer"
                    >
                      <MdSettings className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ) : (
                <Disclosure.Button disabled={disableCollapse} className="flex w-full select-none items-center group">
                  {layout?.icon && (
                    <div className="shrink-0 mr-2 w-7 h-7 service-group-icon">
                      <ResolvedIcon icon={layout.icon} />
                    </div>
                  )}
                  <h2 className="flex text-theme-800 dark:text-theme-300 text-xl font-medium service-group-name">
                    {group.name}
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
                setTimeout(() => {
                  panel.current.style.height = "auto";
                }, 150); // animation is 150ms
              }}
            >
              <Disclosure.Panel className="transition-all overflow-hidden duration-300 ease-out" ref={panel} static>
                <List
                  groupName={group.name}
                  groupPath={currentGroupPath}
                  services={group.services}
                  layout={layout}
                  useEqualHeights={useEqualHeights}
                  header={layout?.header !== false}
                />
                {group.groups?.length > 0 && (
                  <div
                    className={`grid ${
                      layout?.style === "row" ? `grid ${columnMap[layout?.columns]} gap-x-2` : "flex flex-col"
                    } gap-2`}
                  >
                    {group.groups.map((subgroup) => (
                      <ServicesGroup
                        key={subgroup.name}
                        group={subgroup}
                        layout={layout?.[subgroup.name]}
                        maxGroupColumns={maxGroupColumns}
                        disableCollapse={disableCollapse}
                        useEqualHeights={useEqualHeights}
                        groupsInitiallyCollapsed={groupsInitiallyCollapsed}
                        isSubgroup
                        parentGroupPath={currentGroupPath}
                      />
                    ))}
                  </div>
                )}
              </Disclosure.Panel>
            </Transition>
          </>
        )}
      </Disclosure>
    </div>
  );
}
