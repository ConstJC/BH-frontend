"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiError } from "@/lib/api/client";
import { useAddDepositEntry } from "@/features/landlord/hooks/useLeases";
import { formatPeso, selectAll } from "@/lib/utils";

/**
 * Books a deposit the tenant handed over outside an invoice, such as cash on
 * move-in day that was never billed. A deposit paid through its invoice is put
 * on the ledger automatically, so this is the exception, not the routine.
 */
export function CollectDepositPanel({
  pgId,
  leaseId,
  outstanding,
  open,
  onClose,
}: {
  pgId: string;
  leaseId: string;
  /** Agreed deposit not yet on the ledger. */
  outstanding: number;
  open: boolean;
  onClose: () => void;
}) {
  const add = useAddDepositEntry(pgId, leaseId);
  const [amount, setAmount] = useState(String(outstanding));
  const [reason, setReason] = useState("Security deposit received");

  const parsed = Number(amount);
  const valid = Number.isFinite(parsed) && parsed > 0;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) {
      toast.error("Enter the amount received.");
      return;
    }
    if (reason.trim().length < 3) {
      toast.error("Add a short note, e.g. how it was paid.");
      return;
    }
    add.mutate(
      { entryType: "COLLECTED", amount: parsed, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(`${formatPeso(parsed)} is now held as deposit.`);
          onClose();
        },
        onError: (error) =>
          toast.error(getApiError(error).message || "Could not record that."),
      },
    );
  };

  return (
    <SlideOver open={open} onClose={onClose} title="Record deposit received">
      <form onSubmit={submit} className="space-y-5">
        <p className="text-sm text-slate-600">
          A deposit paid through its invoice is recorded automatically. Use
          this only for a deposit the tenant handed over outside the app, so it
          is held and can be deducted or refunded at move-out.
        </p>
        <div>
          <label
            htmlFor="collect-amount"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Amount received
          </label>
          <Input
            id="collect-amount"
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onFocus={selectAll}
          />
          <p className="mt-1 text-xs text-slate-500">
            Agreed deposit still to record: {formatPeso(outstanding)}
          </p>
        </div>
        <div>
          <label
            htmlFor="collect-reason"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Note
          </label>
          <Input
            id="collect-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={add.isPending}>
            {add.isPending ? "Saving…" : "Record deposit"}
          </Button>
        </div>
      </form>
    </SlideOver>
  );
}
