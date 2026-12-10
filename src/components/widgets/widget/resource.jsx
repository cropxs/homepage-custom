import { useContext } from "react";
import { EditorContext } from "utils/contexts/editor";
import { SettingsContext } from "utils/contexts/settings";

import { ModernResourceIcon, ResourceRingGauge } from "../resources/modern-icons";
import UsageBar from "../resources/usage-bar";

export default function Resource({
  children,
  icon,
  resourceType,
  value,
  label,
  expandedValue = "",
  expandedLabel = "",
  percentage,
  expanded = false,
  additionalClassNames = "",
  wide = false,
}) {
  const Icon = icon;
  const { editMode, appearanceDraft } = useContext(EditorContext) || {};
  const { settings } = useContext(SettingsContext) || {};
  const activeResourceStyle = editMode
    ? appearanceDraft?.resource_style || "default"
    : settings?.custom?.resource_style || "default";

  const renderIcon = () => {
    if (activeResourceStyle === "ring" && percentage >= 0) {
      return <ResourceRingGauge type={resourceType} percent={percentage} fallbackIcon={Icon} />;
    }
    if (resourceType && activeResourceStyle !== "default") {
      return (
        <div className="resource-icon-badge shrink-0 flex items-center justify-center">
          <ModernResourceIcon type={resourceType} className="w-[18px] h-[18px] resource-modern-icon" />
        </div>
      );
    }
    return <Icon className="text-theme-800 dark:text-theme-200 w-5 h-5 resource-icon" />;
  };

  return (
    <div
      data-resource-type={resourceType || undefined}
      className={`flex-none flex flex-row items-center mr-3 py-1.5 information-widget-resource ${additionalClassNames}`}
    >
      {renderIcon()}
      <div
        className={`flex flex-col ml-3 text-left resource-meta ${expanded ? " expanded" : ""} ${
          wide ? " min-w-[120px]" : "min-w-[85px]"
        }`}
      >
        <div className="text-theme-800 dark:text-theme-200 text-xs flex flex-row justify-between gap-2 resource-primary-row">
          <div className="pl-0.5 resource-value">{value}</div>
          <div className="pr-1 resource-label">{label}</div>
        </div>
        {expanded && (
          <div className="text-theme-800 dark:text-theme-200 text-xs flex flex-row justify-between gap-2 resource-secondary-row">
            <div className="pl-0.5 resource-value">{expandedValue}</div>
            <div className="pr-1 resource-label">{expandedLabel}</div>
          </div>
        )}
        {percentage >= 0 && <UsageBar percent={percentage} additionalClassNames="resource-usage" />}
        {children}
      </div>
    </div>
  );
}
