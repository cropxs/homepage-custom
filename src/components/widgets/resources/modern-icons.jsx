import classNames from "classnames";

const ACCENT_MAP = {
  cpu: {
    ring: "#0ea5e9",
    icon: "text-sky-600 dark:text-sky-400",
  },
  memory: {
    ring: "#8b5cf6",
    icon: "text-violet-600 dark:text-violet-400",
  },
  disk: {
    ring: "#10b981",
    icon: "text-emerald-600 dark:text-emerald-400",
  },
};

function getRingStrokeColor(resourceType, percent) {
  if (percent >= 90) return "#f43f5e";
  if (percent >= 75) return "#f59e0b";
  return ACCENT_MAP[resourceType]?.ring || "#0ea5e9";
}

export function ModernResourceIcon({ type, className = "w-5 h-5" }) {
  switch (type) {
    case "cpu":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" fillOpacity="0.12" />
          <rect x="9.5" y="9.5" width="5" height="5" rx="1" fill="currentColor" fillOpacity="0.28" />
          <line x1="9.5" y1="2.5" x2="9.5" y2="6" />
          <line x1="14.5" y1="2.5" x2="14.5" y2="6" />
          <line x1="9.5" y1="18" x2="9.5" y2="21.5" />
          <line x1="14.5" y1="18" x2="14.5" y2="21.5" />
          <line x1="2.5" y1="9.5" x2="6" y2="9.5" />
          <line x1="2.5" y1="14.5" x2="6" y2="14.5" />
          <line x1="18" y1="9.5" x2="21.5" y2="9.5" />
          <line x1="18" y1="14.5" x2="21.5" y2="14.5" />
        </svg>
      );
    case "memory":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <rect x="3" y="6" width="18" height="10" rx="2" fill="currentColor" fillOpacity="0.12" />
          <rect x="6" y="9" width="2.5" height="4" rx="0.6" fill="currentColor" fillOpacity="0.35" />
          <rect x="10.75" y="9" width="2.5" height="4" rx="0.6" fill="currentColor" fillOpacity="0.35" />
          <rect x="15.5" y="9" width="2.5" height="4" rx="0.6" fill="currentColor" fillOpacity="0.35" />
          <line x1="6.5" y1="16" x2="6.5" y2="19" />
          <line x1="10" y1="16" x2="10" y2="19" />
          <line x1="14" y1="16" x2="14" y2="19" />
          <line x1="17.5" y1="16" x2="17.5" y2="19" />
        </svg>
      );
    case "disk":
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinecap="round"
          strokeLinejoin="round"
          className={className}
          aria-hidden="true"
        >
          <rect x="3.5" y="5" width="17" height="14" rx="3" fill="currentColor" fillOpacity="0.12" />
          <line x1="3.5" y1="14.5" x2="20.5" y2="14.5" />
          <line x1="7" y1="9.75" x2="13.5" y2="9.75" />
          <circle cx="16.5" cy="17" r="0.9" fill="currentColor" stroke="none" />
          <circle cx="13.5" cy="17" r="0.9" fill="currentColor" fillOpacity="0.5" stroke="none" />
        </svg>
      );
    default:
      return null;
  }
}

export function ResourceRingGauge({ type, percent = 0, fallbackIcon: FallbackIcon }) {
  const normalized = Number.isFinite(Number(percent)) ? Math.min(100, Math.max(0, Number(percent))) : 0;
  const radius = 15.5;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - normalized / 100);
  const strokeColor = getRingStrokeColor(type, normalized);

  return (
    <div className="resource-ring-wrap relative flex items-center justify-center w-9 h-9 shrink-0">
      <svg viewBox="0 0 38 38" className="w-9 h-9 -rotate-90" aria-hidden="true">
        <circle
          cx="19"
          cy="19"
          r={radius}
          fill="none"
          stroke="currentColor"
          strokeOpacity="0.14"
          strokeWidth="2.8"
          className="text-theme-800 dark:text-white"
        />
        <circle
          cx="19"
          cy="19"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: "stroke-dashoffset 0.7s ease, stroke 0.35s ease" }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        {type ? (
          <ModernResourceIcon
            type={type}
            className={classNames("w-4 h-4 resource-modern-icon", ACCENT_MAP[type]?.icon)}
          />
        ) : (
          FallbackIcon && <FallbackIcon className="w-4 h-4 resource-icon" />
        )}
      </div>
    </div>
  );
}
