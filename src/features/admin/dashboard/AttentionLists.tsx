import { formatDistanceToNowStrict } from "date-fns";
import { CircleCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AttentionReason, DashboardStats } from "@/types/domain.types";
import { Panel } from "@/components/common/Panel";

const REASONS: Record<AttentionReason, { label: string; cls: string }> = {
  PAST_DUE: { label: "Payment past due", cls: "bg-danger-100 text-danger-700" },
  GRACE: { label: "In grace period", cls: "bg-warning-100 text-warning-700" },
  SUSPENDED: { label: "Suspended", cls: "bg-danger-100 text-danger-700" },
  OVER_LIMIT: {
    label: "Over plan limit",
    cls: "bg-warning-100 text-warning-700",
  },
  CANCELS_AT_PERIOD_END: {
    label: "Won't renew",
    cls: "bg-slate-100 text-slate-600",
  },
};

const when = (iso: string | null) =>
  iso ? formatDistanceToNowStrict(new Date(iso), { addSuffix: true }) : "";

function AllClear({ message }: { message: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-success-50 px-4 py-6 text-sm text-success-700">
      <CircleCheck className="size-5 shrink-0" aria-hidden />
      {message}
    </div>
  );
}

function Rows({
  rows,
  total,
}: {
  rows: {
    key: string;
    name: string;
    sub: string;
    chip?: { label: string; cls: string };
    when: string;
  }[];
  total: number;
}) {
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {rows.map((r) => (
          <li
            key={r.key}
            className="flex items-center justify-between gap-3 py-2.5"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">
                {r.name}
              </p>
              <p className="truncate text-xs text-slate-500">{r.sub}</p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1">
              {r.chip && (
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                    r.chip.cls,
                  )}
                >
                  {r.chip.label}
                </span>
              )}
              {r.when && (
                <span className="text-xs text-slate-500">{r.when}</span>
              )}
            </div>
          </li>
        ))}
      </ul>
      {total > rows.length && (
        <p className="mt-2 text-xs text-slate-500">
          +{total - rows.length} more
        </p>
      )}
    </>
  );
}

export function NeedsAttention({
  data,
}: {
  data: DashboardStats["attention"];
}) {
  return (
    <Panel
      title="Needs attention"
      description="Subscriptions at risk of lapsing"
      href="/dashboard/subscriptions"
      linkLabel="Subscriptions"
    >
      {data.total === 0 ? (
        <AllClear message="All clear. No subscriptions need action." />
      ) : (
        <Rows
          total={data.total}
          rows={data.items.map((i) => ({
            key: `${i.subscriptionId}-${i.reason}`,
            name: i.groupName,
            sub: i.planName,
            chip: REASONS[i.reason],
            when: when(i.date),
          }))}
        />
      )}
    </Panel>
  );
}

export function TrialsEnding({
  data,
}: {
  data: DashboardStats["trialsEnding"];
}) {
  return (
    <Panel
      title="Trials ending soon"
      description="Next 7 days: your best chance to convert"
      href="/dashboard/subscriptions"
      linkLabel="Subscriptions"
    >
      {data.total === 0 ? (
        <AllClear message="No trials are ending in the next 7 days." />
      ) : (
        <Rows
          total={data.total}
          rows={data.items.map((i) => ({
            key: i.subscriptionId,
            name: i.groupName,
            sub: i.planName,
            when: `Ends ${when(i.trialEndsAt)}`,
          }))}
        />
      )}
    </Panel>
  );
}
