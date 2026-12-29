import Link from "next/link";
import { ChevronRight, CircleCheck } from "lucide-react";
import { Panel } from "@/components/common/Panel";
import { cn, formatPeso } from "@/lib/utils";
import { usePendingDeposits } from "@/features/landlord/hooks/useOverviewStats";
import type { OverviewStats } from "@/types/domain.types";

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

const DOTS = {
  danger: "bg-danger-600",
  warning: "bg-warning-600",
  info: "bg-accent-500",
} as const;

export function NeedsAttention({
  stats,
  pgId,
}: {
  stats: OverviewStats;
  pgId: string;
}) {
  // A lookup failure (e.g. a role without access) just hides the row.
  const { data: pendingDeposits } = usePendingDeposits(pgId);
  const pending = pendingDeposits ?? [];
  const pendingHeld = pending.reduce(
    (sum, lease) => sum + Number(lease.depositBalance),
    0,
  );

  const items = [
    {
      show: stats.overdueInvoices > 0,
      tone: "danger" as const,
      title: `${plural(stats.overdueInvoices, "overdue invoice")}`,
      detail: `${formatPeso(stats.arrears)} outstanding in total`,
      href: `/${pgId}/payments`,
    },
    {
      show: stats.pendingReviewPayments > 0,
      tone: "warning" as const,
      title: `${plural(stats.pendingReviewPayments, "payment")} awaiting confirmation`,
      detail: "Submitted by tenants. Confirm or reject.",
      href: `/${pgId}/payments`,
    },
    {
      show: stats.expiringLeases > 0,
      tone: "warning" as const,
      title: `${plural(stats.expiringLeases, "lease")} ending within 30 days`,
      detail: "Renew or plan the move-out.",
      href: `/${pgId}/leases`,
    },
    {
      show: pending.length > 0,
      tone: "warning" as const,
      title: `${plural(pending.length, "ended lease")} still holding a deposit`,
      detail: `${formatPeso(pendingHeld)} to refund or deduct before closing.`,
      href:
        pending.length === 1
          ? `/${pgId}/leases/${pending[0].id}`
          : `/${pgId}/leases`,
    },
  ].filter((i) => i.show);

  return (
    <Panel title="Needs attention" description="What to act on today">
      {items.length === 0 ? (
        <div className="flex items-center gap-2 rounded-lg bg-success-50 px-4 py-6 text-sm text-success-700">
          <CircleCheck className="size-5 shrink-0" aria-hidden />
          All clear. Nothing needs your attention.
        </div>
      ) : (
        <ul className="space-y-2">
          {items.map((i) => (
            <li key={i.title}>
              <Link
                href={i.href}
                className="group flex items-center gap-3 rounded-lg border border-slate-200 px-3 py-3 transition hover:border-primary-300 hover:bg-slate-50"
              >
                <span
                  aria-hidden
                  className={cn("size-2.5 shrink-0 rounded-full", DOTS[i.tone])}
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">
                    {i.title}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {i.detail}
                  </span>
                </span>
                <ChevronRight
                  aria-hidden
                  className="size-4 shrink-0 text-slate-300 group-hover:text-primary-600"
                />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
