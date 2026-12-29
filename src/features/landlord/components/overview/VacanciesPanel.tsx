"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { BedDouble, DoorOpen, PartyPopper, Plus } from "lucide-react";
import { Panel } from "@/components/common/Panel";
import { useUnits } from "@/features/landlord/hooks/useUnits";
import {
  createLeaseHref,
  listVacancies,
  vacantForLabel,
} from "@/features/landlord/vacancy/vacancy";
import { cn, formatPeso } from "@/lib/utils";

const PREVIEW = 6;

/**
 * "What can I rent out today?" in one glance: every empty room or free bed,
 * what it would earn, how long it has been empty, and a one-tap Create lease.
 */
export function VacanciesPanel({ pgId }: { pgId: string }) {
  const { data: units, isLoading, isError } = useUnits(pgId);
  const [showAll, setShowAll] = useState(false);

  const items = useMemo(() => listVacancies(units ?? []), [units]);
  const monthly = items.reduce((sum, item) => sum + item.rent, 0);
  const shown = showAll ? items : items.slice(0, PREVIEW);

  if (isError) return null;

  return (
    <Panel
      title="Vacant now"
      description={
        items.length > 0
          ? `${items.length} ${items.length === 1 ? "space" : "spaces"} ready to rent · ${formatPeso(monthly)} a month not earning`
          : "Rooms and beds you can rent out today"
      }
      href={`/${pgId}/properties`}
      linkLabel="All properties"
    >
      {isLoading ? (
        <div className="space-y-2" aria-busy>
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-lg bg-slate-100"
            />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="flex items-center gap-2 rounded-lg bg-success-50 px-4 py-6 text-sm text-success-700">
          <PartyPopper className="size-5 shrink-0" aria-hidden />
          Fully let. Every room and bed has a tenant or is on hold.
        </div>
      ) : (
        <>
          <ul className="grid grid-cols-1 gap-2 md:grid-cols-2">
            {shown.map((item) => {
              const isBed = item.slotId !== null;
              const Icon = isBed ? BedDouble : DoorOpen;
              return (
                <li
                  key={item.key}
                  className="flex items-center gap-3 rounded-lg border border-warning-200 bg-warning-50 px-3 py-2.5"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-warning-100 text-warning-700">
                    <Icon className="size-4.5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {item.propertyName
                        ? `${item.propertyName} · ${item.unitName}`
                        : item.unitName}
                      {isBed && item.slotLabel ? ` · ${item.slotLabel}` : ""}
                    </span>
                    <span className="block truncate text-xs text-slate-600">
                      {formatPeso(item.rent)}/month
                      {isBed && item.freeBeds !== null
                        ? ` · ${item.freeBeds} of ${item.totalBeds} beds free`
                        : ""}
                      {" · "}
                      <span
                        className={cn(
                          item.daysVacant !== null &&
                            item.daysVacant >= 30 &&
                            "font-semibold text-warning-700",
                        )}
                      >
                        {vacantForLabel(item.daysVacant)}
                      </span>
                    </span>
                  </span>
                  <Link
                    href={createLeaseHref(pgId, item)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-primary-800"
                  >
                    <Plus className="size-3.5" aria-hidden />
                    Lease
                  </Link>
                </li>
              );
            })}
          </ul>
          {items.length > PREVIEW && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 text-sm font-medium text-primary-700 hover:underline"
            >
              {showAll ? "Show fewer" : `Show all ${items.length}`}
            </button>
          )}
        </>
      )}
    </Panel>
  );
}
