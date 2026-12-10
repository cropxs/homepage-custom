import classNames from "classnames";
import ResolvedIcon from "components/resolvedicon";
import { useContext, useState } from "react";
import { MdArrowBack, MdArrowForward, MdDeleteOutline, MdEdit } from "react-icons/md";
import { EditorContext } from "utils/contexts/editor";
import { SettingsContext } from "utils/contexts/settings";
import Docker from "widgets/docker/component";
import Kubernetes from "widgets/kubernetes/component";
import ProxmoxVM from "widgets/proxmoxvm/component";

import KubernetesStatus from "./kubernetes-status";
import Ping from "./ping";
import ProxmoxStatus from "./proxmox-status";
import SiteMonitor from "./site-monitor";
import Status from "./status";
import Widget from "./widget";

export default function Item({ service, groupName, groupPath, totalItems, useEqualHeights }) {
  const hasLink = service.href && service.href !== "#";
  const { settings } = useContext(SettingsContext);
  const {
    editMode,
    isLoadingConfig,
    findEditableService,
    openEditService,
    openDeleteService,
    dragItem,
    setDragItem,
    reorderCard,
  } = useContext(EditorContext);
  const resolvedGroupPath = Array.isArray(groupPath) && groupPath.length > 0 ? groupPath : [groupName];
  const editableService = editMode ? findEditableService(resolvedGroupPath, service) : null;
  const canEditService = Boolean(editMode && editableService);
  const isReadOnlyDiscovered = Boolean(editMode && !isLoadingConfig && !editableService);
  const [isDragOver, setIsDragOver] = useState(false);
  const showStats = service.showStats === false ? false : settings.showStats;
  const statusStyle = service.statusStyle !== undefined ? service.statusStyle : settings.statusStyle;
  const cardStyle =
    settings.cardStyle === "hairline"
      ? "shadow-xs inset-ring inset-ring-black/5 dark:inset-ring-white/5 hover:inset-ring-black/10 dark:hover:inset-ring-white/10"
      : "shadow-md shadow-theme-900/10 dark:shadow-theme-900/20";
  const [statsOpen, setStatsOpen] = useState(service.showStats);
  const [statsClosing, setStatsClosing] = useState(false);

  const handleLinkClick = (e) => {
    if (canEditService) {
      e.preventDefault();
      openEditService(resolvedGroupPath, service);
    }
  };

  const handleMove = (delta) => {
    if (!editableService) return;
    const nextIdx = editableService.itemIndex + delta;
    if (nextIdx < 0) return;
    reorderCard("services", {
      sourceGroupPath: editableService.groupPath,
      targetGroupPath: editableService.groupPath,
      fromIndex: editableService.itemIndex,
      toIndex: nextIdx,
      itemName: editableService.name,
    });
  };

  const handleDragStart = (e) => {
    if (!canEditService || !editableService) return;
    e.dataTransfer.effectAllowed = "move";
    setDragItem({
      kind: "services",
      sourceGroupPath: editableService.groupPath,
      fromIndex: editableService.itemIndex,
      itemName: editableService.name,
    });
  };

  const handleDragOver = (e) => {
    if (!canEditService || dragItem?.kind !== "services") return;
    e.preventDefault();
    if (!isDragOver) setIsDragOver(true);
  };

  const handleDrop = (e) => {
    if (!canEditService || !editableService || dragItem?.kind !== "services") return;
    e.preventDefault();
    setIsDragOver(false);
    const sameGroup =
      dragItem.sourceGroupPath?.length === editableService.groupPath.length &&
      dragItem.sourceGroupPath.every((s, i) => s === editableService.groupPath[i]);
    if (sameGroup && dragItem.fromIndex === editableService.itemIndex) return;
    reorderCard("services", {
      sourceGroupPath: dragItem.sourceGroupPath,
      targetGroupPath: editableService.groupPath,
      fromIndex: dragItem.fromIndex,
      toIndex: editableService.itemIndex,
      itemName: dragItem.itemName,
    });
  };

  // set stats to closed after 300ms
  const closeStats = () => {
    if (statsOpen) {
      setStatsClosing(true);
      setTimeout(() => {
        setStatsOpen(false);
        setStatsClosing(false);
      }, 300);
    }
  };

  return (
    <li
      key={service.name}
      id={service.id}
      draggable={canEditService}
      onDragStart={handleDragStart}
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDragOver(false)}
      onDragEnd={() => {
        setIsDragOver(false);
        setDragItem(null);
      }}
      onDrop={handleDrop}
      className="service"
      data-name={service.name || ""}
    >
      <div
        className={classNames(
          settings.cardBlur !== undefined && `backdrop-blur${settings.cardBlur.length ? "-" : ""}${settings.cardBlur}`,
          useEqualHeights && "h-[calc(100%-0.5rem)]",
          cardStyle,
          "transition-all mb-2 p-1 rounded-md font-medium text-theme-700 dark:text-theme-200 dark:hover:text-theme-300 bg-theme-100/20 hover:bg-theme-300/20 dark:bg-white/5 dark:hover:bg-white/10 relative overflow-clip service-card",
          canEditService && "ring-1 ring-sky-500/40 hover:ring-sky-500 cursor-grab",
          isDragOver && "ring-2 ring-sky-500 scale-[1.01]",
        )}
      >
        <div className="flex select-none z-0 service-title">
          {service.icon &&
            (hasLink ? (
              <a
                href={service.href}
                target={service.target ?? settings.target ?? "_blank"}
                rel="noreferrer"
                onClick={handleLinkClick}
                className="shrink-0 flex items-center justify-center w-12 service-icon z-10"
                aria-label={service.icon}
              >
                <ResolvedIcon icon={service.icon} />
              </a>
            ) : (
              <div className="shrink-0 flex items-center justify-center w-12 service-icon z-10">
                <ResolvedIcon icon={service.icon} />
              </div>
            ))}

          {hasLink ? (
            <a
              href={service.href}
              target={service.target ?? settings.target ?? "_blank"}
              rel="noreferrer"
              onClick={handleLinkClick}
              className="flex-1 flex items-center justify-between rounded-r-md service-title-text"
            >
              <div className="flex-1 px-2 py-2 text-sm text-left z-10 service-name">
                {service.name}
                <p className="text-theme-500 dark:text-theme-300 text-xs font-light service-description">
                  {service.description}
                </p>
              </div>
            </a>
          ) : (
            <div className="flex-1 flex items-center justify-between rounded-r-md service-title-text">
              <div className="flex-1 px-2 py-2 text-sm text-left z-10 service-name">
                {service.name}
                <p className="text-theme-500 dark:text-theme-300 text-xs font-light service-description">
                  {service.description}
                </p>
              </div>
            </div>
          )}

          {canEditService && (
            <div className="absolute top-1.5 right-1.5 z-20 flex items-center gap-0.5">
              <button
                type="button"
                disabled={editableService.itemIndex <= 0}
                onClick={(e) => {
                  e.stopPropagation();
                  handleMove(-1);
                }}
                title="前移"
                aria-label={`前移服务 ${service.name}`}
                className="p-1 rounded-md bg-white/95 dark:bg-theme-800/95 text-theme-600 dark:text-theme-300 hover:text-sky-600 border border-theme-300/80 dark:border-theme-600/80 shadow-xs transition-colors cursor-pointer disabled:opacity-30"
              >
                <MdArrowBack className="w-3 h-3" />
              </button>
              <button
                type="button"
                disabled={typeof totalItems === "number" && editableService.itemIndex >= totalItems - 1}
                onClick={(e) => {
                  e.stopPropagation();
                  handleMove(1);
                }}
                title="后移"
                aria-label={`后移服务 ${service.name}`}
                className="p-1 rounded-md bg-white/95 dark:bg-theme-800/95 text-theme-600 dark:text-theme-300 hover:text-sky-600 border border-theme-300/80 dark:border-theme-600/80 shadow-xs transition-colors cursor-pointer disabled:opacity-30"
              >
                <MdArrowForward className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openEditService(resolvedGroupPath, service);
                }}
                title={`编辑服务「${service.name}」`}
                aria-label={`编辑服务 ${service.name}`}
                className="p-1 rounded-md bg-white/95 dark:bg-theme-800/95 text-theme-700 dark:text-theme-200 hover:text-sky-600 dark:hover:text-sky-400 border border-theme-300/80 dark:border-theme-600/80 shadow-xs transition-colors cursor-pointer"
              >
                <MdEdit className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openDeleteService(resolvedGroupPath, service);
                }}
                title={`删除服务「${service.name}」`}
                aria-label={`删除服务 ${service.name}`}
                className="p-1 rounded-md bg-white/95 dark:bg-theme-800/95 text-theme-700 dark:text-theme-200 hover:text-rose-600 dark:hover:text-rose-400 border border-theme-300/80 dark:border-theme-600/80 shadow-xs transition-colors cursor-pointer"
              >
                <MdDeleteOutline className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {isReadOnlyDiscovered && (
            <div
              title="此服务由 Docker / Kubernetes 自动发现，不在 services.yaml 中"
              className="absolute top-1.5 right-1.5 z-20 px-1.5 py-0.5 rounded text-[10px] font-medium bg-theme-200/90 dark:bg-theme-700/90 text-theme-600 dark:text-theme-300"
            >
              自动发现
            </div>
          )}

          <div
            className={`absolute top-0 right-0 flex flex-row justify-end ${
              statusStyle === "dot" ? "gap-0" : "gap-2 mr-2"
            } z-10 service-tags`}
          >
            {service.ping && (
              <div className="shrink-0 flex items-center justify-center service-tag service-ping">
                <Ping groupName={groupName} serviceName={service.name} style={statusStyle} />
                <span className="sr-only">Ping status</span>
              </div>
            )}

            {service.siteMonitor && (
              <div className="shrink-0 flex items-center justify-center service-tag service-site-monitor">
                <SiteMonitor groupName={groupName} serviceName={service.name} style={statusStyle} />
                <span className="sr-only">Site monitor status</span>
              </div>
            )}

            {service.container && (
              <button
                type="button"
                onClick={() => (statsOpen ? closeStats() : setStatsOpen(true))}
                className="shrink-0 flex items-center justify-center cursor-pointer service-tag service-container-stats"
              >
                <Status service={service} style={statusStyle} />
                <span className="sr-only">View container stats</span>
              </button>
            )}
            {service.app && !service.external && (
              <button
                type="button"
                onClick={() => (statsOpen ? closeStats() : setStatsOpen(true))}
                className="shrink-0 flex items-center justify-center cursor-pointer service-tag service-app"
              >
                <KubernetesStatus service={service} style={statusStyle} />
                <span className="sr-only">View container stats</span>
              </button>
            )}
            {service.proxmoxNode && service.proxmoxVMID && (
              <button
                type="button"
                onClick={() => (statsOpen ? closeStats() : setStatsOpen(true))}
                className="shrink-0 flex items-center justify-center cursor-pointer service-tag service-proxmoxstatus"
              >
                <ProxmoxStatus service={service} style={statusStyle} />
                <span className="sr-only">View Proxmox stats</span>
              </button>
            )}
          </div>
        </div>

        {service.container && service.server && (
          <div
            className={classNames(
              showStats || (statsOpen && !statsClosing) ? "max-h-[110px] opacity-100" : " max-h-0 opacity-0",
              "w-full overflow-hidden transition-all duration-300 ease-in-out service-stats",
            )}
          >
            {(showStats || statsOpen) && (
              <Docker service={{ widget: { container: service.container, server: service.server } }} />
            )}
          </div>
        )}
        {service.app && (
          <div
            className={classNames(
              showStats || (statsOpen && !statsClosing) ? "max-h-[55px] opacity-100" : " max-h-0 opacity-0",
              "w-full overflow-hidden transition-all duration-300 ease-in-out service-stats",
            )}
          >
            {(showStats || statsOpen) && (
              <Kubernetes
                service={{
                  widget: { namespace: service.namespace, app: service.app, podSelector: service.podSelector },
                }}
              />
            )}
          </div>
        )}
        {service.proxmoxNode && service.proxmoxVMID && (
          <div
            className={classNames(
              showStats || (statsOpen && !statsClosing) ? "max-h-[110px] opacity-100" : " max-h-0 opacity-0",
              "w-full overflow-hidden transition-all duration-300 ease-in-out service-stats",
            )}
          >
            {(showStats || statsOpen) && (
              <ProxmoxVM
                service={{
                  widget: {
                    node: service.proxmoxNode,
                    vmid: service.proxmoxVMID,
                    type: service.proxmoxType,
                  },
                }}
              />
            )}
          </div>
        )}

        {service.widgets.map((widget) => (
          <Widget widget={widget} service={service} key={widget.index} />
        ))}
      </div>
    </li>
  );
}
