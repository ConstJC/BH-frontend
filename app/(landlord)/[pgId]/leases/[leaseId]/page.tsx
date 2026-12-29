"use client";

import { use, useState } from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  HandCoins,
  Home,
  Info,
  Pencil,
  PiggyBank,
  RefreshCw,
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
import { InvoicePanel } from "@/features/landlord/leases/InvoicePanel";
import {
  billingPosition,
  initialsOf,
  leaseHeadline,
  termProgress,
} from "@/features/landlord/leases/leaseInsights";
import { OccupantsCard } from "@/features/landlord/utilities/OccupantsCard";
import { cn, formatPeriod, formatPeso, toDateOrNull } from "@/lib/utils";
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

const TONES = {
  danger: {
    box: "border-danger-200 bg-danger-50",
    icon: "text-danger-600",
    Icon: AlertTriangle,
  },
  warning: {
    box: "border-warning-200 bg-warning-50",
    icon: "text-warning-700",
    Icon: CalendarClock,
  },
  info: {
    box: "border-accent-200 bg-accent-50",
    icon: "text-accent-600",
    Icon: Info,
  },
  success: {
    box: "border-success-200 bg-success-50",
    icon: "text-success-700",
    Icon: CheckCircle2,
  },
} as const;

function StatTile({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  children,
}: {
  label: string;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "default" | "danger" | "success" | "warning";
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between text-slate-500">
        <span className="text-xs font-semibold uppercase tracking-wide">
          {label}
        </span>
        <Icon className="size-4" />
      </div>
      <p
        className={cn(
          "mt-2 text-2xl font-bold tabular-nums",
          tone === "danger" && "text-danger-600",
          tone === "success" && "text-success-700",
          tone === "warning" && "text-warning-700",
          tone === "default" && "text-slate-900",
        )}
      >
        {value}
      </p>
      {children}
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

const TABS = [
  { id: "overview", label: "Overview" },
  { id: "billing", label: "Billing" },
  { id: "money", label: "Rent & deposit" },
  { id: "people", label: "Occupants" },
] as const;
type TabId = (typeof TABS)[number]["id"];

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
  // There is no invoice detail route, so an invoice opens in a side panel. Its
  // lines already travel with the lease payload — a click costs nothing.
  const [openInvoiceId, setOpenInvoiceId] = useState<string | null>(null);
  const [tab, setTab] = useState<TabId>("overview");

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
  const position = billingPosition(invoices);
  const headline = leaseHeadline(lease, position, depositBalance);
  const term = termProgress(lease);
  const tone = TONES[headline.tone];
  const sortedInvoices = [...invoices].sort(
    (a, b) =>
      new Date(b.periodStart).getTime() - new Date(a.periodStart).getTime(),
  );
  const openInvoice = invoices.find((invoice) => invoice.id === openInvoiceId);
  const isOwner = role === "OWNER";
  const canManage = role === "OWNER" || role === "ADMIN";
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
        <section className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <span
            aria-hidden
            className="grid size-14 shrink-0 place-items-center rounded-full bg-primary-100 text-lg font-bold text-primary-700"
          >
            {initialsOf(lease.tenant.firstName, lease.tenant.lastName)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  router.push(`/${pgId}/tenants/${lease.tenant.id}`)
                }
                className="text-xl font-bold text-slate-900 hover:underline"
              >
                {lease.tenant.firstName} {lease.tenant.lastName}
              </button>
              <StatusBadge status={lease.status} />
            </div>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-sm text-slate-600">
              <Home className="size-4 text-slate-400" aria-hidden />
              <button
                type="button"
                onClick={() =>
                  router.push(`/${pgId}/properties/${lease.unit.property.id}`)
                }
                className="hover:underline"
              >
                {lease.unit.property.propertyName} · {lease.unit.unitName}
              </button>
              {lease.unitSlot ? (
                <span>· {lease.unitSlot.slotLabel}</span>
              ) : null}
              <span className="text-slate-400">·</span>
              <span>{lease.leaseType.toLowerCase()} lease</span>
            </p>
          </div>
          {lease.tenant.phone && (
            <a
              href={`tel:${lease.tenant.phone}`}
              className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {lease.tenant.phone}
            </a>
          )}
        </section>

        <div
          role="status"
          className={cn(
            "flex items-start gap-3 rounded-xl border px-4 py-3",
            tone.box,
          )}
        >
          <tone.Icon
            className={cn("mt-0.5 size-5 shrink-0", tone.icon)}
            aria-hidden
          />
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {headline.title}
            </p>
            <p className="text-sm text-slate-600">{headline.detail}</p>
          </div>
        </div>

        {closeBlocked && (
          <p className="rounded-lg border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-slate-700">
            The deposit ledger stands at {formatPeso(depositBalance)}. Closing
            the books will be rejected until it reaches zero — refund, forfeit,
            apply or carry it forward first.
          </p>
        )}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatTile
            label="Monthly rent"
            icon={Wallet}
            value={formatPeso(currentRent?.rentAmount ?? lease.rentAmount)}
            hint={
              currentRent && currentRent.rentAmount !== lease.rentAmount
                ? `Opened at ${formatPeso(lease.rentAmount)}`
                : `Billed on day ${lease.billingDay}`
            }
          />
          <StatTile
            label="Still owed"
            icon={HandCoins}
            value={formatPeso(position.owed)}
            tone={
              position.overdue > 0
                ? "danger"
                : position.owed > 0
                  ? "warning"
                  : "success"
            }
            hint={
              position.overdue > 0
                ? `${formatPeso(position.overdue)} overdue`
                : position.owed > 0
                  ? "Not yet overdue"
                  : "Nothing owed"
            }
          />
          <StatTile
            label="Deposit held"
            icon={PiggyBank}
            value={formatPeso(depositBalance)}
            hint={`of ${formatPeso(lease.securityDeposit)} agreed`}
          />
          <StatTile
            label="Term"
            icon={CalendarClock}
            value={term.pct === null ? "Open" : `${Math.round(term.pct)}%`}
            tone={term.endingSoon ? "warning" : "default"}
            hint={term.label}
          >
            {term.pct !== null && (
              <div
                className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100"
                role="img"
                aria-label={term.label}
              >
                <div
                  className={cn(
                    "h-full rounded-full",
                    term.endingSoon ? "bg-warning-600" : "bg-primary-600",
                  )}
                  style={{ width: `${term.pct}%` }}
                />
              </div>
            )}
          </StatTile>
        </div>

        <div
          role="tablist"
          aria-label="Lease sections"
          className="flex gap-1 overflow-x-auto border-b border-slate-200"
        >
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              onClick={() => setTab(item.id)}
              className={cn(
                "-mb-px flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition",
                tab === item.id
                  ? "border-primary-700 text-primary-700"
                  : "border-transparent text-slate-500 hover:text-slate-800",
              )}
            >
              {item.label}
              {item.id === "billing" && position.overdueCount > 0 && (
                <span className="rounded-full bg-danger-100 px-1.5 text-xs font-semibold text-danger-700">
                  {position.overdueCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle>Term</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Field label="Lease period">
                  {showDate(lease.startDate)} —{" "}
                  {lease.endDate ? (
                    showDate(lease.endDate)
                  ) : (
                    <span className="ml-1 text-slate-500">open-ended</span>
                  )}
                </Field>
                <Field label="Occupancy">
                  In {showDate(lease.moveInDate)}
                  {lease.moveOutDate
                    ? ` · out ${showDate(lease.moveOutDate)}`
                    : ""}
                </Field>
                {lease.status === "ACTIVE" && lease.endDate && (
                  <p className="text-xs text-slate-500">
                    It expires on its own at the end date. Terminate only to end
                    the tenancy early.
                  </p>
                )}
                {lease.terminationReason && (
                  <Field label="Termination reason">
                    {lease.terminationReason.replace(/_/g, " ").toLowerCase()}
                  </Field>
                )}
                {lease.renewedFrom && (
                  <Field label="Renewed from">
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
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Billing terms</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Field label="Billing day">
                  Day {lease.billingDay}
                  {lease.billingDay > 28
                    ? " (or the last day of a shorter month)"
                    : ""}
                </Field>
                <Field label="Grace period">{lease.gracePeriodDays} days</Field>
                <Field label="Advance payment">
                  {lease.advanceMonths} month(s)
                </Field>
                <Field label="Late fee">
                  {lease.lateFeeType && lease.lateFeeValue
                    ? lease.lateFeeType === "PERCENT"
                      ? `${lease.lateFeeValue}% of the overdue amount`
                      : `${formatPeso(lease.lateFeeValue)} flat`
                    : "None"}
                </Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Unit</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <Field label="Property & unit">
                  {lease.unit.property.propertyName} — {lease.unit.unitName}
                </Field>
                <Field label="Space">
                  {lease.unitSlot ? (
                    lease.unitSlot.slotLabel
                  ) : (
                    <span className="text-slate-500">Whole unit</span>
                  )}
                </Field>
                <Field label="Deposit agreed">
                  {formatPeso(lease.securityDeposit)}
                </Field>
              </CardContent>
            </Card>
          </div>
        )}

        {tab === "billing" && (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Invoices</CardTitle>
                {position.billed > 0 && (
                  <p className="text-sm text-slate-600">
                    Billed {formatPeso(position.billed)} · paid{" "}
                    {formatPeso(position.paid)} ·{" "}
                    <span className="font-semibold text-slate-900">
                      owed {formatPeso(position.owed)}
                    </span>
                  </p>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {invoices.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500">
                  Nothing billed yet. A lease bills from the moment it is
                  committed — the deposit and advance first, then rent each
                  cycle.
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
                      <TableHead className="text-right">
                        <span className="sr-only">Open</span>
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedInvoices.map((invoice) => (
                      <TableRow
                        key={invoice.id}
                        className={cn(
                          "cursor-pointer",
                          invoice.status === "OVERDUE" && "bg-danger-50/50",
                          invoice.status === "VOID" && "text-slate-400",
                        )}
                        onClick={() => setOpenInvoiceId(invoice.id)}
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
                            invoice.status === "VOID"
                              ? 0
                              : (invoice.balance ??
                                  invoice.total - invoice.amountPaid),
                          )}
                        </TableCell>
                        <TableCell>
                          <StatusBadge status={invoice.status} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={(event) => {
                              event.stopPropagation();
                              setOpenInvoiceId(invoice.id);
                            }}
                          >
                            {canManage ? "Manage" : "View"}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        )}

        {tab === "money" && (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Rent Schedule</CardTitle>
              </CardHeader>
              <CardContent>
                {rentSchedule.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    The schedule is seeded when the lease activates. Rent is
                    never edited in place, so an invoice for a past period keeps
                    the rate that applied then.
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
        )}

        {tab === "people" && <OccupantsCard pgId={pgId} leaseId={leaseId} />}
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

      <InvoicePanel
        key={openInvoice?.id ?? "none"}
        pgId={pgId}
        invoice={openInvoice ?? null}
        onClose={() => setOpenInvoiceId(null)}
        canManage={canManage}
        isOwner={isOwner}
      />

      <LeaseTransitionPanel
        pgId={pgId}
        lease={lease}
        transition={transition}
        onClose={() => setTransition(null)}
      />
    </>
  );
}
