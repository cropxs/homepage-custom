import classNames from "classnames";
import Item from "components/services/item";

import { columnMap } from "../../utils/layout/columns";

export default function List({ groupName, groupPath, services, layout, useEqualHeights, header }) {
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
    </ul>
  );
}
