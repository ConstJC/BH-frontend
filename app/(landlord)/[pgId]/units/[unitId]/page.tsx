"use client";

import { use } from "react";
import { useRouter } from "next/navigation";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useUnit } from "@/features/landlord/hooks/useUnits";
import { UnitDetailsPanel } from "@/features/properties/UnitDetailsPanel";
import { BedDouble, Home, User } from "lucide-react";
import { formatPeso } from "@/lib/utils";

export default function UnitDetailPage({
  params,
}: {
  params: Promise<{ pgId: string; unitId: string }>;
}) {
  const { pgId, unitId } = use(params);
  const router = useRouter();
  const { data: unit, isLoading } = useUnit(pgId, unitId);

  if (isLoading) {
    return (
      <>
        <PageHeader title="Unit Details" />
        <div className="mt-6 h-48 animate-pulse rounded-lg bg-slate-100" />
      </>
    );
  }

  if (!unit) {
    return (
      <>
        <PageHeader title="Unit Not Found" />
        <Card className="mt-6 max-w-2xl">
          <CardContent className="p-6">
            <p className="text-sm text-slate-600">
              The unit record could not be loaded.
            </p>
            <Button
              className="mt-4"
              onClick={() => router.push(`/${pgId}/properties`)}
            >
              Back to Properties
            </Button>
          </CardContent>
        </Card>
      </>
    );
  }

  // PENDING_MOVE_IN holds the unit as firmly as ACTIVE does — those are the two
  // states the exclusivity indexes are built on. Looking only for ACTIVE showed
  // a committed unit as vacant.
  const liveLeases = (unit.leases ?? []).filter((lease) =>
    ["PENDING_MOVE_IN", "ACTIVE"].includes(lease.status),
  );
  const activeLease = liveLeases[0];
  const isSlotted = unit.occupancyMode === "SLOTTED";
  const slots = unit.slots ?? [];
  const occupiedBeds = slots.filter((slot) => slot.currentLease).length;

  return (
    <>
      <PageHeader
        title={unit.unitName}
        description={unit.property?.propertyName ?? "Unit details"}
        action={
          <Button
            variant="outline"
            onClick={() =>
              router.push(
                unit.property?.id
                  ? `/${pgId}/properties/${unit.property.id}`
                  : `/${pgId}/properties`,
              )
            }
          >
            Back
          </Button>
        }
      />

      <div className="mt-6 space-y-6">
        <UnitDetailsPanel pgId={pgId} unit={unit} />

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Leasing Mode</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="font-medium text-slate-900">
              {isSlotted
                ? `By the bed · ${unit.capacity ?? slots.length} beds`
                : "Whole unit"}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg">Occupancy</CardTitle>
              {isSlotted && (
                <span className="text-sm text-slate-600">
                  {occupiedBeds} of {slots.length || unit.capacity || 0} beds
                  taken
                </span>
              )}
            </div>
          </CardHeader>
          <CardContent>
            {isSlotted ? (
              slots.length === 0 ? (
                <div className="flex items-center text-slate-600">
                  <BedDouble className="mr-2 h-4 w-4 text-slate-400" />
                  This unit is leased by the bed but has no beds defined yet.
                </div>
              ) : (
                <ul className="divide-y divide-slate-100">
                  {slots.map((slot) => (
                    <li
                      key={slot.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                    >
                      <div className="flex items-center gap-2">
                        <BedDouble className="h-4 w-4 text-slate-400" />
                        <span className="font-medium text-slate-900">
                          {slot.slotLabel}
                        </span>
                        <StatusBadge status={slot.status} />
                        {!slot.isListedPublicly && (
                          <span className="text-xs text-slate-500">unlisted</span>
                        )}
                      </div>

                      <div className="flex items-center gap-3">
                        {slot.monthlyRent != null && (
                          <span className="text-sm tabular-nums text-slate-600">
                            {formatPeso(slot.monthlyRent)}
                          </span>
                        )}
                        {slot.currentLease ? (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              router.push(
                                `/${pgId}/leases/${slot.currentLease!.id}`,
                              )
                            }
                          >
                            <User className="mr-2 h-4 w-4 text-slate-400" />
                            {slot.currentLease.tenant.firstName}{" "}
                            {slot.currentLease.tenant.lastName}
                          </Button>
                        ) : (
                          <span className="text-sm text-slate-500">Vacant</span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )
            ) : activeLease ? (
              <div className="space-y-2">
                <div className="flex items-center text-slate-900">
                  <User className="mr-2 h-4 w-4 text-slate-400" />
                  {activeLease.tenant.firstName} {activeLease.tenant.lastName}
                  <StatusBadge status={activeLease.status} className="ml-2" />
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => router.push(`/${pgId}/leases/${activeLease.id}`)}
                >
                  View Lease
                </Button>
              </div>
            ) : (
              <div className="flex items-center text-slate-600">
                <Home className="mr-2 h-4 w-4 text-slate-400" />
                No live lease for this unit.
              </div>
            )}
          </CardContent>
        </Card>

      </div>
    </>
  );
}
