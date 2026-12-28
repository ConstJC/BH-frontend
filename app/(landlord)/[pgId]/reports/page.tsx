"use client";

import { useState } from "react";
import { Download } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { PaidFeatureGate } from "@/components/common/PaidFeatureGate";
import { Panel } from "@/components/common/Panel";
import { KpiCard } from "@/components/common/KpiCard";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { Button } from "@/components/ui/button";
import { usePropertyGroup } from "@/hooks/usePropertyGroup";
import { useMyOrgRole } from "@/features/landlord/hooks/useMembers";
import { usePlanAccess } from "@/features/landlord/hooks/usePlanAccess";
import {
  useDownloadReport,
  useReports,
} from "@/features/landlord/hooks/useReports";
import type { ReportKind } from "@/lib/api/landlord.api";
import { formatCurrency } from "@/lib/utils";

const RANGES = [3, 6, 12, 24];

function monthLabel(key: string) {
  const [year, month] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-PH", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
}

function ExportButton({
  report,
  canExport,
  busy,
  onExport,
}: {
  report: ReportKind;
  canExport: boolean;
  busy: boolean;
  onExport: (report: ReportKind) => void;
}) {
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={!canExport || busy}
      title={canExport ? undefined : "Exporting is not on your plan."}
      onClick={() => onExport(report)}
    >
      <Download className="mr-2 h-4 w-4" />
      Export CSV
    </Button>
  );
}

const th = "px-3 py-2 text-left text-xs font-semibold uppercase text-slate-500";
const td = "px-3 py-2 text-sm text-slate-700";

