"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { FormEvent, useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/common/StatusBadge";
import { SlideOverAction } from "@/components/common/SlideOver";
import { formatPeso } from "@/lib/utils";
import { useUpdateUnit } from "@/features/landlord/hooks/useUnits";
import { useMyOrgRole } from "@/features/landlord/hooks/useMembers";
import { UnitAddonsCard } from "@/features/landlord/utilities/UnitAddonsCard";
import type { Unit, UnitType } from "@/types/domain.types";

/**
 * The axios interceptor in lib/api/client.ts already normalizes a rejected
 * request to {message, statusCode} before it reaches here — running it
 * through normalizeApiError a second time (as getApiError does) doesn't
 * match either of that function's recognized shapes and falls through to a
 * generic message, hiding the backend's actual (and often specific, e.g.
 * "unit has a pending-move-in lease") reason. Read `.message` directly, the
 * same way the sibling unit/property forms already do.
 */
function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Unable to update unit. Please try again.";
}

const UNIT_TYPE_OPTIONS: Array<{ value: UnitType; label: string }> = [
  { value: "STUDIO", label: "Studio" },
  { value: "BEDROOM", label: "Bedroom" },
  { value: "ENTIRE_UNIT", label: "Entire Unit" },
  { value: "SHARED_ROOM", label: "Shared Room" },
  { value: "DORM", label: "Dorm" },
  { value: "OTHER", label: "Other" },
];

/**
 * The only status values a person can set by hand — every other value
 * (AVAILABLE included, once a lease is live) is derived from leases/slots on
 * the backend, which overwrites anything else this form sends. "" means
 * "leave status alone".
 */
const STATUS_OVERRIDE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "", label: "No change" },
  { value: "MAINTENANCE", label: "Mark under maintenance" },
  { value: "NOT_AVAILABLE", label: "Mark not available" },
  { value: "AVAILABLE", label: "Clear override (resume automatic status)" },
];

interface UnitDetailsPanelProps {
  pgId: string;
  unit: Unit;
}

/**
 * Read view + (for ADMIN/OWNER org members only) an edit mode for a unit's
 * editable fields, its manual status override and its monthly add-ons. Shared
 * by the unit detail page and the property page's unit slide-over so both stay
 * in sync.
 */
