"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { useState } from "react";
import { DataTable } from "@/components/tables/DataTable";
import { DataTablePagination } from "@/components/tables/DataTablePagination";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { useDebounce } from "@/hooks/useDebounce";
import { usePagination } from "@/hooks/usePagination";
import { useAdminSubscriptions } from "@/features/admin/hooks/useAdminSubscriptions";
import { getSubscriptionsColumns } from "./SubscriptionsTableColumns";
import type { AdminSubscription, SubStatus } from "@/types/domain.types";
import { SubscriptionDetailSlideOver } from "./SubscriptionDetailSlideOver";
import { PlanBreakdownChart } from "./PlanBreakdownChart";
import { ExpiryAlertBanner } from "./ExpiryAlertBanner";
import { Button } from "@/components/ui/button";
import { Plus, RefreshCw } from "lucide-react";
import { useCan } from "@/features/admin/hooks/useAdminAccess";
import { ADMIN_PERMISSION } from "@/lib/api/admin-access.api";
import {
  AssignSubscriptionSheet,
  type AssignTarget,
} from "./AssignSubscriptionSheet";

function expiringIn7Days(expiresAt: string | null) {
  if (!expiresAt) return false;
  const exp = new Date(expiresAt).getTime();
  const now = Date.now();
  const in7 = now + 7 * 24 * 60 * 60 * 1000;
  return exp > now && exp <= in7;
}

export function SubscriptionsTable() {
  const [selectedCount, setSelectedCount] = useState(0);
  const [status, setStatus] = useState<SubStatus | "">("");
  const [plan, setPlan] = useState("");
  const debouncedPlan = useDebounce(plan, 300);
  const pagination = usePagination({ page: 1, limit: 20 });

  const query = useAdminSubscriptions({
    page: pagination.page,
    limit: pagination.limit,
    status: status || undefined,
    plan: debouncedPlan || undefined,
    sort: "startedAt",
    order: "desc",
  });

  const rows = query.data?.data ?? [];
  const meta = query.data?.meta ?? {
    total: 0,
    page: pagination.page,
    limit: pagination.limit,
  };

  const expiringCount = rows.filter((s) => expiringIn7Days(s.expiresAt)).length;

  const canAssign = useCan()(ADMIN_PERMISSION.SUBSCRIPTION_ASSIGN);
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignTarget, setAssignTarget] = useState<AssignTarget | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [selected, setSelected] = useState<AdminSubscription | null>(null);

  const columns = getSubscriptionsColumns({
    onViewDetails: (s) => {
      setSelected(s);
      setDetailOpen(true);
    },
  });

  const counts = rows.reduce(
    (acc, s) => {
      acc.total += 1;
      acc.active += s.status === "ACTIVE" ? 1 : 0;
      acc.trial += s.status === "TRIAL" ? 1 : 0;
      acc.expired += s.status === "EXPIRED" ? 1 : 0;
      acc.cancelled += s.status === "CANCELLED" ? 1 : 0;
      return acc;
    },
    { total: 0, active: 0, trial: 0, expired: 0, cancelled: 0 },
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(
          [
            {
              label: "Active",
              value: counts.active,
              filter: "ACTIVE",
              tone: "border-l-success-600",
            },
            {
              label: "Trial",
              value: counts.trial,
              filter: "TRIAL",
              tone: "border-l-accent-500",
            },
            {
              label: "Expired",
              value: counts.expired,
              filter: "EXPIRED",
              tone: "border-l-danger-600",
            },
            {
              label: "Expiring (7d)",
              value: expiringCount,
              filter: null,
              tone: "border-l-warning-600",
            },
          ] as const
        ).map((card) => {
          const selected = card.filter !== null && status === card.filter;
          const body = (
            <>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                {card.label}
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {card.value}
              </p>
            </>
          );
          const cls = `rounded-lg border border-l-4 bg-white p-4 text-left ${card.tone} ${
            selected
              ? "border-primary-500 ring-1 ring-primary-500"
              : "border-slate-200"
          }`;
          return card.filter === null ? (
            <div key={card.label} className={cls}>
              {body}
            </div>
          ) : (
            <button
              key={card.label}
              type="button"
              aria-pressed={selected}
              title={
                selected
                  ? "Clear filter"
                  : `Show ${card.label.toLowerCase()} only`
              }
              className={`${cls} transition-colors hover:bg-slate-50`}
              onClick={() => {
                setStatus(selected ? "" : card.filter);
                pagination.reset();
              }}
            >
              {body}
            </button>
          );
        })}
      </div>

      <ExpiryAlertBanner count={expiringCount} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-[200px_minmax(0,1fr)_auto_auto]">
              <OptionSelect
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value as SubStatus | "");
                  pagination.reset();
                }}
              >
                <option value="">All status</option>
                <option value="ACTIVE">Active</option>
                <option value="TRIAL">Trial</option>
                <option value="EXPIRED">Expired</option>
                <option value="CANCELLED">Cancelled</option>
              </OptionSelect>

              <input
                value={plan}
                onChange={(e) => {
                  setPlan(e.target.value);
                  pagination.reset();
                }}
                placeholder="Filter plan…"
                className="h-10 w-full rounded-md border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
              />

              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  void query.refetch();
                }}
                disabled={query.isFetching}
              >
                <RefreshCw
                  className={`mr-2 h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>

              {canAssign && (
                <Button
                  type="button"
                  onClick={() => {
                    setAssignTarget(null);
                    setAssignOpen(true);
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Add subscription
                </Button>
              )}
            </div>
          </div>

          <div className="mt-4">
            {query.isLoading ? (
              <TableSkeleton rows={6} />
            ) : rows.length === 0 ? (
              <EmptyState
                title="No subscriptions found"
                description="Try adjusting your filters."
              />
            ) : (
              <>
                <DataTable
                  columns={columns}
                  data={rows}
                  onRowSelectionChange={(selected) =>
                    setSelectedCount(selected)
                  }
                />
                <DataTablePagination
                  page={meta.page}
                  limit={meta.limit}
                  total={meta.total}
                  onPageChange={(p) => pagination.setPage(p)}
                  onLimitChange={(nextLimit) => pagination.setLimit(nextLimit)}
                  selectedCount={selectedCount}
                />
              </>
            )}
          </div>
        </div>

        <PlanBreakdownChart subscriptions={rows} />
      </div>

      <SubscriptionDetailSlideOver
        subscription={selected}
        open={detailOpen}
        onClose={() => setDetailOpen(false)}
        onChangePlan={
          canAssign
            ? (s) => {
                setDetailOpen(false);
                setAssignTarget({
                  id: s.propertyGroup.id,
                  groupName: s.propertyGroup.groupName,
                  currentPlanId: s.plan.id,
                  currentPlanName: s.plan.name,
                  currentStatus: s.status,
                  hasLiveSubscription:
                    s.status !== "EXPIRED" && s.status !== "CANCELLED",
                });
                setAssignOpen(true);
              }
            : undefined
        }
      />

      <AssignSubscriptionSheet
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        initialTarget={assignTarget}
      />
    </div>
  );
}