function ReportsContent({ pgId }: { pgId: string }) {
  const [months, setMonths] = useState(6);
  const { data, isLoading, isError } = useReports(pgId, months);
  const access = usePlanAccess(pgId);
  const download = useDownloadReport(pgId, months);
  const canExport = access.has("REPORT_EXPORT");

  if (isLoading) return <TableSkeleton rows={6} />;
  if (isError || !data) {
    return (
      <EmptyState
        title="Reports could not be loaded"
        description="Please refresh the page. If it keeps happening, contact support."
      />
    );
  }

  const money = (value: number) => formatCurrency(value, data.currencyCode);
  const peak = Math.max(...data.income.months.map((m) => m.collected), 1);
  const overdue = data.receivables.buckets
    .filter((b) => b.key !== "NOT_DUE")
    .reduce((sum, b) => sum + b.amount, 0);

  return (
    <div className="mt-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-slate-600">
          Income for the last
          <select
            className="h-9 rounded-md border border-slate-200 bg-white px-2 text-sm"
            value={months}
            onChange={(event) => setMonths(Number(event.target.value))}
          >
            {RANGES.map((range) => (
              <option key={range} value={range}>
                {range} months
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-slate-500">
          Months follow your organization&apos;s timezone ({data.timezone}).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Net income"
          value={money(data.income.totals.net)}
          hint={`Collected less refunds, last ${months} months`}
          tone="success"
        />
        <KpiCard
          label="Collected"
          value={money(data.income.totals.collected)}
          hint={`${money(data.income.totals.refunded)} refunded`}
        />
        <KpiCard
          label="Occupancy"
          value={`${data.occupancy.totals.rate}%`}
          hint={`${data.occupancy.totals.occupied} of ${
            data.occupancy.totals.occupied + data.occupancy.totals.vacant
          } rentable spaces`}
        />
        <KpiCard
          label="Still owed"
          value={money(data.receivables.total)}
          hint={`${money(overdue)} is past due`}
          tone={overdue > 0 ? "danger" : "default"}
        />
      </div>

      <Panel
        title="Income by month"
        description="Money received, minus money paid back, by the month it happened."
      >
        <div className="mb-4 flex justify-end">
          <ExportButton
            report="income"
            canExport={canExport}
            busy={download.isPending}
            onExport={download.mutate}
          />
        </div>
        <ul className="space-y-2">
          {data.income.months.map((month) => (
            <li
              key={month.month}
              className="grid grid-cols-[4rem_1fr_auto] items-center gap-3 text-sm"
            >
              <span className="text-slate-500">{monthLabel(month.month)}</span>
              <div
                className="h-5 rounded bg-slate-100"
                role="img"
                aria-label={`${monthLabel(month.month)}: ${money(month.net)} net`}
              >
                <div
                  className="h-5 rounded bg-primary-600"
                  style={{
                    width: `${Math.max((month.collected / peak) * 100, month.collected > 0 ? 2 : 0)}%`,
                  }}
                />
              </div>
              <span className="w-40 text-right font-medium tabular-nums text-slate-900">
                {money(month.net)}
              </span>
            </li>
          ))}
        </ul>
        {data.income.byProperty.length > 0 && (
          <div className="mt-6 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Property</th>
                  <th className={`${th} text-right`}>Collected</th>
                  <th className={`${th} text-right`}>Refunded</th>
                  <th className={`${th} text-right`}>Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.income.byProperty.map((row) => (
                  <tr key={row.propertyId}>
                    <td className={td}>{row.propertyName}</td>
                    <td className={`${td} text-right tabular-nums`}>
                      {money(row.collected)}
                    </td>
                    <td className={`${td} text-right tabular-nums`}>
                      {money(row.refunded)}
                    </td>
                    <td
                      className={`${td} text-right font-medium tabular-nums text-slate-900`}
                    >
                      {money(row.net)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Occupancy"
        description="A space is a whole unit or one bed. Rooms under maintenance or switched off are not counted against the rate."
      >
        <div className="mb-4 flex justify-end">
          <ExportButton
            report="occupancy"
            canExport={canExport}
            busy={download.isPending}
            onExport={download.mutate}
          />
        </div>
        {data.occupancy.properties.length === 0 ? (
          <EmptyState
            title="No properties yet"
            description="Occupancy appears once you add a property."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Property</th>
                  <th className={`${th} text-right`}>Spaces</th>
                  <th className={`${th} text-right`}>Occupied</th>
                  <th className={`${th} text-right`}>Vacant</th>
                  <th className={`${th} text-right`}>Unavailable</th>
                  <th className={th}>Occupancy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.occupancy.properties.map((row) => (
                  <tr key={row.propertyId}>
                    <td className={td}>{row.propertyName}</td>
                    <td className={`${td} text-right tabular-nums`}>
                      {row.spaces}
                    </td>
                    <td className={`${td} text-right tabular-nums`}>
                      {row.occupied}
                    </td>
                    <td className={`${td} text-right tabular-nums`}>
                      {row.vacant}
                    </td>
                    <td className={`${td} text-right tabular-nums`}>
                      {row.unavailable}
                    </td>
                    <td className={td}>
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-24 rounded bg-slate-100">
                          <div
                            className="h-2 rounded bg-primary-600"
                            style={{ width: `${row.rate}%` }}
                          />
                        </div>
                        <span className="tabular-nums">{row.rate}%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      <Panel
        title="Unpaid invoices"
        description="What tenants still owe, by how late it is. Oldest first."
      >
        <div className="mb-4 flex justify-end">
          <ExportButton
            report="receivables"
            canExport={canExport}
            busy={download.isPending}
            onExport={download.mutate}
          />
        </div>
        <div className="grid gap-3 sm:grid-cols-5">
          {data.receivables.buckets.map((bucket) => (
            <div
              key={bucket.key}
              className="rounded-lg border border-slate-200 p-3"
            >
              <p className="text-xs text-slate-500">{bucket.label}</p>
              <p className="mt-1 text-base font-semibold tabular-nums text-slate-900">
                {money(bucket.amount)}
              </p>
              <p className="text-xs text-slate-500">
                {bucket.count} invoice{bucket.count === 1 ? "" : "s"}
              </p>
            </div>
          ))}
        </div>
        {data.receivables.invoices.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            Nothing is owed right now.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr>
                  <th className={th}>Invoice</th>
                  <th className={th}>Tenant</th>
                  <th className={th}>Unit</th>
                  <th className={th}>Due</th>
                  <th className={`${th} text-right`}>Days late</th>
                  <th className={`${th} text-right`}>Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.receivables.invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td className={td}>{invoice.invoiceNumber ?? "Draft"}</td>
                    <td className={td}>{invoice.tenantName}</td>
                    <td className={td}>
                      {invoice.propertyName} · {invoice.unitName}
                    </td>
                    <td className={td}>{invoice.dueDate ?? "—"}</td>
                    <td className={`${td} text-right tabular-nums`}>
                      {invoice.daysLate || "—"}
                    </td>
                    <td
                      className={`${td} text-right font-medium tabular-nums text-slate-900`}
                    >
                      {money(invoice.balance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {data.receivables.count > data.receivables.invoices.length && (
              <p className="mt-2 text-xs text-slate-500">
                Showing the {data.receivables.invoices.length} oldest of{" "}
                {data.receivables.count}. The export has the same list.
              </p>
            )}
          </div>
        )}
      </Panel>
    </div>
  );
}

export default function ReportsPage() {
  const { pgId } = usePropertyGroup();
  const role = useMyOrgRole(pgId);

  return (
    <>
      <PageHeader
        title="Reports"
        description="Income, occupancy and unpaid invoices across your properties"
      />
      {role === "STAFF" ? (
        <div className="mt-6">
          <EmptyState
            title="Reports are for owners and administrators"
            description="Ask an owner if you need a copy of a report."
          />
        </div>
      ) : (
        <div className="mt-6">
          <PaidFeatureGate
            pgId={pgId}
            permission="REPORT_VIEW"
            feature="Reports"
            availableFrom="the Business plan and above"
          >
            <ReportsContent pgId={pgId} />
          </PaidFeatureGate>
        </div>
      )}
    </>
  );
}
