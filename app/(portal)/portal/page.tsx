import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth.config";
import { formatDate, formatPeriod, formatPeso } from "@/lib/utils";

const apiUrl = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/$/, "");

type MeResponse = {
  tenant: { firstName: string; lastName: string; status: string };
  organization: { groupName: string; currencyCode: string };
  leases: {
    id: string;
    leaseNumber: string;
    status: string;
    startDate: string;
    endDate: string | null;
    billingDay: number;
    currentRent: number | null;
    unit: {
      unitName: string;
      occupancyMode: string;
      property: { propertyName: string; addressLine: string; city: string };
    };
    unitSlot: { slotLabel: string } | null;
  }[];
  balance: {
    outstanding: number;
    overdueInvoices: number;
    depositBalance: number;
    nextDue: {
      invoiceNumber: string | null;
      dueDate: string | null;
      balance: number;
      status: string;
      periodStart: string;
      periodEnd: string;
    } | null;
  };
};

type InvoiceRow = {
  id: string;
  invoiceNumber: string | null;
  status: string;
  periodStart: string;
  periodEnd: string;
  dueDate: string | null;
  total: number;
  balance: number | null;
  lines: {
    id: string;
    lineType: string;
    description: string;
    amount: number;
  }[];
};

async function getJson<T>(path: string, accessToken?: string): Promise<T | null> {
  if (!accessToken || !apiUrl) return null;
  try {
    const res = await fetch(`${apiUrl}${path}`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = await res.json();
    return (json.data ?? json) as T;
  } catch {
    return null;
  }
}

const STATUS_STYLES: Record<string, string> = {
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  ISSUED: "bg-slate-100 text-slate-700 ring-slate-200",
  PARTIAL: "bg-amber-50 text-amber-700 ring-amber-200",
  OVERDUE: "bg-red-50 text-red-700 ring-red-200",
  VOID: "bg-slate-50 text-slate-400 ring-slate-200",
};

function Badge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${
        STATUS_STYLES[status] ?? "bg-slate-100 text-slate-700 ring-slate-200"
      }`}
    >
      {status.toLowerCase().replace(/_/g, " ")}
    </span>
  );
}

export default async function PortalPage() {
  const session = await getServerSession(authOptions);
  const accessToken = (session as { accessToken?: string } | null)?.accessToken;

  const me = await getJson<MeResponse>("/me", accessToken);
  const invoices = (await getJson<InvoiceRow[]>("/me/invoices", accessToken)) ?? [];

  // A user whose account exists but is not yet linked to a tenant record: the
  // landlord has not sent the portal invitation.
  if (!me) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-6">
        <h1 className="text-lg font-semibold text-slate-900">
          Your tenancy is not linked yet
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          We could not find a tenant record for this account. Ask your landlord
          to send you a portal invitation, then sign in again.
        </p>
      </div>
    );
  }

  const liveLease = me.leases[0];
  const { balance } = me;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-slate-900">
          Hello, {me.tenant.firstName}
        </h1>
        <p className="text-sm text-slate-600">{me.organization.groupName}</p>
      </div>

      {/* What is owed, first — this is the question the portal exists to answer. */}
      <section
        className={`rounded-lg border p-5 ${
          balance.overdueInvoices > 0
            ? "border-red-200 bg-red-50"
            : balance.outstanding > 0
              ? "border-amber-200 bg-amber-50"
              : "border-emerald-200 bg-emerald-50"
        }`}
      >
        <p className="text-sm font-medium text-slate-700">Amount due</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums text-slate-900">
          {formatPeso(balance.outstanding)}
        </p>
        {balance.nextDue ? (
          <p className="mt-2 text-sm text-slate-700">
            Next: {balance.nextDue.invoiceNumber ?? "invoice"} for{" "}
            {formatPeriod(balance.nextDue.periodStart, balance.nextDue.periodEnd)}
            {balance.nextDue.dueDate
              ? `, due ${formatDate(balance.nextDue.dueDate)}`
              : ""}
            .
          </p>
        ) : (
          <p className="mt-2 text-sm text-slate-700">
            Nothing outstanding. You are all paid up.
          </p>
        )}
        {balance.overdueInvoices > 0 && (
          <p className="mt-1 text-sm font-medium text-red-700">
            {balance.overdueInvoices} invoice
            {balance.overdueInvoices === 1 ? " is" : "s are"} past due.
          </p>
        )}
      </section>

      {liveLease ? (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Your home</h2>
          <dl className="mt-3 grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Unit</dt>
              <dd className="text-sm text-slate-900">
                {liveLease.unit.unitName}
                {liveLease.unitSlot ? ` · ${liveLease.unitSlot.slotLabel}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Property</dt>
              <dd className="text-sm text-slate-900">
                {liveLease.unit.property.propertyName}, {liveLease.unit.property.city}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Monthly rent</dt>
              <dd className="text-sm tabular-nums text-slate-900">
                {formatPeso(liveLease.currentRent)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Billing day</dt>
              <dd className="text-sm text-slate-900">
                {liveLease.billingDay} of each month
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Lease</dt>
              <dd className="text-sm text-slate-900">
                {liveLease.leaseNumber} · <Badge status={liveLease.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Term</dt>
              <dd className="text-sm text-slate-900">
                {formatDate(liveLease.startDate)}
                {liveLease.endDate ? ` – ${formatDate(liveLease.endDate)}` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Deposit held</dt>
              <dd className="text-sm tabular-nums text-slate-900">
                {formatPeso(balance.depositBalance)}
              </dd>
            </div>
          </dl>
        </section>
      ) : (
        <section className="rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="text-sm font-semibold text-slate-900">Your home</h2>
          <p className="mt-2 text-sm text-slate-600">
            You have no active lease right now.
          </p>
        </section>
      )}

      <section className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Your bills</h2>
          <p className="text-xs text-slate-500">
            Every charge, itemized — rent, add-ons, utilities and fees.
          </p>
        </div>
        {invoices.length === 0 ? (
          <p className="px-5 py-6 text-sm text-slate-600">
            No bills have been issued yet.
          </p>
        ) : (
          <ul className="divide-y divide-slate-200">
            {invoices.map((invoice) => (
              <li key={invoice.id} className="px-5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-slate-900">
                      {invoice.invoiceNumber ?? "Draft"}{" "}
                      <Badge status={invoice.status} />
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatPeriod(invoice.periodStart, invoice.periodEnd)}
                      {invoice.dueDate
                        ? ` · due ${formatDate(invoice.dueDate)}`
                        : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-semibold tabular-nums text-slate-900">
                      {formatPeso(invoice.total)}
                    </p>
                    {invoice.balance != null && invoice.balance > 0 && (
                      <p className="text-xs tabular-nums text-red-700">
                        {formatPeso(invoice.balance)} still owed
                      </p>
                    )}
                  </div>
                </div>
                <ul className="mt-3 space-y-1">
                  {invoice.lines.map((line) => (
                    <li
                      key={line.id}
                      className="flex justify-between gap-4 text-xs text-slate-600"
                    >
                      <span>{line.description}</span>
                      <span className="tabular-nums">{formatPeso(line.amount)}</span>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/*
        Paying from the portal, uploading a cash/transfer proof and downloading
        a receipt are Phase 3. Saying so is better than a dead button.
      */}
      <p className="text-xs text-slate-500">
        Paying online, uploading proof of a cash or transfer payment, and
        downloading receipts are coming next. For now, pay your landlord as you
        do today — recorded payments appear here.
      </p>
    </div>
  );
}
