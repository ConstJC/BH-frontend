"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/common/EmptyState";
import { Panel } from "@/components/common/Panel";
import { formatPeso } from "@/lib/utils";
import type { OverviewStats } from "@/types/domain.types";

const monthLabel = (month: string) =>
  new Intl.DateTimeFormat("en-PH", { month: "short", timeZone: "UTC" }).format(
    new Date(`${month}-01T00:00:00Z`),
  );

const compact = (n: number) =>
  new Intl.NumberFormat("en-PH", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(n);

export function CollectionChart({
  data,
  pgId,
}: {
  data: OverviewStats["collectionTrend"];
  pgId: string;
}) {
  const billed = data.reduce((sum, d) => sum + d.billed, 0);
  const collected = data.reduce((sum, d) => sum + d.collected, 0);
  const rate = billed > 0 ? Math.round((collected / billed) * 100) : null;

  return (
    <Panel
      title="Rent billed vs collected"
      description={
        rate === null
          ? "Last 6 months"
          : `${rate}% of billed rent collected over the last 6 months`
      }
      href={`/${pgId}/payments`}
      linkLabel="Payments"
    >
      {billed === 0 && collected === 0 ? (
        <EmptyState
          title="No billing activity yet"
          description="Billed and collected rent will chart here once invoices are issued."
          className="h-56 justify-center"
        />
      ) : (
        <div className="h-56">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
            >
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
                formatter={(v) => formatPeso(v)}
              />
              <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
              <Bar
                dataKey="billed"
                name="Billed"
                fill="#c4d2d2"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="collected"
                name="Collected"
                fill="#146059"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </Panel>
  );
}
