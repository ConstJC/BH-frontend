"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { OptionSelect } from "@/components/ui/option-select";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiError } from "@/lib/api/client";
import { formatPeso, selectAll, tidyAmount, todayLocalISO } from "@/lib/utils";
import {
  useAddRentSchedule,
  useUpdateLease,
} from "@/features/landlord/hooks/useLeases";
import type { LateFeeType, Lease, UpdateLeaseDto } from "@/types/domain.types";

/** Statuses an operator can still edit; everything later is history. */
export const EDITABLE_LEASE_STATUSES = ["DRAFT", "PENDING_MOVE_IN", "ACTIVE"];

const day = (value: unknown) => (value ? String(value).slice(0, 10) : "");

function Label({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <label htmlFor={id} className="text-sm font-medium text-slate-700">
      {children}
    </label>
  );
}

function Hint({ children }: { children: React.ReactNode }) {
  return <p className="text-xs text-slate-500">{children}</p>;
}

/**
 * Edit a lease. What can change follows what billing already depends on:
 * a draft is open, a signed lease keeps its parties, unit, deposit and advance,
 * and an active one also keeps its start date and billing day. Rent never
 * changes in place; it is scheduled from a date so past invoices stay right.
 */
export function EditLeasePanel({
  pgId,
  lease,
  open,
  onClose,
}: {
  pgId: string;
  lease: Lease;
  open: boolean;
  onClose: () => void;
}) {
  const update = useUpdateLease(pgId, lease.id);
  const rentChange = useAddRentSchedule(pgId);
  const draft = lease.status === "DRAFT";
  const active = lease.status === "ACTIVE";

  const [startDate, setStartDate] = useState(day(lease.startDate));
  const [moveInDate, setMoveInDate] = useState(day(lease.moveInDate));
  const [endDate, setEndDate] = useState(day(lease.endDate));
  const [billingDay, setBillingDay] = useState(String(lease.billingDay));
  const [cutoff, setCutoff] = useState(String(lease.billingCutoffDays ?? 0));
  const [grace, setGrace] = useState(String(lease.gracePeriodDays));
  const [rent, setRent] = useState(String(Number(lease.rentAmount)));
  const [deposit, setDeposit] = useState(String(Number(lease.securityDeposit)));
  const [advance, setAdvance] = useState(String(lease.advanceMonths));
  const [feeType, setFeeType] = useState<LateFeeType | "">(
    lease.lateFeeType ?? "",
  );
  const [feeValue, setFeeValue] = useState(
    lease.lateFeeValue != null ? String(Number(lease.lateFeeValue)) : "",
  );

  const [newRent, setNewRent] = useState("");
  const [effectiveFrom, setEffectiveFrom] = useState(todayLocalISO());
  const [reason, setReason] = useState("");

  const currentRent = (lease.rentSchedule ?? []).find(
    (entry) => !entry.effectiveUntil,
  );

  async function save(event: FormEvent) {
    event.preventDefault();
    const dto: UpdateLeaseDto = {};
    const num = (text: string) => Number(text.trim());

    if (draft) {
      if (startDate !== day(lease.startDate)) dto.startDate = startDate;
      if (billingDay !== String(lease.billingDay)) {
        dto.billingDay = num(billingDay);
      }
      if (num(rent) !== Number(lease.rentAmount)) dto.rentAmount = num(rent);
      if (num(deposit) !== Number(lease.securityDeposit)) {
        dto.securityDeposit = num(deposit);
      }
      if (advance !== String(lease.advanceMonths)) {
        dto.advanceMonths = num(advance);
      }
    }
    if (moveInDate !== day(lease.moveInDate) && !active) {
      dto.moveInDate = moveInDate;
    }
    if (endDate !== day(lease.endDate)) dto.endDate = endDate || null;
    if (cutoff !== String(lease.billingCutoffDays ?? 0)) {
      dto.billingCutoffDays = num(cutoff);
    }
    if (grace !== String(lease.gracePeriodDays)) {
      dto.gracePeriodDays = num(grace);
    }
    const oldFee = lease.lateFeeType ?? "";
    const oldValue =
      lease.lateFeeValue != null ? String(Number(lease.lateFeeValue)) : "";
    if (feeType !== oldFee || feeValue !== oldValue) {
      if (feeType && !(num(feeValue) >= 0 && feeValue.trim() !== "")) {
        toast.error("Enter the late fee amount, or choose No late fee.");
        return;
      }
      dto.lateFeeType = feeType || null;
      dto.lateFeeValue = feeType ? num(feeValue) : null;
    }

    if (endDate && startDate && endDate < startDate) {
      toast.error("The end date cannot be before the start date.");
      return;
    }
    if (Object.keys(dto).length === 0) {
      toast.info("Nothing was changed.");
      return;
    }
    try {
      await update.mutateAsync(dto);
      toast.success("Lease updated");
      onClose();
    } catch (error) {
      toast.error(getApiError(error).message || "Could not update the lease.");
    }
  }

  async function scheduleRent() {
    if (!(Number(newRent) > 0)) {
      toast.error("Enter the new monthly rent.");
      return;
    }
    if (reason.trim().length < 3) {
      toast.error("Give a short reason, like annual increase.");
      return;
    }
    try {
      await rentChange.mutateAsync({
        leaseId: lease.id,
        dto: {
          rentAmount: Number(newRent),
          effectiveFrom,
          reason: reason.trim(),
        },
      });
      toast.success("Rent change scheduled");
      setNewRent("");
      setReason("");
      onClose();
    } catch (error) {
      toast.error(
        getApiError(error).message || "Could not schedule the rent change.",
      );
    }
  }

  if (!open) return null;

  return (
    <SlideOver open onClose={onClose} title="Edit lease">
      <div className="space-y-6">
        <form onSubmit={save} className="space-y-5">
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
            {lease.leaseNumber ?? "Lease"} · {lease.tenant.firstName}{" "}
            {lease.tenant.lastName} · {lease.unit.unitName}
            {lease.unitSlot ? ` · ${lease.unitSlot.slotLabel}` : ""}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Dates</h3>
            {draft && (
              <div className="space-y-1">
                <Label id="startDate">Start date</Label>
                <Input
                  id="startDate"
                  type="date"
                  value={startDate}
                  onChange={(event) => setStartDate(event.target.value)}
                  required
                />
              </div>
            )}
            {!active && (
              <div className="space-y-1">
                <Label id="moveInDate">Move-in date</Label>
                <Input
                  id="moveInDate"
                  type="date"
                  value={moveInDate}
                  onChange={(event) => setMoveInDate(event.target.value)}
                  required
                />
                <Hint>The first rent invoice is prorated from this day.</Hint>
              </div>
            )}
            <div className="space-y-1">
              <Label id="endDate">End date</Label>
              <Input
                id="endDate"
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
              />
              <Hint>
                Leave empty for an open-ended lease. The lease expires by itself
                on this date. To end it sooner, use Terminate.
              </Hint>
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Billing and late fees
            </h3>
            {draft && (
              <div className="space-y-1">
                <Label id="billingDay">Billing day of the month</Label>
                <Input
                  id="billingDay"
                  type="number"
                  onFocus={selectAll}
                  min={1}
                  max={31}
                  value={billingDay}
                  onChange={(event) => setBillingDay(event.target.value)}
                  required
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label id="cutoff">Invoice days before due</Label>
                <Input
                  id="cutoff"
                  type="number"
                  onFocus={selectAll}
                  min={0}
                  max={28}
                  value={cutoff}
                  onChange={(event) => setCutoff(event.target.value)}
                  required
                />
              </div>
              <div className="space-y-1">
                <Label id="grace">Grace period (days)</Label>
                <Input
                  id="grace"
                  type="number"
                  onFocus={selectAll}
                  min={0}
                  max={90}
                  value={grace}
                  onChange={(event) => setGrace(event.target.value)}
                  required
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label id="feeType">Late fee</Label>
                <OptionSelect
                  id="feeType"
                  value={feeType}
                  onChange={(event) =>
                    setFeeType(event.target.value as LateFeeType | "")
                  }
                  className="w-full"
                >
                  <option value="">No late fee</option>
                  <option value="FLAT">Fixed amount (₱)</option>
                  <option value="PERCENT">Percent of the invoice</option>
                </OptionSelect>
              </div>
              {feeType && (
                <div className="space-y-1">
                  <Label id="feeValue">
                    {feeType === "FLAT" ? "Amount (₱)" : "Percent (%)"}
                  </Label>
                  <Input
                    id="feeValue"
                    type="number"
                    onFocus={selectAll}
                    min={0}
                    step="0.01"
                    value={feeValue}
                    onChange={(event) => setFeeValue(event.target.value)}
                  />
                </div>
              )}
            </div>
          </div>

          {draft && (
            <div className="space-y-3">
              <h3 className="text-sm font-semibold text-slate-900">Money</h3>
              <div className="space-y-1">
                <Label id="rent">Monthly rent (₱)</Label>
                <Input
                  id="rent"
                  type="number"
                  onFocus={selectAll}
                  min={0}
                  step="0.01"
                  value={rent}
                  onChange={(event) => setRent(event.target.value)}
                  onBlur={() => setRent(tidyAmount(rent))}
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label id="deposit">Security deposit (₱)</Label>
                  <Input
                    id="deposit"
                    type="number"
                    onFocus={selectAll}
                    min={0}
                    step="0.01"
                    value={deposit}
                    onChange={(event) => setDeposit(event.target.value)}
                    onBlur={() => setDeposit(tidyAmount(deposit))}
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label id="advance">Advance (months)</Label>
                  <Input
                    id="advance"
                    type="number"
                    onFocus={selectAll}
                    min={0}
                    max={12}
                    value={advance}
                    onChange={(event) => setAdvance(event.target.value)}
                    required
                  />
                </div>
              </div>
            </div>
          )}

          <p className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">
            {draft
              ? "The tenant and the unit or bed are chosen when the lease is created. To change them, cancel this draft and create a new lease."
              : "The tenant, unit or bed, deposit and advance are fixed once the lease is signed" +
                (active
                  ? ", and so are the start date and billing day because invoices already depend on them"
                  : "") +
                ". To change them, cancel or terminate this lease and create a new one."}
          </p>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={update.isPending}>
              {update.isPending ? "Saving…" : "Save changes"}
            </Button>
          </div>
        </form>

        {!draft && (
          <div className="space-y-3 border-t border-slate-200 pt-5">
            <h3 className="text-sm font-semibold text-slate-900">
              Change the rent
            </h3>
            {active ? (
              <>
                <Hint>
                  Current rent:{" "}
                  {formatPeso(currentRent?.rentAmount ?? lease.rentAmount)}. The
                  new rent starts on the date you pick; invoices already issued
                  keep the old rent.
                </Hint>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label id="newRent">New monthly rent (₱)</Label>
                    <Input
                      id="newRent"
                      type="number"
                      onFocus={selectAll}
                      min={0}
                      step="0.01"
                      value={newRent}
                      onChange={(event) => setNewRent(event.target.value)}
                      onBlur={() => setNewRent(tidyAmount(newRent))}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label id="effectiveFrom">Starts on</Label>
                    <Input
                      id="effectiveFrom"
                      type="date"
                      value={effectiveFrom}
                      onChange={(event) => setEffectiveFrom(event.target.value)}
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label id="rentReason">Reason</Label>
                  <Input
                    id="rentReason"
                    value={reason}
                    maxLength={500}
                    placeholder="Annual increase"
                    onChange={(event) => setReason(event.target.value)}
                  />
                </div>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={rentChange.isPending}
                    onClick={() => void scheduleRent()}
                  >
                    {rentChange.isPending ? "Saving…" : "Schedule rent change"}
                  </Button>
                </div>
              </>
            ) : (
              <Hint>
                The rent is {formatPeso(lease.rentAmount)}. It can be changed
                once the tenant has moved in and the lease is active.
              </Hint>
            )}
          </div>
        )}
      </div>
    </SlideOver>
  );
}
