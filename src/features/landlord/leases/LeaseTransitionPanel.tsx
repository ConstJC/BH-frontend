"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiError } from "@/lib/api/client";
import { todayLocalISO } from "@/lib/utils";
import {
  useActivateLease,
  useCancelLease,
  useCloseLease,
  useCommitLease,
  useTerminateLease,
} from "@/features/landlord/hooks/useLeases";
import type {
  Lease,
  LeaseTransition,
  TerminationReason,
} from "@/types/domain.types";

const TERMINATION_REASONS: Array<{ value: TerminationReason; label: string }> =
  [
    { value: "END_OF_TERM", label: "End of term" },
    { value: "TENANT_NOTICE", label: "Tenant gave notice" },
    { value: "LANDLORD_NOTICE", label: "Landlord gave notice" },
    { value: "BREACH", label: "Breach of contract" },
    { value: "EVICTION", label: "Eviction" },
    { value: "MUTUAL", label: "Mutual agreement" },
    { value: "ABANDONMENT", label: "Abandonment" },
  ];

/** What each transition is called, and what it will do, in the operator's terms. */
export const TRANSITION_COPY: Record<
  LeaseTransition,
  { label: string; title: string; blurb: string; destructive?: boolean }
> = {
  commit: {
    label: "Commit lease",
    title: "Commit this lease",
    blurb:
      "Signs the draft. From here the lease holds its unit or bed exclusively, " +
      "and the deposit and advance are invoiced. No rent accrues until move-in.",
  },
  activate: {
    label: "Activate",
    title: "Activate this lease",
    blurb:
      "Marks the tenant as moved in. The rent schedule is seeded and the first " +
      "invoice is prorated from the move-in day.",
  },
  terminate: {
    label: "Terminate",
    title: "Terminate this lease early",
    blurb:
      "Ends a live tenancy before its term. The final period is prorated to the " +
      "effective date, and the reason is kept on the tenant's history.",
    destructive: true,
  },
  cancel: {
    label: "Cancel",
    title: "Cancel this lease",
    blurb:
      "For a lease that never started. It frees any held unit or bed. Use " +
      "Terminate instead once the tenant has moved in.",
    destructive: true,
  },
  close: {
    label: "Close books",
    title: "Close the books on this lease",
    blurb:
      "Closes the accounting on a lease that has already ended. The deposit " +
      "ledger must balance to zero first — refunded, forfeited or applied.",
  },
};

