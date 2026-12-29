"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { FormEvent, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/common/PageHeader";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { usePropertyGroup } from "@/hooks/usePropertyGroup";
import {
  useCreateTenant,
  useTenants,
} from "@/features/landlord/hooks/useTenants";
import { useUnits } from "@/features/landlord/hooks/useUnits";
import { useCreateLease } from "@/features/landlord/hooks/useLeases";
import { EmptyState } from "@/components/common/EmptyState";
import { FileText, UserPlus } from "lucide-react";
import { toast } from "sonner";
import type { LeaseType, Tenant } from "@/types/domain.types";
import {
  formatPeso,
  selectAll,
  tidyAmount,
  todayLocalISO,
  toFiniteNumber,
} from "@/lib/utils";
import { SearchSelect } from "@/components/ui/search-select";

const leaseTypeOptions: Array<{ value: LeaseType; label: string }> = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "DAILY", label: "Daily" },
  { value: "FIXED", label: "Fixed" },
];

function getErrorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Unable to process request. Please try again.";
}

export default function NewLeasePage() {
  const { pgId } = usePropertyGroup();
  const router = useRouter();
  // "Lease" buttons on the vacancy lists arrive with the room (and bed) chosen.
  const searchParams = useSearchParams();

  const { data: tenants, isLoading: tenantsLoading } = useTenants(pgId);
  const { data: units, isLoading: unitsLoading } = useUnits(pgId);
  const createTenant = useCreateTenant(pgId);
  const createLease = useCreateLease(pgId);

  const [createdTenants, setCreatedTenants] = useState<Tenant[]>([]);

  /**
   * Units that can take a new lease.
   *
   * A SLOTTED unit is leasable while any bed is free, so it qualifies at
   * PARTIALLY_OCCUPIED too — filtering on AVAILABLE alone hid every dorm that
   * already had one tenant, which is the normal state of a boarding house.
   */
  const availableUnits = useMemo(
    () =>
      (units ?? []).filter((unit) =>
        unit.occupancyMode === "SLOTTED"
          ? ["AVAILABLE", "PARTIALLY_OCCUPIED", "RESERVED"].includes(
              unit.status,
            )
          : unit.status === "AVAILABLE",
      ),
    [units],
  );

  const tenantOptions = useMemo(() => {
    const map = new Map<string, Tenant>();
    for (const tenant of tenants ?? []) {
      map.set(tenant.id, tenant);
    }
    for (const tenant of createdTenants) {
      map.set(tenant.id, tenant);
    }
    return Array.from(map.values());
  }, [tenants, createdTenants]);

  /**
   * Only a blacklisted tenant is barred. v2.1 also excluded anyone with an
   * active lease, which is wrong once a unit can be leased per bed — a tenant
   * may legitimately hold a second slot, and the one-live-lease-per-slot rule
   * is enforced by the database, not by hiding people from this list.
   */
  const eligibleTenants = useMemo(
    () => tenantOptions.filter((tenant) => tenant.status !== "BLACKLISTED"),
    [tenantOptions],
  );

  const [showQuickAddTenant, setShowQuickAddTenant] = useState(false);
  const [newTenantFirstName, setNewTenantFirstName] = useState("");
  const [newTenantLastName, setNewTenantLastName] = useState("");
  const [newTenantPhone, setNewTenantPhone] = useState("");
  const [newTenantEmail, setNewTenantEmail] = useState("");

  const [tenantId, setTenantId] = useState("");
  const [unitId, setUnitId] = useState(searchParams.get("unitId") ?? "");
  const [unitSlotId, setUnitSlotId] = useState(
    searchParams.get("slotId") ?? "",
  );
  const [leaseType, setLeaseType] = useState<LeaseType>("MONTHLY");
  const today = todayLocalISO();
  // startDate is required by the API; endDate is what makes EXPIRED reachable,
  // so a lease created without one would bill forever.
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState("");
  const [moveInDate, setMoveInDate] = useState(today);
  // null = untouched: show the unit's price. "" = the user cleared the box.
  const [rentAmount, setRentAmount] = useState<string | null>(null);
  const [securityDeposit, setSecurityDeposit] = useState<string | null>(null);
  const [billingDay, setBillingDay] = useState("1");
  const [advanceMonths, setAdvanceMonths] = useState("1");
  const [gracePeriodDays, setGracePeriodDays] = useState("3");

  const selectedTenantId = eligibleTenants.some(
    (tenant) => tenant.id === tenantId,
  )
    ? tenantId
    : (eligibleTenants[0]?.id ?? "");
  const selectedUnitId = availableUnits.some((unit) => unit.id === unitId)
    ? unitId
    : (availableUnits[0]?.id ?? "");
  const selectedUnit = availableUnits.find(
    (item) => item.id === selectedUnitId,
  );
  const isSlotted = selectedUnit?.occupancyMode === "SLOTTED";
  // Only beds with no live lease can be leased; the database enforces this too,
  // but offering a taken bed would just produce a 409.
  const freeSlots = useMemo(
    () =>
      (selectedUnit?.slots ?? []).filter(
        (slot) => slot.status === "AVAILABLE" && !slot.currentLease,
      ),
    [selectedUnit],
  );
  const selectedSlotId = freeSlots.some((slot) => slot.id === unitSlotId)
    ? unitSlotId
    : (freeSlots[0]?.id ?? "");
  const selectedSlot = freeSlots.find((slot) => slot.id === selectedSlotId);
  // The bed's own rate wins over the room's: a Dorm A bed at 3,300 in a room
  // priced 3,500 must not open the lease at 3,500.
  const defaultRent = selectedUnit
    ? String(
        toFiniteNumber(selectedSlot?.monthlyRent ?? selectedUnit.monthlyRent),
      )
    : "";
  const resolvedRentAmount = rentAmount ?? defaultRent;
  const resolvedSecurityDeposit = securityDeposit ?? defaultRent;

  function onUnitChange(nextUnitId: string) {
    setUnitId(nextUnitId);
    setUnitSlotId("");
    const unit = availableUnits.find((item) => item.id === nextUnitId);
    if (!unit) return;
    const rent = toFiniteNumber(unit.monthlyRent);
    setRentAmount(String(rent));
    setSecurityDeposit(String(rent));
  }

  /** A bed may price above or below its room, so selecting one re-defaults rent. */
  function onSlotChange(nextSlotId: string) {
    setUnitSlotId(nextSlotId);
    const slot = freeSlots.find((item) => item.id === nextSlotId);
    const rent = toFiniteNumber(
      slot?.monthlyRent ?? selectedUnit?.monthlyRent ?? 0,
    );
    setRentAmount(String(rent));
    setSecurityDeposit(String(rent));
  }

  async function handleQuickAddTenant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const firstName = newTenantFirstName.trim();
    const lastName = newTenantLastName.trim();
    const phone = newTenantPhone.trim();
    const email = newTenantEmail.trim();

    if (!firstName || !lastName || !phone || !email) {
      toast.error("First name, last name, phone, and email are required.");
      return;
    }

    try {
      const created = await createTenant.mutateAsync({
        firstName,
        lastName,
        phone,
        email,
      });

      setCreatedTenants((prev) => {
        const map = new Map(prev.map((tenant) => [tenant.id, tenant] as const));
        map.set(created.id, created);
        return Array.from(map.values());
      });
      setTenantId(created.id);
      setShowQuickAddTenant(false);
      setNewTenantFirstName("");
      setNewTenantLastName("");
      setNewTenantPhone("");
      setNewTenantEmail("");
      toast.success(
        "Tenant created. Setup email has been prepared. Continue creating the lease.",
      );
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const rentAmountValue = Number(resolvedRentAmount);
    const securityDepositValue = Number(resolvedSecurityDeposit);
    const billingDayValue = Number(billingDay);
    const advanceMonthsValue = Number(advanceMonths);
    const gracePeriodDaysValue = Number(gracePeriodDays);

    if (!selectedTenantId || !selectedUnitId) {
      toast.error("Tenant and unit are required.");
      return;
    }
    if (
      resolvedRentAmount.trim() === "" ||
      !Number.isFinite(rentAmountValue) ||
      rentAmountValue < 0
    ) {
      toast.error("Rent amount must be a valid non-negative amount.");
      return;
    }
    if (
      resolvedSecurityDeposit.trim() === "" ||
      !Number.isFinite(securityDepositValue) ||
      securityDepositValue < 0
    ) {
      toast.error("Security deposit must be a valid non-negative amount.");
      return;
    }
    // 1–31: a shorter month clamps to its last day, so the 30th and 31st are
    // valid. v2.1 capped this at 28 and banned month-end billing outright.
    if (
      !Number.isInteger(billingDayValue) ||
      billingDayValue < 1 ||
      billingDayValue > 31
    ) {
      toast.error("Billing day must be an integer between 1 and 31.");
      return;
    }
    if (isSlotted && !selectedSlotId) {
      toast.error(
        "This unit is leased by the bed. Pick which bed slot this lease covers.",
      );
      return;
    }
    if (endDate && endDate < startDate) {
      toast.error("The end date cannot fall before the start date.");
      return;
    }
    if (!Number.isInteger(advanceMonthsValue) || advanceMonthsValue < 0) {
      toast.error("Advance months must be a whole number that is 0 or higher.");
      return;
    }
    if (!Number.isInteger(gracePeriodDaysValue) || gracePeriodDaysValue < 0) {
      toast.error("Grace period must be a whole number that is 0 or higher.");
      return;
    }

    try {
      const created = await createLease.mutateAsync({
        tenantId: selectedTenantId,
        unitId: selectedUnitId,
        ...(isSlotted ? { unitSlotId: selectedSlotId } : {}),
        leaseType,
        startDate,
        ...(endDate ? { endDate } : {}),
        moveInDate,
        rentAmount: rentAmountValue,
        securityDeposit: securityDepositValue,
        billingDay: billingDayValue,
        advanceMonths: advanceMonthsValue,
        gracePeriodDays: gracePeriodDaysValue,
      });
      // A new lease is a DRAFT: it reserves nothing and bills nothing until
      // it is committed, which the detail page offers next.
      toast.success(`Lease ${created.leaseNumber ?? ""} created as a draft`);
      router.push(`/${pgId}/leases/${created.id}`);
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (tenantsLoading || unitsLoading) {
    return (
      <>
        <PageHeader
          title="Create Lease"
          description="Link a tenant to an available unit"
        />
        <div className="mt-6 h-48 animate-pulse rounded-lg bg-slate-100" />
      </>
    );
  }

  if (!availableUnits.length) {
    return (
      <>
        <PageHeader
          title="Create Lease"
          description="Link a tenant to an available unit"
          action={
            <Button
              variant="outline"
              onClick={() => router.push(`/${pgId}/leases`)}
            >
              Back to Tenant Leases
            </Button>
          }
        />

        <EmptyState
          icon={<FileText className="h-12 w-12" />}
          title="Lease setup needs more data"
          description="No available units found. Add a new unit or mark one as available."
          action={
            <Button onClick={() => router.push(`/${pgId}/properties`)}>
              Manage Properties
            </Button>
          }
          className="mt-6"
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Create Lease"
        description="Link a tenant to an available unit"
        action={
          <Button
            variant="outline"
            onClick={() => router.push(`/${pgId}/leases`)}
          >
            Back to Tenant Leases
          </Button>
        }
      />

      <Card className="mt-6 max-w-4xl">
        <CardHeader>
          <CardTitle className="text-lg">Tenant Setup</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-sm text-slate-700">
              {eligibleTenants.length
                ? "Need to add another tenant before creating this lease?"
                : "No eligible tenants available yet. Add one below to continue."}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowQuickAddTenant((prev) => !prev)}
            >
              <UserPlus className="mr-2 h-4 w-4" />
              {showQuickAddTenant ? "Close" : "Quick Add Tenant"}
            </Button>
          </div>

          {showQuickAddTenant && (
            <form
              className="space-y-4 rounded-md border border-slate-200 p-4"
              onSubmit={handleQuickAddTenant}
            >
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label
                    htmlFor="newTenantFirstName"
                    className="text-sm font-medium text-slate-700"
                  >
                    First Name
                  </label>
                  <Input
                    id="newTenantFirstName"
                    value={newTenantFirstName}
                    onChange={(event) =>
                      setNewTenantFirstName(event.target.value)
                    }
                    placeholder="Maria"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="newTenantLastName"
                    className="text-sm font-medium text-slate-700"
                  >
                    Last Name
                  </label>
                  <Input
                    id="newTenantLastName"
                    value={newTenantLastName}
                    onChange={(event) =>
                      setNewTenantLastName(event.target.value)
                    }
                    placeholder="Santos"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="newTenantPhone"
                    className="text-sm font-medium text-slate-700"
                  >
                    Phone
                  </label>
                  <Input
                    id="newTenantPhone"
                    value={newTenantPhone}
                    onChange={(event) => setNewTenantPhone(event.target.value)}
                    placeholder="09171234567"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor="newTenantEmail"
                    className="text-sm font-medium text-slate-700"
                  >
                    Email
                  </label>
                  <Input
                    id="newTenantEmail"
                    type="email"
                    value={newTenantEmail}
                    onChange={(event) => setNewTenantEmail(event.target.value)}
                    placeholder="maria@example.com"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={createTenant.isPending}>
                  {createTenant.isPending ? "Saving..." : "Create Tenant"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <Card className="mt-6 max-w-4xl">
        <CardHeader>
          <CardTitle className="text-lg">Lease Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="space-y-5" onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="tenantId"
                  className="text-sm font-medium text-slate-700"
                >
                  Tenant
                </label>
                <SearchSelect
                  id="tenantId"
                  value={selectedTenantId}
                  onChange={setTenantId}
                  options={eligibleTenants.map((tenant) => ({
                    value: tenant.id,
                    label: `${tenant.firstName} ${tenant.lastName}`,
                  }))}
                  placeholder={
                    eligibleTenants.length
                      ? "Type a tenant name"
                      : "No eligible tenants yet"
                  }
                  disabled={!eligibleTenants.length}
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="unitId"
                  className="text-sm font-medium text-slate-700"
                >
                  Available Unit
                </label>
                <SearchSelect
                  id="unitId"
                  value={selectedUnitId}
                  onChange={onUnitChange}
                  options={availableUnits.map((unit) => ({
                    value: unit.id,
                    label: `${
                      unit.property?.propertyName
                        ? `${unit.property.propertyName} - `
                        : ""
                    }${unit.unitName}${
                      unit.occupancyMode === "SLOTTED"
                        ? ` (by the bed · ${unit.capacity ?? 0} beds)`
                        : ""
                    }`,
                  }))}
                  placeholder="Type a unit or property"
                  emptyText="No available units"
                  required
                />
              </div>

              {isSlotted && (
                <div className="space-y-2">
                  <label
                    htmlFor="unitSlotId"
                    className="text-sm font-medium text-slate-700"
                  >
                    Bed Slot
                  </label>
                  {freeSlots.length === 0 ? (
                    <p className="rounded-md border border-warning-200 bg-warning-50 px-3 py-2 text-sm text-slate-700">
                      Every bed in this unit is taken. Free one up, or add
                      another bed from the unit page.
                    </p>
                  ) : (
                    <>
                      <SearchSelect
                        id="unitSlotId"
                        value={selectedSlotId}
                        onChange={onSlotChange}
                        options={freeSlots.map((slot) => ({
                          value: slot.id,
                          label: `${slot.slotLabel}${
                            slot.monthlyRent != null
                              ? ` — ${formatPeso(slot.monthlyRent)}`
                              : ""
                          }`,
                        }))}
                        placeholder="Type a bed"
                        required
                      />
                      <p className="text-xs text-slate-500">
                        This unit is leased by the bed, so the lease covers one
                        slot rather than the whole room.
                      </p>
                    </>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <label
                  htmlFor="leaseType"
                  className="text-sm font-medium text-slate-700"
                >
                  Lease Type
                </label>
                <OptionSelect
                  id="leaseType"
                  value={leaseType}
                  onChange={(event) =>
                    setLeaseType(event.target.value as LeaseType)
                  }
                  className="w-full"
                  required
                >
                  {leaseTypeOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </OptionSelect>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="startDate"
                  className="text-sm font-medium text-slate-700"
                >
                  Start Date
                </label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(event) => {
                    setStartDate(event.target.value);
                    // Move-in usually equals the start; keep them together
                    // until someone deliberately separates them.
                    if (moveInDate < event.target.value) {
                      setMoveInDate(event.target.value);
                    }
                  }}
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="endDate"
                  className="text-sm font-medium text-slate-700"
                >
                  End Date
                </label>
                <Input
                  id="endDate"
                  type="date"
                  min={startDate}
                  value={endDate}
                  onChange={(event) => setEndDate(event.target.value)}
                />
                <p className="text-xs text-slate-500">
                  Leave blank for an open-ended lease. A lease with no end date
                  never expires on its own and keeps billing until you terminate
                  it.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="moveInDate"
                  className="text-sm font-medium text-slate-700"
                >
                  Move-in Date
                </label>
                <Input
                  id="moveInDate"
                  type="date"
                  value={moveInDate}
                  onChange={(event) => setMoveInDate(event.target.value)}
                  required
                />
                <p className="text-xs text-slate-500">
                  Rent is prorated from this day, and the lease activates on it.
                </p>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="rentAmount"
                  className="text-sm font-medium text-slate-700"
                >
                  Rent Amount
                </label>
                <Input
                  id="rentAmount"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={resolvedRentAmount}
                  onFocus={selectAll}
                  onChange={(event) => setRentAmount(event.target.value)}
                  onBlur={() => setRentAmount(tidyAmount(resolvedRentAmount))}
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="securityDeposit"
                  className="text-sm font-medium text-slate-700"
                >
                  Security Deposit
                </label>
                <Input
                  id="securityDeposit"
                  type="number"
                  min={0}
                  step="0.01"
                  inputMode="decimal"
                  value={resolvedSecurityDeposit}
                  onFocus={selectAll}
                  onChange={(event) => setSecurityDeposit(event.target.value)}
                  onBlur={() =>
                    setSecurityDeposit(tidyAmount(resolvedSecurityDeposit))
                  }
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="billingDay"
                  className="text-sm font-medium text-slate-700"
                >
                  Billing Day (1–31)
                </label>
                <Input
                  id="billingDay"
                  type="number"
                  min={1}
                  max={31}
                  step={1}
                  value={billingDay}
                  onFocus={selectAll}
                  onChange={(event) => setBillingDay(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="advanceMonths"
                  className="text-sm font-medium text-slate-700"
                >
                  Advance Months
                </label>
                <Input
                  id="advanceMonths"
                  type="number"
                  min={0}
                  step={1}
                  value={advanceMonths}
                  onFocus={selectAll}
                  onChange={(event) => setAdvanceMonths(event.target.value)}
                  required
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label
                  htmlFor="gracePeriodDays"
                  className="text-sm font-medium text-slate-700"
                >
                  Grace Period (days)
                </label>
                <Input
                  id="gracePeriodDays"
                  type="number"
                  min={0}
                  step={1}
                  value={gracePeriodDays}
                  onFocus={selectAll}
                  onChange={(event) => setGracePeriodDays(event.target.value)}
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => router.push(`/${pgId}/leases`)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createLease.isPending || !eligibleTenants.length}
              >
                {createLease.isPending ? "Saving..." : "Create Lease"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </>
  );
}
