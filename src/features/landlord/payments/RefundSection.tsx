"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useRefundPayment } from "@/features/landlord/hooks/usePayments";
import { formatDate, formatPeso } from "@/lib/utils";
import type { Payment } from "@/types/domain.types";

/**
 * Refund history, and for the owner a form to give money back.
 *
 * The amount starts at everything refundable. A smaller amount is a partial
 * refund: the payment stays confirmed and only the part of it that stops
 * covering bills (the newest ones first) goes back onto them.
 */
export function RefundSection({
  pgId,
  payment,
  canRefund,
}: {
  pgId: string;
  payment: Payment;
  canRefund: boolean;
}) {
  const refund = useRefundPayment(pgId);
  const refundable = payment.refundableAmount ?? 0;
  const refunds = payment.refunds ?? [];
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [reference, setReference] = useState("");

  if (refunds.length === 0 && !(canRefund && refundable > 0)) return null;

  const parsed = amount.trim() === "" ? refundable : Number(amount);
  const valid =
    reason.trim().length >= 3 &&
    Number.isFinite(parsed) &&
    parsed > 0 &&
    parsed <= refundable &&
    Math.round(parsed * 100) === parsed * 100;
  const isPartial = valid && parsed < refundable;

  function submit() {
    refund.mutate(
      {
        paymentId: payment.id,
        reason: reason.trim(),
        ...(amount.trim() !== "" ? { amount: parsed } : {}),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast.success(
            isPartial ? "Partial refund recorded" : "Refund recorded",
          );
          setOpen(false);
          setAmount("");
          setReason("");
          setReference("");
        },
        onError: (err) =>
          toast.error(err instanceof Error ? err.message : "Refund failed"),
      },
    );
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Refunds</h2>
          <p className="mt-1 text-xs text-slate-500">
            Refunded {formatPeso(payment.refundedAmount ?? 0)} · can still
            refund {formatPeso(refundable)}
          </p>
        </div>
        {canRefund && refundable > 0 && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            {open ? "Cancel" : "Refund"}
          </button>
        )}
      </div>

      {refunds.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 text-sm">
          {refunds.map((r) => (
            <li key={r.id} className="flex justify-between gap-3 py-2">
              <span className="text-slate-700">
                {formatPeso(Number(r.amount))} · {r.reason}
                {r.reference ? ` (${r.reference})` : ""}
              </span>
              <span className="shrink-0 text-xs text-slate-500">
                {formatDate(r.refundedAt)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {open && (
        <div className="mt-4 space-y-3 rounded-md bg-slate-50 p-3">
          <label className="block text-xs font-medium text-slate-700">
            Amount (leave empty to refund {formatPeso(refundable)})
            <input
              type="number"
              inputMode="decimal"
              min="0.01"
              step="0.01"
              max={refundable}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs font-medium text-slate-700">
            Reason
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          <label className="block text-xs font-medium text-slate-700">
            Transfer reference (optional)
            <input
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </label>
          {isPartial && (
            <p className="text-xs text-slate-500">
              Bills this payment no longer covers become unpaid again, newest
              first.
            </p>
          )}
          <button
            type="button"
            disabled={!valid || refund.isPending}
            onClick={submit}
            className="rounded-md bg-primary-700 px-4 py-2 text-sm font-medium text-white hover:bg-primary-600 disabled:opacity-60"
          >
            {refund.isPending
              ? "Recording…"
              : `Refund ${formatPeso(valid ? parsed : 0)}`}
          </button>
        </div>
      )}
    </section>
  );
}
