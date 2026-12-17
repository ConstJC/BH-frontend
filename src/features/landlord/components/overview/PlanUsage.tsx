import { Panel } from "@/components/common/Panel";
import { cn } from "@/lib/utils";
import type { PropertyGroupSubscription } from "@/types/domain.types";

export function PlanUsage({
  subscription,
  pgId,
}: {
  subscription: PropertyGroupSubscription;
  pgId: string;
}) {
  const { plan, usage } = subscription;
  // A limit of 0 means unlimited.
  const rows = [
    { label: "Properties", used: usage.properties, limit: plan.propertyLimit },
    { label: "Units", used: usage.units, limit: plan.unitLimit },
    { label: "Tenants", used: usage.tenants, limit: plan.tenantLimit },
  ];

  return (
    <Panel
      title="Plan usage"
      description={`${plan.planName} plan`}
      href={`/${pgId}/subscription`}
      linkLabel="Manage plan"
    >
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
        {rows.map((r) => {
          const pct = r.limit > 0 ? Math.min(100, (r.used / r.limit) * 100) : 0;
          return (
            <div key={r.label}>
              <div className="flex items-baseline justify-between text-sm">
                <span className="font-medium text-slate-900">{r.label}</span>
                <span className="tabular-nums text-slate-500">
                  {r.used} / {r.limit > 0 ? r.limit : "Unlimited"}
                </span>
              </div>
              {r.limit > 0 && (
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      pct >= 100
                        ? "bg-danger-600"
                        : pct >= 80
                          ? "bg-warning-600"
                          : "bg-primary-600",
                    )}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              )}
              {r.limit > 0 && pct >= 80 && (
                <p className="mt-1 text-xs text-warning-700">
                  {pct >= 100 ? "Limit reached" : "Nearing your limit"}
                </p>
              )}
            </div>
          );
        })}
      </div>
    </Panel>
  );
}
