import { cn } from "@/lib/utils";
import type { OccupancySummary } from "./vacancy";

/**
 * A thin bar plus one plain sentence: "1 vacant · 2 occupied". Vacant is amber
 * everywhere in the app (same as the Overview's unit status bar).
 */
export function OccupancyMeter({
  summary,
  className,
}: {
  summary: OccupancySummary | null;
  className?: string;
}) {
  if (!summary) {
    return (
      <div
        className={cn("h-7 animate-pulse rounded bg-slate-100", className)}
      />
    );
  }
  if (summary.total === 0) {
    return (
      <p className={cn("text-xs text-slate-500", className)}>
        No units yet. Add one to start leasing.
      </p>
    );
  }
  const pct = (n: number) => `${(n / summary.total) * 100}%`;
  const parts = [
    summary.vacant > 0 ? `${summary.vacant} vacant` : null,
    summary.occupied > 0 ? `${summary.occupied} occupied` : null,
    summary.other > 0 ? `${summary.other} on hold` : null,
  ].filter(Boolean);

  return (
    <div className={className}>
      <div
        className="flex h-1.5 overflow-hidden rounded-full bg-slate-100"
        role="img"
        aria-label={parts.join(", ")}
      >
        <span
          className="bg-success-600"
          style={{ width: pct(summary.occupied) }}
        />
        <span className="bg-slate-300" style={{ width: pct(summary.other) }} />
        <span
          className="bg-warning-600"
          style={{ width: pct(summary.vacant) }}
        />
      </div>
      <p className="mt-1.5 text-xs">
        {summary.vacant === 0 ? (
          <span className="font-medium text-success-700">Fully let</span>
        ) : (
          <span className="font-semibold text-warning-700">
            {summary.vacant} vacant
          </span>
        )}
        <span className="text-slate-500">
          {parts.filter((p) => !String(p).endsWith("vacant")).length > 0
            ? ` · ${parts.filter((p) => !String(p).endsWith("vacant")).join(" · ")}`
            : ""}
        </span>
      </p>
    </div>
  );
}
