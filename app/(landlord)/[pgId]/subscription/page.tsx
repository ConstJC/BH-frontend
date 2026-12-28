"use client";

import { useMemo } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { usePropertyGroup } from "@/hooks/usePropertyGroup";
import { useSubscription } from "@/features/landlord/hooks/useOverviewStats";
import { toFiniteNumber } from "@/lib/utils";
import {
  menuLabel,
  moduleLabel,
  permissionModule,
  permissionText,
} from "@/lib/access-labels";
import { SubscriptionNotice } from "@/features/landlord/subscription/SubscriptionNotice";
import { PlanCards } from "@/features/landlord/subscription/PlanCards";

export default function SubscriptionPage() {
  const { pgId, group } = usePropertyGroup();
  const { data: subscription, isLoading } = useSubscription(pgId);

  const usageRows = useMemo(() => {
    const properties = toFiniteNumber(subscription?.usage.properties);
    // A space is a whole unit or one bed, which is what the plan limits count.
    const spaces = toFiniteNumber(
      subscription?.usage.spaces ?? subscription?.usage.units,
    );
    const largestProperty = toFiniteNumber(
      subscription?.usage.maxSpacesPerProperty,
    );
    const seats = toFiniteNumber(subscription?.usage.seats);
    const tenants = toFiniteNumber(subscription?.usage.tenants);

    const propertyLimit = toFiniteNumber(subscription?.plan.propertyLimit);
    const unitLimit = toFiniteNumber(subscription?.plan.unitLimit);
    const unitLimitPerProperty = toFiniteNumber(
      subscription?.plan.unitLimitPerProperty,
    );
    const tenantLimit = toFiniteNumber(subscription?.plan.tenantLimit);
    const memberLimit = subscription?.plan.memberLimit;

    return [
      {
        label: "Properties",
        usage: properties,
        limit: propertyLimit,
      },
      {
        label: "Spaces (whole organization)",
        usage: spaces,
        limit: unitLimit,
      },
      {
        label: "Spaces (largest property)",
        usage: largestProperty,
        limit: unitLimitPerProperty,
      },
      ...(memberLimit !== undefined
        ? [
            {
              label: "Accounts (including you)",
              usage: seats,
              limit: memberLimit,
            },
          ]
        : []),
      {
        label: "Tenants",
        usage: tenants,
        limit: tenantLimit,
      },
    ];
  }, [subscription]);

  const permissionGroups = useMemo(() => {
    const groups = new Map<string, string[]>();
    for (const code of subscription?.plan.access.permissions ?? []) {
      const moduleCode = permissionModule(code);
      const values = groups.get(moduleCode) ?? [];
      values.push(code);
      groups.set(moduleCode, values);
    }
    return Array.from(groups.entries()).sort(([a], [b]) =>
      moduleLabel(a).localeCompare(moduleLabel(b)),
    );
  }, [subscription?.plan.access.permissions]);

  return (
    <>
      <PageHeader
        title="Subscription"
        description="Your plan, the plans on offer, and what you use"
      />

      <div className="mt-4">
        <SubscriptionNotice pgId={pgId} />
      </div>

      <section id="plans" className="mt-2 scroll-mt-24">
        <h2 className="mb-4 text-lg font-semibold text-slate-900">
          Available plans
        </h2>
        <PlanCards pgId={pgId} />
      </section>

      <h2 className="mb-0 mt-10 text-lg font-semibold text-slate-900">
        Your current plan
      </h2>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Current Plan</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-700">
            <p>
              <strong>Organization:</strong> {group?.name ?? "N/A"}
            </p>
            <p>
              <strong>Status:</strong>{" "}
              {subscription?.status ?? (isLoading ? "Loading..." : "N/A")}
            </p>
            <p>
              <strong>Plan:</strong> {subscription?.plan.planName ?? "N/A"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Limits and Usage</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-700">
            {usageRows.map((row) => {
              const limitLabel = row.limit === 0 ? "Unlimited" : row.limit;
              const usageLabel = row.usage == null ? "N/A" : row.usage;
              return (
                <p key={row.label}>
                  <strong>{row.label}:</strong> {usageLabel} / {limitLabel}
                </p>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Included pages</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-slate-700">
            {(subscription?.plan.access.menus ?? []).length === 0 ? (
              <p>No pages are included in this plan.</p>
            ) : (
              <ul className="list-inside list-disc space-y-1">
                {(subscription?.plan.access.menus ?? []).map((code) => (
                  <li key={code}>{menuLabel(code)}</li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              What your plan lets you do
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-slate-700">
            {permissionGroups.length === 0 ? (
              <p>No actions are included in this plan.</p>
            ) : (
              permissionGroups.map(([moduleCode, codes]) => (
                <div key={moduleCode}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {moduleLabel(moduleCode)}
                  </p>
                  <p className="mt-1 text-sm text-slate-700">
                    {codes
                      .map((code) => permissionText({ code }).label)
                      .join(", ")}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </>
  );
}
