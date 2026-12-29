"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { SlideOver } from "@/components/common/SlideOver";
import { StatusBadge } from "@/components/common/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiError } from "@/lib/api/client";
import {
  useInvoices,
  useReallocatePayment,
} from "@/features/landlord/hooks/usePayments";
import {
  cn,
  formatPeriod,
  formatPeso,
  selectAll,
  tidyAmount,
  toFiniteNumber,
} from "@/lib/utils";
import type { Payment } from "@/types/domain.types";

const cents = (value: number) => Math.round(value * 100);

/**
 * Re-point a confirmed payment at different bills, e.g. money that went to
 * January rent but was meant for the December arrears. The whole plan is
 * replaced in one go, so the screen shows every bill the lease can still apply
 * money to, with what this payment currently covers already filled in.
 */
export function ReallocatePanel({
  pgId,
  payment,
  open,
  onClose,
}: {
  pgId: string;
  payment: Payment;
  open: boolean;
  onClose: () => void;
}) {
  const { data, isLoading } = useInvoices(pgId, {
    leaseId: payment.leaseId,
    limit: 100,
  });
  const reallocate = useReallocatePayment(pgId);

  const available =
    toFiniteNumber(payment.amount) - toFiniteNumber(payment.refundedAmount);

  // Money this payment already puts on each invoice, so its own share counts
  // as room rather than as "already paid".
  const current = useMemo(() => {
    const map = new Map<string, number>();
    for (const allocation of payment.allocations) {
      map.set(
        allocation.invoice.id,
        (map.get(allocation.invoice.id) ?? 0) +
          toFiniteNumber(allocation.amount),
      );
    }
    return map;
  }, [payment.allocations]);

  const rows = useMemo(
    () =>
      (data?.data ?? [])
        .filter(
          (invoice) => invoice.status !== "DRAFT" && invoice.status !== "VOID",
        )
        .map((invoice) => {
          const balance = toFiniteNumber(
            invoice.balance ??
              Number(invoice.total) - Number(invoice.amountPaid),
          );
          const mine = current.get(invoice.id) ?? 0;
          return { invoice, room: Math.max(0, balance + mine), mine };
        })
        .filter((row) => row.room > 0 || row.mine > 0)
        .sort(
          (a, b) =>
            new Date(a.invoice.periodStart).getTime() -
            new Date(b.invoice.periodStart).getTime(),
        ),
    [data, current],
  );

  const [edits, setEdits] = useState<Record<string, string>>({});
  const valueOf = (invoiceId: string) =>
    edits[invoiceId] ??
    (current.get(invoiceId) ? String(current.get(invoiceId)) : "");

  const planned = rows.map((row) => ({
    row,
    amount: Number(valueOf(row.invoice.id)) || 0,
  }));
  const total = planned.reduce((sum, item) => sum + item.amount, 0);
  const overRoom = planned.find(
    (item) => cents(item.amount) > cents(item.row.room),
  );
  const remainder = available - total;
  const valid = total > 0 && cents(total) <= cents(available) && !overRoom;

  const oldestFirst = () => {
    let left = available;
    const next: Record<string, string> = {};
    for (const row of rows) {
      const take = Math.max(0, Math.min(left, row.room));
      next[row.invoice.id] =
        take > 0 ? String(Math.round(take * 100) / 100) : "";
      left -= take;
    }
    setEdits(next);
  };

  const submit = () => {
    const allocations = planned
      .filter((item) => item.amount > 0)
      .map((item) => ({
        invoiceId: item.row.invoice.id,
        amount: item.amount,
      }));
    reallocate.mutate(
      { paymentId: payment.id, allocations },
      {
        onSuccess: () => {
          toast.success("Payment re-allocated.");
          onClose();
        },
        onError: (error) =>
          toast.error(
            getApiError(error).message || "Could not re-allocate the payment.",
          ),
      },
    );
  };

  return (
    <SlideOver open={open} onClose={onClose} title="Change what this paid">
      <div className="space-y-5">
        <div className="rounded-lg bg-slate-50 px-4 py-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            To place
          </p>
          <p className="text-2xl font-bold tabular-nums text-slate-900">
            {formatPeso(available)}
          </p>
          {toFiniteNumber(payment.refundedAmount) > 0 && (
            <p className="text-xs text-slate-500">
              after {formatPeso(payment.refundedAmount)} refunded
            </p>
          )}
        </div>

        {isLoading ? (
          <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
        ) : rows.length === 0 ? (
          <p className="rounded-lg border border-slate-200 px-4 py-6 text-center text-sm text-slate-500">
            This lease has no issued bills that can take a payment.
          </p>
        ) : (
          <ul className="space-y-3">
            {rows.map(({ invoice, room }) => {
              const amount = Number(valueOf(invoice.id)) || 0;
              const over = cents(amount) > cents(room);
              return (
                <li
                  key={invoice.id}
                  className={cn(
                    "rounded-lg border p-3",
                    over ? "border-danger-300" : "border-slate-200",
                  )}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {invoice.invoiceNumber ?? "Invoice"}
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatPeriod(invoice.periodStart, invoice.periodEnd)}
                      </p>
                    </div>
                    <StatusBadge status={invoice.status} />
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <Input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0"
                      value={valueOf(invoice.id)}
                      onFocus={selectAll}
                      onBlur={(event) =>
                        setEdits((state) => ({
                          ...state,
                          [invoice.id]: tidyAmount(event.target.value),
                        }))
                      }
                      onChange={(event) =>
                        setEdits((state) => ({
                          ...state,
                          [invoice.id]: event.target.value,
                        }))
                      }
                      placeholder="0.00"
                      aria-label={`Amount for ${invoice.invoiceNumber ?? "invoice"}`}
                      className="h-9"
                    />
                    <button
                      type="button"
                      className="whitespace-nowrap text-xs font-medium text-primary-700 hover:underline"
                      onClick={() =>
                        setEdits((state) => ({
                          ...state,
                          [invoice.id]: String(
                            Math.max(
                              0,
                              Math.min(
                                room,
                                available -
                                  (total - (Number(valueOf(invoice.id)) || 0)),
                              ),
                            ),
                          ),
                        }))
                      }
                    >
                      Fill {formatPeso(room)}
                    </button>
                  </div>
                  {over && (
                    <p className="mt-1 text-xs text-danger-600">
                      This bill only has room for {formatPeso(room)}.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>
        )}

        <div className="flex items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-sm">
          <span className="text-slate-600">Applied to bills</span>
          <span className="font-semibold tabular-nums">
            {formatPeso(total)}
          </span>
        </div>
        <p
          className={cn(
            "text-xs",
            remainder < 0 ? "text-danger-600" : "text-slate-500",
          )}
        >
          {remainder < 0
            ? `That is ${formatPeso(-remainder)} more than this payment.`
            : remainder > 0
              ? `${formatPeso(remainder)} stays on the tenant's account as a credit.`
              : "Every peso is placed."}
        </p>

        <div className="flex gap-2">
          <Button
            type="button"
            className="flex-1"
            disabled={!valid || reallocate.isPending}
            onClick={submit}
          >
            {reallocate.isPending ? "Saving…" : "Save allocation"}
          </Button>
          <Button type="button" variant="outline" onClick={oldestFirst}>
            Oldest first
          </Button>
        </div>
        <p className="text-xs text-slate-500">
          The bills this payment leaves go back to owing. Their status updates
          straight away.
        </p>
      </div>
    </SlideOver>
  );
}
