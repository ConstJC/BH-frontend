import { EmptyState } from "@/components/common/EmptyState";
import { formatCurrency } from "@/lib/utils";
import type { DashboardStats } from "@/types/domain.types";
import { Panel } from "@/components/common/Panel";

export function RevenueByPlan({
  plans,
}: {
  plans: DashboardStats["revenueByPlan"];
}) {
  const max = Math.max(...plans.map((p) => p.mrr), 1);

  return (
    <Panel
      title="Revenue by plan"
      description="Monthly recurring revenue from active subscriptions"
      href="/dashboard/subscription-plans"
      linkLabel="Plans"
    >
      {plans.length === 0 ? (
        <EmptyState title="No active subscriptions yet" />
      ) : (
        <ul className="space-y-4">
          {plans.map((p) => (
            <li key={p.plan}>
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-slate-900">{p.plan}</span>
                <span className="text-slate-500">
                  {p.subscribers} subscriber{p.subscribers === 1 ? "" : "s"} ·{" "}
                  <span className="font-semibold tabular-nums text-slate-900">
                    {formatCurrency(p.mrr)}
                  </span>
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-primary-600"
                  style={{ width: `${(p.mrr / max) * 100}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
