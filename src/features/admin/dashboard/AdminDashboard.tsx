"use client";

import {
  Banknote,
  BadgeCheck,
  Building2,
  CalendarClock,
  CreditCard,
  RefreshCw,
  TrendingDown,
} from "lucide-react";
import { EmptyState } from "@/components/common/EmptyState";
import {
  CardSkeleton,
  LoadingSkeleton,
} from "@/components/common/LoadingSkeleton";
import { useAdminDashboard } from "@/features/admin/hooks/useAdminDashboard";
import { formatCurrency } from "@/lib/utils";
import { ActivityFeed } from "./ActivityFeed";
import { NeedsAttention, TrialsEnding } from "./AttentionLists";
import { KpiCard } from "@/components/common/KpiCard";
import { RecentSignupsTable } from "./RecentSignupsTable";
import { RevenueByPlan } from "./RevenueByPlan";
import { RevenueTrendChart } from "./RevenueTrendChart";
import { SubscriptionHealth } from "./SubscriptionHealth";

const SUBS = "/dashboard/subscriptions";

function DashboardSkeleton() {
  const panel = (h: string) => (
    <div className="rounded-xl border border-slate-200 bg-white p-5">
      <LoadingSkeleton className="mb-4 h-5 w-1/3" />
      <LoadingSkeleton className={`${h} w-full`} />
    </div>
  );
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <CardSkeleton key={i} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">{panel("h-56")}</div>
        <div className="xl:col-span-2">{panel("h-56")}</div>
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {panel("h-48")}
        {panel("h-48")}
      </div>
    </div>
  );
}

export function AdminDashboard() {
  const query = useAdminDashboard();

  if (query.isLoading) return <DashboardSkeleton />;

  if (!query.data) {
    return (
      <EmptyState
        title="Couldn't load the dashboard"
        description="Check your connection and try again."
        action={
          <button
            type="button"
            onClick={() => query.refetch()}
            className="rounded-lg bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-800"
          >
            Try again
          </button>
        }
      />
    );
  }

  const { stats, recentLandlords, audit } = query.data;
  const updatedAt = new Intl.DateTimeFormat("en-PH", {
    timeStyle: "short",
  }).format(query.dataUpdatedAt);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-end gap-3 text-xs text-slate-500">
        <span>Updated {updatedAt}</span>
        <button
          type="button"
          onClick={() => query.refetch()}
          disabled={query.isFetching}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw
            className={`size-3.5 ${query.isFetching ? "animate-spin" : ""}`}
            aria-hidden
          />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 2xl:grid-cols-6">
        <KpiCard
          label="Monthly revenue"
          icon={Banknote}
          value={formatCurrency(stats.mrr, "PHP")}
          hint={
            stats.atRiskMrr > 0
              ? `${formatCurrency(stats.atRiskMrr)} at risk`
              : "From active subscriptions"
          }
          tone={stats.atRiskMrr > 0 ? "warning" : "default"}
          href={SUBS}
        />
        <KpiCard
          label="Churn rate"
          icon={TrendingDown}
          value={`${stats.churnRate.toFixed(1)}%`}
          hint="Last 30 days"
          tone={stats.churnRate > 0 ? "warning" : "success"}
          href={SUBS}
        />
        <KpiCard
          label="Property groups"
          icon={Building2}
          value={stats.propertyGroups}
          hint="Total organizations"
          href="/dashboard/property-groups"
        />
        <KpiCard
          label="Active subscriptions"
          icon={BadgeCheck}
          value={stats.activeSubscriptions}
          hint={`${stats.statusCounts.TRIALING ?? 0} on trial`}
          href={SUBS}
        />
        <KpiCard
          label="Upcoming renewals"
          icon={CalendarClock}
          value={stats.upcomingRenewals}
          hint="Next 30 days"
          href={SUBS}
        />
        <KpiCard
          label="Failed payments"
          icon={CreditCard}
          value={stats.failedPayments}
          hint="This month"
          tone={stats.failedPayments > 0 ? "danger" : "success"}
          href={SUBS}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-5">
        <div className="xl:col-span-3">
          <RevenueTrendChart data={stats.revenueTrend} />
        </div>
        <div className="xl:col-span-2">
          <SubscriptionHealth counts={stats.statusCounts} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <NeedsAttention data={stats.attention} />
        <TrialsEnding data={stats.trialsEnding} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <RevenueByPlan plans={stats.revenueByPlan} />
        <RecentSignupsTable users={recentLandlords.data} />
      </div>

      <ActivityFeed entries={audit.data} />
    </div>
  );
}
