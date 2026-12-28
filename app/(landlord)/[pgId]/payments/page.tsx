"use client";

import { useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingSkeleton } from "@/components/common/LoadingSkeleton";
import { toast } from "sonner";
import {
  useInvoices,
  usePayments,
  useRunBilling,
} from "@/features/landlord/hooks/usePayments";
import { useMyOrgRole } from "@/features/landlord/hooks/useMembers";
import { formatDate, formatPeriod, formatPeso } from "@/lib/utils";
import type { BillingRunReport, Invoice, Payment } from "@/types/domain.types";

/**
 * Rent collection.
 *
 * Split in two on purpose. v2.1's payments row was simultaneously the bill,
 * the amount due, the amount paid and the status, so this screen could only
 * ever ask one muddled question. In v4 an INVOICE is what is owed and a
 * PAYMENT is money that arrived, and a landlord needs both answers:
 *
 *   Outstanding — who owes what, and what is overdue
 *   Received    — what came in, and which bills each receipt settled
 *
 * A tenant-submitted proof lands as PENDING_REVIEW and needs a decision, so it
 * is surfaced above both.
 */

type Tab = "outstanding" | "received";

/** One plain sentence about what the run changed, or that it found nothing. */
function summariseRun(r: BillingRunReport): string {
  const parts: string[] = [];
  if (r.invoicesCreated) parts.push(`${r.invoicesCreated} created`);
  if (r.invoicesIssued) parts.push(`${r.invoicesIssued} issued`);
  if (r.invoicesMarkedOverdue)
    parts.push(`${r.invoicesMarkedOverdue} marked overdue`);
  if (r.lateFeesApplied) parts.push(`${r.lateFeesApplied} late fees`);
  if (r.utilityRunsNeedingReview)
    parts.push(`${r.utilityRunsNeedingReview} utility runs need review`);
  return parts.length
    ? `Billing run done: ${parts.join(", ")}.`
    : "Billing run done: nothing needed changing.";
}

