"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  ArrowRightLeft,
  Banknote,
  Hammer,
  HandCoins,
  Receipt,
  type LucideIcon,
} from "lucide-react";
import { SlideOver } from "@/components/common/SlideOver";
import { OptionSelect } from "@/components/ui/option-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiError } from "@/lib/api/client";
import { useAddDepositEntry } from "@/features/landlord/hooks/useLeases";
import {
  cn,
  formatPeriod,
  formatPeso,
  selectAll,
  tidyAmount,
  toFiniteNumber,
} from "@/lib/utils";
import type {
  AddDepositEntryDto,
  Lease,
  MoveOutInspection,
} from "@/types/domain.types";

type Action = AddDepositEntryDto["entryType"];

const ACTIONS: Array<{
  value: Action;
  label: string;
  hint: string;
  icon: LucideIcon;
}> = [
  {
    value: "DEDUCTION",
    label: "Deduct for damages",
    hint: "Repairs or cleaning, backed by the inspection.",
    icon: Hammer,
  },
  {
    value: "REFUND",
    label: "Refund to tenant",
    hint: "Give back what is left.",
    icon: Banknote,
  },
  {
    value: "APPLIED_TO_RENT",
    label: "Use for unpaid rent",
    hint: "Settle a bill from the deposit.",
    icon: Receipt,
  },
  {
    value: "FORFEITURE",
    label: "Keep it",
    hint: "The tenant forfeits it, e.g. broke the lease.",
    icon: HandCoins,
  },
  {
    value: "CARRIED_FORWARD",
    label: "Carry to a new lease",
    hint: "Roll it into a renewal.",
    icon: ArrowRightLeft,
  },
];

const REASON_HINT: Record<Action, string> = {
  DEDUCTION: "Repainting of bedroom wall",
  REFUND: "Deposit returned at move-out",
  APPLIED_TO_RENT: "Applied to unpaid rent",
  FORFEITURE: "Lease ended early by the tenant",
  CARRIED_FORWARD: "Moved to the renewed lease",
};

/**
 * One deposit decision at a time. Every entry needs a reason, nothing can take
 * more than is held, and the panel shows what will be left so the last refund
 * is exactly the remainder.
 */
