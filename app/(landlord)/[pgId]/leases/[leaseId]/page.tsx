"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  Calendar,
  DollarSign,
  Home,
  Pencil,
  RefreshCw,
  User,
  Wallet,
} from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { CardSkeleton } from "@/components/common/LoadingSkeleton";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useLease } from "@/features/landlord/hooks/useLeases";
import {
  LeaseTransitionPanel,
  TRANSITION_COPY,
} from "@/features/landlord/leases/LeaseTransitionPanel";
import {
  EDITABLE_LEASE_STATUSES,
  EditLeasePanel,
} from "@/features/landlord/leases/EditLeasePanel";
import { useMyOrgRole } from "@/features/landlord/hooks/useMembers";
import { OccupantsCard } from "@/features/landlord/utilities/OccupantsCard";
import { formatPeriod, formatPeso, toDateOrNull } from "@/lib/utils";
import type { LeaseTransition } from "@/types/domain.types";

const DATE = "MMM dd, yyyy";

function Field({
  label,
  children,
  icon,
}: {
  label: string;
  children: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div>
      <span className="text-sm font-medium text-slate-600">{label}</span>
      <div className="mt-1 flex items-center text-slate-900">
        {icon}
        {children}
      </div>
    </div>
  );
}

export default function LeaseDetailPage({
  params,
}: {
  params: Promise<{ pgId: string; leaseId: string }>;
}) {
  const { pgId, leaseId } = use(params);
  const {
    data: lease,
    isLoading,
    isFetching,
    refetch,
  } = useLease(pgId, leaseId);
  const router = useRouter();
  const [transition, setTransition] = useState<LeaseTransition | null>(null);
  const [editing, setEditing] = useState(false);
  const role = useMyOrgRole(pgId);
  // There is no invoice detail route, so lines expand in place. They already
  // travel with the lease payload — a click costs nothing.
  const [openInvoiceId, setOpenInvoiceId] = useState<string | null>(null);

  const showDate = (value: unknown, pattern = DATE) => {
    const parsed = toDateOrNull(value);
    return parsed ? format(parsed, pattern) : "—";
  };

  if (isLoading) {
    return (
      <>
        <PageHeader title="Lease Details" />
        <div className="mt-6 space-y-6">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      </>
    );
  }

  if (!lease) {
    return (
      <>
        <PageHeader title="Lease Not Found" />
        <div className="mt-6 rounded-lg border border-slate-200 bg-white py-12 text-center">
          <p className="text-slate-500">Lease not found.</p>
          <Button
            onClick={() => router.push(`/${pgId}/leases`)}
            className="mt-4"
          >
            Back to Leases
          </Button>
        </div>
      </>
    );
  }

  // Only what an operator can actually trigger. `expire` is a legal transition
  // out of ACTIVE, but the worker performs it when endDate passes — rendering a
  // button for it would offer a control with no endpoint behind it.
  const actions = (lease.operatorTransitions ?? []) as LeaseTransition[];
  const depositBalance = lease.depositBalance ?? 0;
  const invoices = lease.invoices ?? [];
  const rentSchedule = lease.rentSchedule ?? [];
  const depositLedger = lease.depositLedger ?? [];
  const currentRent = rentSchedule.find((entry) => !entry.effectiveUntil);
  const closeBlocked = actions.includes("close") && depositBalance !== 0;
  const canEdit =
    (role === "OWNER" || role === "ADMIN") &&
    EDITABLE_LEASE_STATUSES.includes(lease.status);

  return (
    <>
      <PageHeader
        title={lease.leaseNumber ?? "Lease Details"}
        description={`${lease.tenant.firstName} ${lease.tenant.lastName} · ${lease.unit.property.propertyName} ${lease.unit.unitName}${
          lease.unitSlot ? ` · ${lease.unitSlot.slotLabel}` : ""
        }`}
        action={
          <div className="flex flex-wrap gap-2">
            {actions.map((action) => (
              <Button
                key={action}
                type="button"
                variant={
                  TRANSITION_COPY[action].destructive
                    ? "destructive"
                    : "default"
                }
                onClick={() => setTransition(action)}
              >
                {TRANSITION_COPY[action].label}
              </Button>
            ))}
            {canEdit && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(true)}
              >
                <Pencil className="mr-2 h-4 w-4" />
                Edit
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push(`/${pgId}/leases`)}
            >
              Back
            </Button>
          </div>
        }
      />

      <div className="mt-6 space-y-6">
        {actions.length === 0 && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            This lease is in {lease.status}, a terminal state. Nothing follows
            it.
          </p>
        )}

        {lease.status === "ACTIVE" && lease.endDate && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            The term runs to {showDate(lease.endDate)}. The lease expires on its
            own then — terminate it only to end the tenancy early.
          </p>
        )}

        {closeBlocked && (
          <p className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-slate-700">
            The deposit ledger stands at {formatPeso(depositBalance)}. Closing
            the books will be rejected until it reaches zero — refund, forfeit,
            apply or carry it forward first.
          </p>
        )}

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Lease Information</CardTitle>
              <StatusBadge status={lease.status} />
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <Field
                label="Tenant"
                icon={<User className="mr-2 h-4 w-4 text-slate-400" />}
              >
                <button
                  onClick={() =>
                    router.push(`/${pgId}/tenants/${lease.tenant.id}`)
                  }
                  className="hover:underline"
                >
                  {lease.tenant.firstName} {lease.tenant.lastName}
                </button>
              </Field>

              <Field
                label="Property & Unit"
                icon={<Home className="mr-2 h-4 w-4 text-slate-400" />}
              >
                <button
                  onClick={() =>
                    router.push(`/${pgId}/properties/${lease.unit.property.id}`)
                  }
                  className="hover:underline"
                >
                  {lease.unit.property.propertyName} — {lease.unit.unitName}
                </button>
              </Field>

              <Field label="Bed Slot">
                {lease.unitSlot ? (
                  lease.unitSlot.slotLabel
                ) : (
                  <span className="text-slate-500">Whole unit</span>
                )}
              </Field>

              <Field label="Lease Type">{lease.leaseType}</Field>

              <Field
                label="Term"
                icon={<Calendar className="mr-2 h-4 w-4 text-slate-400" />}
              >
                {showDate(lease.startDate)} —{" "}
                {lease.endDate ? (
                  showDate(lease.endDate)
                ) : (
                  <span className="ml-1 text-slate-500">open-ended</span>
                )}
              </Field>

              <Field
                label="Occupancy"
                icon={<Calendar className="mr-2 h-4 w-4 text-slate-400" />}
              >
                In {showDate(lease.moveInDate)}
                {lease.moveOutDate
                  ? ` · out ${showDate(lease.moveOutDate)}`
                  : ""}
              </Field>

              <Field
                label="Current Rent"
                icon={<DollarSign className="mr-2 h-4 w-4 text-slate-400" />}
              >
                <span className="font-semibold">
                  {formatPeso(currentRent?.rentAmount ?? lease.rentAmount)}
                </span>
                {currentRent && currentRent.rentAmount !== lease.rentAmount && (
                  <span className="ml-2 text-xs text-slate-500">
                    opened at {formatPeso(lease.rentAmount)}
                  </span>
                )}
              </Field>

              <Field
                label="Deposit Balance"
                icon={<Wallet className="mr-2 h-4 w-4 text-slate-400" />}
              >
                <span className="font-semibold">
                  {formatPeso(depositBalance)}
                </span>
                <span className="ml-2 text-xs text-slate-500">
                  of {formatPeso(lease.securityDeposit)} agreed
                </span>
              </Field>

              <Field label="Billing Day">
                Day {lease.billingDay}
                {lease.billingDay > 28
                  ? " (or the last day of a shorter month)"
                  : ""}
              </Field>

              <Field label="Grace Period">{lease.gracePeriodDays} days</Field>

              <Field label="Advance Payment">
                {lease.advanceMonths} month(s)
              </Field>

              {lease.terminationReason && (
                <Field label="Termination Reason">
                  {lease.terminationReason.replace(/_/g, " ").toLowerCase()}
                </Field>
              )}

              {lease.renewedFrom && (
                <Field label="Renewed From">
                  <button
                    onClick={() =>
                      router.push(`/${pgId}/leases/${lease.renewedFrom!.id}`)
                    }
                    className="hover:underline"
                  >
                    {lease.renewedFrom.leaseNumber ?? "previous lease"}
                  </button>
                </Field>
              )}
            </div>
          </CardContent>
        </Card>

        <OccupantsCard pgId={pgId} leaseId={leaseId} />

        <Card>
          <CardHeader>
            <CardTitle>Invoices</CardTitle>
          </CardHeader>
          <CardContent>
            {invoices.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Nothing billed yet. A lease bills from the moment it is
                committed — the deposit and advance first, then rent each cycle.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Period</TableHead>
                    <TableHead>Due</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                    <TableHead className="text-right">Paid</TableHead>
                    <TableHead className="text-right">Balance</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {invoices.flatMap((invoice) => [
                    <TableRow
                      key={invoice.id}
                      className="cursor-pointer"
                      onClick={() =>
                        setOpenInvoiceId((current) =>
                          current === invoice.id ? null : invoice.id,
                        )
                      }
                    >
                      <TableCell className="font-medium">
                        {invoice.invoiceNumber ?? "Draft"}
                      </TableCell>
                      <TableCell>
                        {formatPeriod(invoice.periodStart, invoice.periodEnd)}
                      </TableCell>
                      <TableCell>{showDate(invoice.dueDate)}</TableCell>
                      <TableCell className="text-right">
                        {formatPeso(invoice.total)}
                      </TableCell>
                      <TableCell className="text-right">
                        {formatPeso(invoice.amountPaid)}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatPeso(
                          invoice.balance ?? invoice.total - invoice.amountPaid,
                        )}
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={invoice.status} />
                      </TableCell>
                    </TableRow>,
                    ...(openInvoiceId === invoice.id
                      ? [
                          <TableRow key={`${invoice.id}-lines`}>
                            <TableCell colSpan={7} className="bg-slate-50">
                              <ul className="space-y-1 py-1 text-sm">
                                {invoice.lines.map((line) => (
                                  <li
                                    key={line.id}
                                    className="flex justify-between gap-4"
                                  >
                                    <span className="text-slate-700">
                                      {line.description}
                                      <span className="ml-2 text-xs text-slate-500">
                                        {line.lineType
                                          .replace(/_/g, " ")
                                          .toLowerCase()}
                                      </span>
                                    </span>
                                    <span className="tabular-nums text-slate-900">
                                      {formatPeso(line.amount)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </TableCell>
                          </TableRow>,
                        ]
                      : []),
                  ])}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Rent Schedule</CardTitle>
          </CardHeader>
          <CardContent>
            {rentSchedule.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                The schedule is seeded when the lease activates. Rent is never
                edited in place, so an invoice for a past period keeps the rate
                that applied then.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Effective From</TableHead>
                    <TableHead>Until</TableHead>
                    <TableHead className="text-right">Rent</TableHead>
                    <TableHead>Reason</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rentSchedule.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>{showDate(entry.effectiveFrom)}</TableCell>
                      <TableCell>
                        {entry.effectiveUntil ? (
                          showDate(entry.effectiveUntil)
                        ) : (
                          <span className="text-success-700">current</span>
                        )}
                      </TableCell>
                      <TableCell className="text-right font-medium">
                        {formatPeso(entry.rentAmount)}
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {entry.reason ?? "—"}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Deposit Ledger</CardTitle>
              <span className="text-sm font-semibold text-slate-900">
                Balance {formatPeso(depositBalance)}
              </span>
            </div>
          </CardHeader>
          <CardContent>
            {depositLedger.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No deposit movements yet. The deposit is collected when the
                lease is committed.
              </p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Entry</TableHead>
                    <TableHead>Reason</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {depositLedger.map((entry) => (
                    <TableRow key={entry.id}>
                      <TableCell>{showDate(entry.createdAt)}</TableCell>
                      <TableCell>
                        <StatusBadge status={entry.entryType} />
                      </TableCell>
                      <TableCell className="text-slate-600">
                        {entry.reason ?? "—"}
                      </TableCell>
                      <TableCell
                        className={`text-right font-medium ${
                          entry.amount < 0
                            ? "text-danger-600"
                            : "text-slate-900"
                        }`}
                      >
                        {formatPeso(entry.amount)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {canEdit && (
        <EditLeasePanel
          // Re-keyed on every save so the form starts from the saved values.
          key={`${lease.id}-${lease.updatedAt}`}
          pgId={pgId}
          lease={lease}
          open={editing}
          onClose={() => setEditing(false)}
        />
      )}

      <LeaseTransitionPanel
        pgId={pgId}
        lease={lease}
        transition={transition}
        onClose={() => setTransition(null)}
      />
    </>
  );
}