export default function PaymentsPage() {
  const params = useParams<{ pgId: string }>();
  const pgId = params?.pgId ?? "";
  const router = useRouter();

  const [tab, setTab] = useState<Tab>("outstanding");
  const [search, setSearch] = useState("");

  const isOwner = useMyOrgRole(pgId) === "OWNER";
  const runBilling = useRunBilling(pgId);

  const handleRunBilling = () =>
    runBilling.mutate(undefined, {
      onSuccess: (report) => toast.success(summariseRun(report)),
      onError: (err) =>
        toast.error(
          err instanceof Error ? err.message : "Could not run billing.",
        ),
    });

  const invoicesQuery = useInvoices(pgId, { limit: 100 });
  const paymentsQuery = usePayments(pgId);

  const invoices = useMemo(
    () => invoicesQuery.data?.data ?? [],
    [invoicesQuery.data],
  );
  const totals = invoicesQuery.data?.meta?.totals;
  const payments = useMemo(
    () => paymentsQuery.data ?? [],
    [paymentsQuery.data],
  );

  const awaitingReview = useMemo(
    () => payments.filter((p) => p.status === "PENDING_REVIEW"),
    [payments],
  );

  const outstanding = useMemo(
    () =>
      invoices
        .filter((i) => ["ISSUED", "PARTIAL", "OVERDUE"].includes(i.status))
        .sort((a, b) => {
          // Overdue first, then by due date: the collection worklist order.
          const overdue =
            Number(b.status === "OVERDUE") - Number(a.status === "OVERDUE");
          if (overdue !== 0) return overdue;
          return (a.dueDate ?? "").localeCompare(b.dueDate ?? "");
        }),
    [invoices],
  );

  const filter = <T,>(rows: T[], text: (row: T) => string) => {
    const q = search.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((row) => text(row).toLowerCase().includes(q));
  };

  const invoiceText = (i: Invoice) =>
    [
      i.invoiceNumber,
      i.status,
      tenantName(i.lease),
      i.lease?.unit.unitName,
      i.lease?.unit.property?.propertyName,
    ]
      .filter(Boolean)
      .join(" ");

  const paymentText = (p: Payment) =>
    [
      p.reference,
      p.method,
      p.status,
      tenantName(p.lease),
      p.lease?.unit.unitName,
      p.lease?.unit.property?.propertyName,
    ]
      .filter(Boolean)
      .join(" ");

  const isLoading = invoicesQuery.isLoading || paymentsQuery.isLoading;
  const error = invoicesQuery.error ?? paymentsQuery.error;

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Payments"
          description="Rent owed and rent received"
        />
        <LoadingSkeleton />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Payments"
          description="Rent owed and rent received"
        />
        <EmptyState
          title="We could not load rent collection"
          description={
            error instanceof Error
              ? error.message
              : "Something went wrong fetching invoices and payments."
          }
          action={
            <button
              type="button"
              onClick={() => {
                void invoicesQuery.refetch();
                void paymentsQuery.refetch();
              }}
              className="rounded-md bg-primary-700 px-4 py-2 text-sm font-medium text-white hover:bg-primary-600"
            >
              Try again
            </button>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Rent owed and rent received"
        action={
          <div className="flex gap-2">
            {isOwner && (
              <button
                type="button"
                onClick={handleRunBilling}
                disabled={runBilling.isPending}
                title="Create, issue and age this month's invoices now. Safe to repeat."
                className="rounded-md border border-primary-700 px-4 py-2 text-sm font-medium text-primary-700 hover:bg-primary-50 disabled:opacity-60"
              >
                {runBilling.isPending ? "Running…" : "Run billing"}
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push(`/${pgId}/payments/new`)}
              className="rounded-md bg-primary-700 px-4 py-2 text-sm font-medium text-white hover:bg-primary-600"
            >
              Record a payment
            </button>
          </div>
        }
      />

      {/* Billed, collected and outstanding are three different numbers, and
          conflating them is what v2.1's single table forced. */}
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tile label="Billed" value={formatPeso(totals?.billed ?? 0)} />
        <Tile
          label="Collected"
          value={formatPeso(totals?.paid ?? 0)}
          tone="good"
        />
        <Tile
          label="Outstanding"
          value={formatPeso(totals?.outstanding ?? 0)}
          tone={(totals?.outstanding ?? 0) > 0 ? "warn" : "good"}
        />
        <Tile
          label="Overdue bills"
          value={String(invoices.filter((i) => i.status === "OVERDUE").length)}
          tone={invoices.some((i) => i.status === "OVERDUE") ? "bad" : "good"}
        />
      </dl>

      {awaitingReview.length > 0 && (
        <section className="rounded-lg border border-warning-200 bg-warning-50 p-4">
          <h2 className="text-sm font-semibold text-slate-900">
            {awaitingReview.length} payment
            {awaitingReview.length === 1 ? "" : "s"} awaiting your review
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            A tenant uploaded proof of a cash or transfer payment. It is not
            credited until you confirm it.
          </p>
          <ul className="mt-3 space-y-2">
            {awaitingReview.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center gap-3 text-sm"
              >
                <button
                  type="button"
                  onClick={() => router.push(`/${pgId}/payments/${p.id}`)}
                  className="font-medium text-primary-700 underline-offset-2 hover:underline"
                >
                  {formatPeso(p.amount)} · {p.method.replace(/_/g, " ")}
                </button>
                <span className="text-slate-600">
                  {tenantName(p.lease)} · {p.lease?.unit.unitName}
                </span>
                <span className="text-xs text-slate-500">
                  {formatDate(p.receivedAt)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-md border border-slate-300 bg-white p-0.5">
          <TabButton
            active={tab === "outstanding"}
            onClick={() => setTab("outstanding")}
          >
            Outstanding ({outstanding.length})
          </TabButton>
          <TabButton
            active={tab === "received"}
            onClick={() => setTab("received")}
          >
            Received ({payments.length})
          </TabButton>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search tenant, unit, reference"
          aria-label="Search"
          className="w-full max-w-xs rounded-md border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      {tab === "outstanding" ? (
        <OutstandingTable
          rows={filter(outstanding, invoiceText)}
          onOpen={(id) => router.push(`/${pgId}/payments/new?invoiceId=${id}`)}
        />
      ) : (
        <ReceivedTable
          rows={filter(payments, paymentText)}
          onOpen={(id) => router.push(`/${pgId}/payments/${id}`)}
        />
      )}
    </div>
  );
}

function tenantName(lease?: {
  tenant: { firstName: string; lastName: string };
}) {
  if (!lease) return "";
  return `${lease.tenant.firstName} ${lease.tenant.lastName}`;
}

function Tile({
  label,
  value,
  tone = "neutral",
}: {
  label: string;
  value: string;
  tone?: "neutral" | "good" | "warn" | "bad";
}) {
  const tones = {
    neutral: "border-slate-200 bg-white",
    good: "border-success-200 bg-success-50",
    warn: "border-warning-200 bg-warning-50",
    bad: "border-danger-200 bg-danger-50",
  } as const;
  return (
    <div className={`rounded-lg border p-4 ${tones[tone]}`}>
      <dt className="text-xs font-medium text-slate-600">{label}</dt>
      <dd className="mt-1 text-xl font-semibold tabular-nums text-slate-900">
        {value}
      </dd>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`rounded px-3 py-1.5 text-sm font-medium ${
        active
          ? "bg-primary-700 text-white"
          : "text-slate-700 hover:bg-slate-50"
      }`}
    >
      {children}
    </button>
  );
}

function OutstandingTable({
  rows,
  onOpen,
}: {
  rows: Invoice[];
  onOpen: (invoiceId: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="Nothing outstanding"
        description="Every issued bill has been settled."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Invoice</th>
            <th className="px-4 py-3">Tenant</th>
            <th className="px-4 py-3">Unit</th>
            <th className="px-4 py-3">Period</th>
            <th className="px-4 py-3">Due</th>
            <th className="px-4 py-3 text-right">Total</th>
            <th className="px-4 py-3 text-right">Still owed</th>
            <th className="px-4 py-3">Status</th>
            <th className="px-4 py-3" />
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((invoice) => (
            <tr key={invoice.id} className="hover:bg-slate-50">
              <td className="px-4 py-3 font-medium text-slate-900">
                {invoice.invoiceNumber ?? "—"}
              </td>
              <td className="px-4 py-3">{tenantName(invoice.lease)}</td>
              <td className="px-4 py-3 text-slate-600">
                {invoice.lease?.unit.unitName}
                {invoice.lease?.unitSlot
                  ? ` · ${invoice.lease.unitSlot.slotLabel}`
                  : ""}
              </td>
              <td className="px-4 py-3 text-slate-600">
                {formatPeriod(invoice.periodStart, invoice.periodEnd)}
              </td>
              <td className="px-4 py-3 text-slate-600">
                {invoice.dueDate ? formatDate(invoice.dueDate) : "—"}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                {formatPeso(invoice.total)}
              </td>
              <td className="px-4 py-3 text-right font-medium tabular-nums">
                {formatPeso(
                  invoice.balance ?? invoice.total - invoice.amountPaid,
                )}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={invoice.status} />
              </td>
              <td className="px-4 py-3 text-right">
                <button
                  type="button"
                  onClick={() => onOpen(invoice.id)}
                  className="text-sm font-medium text-primary-700 underline-offset-2 hover:underline"
                >
                  Record payment
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ReceivedTable({
  rows,
  onOpen,
}: {
  rows: Payment[];
  onOpen: (paymentId: string) => void;
}) {
  if (rows.length === 0) {
    return (
      <EmptyState
        title="No payments recorded"
        description="Record a cash or transfer payment, and it will appear here with the bills it settled."
      />
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-sm">
        <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Received</th>
            <th className="px-4 py-3">Tenant</th>
            <th className="px-4 py-3">Unit</th>
            <th className="px-4 py-3">Method</th>
            <th className="px-4 py-3">Reference</th>
            <th className="px-4 py-3 text-right">Amount</th>
            <th className="px-4 py-3">Settled</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((payment) => (
            <tr
              key={payment.id}
              onClick={() => onOpen(payment.id)}
              className="cursor-pointer hover:bg-slate-50"
            >
              <td className="px-4 py-3 text-slate-600">
                {formatDate(payment.receivedAt)}
              </td>
              <td className="px-4 py-3 font-medium text-slate-900">
                {tenantName(payment.lease)}
              </td>
              <td className="px-4 py-3 text-slate-600">
                {payment.lease?.unit.unitName}
                {payment.lease?.unitSlot
                  ? ` · ${payment.lease.unitSlot.slotLabel}`
                  : ""}
              </td>
              <td className="px-4 py-3 text-slate-600">
                {payment.method.replace(/_/g, " ")}
              </td>
              <td className="px-4 py-3 text-slate-500">
                {payment.reference ?? "—"}
              </td>
              <td className="px-4 py-3 text-right tabular-nums">
                {formatPeso(payment.amount)}
              </td>
              <td className="px-4 py-3 text-xs text-slate-600">
                {payment.allocations.length === 0 ? (
                  <span className="text-slate-400">Unapplied</span>
                ) : (
                  payment.allocations
                    .map((a) => a.invoice.invoiceNumber ?? "invoice")
                    .join(", ")
                )}
                {payment.unallocatedAmount > 0 && (
                  <span className="ml-1 text-accent-600">
                    ({formatPeso(payment.unallocatedAmount)} on account)
                  </span>
                )}
              </td>
              <td className="px-4 py-3">
                <StatusBadge status={payment.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