export function SettleDepositPanel({
  pgId,
  lease,
  balance,
  inspection,
  open,
  onClose,
  initial,
}: {
  pgId: string;
  lease: Lease;
  balance: number;
  inspection?: MoveOutInspection;
  open: boolean;
  onClose: () => void;
  initial?: { action: Action; amount: number; reason: string };
}) {
  const add = useAddDepositEntry(pgId, lease.id);

  const owingInvoices = (lease.invoices ?? []).filter(
    (invoice) =>
      invoice.status !== "DRAFT" &&
      invoice.status !== "VOID" &&
      toFiniteNumber(
        invoice.balance ?? Number(invoice.total) - Number(invoice.amountPaid),
      ) > 0,
  );
  const successors = lease.renewedTo ?? [];
  const available = ACTIONS.filter(
    (action) =>
      (action.value !== "APPLIED_TO_RENT" || owingInvoices.length > 0) &&
      (action.value !== "CARRIED_FORWARD" || successors.length > 0),
  );

  const [action, setAction] = useState<Action>(initial?.action ?? "REFUND");
  const [amount, setAmount] = useState(
    initial ? String(initial.amount) : String(balance),
  );
  const [reason, setReason] = useState(
    initial?.reason ?? REASON_HINT[initial?.action ?? "REFUND"],
  );
  const [evidence, setEvidence] = useState("");
  const [invoiceId, setInvoiceId] = useState(owingInvoices[0]?.id ?? "");
  const [leaseId, setLeaseId] = useState(successors[0]?.id ?? "");

  const parsed = Number(amount);
  const valid = Number.isFinite(parsed) && parsed > 0;
  const left = valid ? Math.round((balance - parsed) * 100) / 100 : balance;
  // An inspection item stops being offered once it has been booked.
  const reasonFor = (item: { area: string; damageNote?: string | null }) =>
    `${item.area}${item.damageNote ? `: ${item.damageNote}` : ""}`;
  const bookedReasons = new Set(
    (lease.depositLedger ?? [])
      .filter((entry) => entry.entryType === "DEDUCTION")
      .map((entry) => entry.reason),
  );
  const suggestions = (inspection?.items ?? []).filter(
    (item) =>
      toFiniteNumber(item.proposedDeduction) > 0 &&
      !bookedReasons.has(reasonFor(item)),
  );

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!valid) {
      toast.error("Enter an amount.");
      return;
    }
    if (parsed > balance) {
      toast.error(`Only ${formatPeso(balance)} is held.`);
      return;
    }
    if (reason.trim().length < 3) {
      toast.error(
        "Add a reason. It is shown to the tenant and kept on record.",
      );
      return;
    }
    add.mutate(
      {
        entryType: action,
        amount: parsed,
        reason: reason.trim(),
        ...(evidence.trim() ? { evidenceUrl: evidence.trim() } : {}),
        ...(action === "APPLIED_TO_RENT"
          ? { relatedInvoiceId: invoiceId }
          : {}),
        ...(action === "CARRIED_FORWARD" ? { relatedLeaseId: leaseId } : {}),
      },
      {
        onSuccess: () => {
          toast.success(
            left === 0
              ? "Deposit fully settled. The lease can be closed."
              : `Recorded. ${formatPeso(left)} still held.`,
          );
          onClose();
        },
        onError: (error) =>
          toast.error(getApiError(error).message || "Could not record that."),
      },
    );
  };

  return (
    <SlideOver open={open} onClose={onClose} title="Settle the deposit">
      <form onSubmit={submit} className="space-y-5">
        <div className="rounded-lg bg-slate-50 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Held right now
          </p>
          <p className="text-2xl font-bold tabular-nums text-slate-900">
            {formatPeso(balance)}
          </p>
        </div>

        {suggestions.length > 0 && (
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700">
              From the inspection
            </p>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((item, index) => (
                <button
                  key={`${item.area}-${index}`}
                  type="button"
                  onClick={() => {
                    setAction("DEDUCTION");
                    setAmount(String(item.proposedDeduction));
                    setReason(reasonFor(item));
                  }}
                  className="rounded-full border border-warning-200 bg-warning-50 px-3 py-1 text-xs font-medium text-warning-700 hover:bg-warning-100"
                >
                  {item.area} · {formatPeso(item.proposedDeduction)}
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          className="grid grid-cols-1 gap-2"
          role="radiogroup"
          aria-label="What to do with the deposit"
        >
          {available.map((option) => {
            const Icon = option.icon;
            const selected = action === option.value;
            return (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  // Keep what the landlord typed; swap only a suggested wording.
                  if (!reason.trim() || reason === REASON_HINT[action]) {
                    setReason(REASON_HINT[option.value]);
                  }
                  setAction(option.value);
                  if (option.value === "REFUND") setAmount(String(balance));
                }}
                className={cn(
                  "flex items-start gap-3 rounded-lg border px-3 py-2.5 text-left transition",
                  selected
                    ? "border-primary-600 bg-primary-50 ring-1 ring-primary-600"
                    : "border-slate-200 hover:bg-slate-50",
                )}
              >
                <Icon className="mt-0.5 size-4 shrink-0 text-slate-500" />
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    {option.label}
                  </span>
                  <span className="text-xs text-slate-500">{option.hint}</span>
                </span>
              </button>
            );
          })}
        </div>

        {action === "APPLIED_TO_RENT" && (
          <OptionSelect
            value={invoiceId}
            onChange={(event) => setInvoiceId(event.target.value)}
            aria-label="Invoice to settle"
          >
            {owingInvoices.map((invoice) => (
              <option key={invoice.id} value={invoice.id}>
                {invoice.invoiceNumber ?? "Invoice"} ·{" "}
                {formatPeriod(invoice.periodStart, invoice.periodEnd)} · owes{" "}
                {formatPeso(
                  invoice.balance ??
                    Number(invoice.total) - Number(invoice.amountPaid),
                )}
              </option>
            ))}
          </OptionSelect>
        )}

        {action === "CARRIED_FORWARD" && (
          <OptionSelect
            value={leaseId}
            onChange={(event) => setLeaseId(event.target.value)}
            aria-label="Successor lease"
          >
            {successors.map((successor) => (
              <option key={successor.id} value={successor.id}>
                {successor.leaseNumber ?? "Renewed lease"}
              </option>
            ))}
          </OptionSelect>
        )}

        <div className="space-y-1.5">
          <label
            htmlFor="deposit-amount"
            className="text-sm font-medium text-slate-700"
          >
            Amount
          </label>
          <div className="flex gap-2">
            <Input
              id="deposit-amount"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              value={amount}
              onFocus={selectAll}
              onBlur={(event) => setAmount(tidyAmount(event.target.value))}
              onChange={(event) => setAmount(event.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => setAmount(String(balance))}
            >
              All of it
            </Button>
          </div>
          <p className="text-xs text-slate-500">
            {left > 0
              ? `${formatPeso(left)} will still be held.`
              : left === 0
                ? "This settles the deposit completely."
                : "That is more than is held."}
          </p>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="deposit-reason"
            className="text-sm font-medium text-slate-700"
          >
            Reason
          </label>
          <Input
            id="deposit-reason"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={REASON_HINT[action]}
            maxLength={500}
          />
        </div>

        {action === "DEDUCTION" && (
          <div className="space-y-1.5">
            <label
              htmlFor="deposit-evidence"
              className="text-sm font-medium text-slate-700"
            >
              Photo link{" "}
              <span className="font-normal text-slate-500">
                (optional, but it settles disputes)
              </span>
            </label>
            <Input
              id="deposit-evidence"
              type="url"
              value={evidence}
              onChange={(event) => setEvidence(event.target.value)}
              placeholder="https://"
            />
          </div>
        )}

        <Button type="submit" className="w-full" disabled={add.isPending}>
          {add.isPending ? "Saving…" : "Record it"}
        </Button>
        <p className="text-xs text-slate-500">
          Entries are permanent. To correct one, add an opposite entry.
        </p>
      </form>
    </SlideOver>
  );
}
