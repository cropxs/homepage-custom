import classNames from "classnames";
import Item from "components/services/item";
import { useContext } from "react";
import { MdAdd } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";

import { columnMap } from "../../utils/layout/columns";

export default function List({ groupName, groupPath, services, layout, useEqualHeights, header }) {
  const { editMode, openAddService } = useContext(EditorContext);
  const resolvedGroupPath = Array.isArray(groupPath) && groupPath.length > 0 ? groupPath : [groupName];

  return (
    <ul
      className={classNames(
        layout?.style === "row" ? `grid ${columnMap[layout?.columns]} gap-x-2` : "flex flex-col",
        header ? "mt-3" : "",
        "services-list",
      )}
    >
      {services.map((service, index) => (
        <Item
          key={[service.container, service.app, service.name].filter((s) => s).join("-")}
          service={service}
          groupName={groupName}
          groupPath={groupPath}
          itemIndex={index}
          totalItems={services.length}
          useEqualHeights={layout?.useEqualHeights ?? useEqualHeights}
        />
      ))}
      {editMode && (
        <li className="service-add-placeholder mb-2">
          <button
            type="button"
            onClick={() => openAddService(resolvedGroupPath)}
            title={`在「${resolvedGroupPath.join(" / ")}」中新增服务`}
            aria-label={`在 ${groupName} 中新增服务`}
            className="w-full h-full min-h-[58px] flex items-center justify-center gap-1.5 rounded-lg border-2 border-dashed border-theme-400/70 dark:border-theme-500/60 bg-white/30 dark:bg-theme-900/30 hover:border-emerald-500 hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-300 text-theme-600 dark:text-theme-300 text-xs font-medium transition-all cursor-pointer px-3 py-3"
          >
            <MdAdd className="w-4 h-4 shrink-0" />
            <span>新增服务</span>
          </button>
        </li>
      )}
    </ul>
  );
}