export function LeaseTransitionPanel({
  pgId,
  lease,
  transition,
  onClose,
}: {
  pgId: string;
  lease: Lease;
  transition: LeaseTransition | null;
  onClose: () => void;
}) {
  const commit = useCommitLease(pgId);
  const activate = useActivateLease(pgId);
  const terminate = useTerminateLease(pgId);
  const cancel = useCancelLease(pgId);
  const close = useCloseLease(pgId);

  const [dueDate, setDueDate] = useState("");
  const [activatedOn, setActivatedOn] = useState("");
  const [reason, setReason] = useState("");
  const [notes, setNotes] = useState("");
  const [terminationReason, setTerminationReason] =
    useState<TerminationReason>("TENANT_NOTICE");
  const [effectiveDate, setEffectiveDate] = useState(todayLocalISO());
  const [terminationFee, setTerminationFee] = useState("");

  const pending =
    commit.isPending ||
    activate.isPending ||
    terminate.isPending ||
    cancel.isPending ||
    close.isPending;

  if (!transition) return null;
  const copy = TRANSITION_COPY[transition];

  function reset() {
    setDueDate("");
    setActivatedOn("");
    setReason("");
    setNotes("");
    setTerminationFee("");
    setEffectiveDate(todayLocalISO());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const leaseId = lease.id;

    try {
      switch (transition) {
        case "commit":
          await commit.mutateAsync({
            leaseId,
            dto: dueDate ? { dueDate } : {},
          });
          break;
        case "activate":
          await activate.mutateAsync({
            leaseId,
            dto: activatedOn ? { activatedOn } : {},
          });
          break;
        case "cancel": {
          const trimmed = reason.trim();
          if (trimmed.length < 3) {
            toast.error("Give a reason of at least 3 characters.");
            return;
          }
          await cancel.mutateAsync({ leaseId, dto: { reason: trimmed } });
          break;
        }
        case "terminate": {
          const fee = terminationFee.trim();
          if (fee && !(Number(fee) >= 0)) {
            toast.error("The termination fee must be zero or more.");
            return;
          }
          await terminate.mutateAsync({
            leaseId,
            dto: {
              terminationReason,
              effectiveDate,
              ...(fee ? { terminationFee: Number(fee) } : {}),
              ...(notes.trim() ? { notes: notes.trim() } : {}),
            },
          });
          break;
        }
        case "close":
          await close.mutateAsync({
            leaseId,
            dto: notes.trim() ? { notes: notes.trim() } : {},
          });
          break;
      }
      toast.success(`${copy.label} succeeded`);
      reset();
      onClose();
    } catch (error) {
      const apiError = getApiError(error);
      // 422 DEPOSIT_UNRESOLVED is the one an operator will actually hit, and
      // the server's message names the outstanding balance — so show it rather
      // than a generic failure.
      toast.error(apiError.message || `Could not ${transition} the lease.`);
    }
  }

  return (
    <SlideOver open onClose={onClose} title={copy.title}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <p className="text-sm text-slate-600">{copy.blurb}</p>

        <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
          {lease.leaseNumber ?? "Lease"} · {lease.tenant.firstName}{" "}
          {lease.tenant.lastName} · {lease.unit.unitName}
          {lease.unitSlot ? ` · ${lease.unitSlot.slotLabel}` : ""}
        </div>

        {transition === "commit" && (
          <div className="space-y-2">
            <label
              htmlFor="dueDate"
              className="text-sm font-medium text-slate-700"
            >
              Invoice due date
            </label>
            <Input
              id="dueDate"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
            />
            <p className="text-xs text-slate-500">
              Optional. Leave blank to use the lease&apos;s own terms for the
              deposit and advance invoice.
            </p>
          </div>
        )}

        {transition === "activate" && (
          <div className="space-y-2">
            <label
              htmlFor="activatedOn"
              className="text-sm font-medium text-slate-700"
            >
              Actual move-in date
            </label>
            <Input
              id="activatedOn"
              type="date"
              value={activatedOn}
              onChange={(event) => setActivatedOn(event.target.value)}
            />
            <p className="text-xs text-slate-500">
              Optional. Defaults to the move-in date on the lease. The first
              invoice is prorated from whichever day you set here.
            </p>
          </div>
        )}

        {transition === "cancel" && (
          <div className="space-y-2">
            <label
              htmlFor="reason"
              className="text-sm font-medium text-slate-700"
            >
              Reason
            </label>
            <textarea
              id="reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={3}
              required
              minLength={3}
              maxLength={500}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
              placeholder="Tenant withdrew before signing"
            />
          </div>
        )}

        {transition === "terminate" && (
          <>
            <div className="space-y-2">
              <label
                htmlFor="terminationReason"
                className="text-sm font-medium text-slate-700"
              >
                Reason
              </label>
              <OptionSelect
                id="terminationReason"
                value={terminationReason}
                onChange={(event) =>
                  setTerminationReason(event.target.value as TerminationReason)
                }
                className="w-full"
              >
                {TERMINATION_REASONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </OptionSelect>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="effectiveDate"
                className="text-sm font-medium text-slate-700"
              >
                Last day of occupancy
              </label>
              <Input
                id="effectiveDate"
                type="date"
                value={effectiveDate}
                onChange={(event) => setEffectiveDate(event.target.value)}
                required
              />
              <p className="text-xs text-slate-500">
                Rent for the final period is prorated to this day.
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="terminationFee"
                className="text-sm font-medium text-slate-700"
              >
                Early-exit fee
              </label>
              <Input
                id="terminationFee"
                type="number"
                min={0}
                step="0.01"
                value={terminationFee}
                onChange={(event) => setTerminationFee(event.target.value)}
                placeholder="0.00"
              />
              <p className="text-xs text-slate-500">
                Optional. Added to the final invoice as a termination-fee line.
              </p>
            </div>
          </>
        )}

        {(transition === "terminate" || transition === "close") && (
          <div className="space-y-2">
            <label
              htmlFor="notes"
              className="text-sm font-medium text-slate-700"
            >
              Notes
            </label>
            <textarea
              id="notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              maxLength={1000}
              className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
            />
          </div>
        )}

        {transition === "close" && (lease.depositBalance ?? 0) !== 0 && (
          <p className="rounded-md border border-warning-200 bg-warning-50 px-3 py-2 text-sm text-slate-700">
            The deposit ledger still stands at{" "}
            <strong>{lease.depositBalance}</strong>. Closing will be rejected
            until it is refunded, forfeited, applied or carried forward.
          </p>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={pending}
            variant={copy.destructive ? "destructive" : "default"}
          >
            {pending ? "Working…" : copy.label}
          </Button>
        </div>
      </form>
    </SlideOver>
  );
}
