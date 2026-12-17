"use client";

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/common/EmptyState";
import { formatCurrency } from "@/lib/utils";
import type { DashboardStats } from "@/types/domain.types";
import { Panel } from "@/components/common/Panel";

const monthLabel = (month: string) =>
  new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );

const compact = (n: number) =>
  new Intl.NumberFormat("en-PH", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);

export function RevenueTrendChart({
  data,
}: {
  data: DashboardStats["revenueTrend"];
}) {
  const total = data.reduce((sum, d) => sum + d.revenue, 0);

  return (
    <Panel
      title="Revenue collected"
      description={
        total > 0
          ? `${formatCurrency(total)} over the last 6 months`
          : "Paid subscription invoices, last 6 months"
      }
      href="/dashboard/subscriptions"
      linkLabel="Subscriptions"
    >
      {total === 0 ? (
        <EmptyState
          title="No paid invoices yet"
          description="Collected revenue will chart here once subscriptions are billed."
          className="h-56 justify-center"
        />
      ) : (
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={data}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
              <defs>
                <linearGradient id="rev-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#146059" stopOpacity={0.25} />
                  <stop offset="100%" stopColor="#146059" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                stroke="#dce5e5"
                strokeDasharray="3 3"
                vertical={false}
              />
              <XAxis
                dataKey="month"
                tickFormatter={monthLabel}
                tickLine={false}
                axisLine={false}
                tick={{ fontSize: 12, fill: "#5a6261" }}
              />
              <YAxis
                tickFormatter={(v: number) => `₱${compact(v)}`}
                tickLine={false}
                axisLine={false}
                width={52}
                tick={{ fontSize: 12, fill: "#5a6261" }}
              />
              <Tooltip
                labelFormatter={(m) => monthLabel(String(m))}
                formatter={(v) => [formatCurrency(v), "Collected"]}
              />
              <Area
                type="monotone"
                dataKey="revenue"
                stroke="#146059"
                strokeWidth={2}
                fill="url(#rev-fill)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}
