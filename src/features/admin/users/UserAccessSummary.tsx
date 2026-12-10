"use client";

import { StatusBadge } from "@/components/common/StatusBadge";
import { formatDate } from "@/lib/utils";
import type { AdminUserDetails } from "@/types/domain.types";

/** Read-only: the property groups a user belongs to and what each plan unlocks. */
export function UserAccessSummary({ details }: { details: AdminUserDetails }) {
  if (details.userType === "SYSTEM_ADMIN") {
    return (
      <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
        Platform administrator. Has access to the admin portal and is not tied
        to any property group or subscription plan.
      </p>
    );
  }
  if (details.propertyGroups.length === 0) {
    return (
      <p className="text-sm text-slate-500">
        Not a member of any property group.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {details.propertyGroups.map((g) => {
        const byModule = new Map<string, string[]>();
        for (const p of g.permissions) {
          byModule.set(p.moduleCode, [
            ...(byModule.get(p.moduleCode) ?? []),
            p.action,
          ]);
        }
        return (
          <div
            key={g.id}
            className="rounded-lg border border-slate-200 bg-white p-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {g.groupName}
                </p>
                <p className="text-xs text-slate-500">{g.pgCode}</p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <StatusBadge
                  status={g.status === "ACTIVE" ? "ACTIVE" : "SUSPENDED"}
                />
                {g.isOwner && <StatusBadge status="LANDLORD" label="Owner" />}
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  Org role
                </dt>
                <dd className="text-slate-800">{g.orgRole?.name ?? "—"}</dd>
              </div>
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-500">
                  Plan
                </dt>
                <dd className="text-slate-800">
                  {g.plan
                    ? `${g.plan.name} (${g.plan.status.toLowerCase()})`
                    : "No subscription"}
                </dd>
              </div>
              {g.plan?.currentPeriodEnd && (
                <div>
                  <dt className="text-xs uppercase tracking-wide text-slate-500">
                    Plan period ends
                  </dt>
                  <dd className="text-slate-800">
                    {formatDate(g.plan.currentPeriodEnd)}
                  </dd>
                </div>
              )}
            </dl>

            {g.menus.length > 0 && (
              <div className="mt-3">
                <p className="text-xs uppercase tracking-wide text-slate-500">
                  Menu access
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {g.menus.map((m) => (
                    <span
                      key={m.code}
                      className="rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs text-slate-700"
                    >
                      {m.label}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {byModule.size > 0 && (
              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Permissions ({g.permissions.length})
                </summary>
                <div className="mt-2 space-y-1.5">
                  {[...byModule].map(([module, actions]) => (
                    <div key={module} className="text-xs">
                      <span className="font-semibold text-slate-700">
                        {module}
                      </span>
                      <span className="ml-2 text-slate-600">
                        {actions.join(", ")}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            )}
          </div>
        );
      })}
      <p className="text-xs text-slate-500">
        Permissions come from each property group&apos;s subscription plan.
      </p>
    </div>
  );
}
