"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { useMemo, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingSkeleton } from "@/components/common/LoadingSkeleton";
import {
  useInvoices,
  useRecordPayment,
} from "@/features/landlord/hooks/usePayments";
import {
  formatDate,
  formatPeriod,
  formatPeso,
  todayLocalISO,
} from "@/lib/utils";
import type { PaymentMethod } from "@/types/domain.types";
import { SearchSelect } from "@/components/ui/search-select";

const METHODS: PaymentMethod[] = [
  "CASH",
  "GCASH",
  "MAYA",
  "BANK_TRANSFER",
  "INSTAPAY",
  "CARD",
  "OTHER",
];

/**
 * Records money received.
 *
 * Replaces v2.1's `/payments/:id/record`, which meant "mark this bill paid" —
 * a payments row was the bill, so settling it was an edit. In v4 a payment is
 * a receipt against the *lease*, and allocations decide which bills it
 * settles: leaving allocation automatic applies it oldest-bill-first, and
 * anything left over stays on the tenant's account as a credit rather than
 * being forced onto an invoice.
 */
export default function RecordPaymentPage() {
  const params = useParams<{ pgId: string }>();
  const pgId = params?.pgId ?? "";
  const router = useRouter();
  const searchParams = useSearchParams();
  const presetInvoiceId = searchParams?.get("invoiceId") ?? "";

  const invoicesQuery = useInvoices(pgId, { limit: 100 });
  const record = useRecordPayment(pgId);

  const outstanding = useMemo(
    () =>
      (invoicesQuery.data?.data ?? []).filter((i) =>
        ["ISSUED", "PARTIAL", "OVERDUE"].includes(i.status),
      ),
    [invoicesQuery.data],
  );

  // Arriving from "Record payment" on an outstanding bill pre-fills the lease
  // and the amount still owed, which is the common case. The preset is derived,
  // not copied into state by an effect; `null` means "not edited yet".
  const preset = outstanding.find((i) => i.id === presetInvoiceId);
  const [leaseEdit, setLeaseId] = useState<string | null>(null);
  const [amountEdit, setAmount] = useState<string | null>(null);
  const [targetEdit, setTargetInvoiceId] = useState<string | null>(null);
  const leaseId = leaseEdit ?? preset?.leaseId ?? "";
  const amount =
    amountEdit ??
    (preset ? String(preset.balance ?? preset.total - preset.amountPaid) : "");
  const targetInvoiceId = targetEdit ?? preset?.id ?? "";
  const [method, setMethod] = useState<PaymentMethod>("CASH");
  const [receivedAt, setReceivedAt] = useState(todayLocalISO());
  const [reference, setReference] = useState("");

  const leaseOptions = useMemo(() => {
    const byLease = new Map<
      string,
      { leaseId: string; label: string; owed: number }
    >();
    for (const invoice of outstanding) {
      const owed = invoice.balance ?? invoice.total - invoice.amountPaid;
      const existing = byLease.get(invoice.leaseId);
      const label = invoice.lease
        ? `${invoice.lease.tenant.firstName} ${invoice.lease.tenant.lastName} · ${invoice.lease.unit.unitName}${
            invoice.lease.unitSlot
              ? ` · ${invoice.lease.unitSlot.slotLabel}`
              : ""
          }`
        : invoice.leaseId;
      byLease.set(invoice.leaseId, {
        leaseId: invoice.leaseId,
        label,
        owed: (existing?.owed ?? 0) + owed,
      });
    }
    return [...byLease.values()].sort((a, b) => a.label.localeCompare(b.label));
  }, [outstanding]);

  const invoicesForLease = useMemo(
    () => outstanding.filter((i) => i.leaseId === leaseId),
    [outstanding, leaseId],
  );

  const parsedAmount = Number(amount);
  const canSubmit =
    leaseId.length > 0 &&
    Number.isFinite(parsedAmount) &&
    parsedAmount > 0 &&
    !record.isPending;

  const submit = () => {
    if (!canSubmit) return;
    record.mutate(
      {
        leaseId,
        amount: parsedAmount,
        method,
        receivedAt: new Date(receivedAt).toISOString(),
        reference: reference.trim() || undefined,
        // An explicit target settles that bill; otherwise the server applies
        // the money oldest-bill-first.
        ...(targetInvoiceId
          ? {
              allocations: [
                { invoiceId: targetInvoiceId, amount: parsedAmount },
              ],
            }
          : {}),
      },
      {
        onSuccess: (payment) => {
          router.push(`/${pgId}/payments/${payment.id}`);
        },
      },
    );
  };

  if (invoicesQuery.isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Record a payment" description="Money received" />
        <LoadingSkeleton />
      </div>
    );
  }

  if (leaseOptions.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="Record a payment" description="Money received" />
        <EmptyState
          title="No outstanding bills"
          description="Every issued bill is settled, so there is nothing to record a payment against."
          action={
            <button
              type="button"
              onClick={() => router.push(`/${pgId}/payments`)}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Back to payments
            </button>
          }
        />
      </div>
    );
  }

  const selectedInvoice = invoicesForLease.find(
    (i) => i.id === targetInvoiceId,
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Record a payment"
        description="Cash or transfer received from a tenant"
      />

      <div className="max-w-2xl space-y-5 rounded-lg border border-slate-200 bg-white p-5">
        <div>
          <label
            htmlFor="lease"
            className="block text-sm font-medium text-slate-700"
          >
            Tenant and unit
          </label>
          <SearchSelect
            id="lease"
            className="mt-1"
            value={leaseId}
            onChange={(v) => {
              setLeaseId(v);
              setTargetInvoiceId("");
            }}
            options={leaseOptions.map((option) => ({
              value: option.leaseId,
              label: option.label,
              description: `${formatPeso(option.owed)} owed`,
            }))}
            placeholder="Type a tenant or unit"
            emptyText="No tenants match"
          />
        </div>

        {leaseId && (
          <div>
            <label
              htmlFor="invoice"
              className="block text-sm font-medium text-slate-700"
            >
              Apply to
            </label>
            <SearchSelect
              id="invoice"
              className="mt-1"
              value={targetInvoiceId}
              options={[
                { value: "", label: "Oldest bill first (recommended)" },
                ...invoicesForLease.map((invoice) => ({
                  value: invoice.id,
                  label: `${invoice.invoiceNumber ?? "Invoice"} · ${formatPeriod(
                    invoice.periodStart,
                    invoice.periodEnd,
                  )}`,
                  description: `${formatPeso(
                    invoice.balance ?? invoice.total - invoice.amountPaid,
                  )} owed`,
                })),
              ]}
              onChange={(v) => {
                setTargetInvoiceId(v);
                const invoice = invoicesForLease.find((i) => i.id === v);
                if (invoice) {
                  setAmount(
                    String(
                      invoice.balance ?? invoice.total - invoice.amountPaid,
                    ),
                  );
                }
              }}
              placeholder="Choose a bill"
            />
            <p className="mt-1 text-xs text-slate-500">
              Leave on the default and the payment is applied to the oldest
              unpaid bill first. Anything left over stays on the tenant&apos;s
              account as a credit.
            </p>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="amount"
              className="block text-sm font-medium text-slate-700"
            >
              Amount received
            </label>
            <input
              id="amount"
              type="number"
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm tabular-nums"
              placeholder="0.00"
            />
            {selectedInvoice && parsedAmount > 0 && (
              <p className="mt-1 text-xs text-slate-500">
                {parsedAmount >
                (selectedInvoice.balance ??
                  selectedInvoice.total - selectedInvoice.amountPaid)
                  ? "More than this bill owes — reduce the amount, or apply it oldest-first instead."
                  : `Leaves ${formatPeso(
                      (selectedInvoice.balance ??
                        selectedInvoice.total - selectedInvoice.amountPaid) -
                        parsedAmount,
                    )} owed on this bill.`}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="method"
              className="block text-sm font-medium text-slate-700"
            >
              Method
            </label>
            <OptionSelect
              id="method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className="mt-1 w-full"
            >
              {METHODS.map((m) => (
                <option key={m} value={m}>
                  {m.replace(/_/g, " ")}
                </option>
              ))}
            </OptionSelect>
          </div>

          <div>
            <label
              htmlFor="receivedAt"
              className="block text-sm font-medium text-slate-700"
            >
              Received on
            </label>
            <input
              id="receivedAt"
              type="date"
              value={receivedAt}
              onChange={(e) => setReceivedAt(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="reference"
              className="block text-sm font-medium text-slate-700"
            >
              Reference
            </label>
            <input
              id="reference"
              type="text"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              placeholder="OR number, GCash ref, deposit slip"
            />
          </div>
        </div>

        {record.error && (
          <p className="rounded-md border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
            {record.error instanceof Error
              ? record.error.message
              : "The payment could not be recorded."}
          </p>
        )}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={!canSubmit}
            onClick={submit}
            className="rounded-md bg-primary-700 px-4 py-2 text-sm font-medium text-white hover:bg-primary-600 disabled:opacity-50"
          >
            {record.isPending ? "Recording…" : "Record payment"}
          </button>
          <button
            type="button"
            onClick={() => router.push(`/${pgId}/payments`)}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
        </div>
      </div>

      {leaseId && invoicesForLease.length > 0 && (
        <section className="max-w-2xl rounded-lg border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Outstanding bills for this tenant
            </h2>
          </div>
          <ul className="divide-y divide-slate-100">
            {invoicesForLease.map((invoice) => (
              <li
                key={invoice.id}
                className="flex items-center justify-between gap-4 px-5 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-900">
                    {invoice.invoiceNumber ?? "Invoice"}
                  </p>
                  <p className="text-xs text-slate-500">
                    {formatPeriod(invoice.periodStart, invoice.periodEnd)}
                    {invoice.dueDate
                      ? ` · due ${formatDate(invoice.dueDate)}`
                      : ""}
                  </p>
                </div>
                <span className="tabular-nums text-slate-700">
                  {formatPeso(
                    invoice.balance ?? invoice.total - invoice.amountPaid,
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
