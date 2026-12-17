"use client";

import { useState } from "react";
import Link from "next/link";
import { format, formatDistanceToNowStrict } from "date-fns";
import { Panel } from "@/components/common/Panel";
import { cn, toDateOrNull } from "@/lib/utils";
import type { Lease } from "@/types/domain.types";

const WINDOW_DAYS = 30;

export function UpcomingLeaseEvents({
  leases,
  pgId,
}: {
  leases: Lease[];
  pgId: string;
}) {
  // Read the clock once per mount; render stays pure.
  const [now] = useState(() => Date.now());
  const limit = now + WINDOW_DAYS * 86_400_000;

  const events = leases
    .flatMap((lease) => {
      const move =
        lease.status === "PENDING_MOVE_IN"
          ? { kind: "Move-in", date: toDateOrNull(lease.moveInDate) }
          : lease.status === "ACTIVE"
            ? { kind: "Lease ends", date: toDateOrNull(lease.endDate) }
            : null;
      if (!move?.date) return [];
      const ts = move.date.getTime();
      // Move-ins stay listed a day past due so an overdue one is not hidden.
      return ts >= now - 86_400_000 && ts <= limit
        ? [{ lease, kind: move.kind, date: move.date }]
        : [];
    })
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, 6);

  return (
    <Panel
      title="Coming up"
      description={`Move-ins and lease ends in the next ${WINDOW_DAYS} days`}
      href={`/${pgId}/leases`}
      linkLabel="All leases"
    >
      {events.length === 0 ? (
        <p className="rounded-lg bg-slate-50 px-4 py-6 text-sm text-slate-500">
          No move-ins or lease ends in the next {WINDOW_DAYS} days.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {events.map(({ lease, kind, date }) => (
            <li key={`${lease.id}-${kind}`}>
              <Link
                href={`/${pgId}/leases/${lease.id}`}
                className="flex items-center justify-between gap-3 py-2.5 hover:bg-slate-50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {lease.tenant.firstName} {lease.tenant.lastName}
                  </p>
                  <p className="truncate text-xs text-slate-500">
                    {lease.unit.property.propertyName} · {lease.unit.unitName}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[11px] font-semibold",
                      kind === "Move-in"
                        ? "bg-success-100 text-success-700"
                        : "bg-warning-100 text-warning-700",
                    )}
                  >
                    {kind}
                  </span>
                  <span className="text-xs text-slate-500">
                    {format(date, "MMM d")} ·{" "}
                    {formatDistanceToNowStrict(date, { addSuffix: true })}
                  </span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
