import { EmptyState } from "@/components/common/EmptyState";
import { Panel } from "@/components/common/Panel";
import { SegmentedBar } from "@/components/common/SegmentedBar";

const STATUSES = [
  { key: "ACTIVE", label: "Active", color: "#16734c" },
  { key: "TRIALING", label: "Trialing", color: "#4a93a9" },
  { key: "GRACE", label: "Grace period", color: "#d99a24" },
  { key: "PAST_DUE", label: "Past due", color: "#ca0321" },
  { key: "SUSPENDED", label: "Suspended", color: "#8a5d0a" },
  { key: "CANCELED", label: "Canceled", color: "#9ba2a2" },
  { key: "EXPIRED", label: "Expired", color: "#c4d2d2" },
] as const;

export function SubscriptionHealth({
  counts,
}: {
  counts: Record<string, number>;
}) {
  const segments = STATUSES.map((s) => ({ ...s, count: counts[s.key] ?? 0 }));
  const total = segments.reduce((sum, s) => sum + s.count, 0);

  return (
    <Panel
      title="Subscription health"
      description={`${total} subscription${total === 1 ? "" : "s"} by status`}
      href="/dashboard/subscriptions"
    >
      {total === 0 ? (
        <EmptyState title="No subscriptions yet" />
      ) : (
        <SegmentedBar segments={segments} />
      )}
    </Panel>
  );
}
