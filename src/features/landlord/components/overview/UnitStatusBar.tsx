import { EmptyState } from "@/components/common/EmptyState";
import { Panel } from "@/components/common/Panel";
import { SegmentedBar } from "@/components/common/SegmentedBar";

// Vacant is amber on purpose: an empty unit is rent not being earned.
const STATUSES = [
  { key: "OCCUPIED", label: "Occupied", color: "#16734c" },
  { key: "PARTIALLY_OCCUPIED", label: "Partly occupied", color: "#5fb0a8" },
  { key: "RESERVED", label: "Reserved", color: "#4a93a9" },
  { key: "AVAILABLE", label: "Vacant", color: "#d99a24" },
  { key: "MAINTENANCE", label: "Maintenance", color: "#8a5d0a" },
  { key: "NOT_AVAILABLE", label: "Not available", color: "#c4d2d2" },
] as const;

export function UnitStatusBar({
  counts,
  totalProperties,
  pgId,
}: {
  counts: Record<string, number>;
  totalProperties: number;
  pgId: string;
}) {
  const segments = STATUSES.map((s) => ({ ...s, count: counts[s.key] ?? 0 }));
  const total = segments.reduce((sum, s) => sum + s.count, 0);

  return (
    <Panel
      title="Unit status"
      description={`${total} unit${total === 1 ? "" : "s"} across ${totalProperties} propert${totalProperties === 1 ? "y" : "ies"}`}
      href={`/${pgId}/properties`}
      linkLabel="Properties"
    >
      {total === 0 ? (
        <EmptyState
          title="No units yet"
          description="Add a property and its units to see occupancy here."
        />
      ) : (
        <SegmentedBar segments={segments} />
      )}
    </Panel>
  );
}
