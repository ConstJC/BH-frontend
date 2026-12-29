"use client";

import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { PageHeader } from "@/components/common/PageHeader";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { LoadingSkeleton } from "@/components/common/LoadingSkeleton";
import {
  useConfirmPayment,
  usePayment,
  useRejectPayment,
} from "@/features/landlord/hooks/usePayments";
import { ReallocatePanel } from "@/features/landlord/payments/ReallocatePanel";
import { RefundSection } from "@/features/landlord/payments/RefundSection";
import { useMyOrgRole } from "@/features/landlord/hooks/useMembers";
import { formatDate, formatPeso } from "@/lib/utils";

/**
 * A receipt: money that arrived, and which bills it settled.
 *
 * v2.1's payment detail showed "amount due / amount paid / due date" because a
 * payments row *was* the bill. Here the amount is simply what was received,
 * and the allocations show where it went — including anything left over, which
 * sits on the tenant's account as a credit rather than being forced onto an
 * invoice.
 */
export default function PaymentDetailPage() {
  const params = useParams<{ pgId: string; paymentId: string }>();
  const pgId = params?.pgId ?? "";
  const paymentId = params?.paymentId ?? "";
  const router = useRouter();

  const {
    data: payment,
    isLoading,
    error,
    refetch,
  } = usePayment(pgId, paymentId);
  const role = useMyOrgRole(pgId);
  const isOwner = role === "OWNER";
  const canReallocate = role === "OWNER" || role === "ADMIN";
  const [reallocating, setReallocating] = useState(false);
  const confirm = useConfirmPayment(pgId);
  const reject = useRejectPayment(pgId);
  const [rejectReason, setRejectReason] = useState("");
  const [showReject, setShowReject] = useState(false);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <PageHeader title="Payment" description="Receipt detail" />
        <LoadingSkeleton />
      </div>
    );
  }

  if (error || !payment) {
    return (
      <div className="space-y-6">
        <PageHeader title="Payment" description="Receipt detail" />
        <EmptyState
          title="We could not load this payment"
          description={
            error instanceof Error
              ? error.message
              : "The payment was not found."
          }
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

  const awaitingReview = payment.status === "PENDING_REVIEW";
  const busy = confirm.isPending || reject.isPending;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${formatPeso(payment.amount)} received`}
        description={`${payment.method.replace(/_/g, " ")} · ${formatDate(payment.receivedAt)}`}
        action={<StatusBadge status={payment.status} />}
      />

      {awaitingReview && (
        <section className="rounded-lg border border-warning-200 bg-warning-50 p-4">
          <h2 className="text-sm font-semibold text-slate-900">
            This payment is awaiting review
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            The tenant submitted proof of payment. Nothing is credited to their
            bills until you confirm it.
          </p>
          {payment.proofUrl && (
            <p className="mt-2 text-xs text-slate-600">
              Proof on file:{" "}
              <span className="font-mono break-all">{payment.proofUrl}</span>
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                confirm.mutate(paymentId, { onSuccess: () => void refetch() })
              }
              className="rounded-md bg-primary-700 px-4 py-2 text-sm font-medium text-white hover:bg-primary-600 disabled:opacity-50"
            >
              {confirm.isPending ? "Confirming…" : "Confirm and allocate"}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setShowReject((v) => !v)}
              className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Reject
            </button>
          </div>
          {showReject && (
            <div className="mt-3 space-y-2">
              <label
                htmlFor="reject-reason"
                className="block text-xs font-medium text-slate-700"
              >
                Reason — the tenant is shown this
              </label>
              <textarea
                id="reject-reason"
                rows={2}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
                placeholder="The reference number does not match any transfer we received"
              />
              <button
                type="button"
                disabled={busy || rejectReason.trim().length < 3}
                onClick={() =>
                  reject.mutate(
                    { paymentId, reason: rejectReason.trim() },
                    { onSuccess: () => void refetch() },
                  )
                }
                className="rounded-md bg-danger-600 px-4 py-2 text-sm font-medium text-white hover:bg-danger-500 disabled:opacity-50"
              >
                {reject.isPending ? "Rejecting…" : "Reject payment"}
              </button>
            </div>
          )}
        </section>
      )}

      {(confirm.error || reject.error) && (
        <p className="rounded-md border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
          {(confirm.error ?? reject.error) instanceof Error
            ? (confirm.error ?? reject.error)!.message
            : "That action could not be completed."}
        </p>
      )}

      {payment.status === "REJECTED" && payment.rejectionReason && (
        <p className="rounded-md border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
          Rejected: {payment.rejectionReason}
        </p>
      )}

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Receipt</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <Field label="Amount received" value={formatPeso(payment.amount)} />
          <Field label="Method" value={payment.method.replace(/_/g, " ")} />
          <Field label="Received on" value={formatDate(payment.receivedAt)} />
          <Field label="Reference" value={payment.reference ?? "—"} />
          <Field label="Currency" value={payment.currencyCode} />
          <Field
            label="Applied to bills"
            value={formatPeso(payment.allocatedAmount)}
          />
          <Field
            label="Held on account"
            value={formatPeso(payment.unallocatedAmount)}
            hint={
              payment.unallocatedAmount > 0
                ? "Not yet applied to a bill — available as a credit."
                : undefined
            }
          />
        </dl>
      </section>

      <RefundSection pgId={pgId} payment={payment} canRefund={isOwner} />

      <section className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Tenant</h2>
        <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <Field
            label="Name"
            value={`${payment.lease.tenant.firstName} ${payment.lease.tenant.lastName}`}
          />
          <Field
            label="Lease"
            value={payment.lease.leaseNumber ?? payment.lease.id}
          />
          <Field
            label="Unit"
            value={`${payment.lease.unit.unitName}${
              payment.lease.unitSlot
                ? ` · ${payment.lease.unitSlot.slotLabel}`
                : ""
            }`}
          />
          <Field
            label="Property"
            value={payment.lease.unit.property?.propertyName ?? "—"}
          />
        </dl>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() =>
              router.push(`/${pgId}/tenants/${payment.lease.tenant.id}`)
            }
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View tenant
          </button>
          <button
            type="button"
            onClick={() => router.push(`/${pgId}/leases/${payment.lease.id}`)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View lease
          </button>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">
            What this payment settled
          </h2>
          <p className="text-xs text-slate-500">
            Allocations are applied oldest bill first unless staff set them
            explicitly.
          </p>
          {canReallocate && payment.status === "CONFIRMED" && (
            <button
              type="button"
              onClick={() => setReallocating(true)}
              className="mt-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Change allocation
            </button>
          )}
        </div>
        {payment.allocations.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-600">
            {payment.status === "PENDING_REVIEW"
              ? "Nothing yet — allocations are created when you confirm the payment."
              : "This payment has not been applied to any bill."}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {payment.allocations.map((allocation) => (
              <li
                key={allocation.id}
                className="flex items-center justify-between gap-4 px-5 py-3 text-sm"
              >
                <span className="font-medium text-slate-900">
                  {allocation.invoice.invoiceNumber ?? "Invoice"}
                </span>
                <span className="tabular-nums text-slate-700">
                  {formatPeso(allocation.amount)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <button
        type="button"
        onClick={() => router.push(`/${pgId}/payments`)}
        className="text-sm font-medium text-primary-700 underline-offset-2 hover:underline"
      >
        ← Back to payments
      </button>

      {canReallocate && payment.status === "CONFIRMED" && (
        <ReallocatePanel
          key={`${payment.id}-${payment.updatedAt}`}
          pgId={pgId}
          payment={payment}
          open={reallocating}
          onClose={() => setReallocating(false)}
        />
      )}
    </div>
  );
}

function Field({
  label,
  value,
  hint,
}: {
  label: string;
  value: string;
  hint?: string;
}) {
  return (
    <div>
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd className="text-sm text-slate-900">{value}</dd>
      {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
