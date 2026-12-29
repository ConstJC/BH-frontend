"use client";

import { Home, Users, Wallet, HandCoins } from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import { KpiCard } from "@/components/common/KpiCard";
import { CardSkeleton } from "@/components/common/LoadingSkeleton";
import { PageHeader } from "@/components/common/PageHeader";
import { CollectionChart } from "@/features/landlord/components/overview/CollectionChart";
import { NeedsAttention } from "@/features/landlord/components/overview/NeedsAttention";
import { PlanUsage } from "@/features/landlord/components/overview/PlanUsage";
import { QuickActions } from "@/features/landlord/components/overview/QuickActions";
import { UnitStatusBar } from "@/features/landlord/components/overview/UnitStatusBar";
import { VacanciesPanel } from "@/features/landlord/components/overview/VacanciesPanel";
import { UpcomingLeaseEvents } from "@/features/landlord/components/overview/UpcomingLeaseEvents";
import { useLeases } from "@/features/landlord/hooks/useLeases";
import {
  useOverviewStats,
  useSubscription,
} from "@/features/landlord/hooks/useOverviewStats";
import { usePropertyGroup } from "@/hooks/usePropertyGroup";
import { formatPeso, toFiniteNumber } from "@/lib/utils";

export default function OverviewPage() {
  const { pgId, group } = usePropertyGroup();
  const stats = useOverviewStats(pgId);
  const { data: leases } = useLeases(pgId);
  // No active subscription is a 404; the usage panel simply stays hidden.
  const { data: subscription } = useSubscription(pgId);

  const groupName =
    (group as { groupName?: string; name?: string } | null)?.groupName ??
    (group as { name?: string } | null)?.name ??
    "Property Group";
  const groupCode =
    (group as { pgCode?: string } | null)?.pgCode ??
    (typeof (group as { pgNumber?: number } | null)?.pgNumber === "number"
      ? `PG-${String((group as { pgNumber?: number }).pgNumber).padStart(3, "0")}`
      : null);

  const header = (
    <PageHeader
      title="Overview"
      description="Occupancy, rent collection, and what needs your attention"
      action={
        <div className="min-w-[260px] rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 sm:text-right">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Organization
          </p>
          <p className="mt-1 text-base font-semibold capitalize text-slate-900">
            {groupName}
          </p>
          <p className="text-xs text-slate-500">
            Property Group ID: {groupCode ?? pgId}
          </p>
        </div>
      }
    />
  );

  if (stats.isLoading) {
    return (
      <>
        {header}
        <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </>
    );
  }

  const s = stats.data;
  if (!s) {
    return (
      <>
        {header}
        <EmptyState
          className="mt-6"
          title="Couldn't load your overview"
          description="Check your connection and try again."
          action={
            <button
              type="button"
              onClick={() => stats.refetch()}
              className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800"
            >
              Try again
            </button>
          }
        />
      </>
    );
  }

  const arrears = toFiniteNumber(s.arrears);

  return (
    <>
      {header}

      <div className="mt-4">
        <QuickActions pgId={pgId} />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <KpiCard
          label="Occupancy"
          icon={Home}
          value={`${toFiniteNumber(s.occupancyRate)}%`}
          hint={`${toFiniteNumber(s.occupiedUnits)} of ${toFiniteNumber(s.totalUnits)} units occupied${toFiniteNumber(s.availableUnits) > 0 ? ` · ${toFiniteNumber(s.availableUnits)} vacant` : ""}`}
          href={`/${pgId}/properties`}
        />
        <KpiCard
          label="Collected this month"
          icon={HandCoins}
          value={formatPeso(s.collectedThisMonth)}
          hint="Confirmed payments"
          tone="success"
          href={`/${pgId}/payments`}
        />
        <KpiCard
          label="Outstanding rent"
          icon={Wallet}
          value={formatPeso(arrears)}
          hint={
            arrears > 0
              ? `${toFiniteNumber(s.overdueInvoices)} overdue · ${toFiniteNumber(s.unpaidInvoices)} unpaid`
              : "Nothing owed"
          }
          tone={arrears > 0 ? "danger" : "success"}
          href={`/${pgId}/payments`}
        />
        <KpiCard
          label="Active tenants"
          icon={Users}
          value={toFiniteNumber(s.activeTenants)}
          hint={`${toFiniteNumber(s.activeLeases)} active lease${toFiniteNumber(s.activeLeases) === 1 ? "" : "s"}`}
          href={`/${pgId}/tenants`}
        />
      </div>

      <div className="mt-6">
        <VacanciesPanel pgId={pgId} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <CollectionChart data={s.collectionTrend ?? []} pgId={pgId} />
        </div>
        <div className="xl:col-span-2">
          <UnitStatusBar
            counts={s.unitStatusCounts ?? {}}
            totalProperties={toFiniteNumber(s.totalProperties)}
            pgId={pgId}
          />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
        <NeedsAttention stats={s} pgId={pgId} />
        <UpcomingLeaseEvents leases={leases ?? []} pgId={pgId} />
      </div>

      {subscription && (
        <div className="mt-6">
          <PlanUsage subscription={subscription} pgId={pgId} />
        </div>
      )}
    </>
  );
}