export function UnitDetailsPanel({ pgId, unit }: UnitDetailsPanelProps) {
  const role = useMyOrgRole(pgId);
  const canEdit = role === "ADMIN" || role === "OWNER";
  const updateUnit = useUpdateUnit(pgId, unit.id);

  const [isEditing, setIsEditing] = useState(false);
  const [unitType, setUnitType] = useState<UnitType>(unit.unitType);
  const [unitName, setUnitName] = useState(unit.unitName);
  const [monthlyRent, setMonthlyRent] = useState(String(unit.monthlyRent));
  const [floorNumber, setFloorNumber] = useState(
    unit.floorNumber != null ? String(unit.floorNumber) : "",
  );
  const [maxOccupants, setMaxOccupants] = useState(
    unit.maxOccupants != null ? String(unit.maxOccupants) : "",
  );
  const [statusAction, setStatusAction] = useState("");

  function startEditing() {
    setUnitType(unit.unitType);
    setUnitName(unit.unitName);
    setMonthlyRent(String(unit.monthlyRent));
    setFloorNumber(unit.floorNumber != null ? String(unit.floorNumber) : "");
    setMaxOccupants(unit.maxOccupants != null ? String(unit.maxOccupants) : "");
    setStatusAction("");
    setIsEditing(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const monthlyRentValue = Number(monthlyRent);
    if (!Number.isFinite(monthlyRentValue) || monthlyRentValue < 0) {
      toast.error("Monthly rent must be a valid non-negative amount.");
      return;
    }

    try {
      await updateUnit.mutateAsync({
        unitType,
        unitName,
        monthlyRent: monthlyRentValue,
        floorNumber: floorNumber ? Number(floorNumber) : undefined,
        maxOccupants: maxOccupants ? Number(maxOccupants) : undefined,
        ...(statusAction ? { status: statusAction as Unit["status"] } : {}),
      });
      toast.success("Unit updated");
      setIsEditing(false);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  // Keyed by mode so a half-filled add-on form is dropped on leaving edit mode.
  const addons = (
    <UnitAddonsCard
      key={isEditing ? "edit" : "view"}
      pgId={pgId}
      unitId={unit.id}
      editable={isEditing}
    />
  );

  if (isEditing) {
    return (
      <div className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Edit Unit</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-5" onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-slate-700"
                    htmlFor="unit-edit-type"
                  >
                    Unit Type
                  </label>
                  <OptionSelect
                    id="unit-edit-type"
                    value={unitType}
                    onChange={(event) =>
                      setUnitType(event.target.value as UnitType)
                    }
                    className="w-full"
                    required
                  >
                    {UNIT_TYPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </OptionSelect>
                </div>

                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-slate-700"
                    htmlFor="unit-edit-name"
                  >
                    Unit Name / Number
                  </label>
                  <Input
                    id="unit-edit-name"
                    value={unitName}
                    onChange={(event) => setUnitName(event.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-slate-700"
                    htmlFor="unit-edit-rent"
                  >
                    Monthly Rent
                  </label>
                  <Input
                    id="unit-edit-rent"
                    type="number"
                    min={0}
                    step="0.01"
                    value={monthlyRent}
                    onChange={(event) => setMonthlyRent(event.target.value)}
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-slate-700"
                    htmlFor="unit-edit-floor"
                  >
                    Floor Number (Optional)
                  </label>
                  <Input
                    id="unit-edit-floor"
                    type="number"
                    value={floorNumber}
                    onChange={(event) => setFloorNumber(event.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-slate-700"
                    htmlFor="unit-edit-max-occupants"
                  >
                    Maximum Occupants (Optional)
                  </label>
                  <Input
                    id="unit-edit-max-occupants"
                    type="number"
                    min={1}
                    value={maxOccupants}
                    onChange={(event) => setMaxOccupants(event.target.value)}
                  />
                </div>

                <div className="space-y-2">
                  <label
                    className="text-sm font-medium text-slate-700"
                    htmlFor="unit-edit-status"
                  >
                    Status override
                  </label>
                  <OptionSelect
                    id="unit-edit-status"
                    value={statusAction}
                    onChange={(event) => setStatusAction(event.target.value)}
                    className="w-full"
                  >
                    {STATUS_OVERRIDE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </OptionSelect>
                  <p className="text-xs text-slate-500">
                    Current status ({unit.status.replace(/_/g, " ")}) otherwise
                    follows the unit&apos;s leases automatically.
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsEditing(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={updateUnit.isPending}>
                  {updateUnit.isPending ? "Saving..." : "Save Changes"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
        {addons}
      </div>
    );
  }

  // In a slide-over the Edit button sits in its top-right header; on the full
  // unit page there is no header slot, so it stays in the card.
  const editButton = (
    <Button variant="outline" size="sm" onClick={startEditing}>
      Edit
    </Button>
  );

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg">Unit Information</CardTitle>
            <div className="flex items-center gap-2">
              <StatusBadge status={unit.status} />
              {canEdit && (
                <SlideOverAction fallback={editButton}>
                  {editButton}
                </SlideOverAction>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <p className="text-sm text-slate-500">Unit Name / Number</p>
              <p className="mt-1 font-medium text-slate-900">{unit.unitName}</p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Property</p>
              <p className="mt-1 font-medium text-slate-900">
                {unit.property?.propertyName ?? "N/A"}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Unit Type</p>
              <p className="mt-1 font-medium text-slate-900">
                {unit.unitType.replace(/_/g, " ")}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Monthly Rent</p>
              <p className="mt-1 font-medium text-slate-900">
                {formatPeso(unit.monthlyRent)}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Floor Number</p>
              <p className="mt-1 font-medium text-slate-900">
                {unit.floorNumber ?? "N/A"}
              </p>
            </div>
            <div>
              <p className="text-sm text-slate-500">Max Occupants</p>
              <p className="mt-1 font-medium text-slate-900">
                {unit.maxOccupants ?? "N/A"}
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
      {addons}
    </div>
  );
}
