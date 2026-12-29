"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Ban, FilePlus2, HandCoins, Send, Trash2 } from "lucide-react";
import { SlideOver } from "@/components/common/SlideOver";
import { StatusBadge } from "@/components/common/StatusBadge";
import { OptionSelect } from "@/components/ui/option-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiError } from "@/lib/api/client";
import {
  useAddInvoiceLine,
  useCreditInvoice,
  useIssueInvoice,
  useRemoveInvoiceLine,
  useVoidInvoice,
} from "@/features/landlord/hooks/usePayments";
import {
  cn,
  formatPeriod,
  formatPeso,
  selectAll,
  tidyAmount,
  toFiniteNumber,
} from "@/lib/utils";
import type { Invoice, InvoiceLineType } from "@/types/domain.types";

const ADDABLE_LINES: Array<{ value: InvoiceLineType; label: string }> = [
  { value: "ADJUSTMENT", label: "Other charge" },
  { value: "ADDON_FLAT", label: "Fixed fee (key, parking…)" },
  { value: "LATE_FEE", label: "Late fee" },
  { value: "TERMINATION_FEE", label: "Termination fee" },
];

const day = (value?: string | null) =>
  value
    ? new Date(value).toLocaleDateString("en-PH", {
        month: "short",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      })
    : "—";

function Section({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-200 p-4">
      <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
        {icon}
        {title}
      </h4>
      {children}
    </section>
  );
}

/**
 * One invoice, with the correction that fits its state: a draft takes charges
 * and gets issued; an issued bill is never edited, so it is credited (or voided
 * by the owner while no payment sits on it).
 */
export function InvoicePanel({
  pgId,
  invoice,
  onClose,
  canManage,
  isOwner,
}: {
  pgId: string;
  invoice: Invoice | null;
  onClose: () => void;
  canManage: boolean;
  isOwner: boolean;
}) {
  const issue = useIssueInvoice(pgId);
  const addLine = useAddInvoiceLine(pgId);
  const removeLine = useRemoveInvoiceLine(pgId);
  const credit = useCreditInvoice(pgId);
  const voidInvoice = useVoidInvoice(pgId);

  const [lineType, setLineType] = useState<InvoiceLineType>("ADJUSTMENT");
  const [lineText, setLineText] = useState("");
  const [lineAmount, setLineAmount] = useState("");
  const [creditAmount, setCreditAmount] = useState("");
  const [creditReason, setCreditReason] = useState("");
  const [voidReason, setVoidReason] = useState("");
  const [confirmVoid, setConfirmVoid] = useState(false);

  const fail = (error: unknown, fallback: string) =>
    toast.error(getApiError(error).message || fallback);

  if (!invoice) {
    return (
      <SlideOver open={false} onClose={onClose} title="Invoice">
        {null}
      </SlideOver>
    );
  }

  const isDraft = invoice.status === "DRAFT";
  const isVoid = invoice.status === "VOID";
  const balance = toFiniteNumber(
    invoice.balance ?? invoice.total - invoice.amountPaid,
  );
  const paid = toFiniteNumber(invoice.amountPaid);
  const total = toFiniteNumber(invoice.total);
  const busy =
    issue.isPending ||
    addLine.isPending ||
    removeLine.isPending ||
    credit.isPending ||
    voidInvoice.isPending;

  const submitLine = (event: FormEvent) => {
    event.preventDefault();
    const rate = Number(lineAmount);
    if (!lineText.trim() || !Number.isFinite(rate) || rate === 0) {
      toast.error("Describe the charge and enter an amount.");
      return;
    }
    addLine.mutate(
      {
        invoiceId: invoice.id,
        lineType,
        description: lineText.trim(),
        quantity: 1,
        unitRate: rate,
      },
      {
        onSuccess: () => {
          toast.success("Charge added.");
          setLineText("");
          setLineAmount("");
        },
        onError: (error) => fail(error, "Could not add the charge."),
      },
    );
  };

  const submitCredit = (event: FormEvent) => {
    event.preventDefault();
    const amount = Number(creditAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      toast.error("Enter the amount to credit.");
      return;
    }
    if (amount > total) {
      toast.error(
        `A credit cannot be more than the invoice (${formatPeso(total)}).`,
      );
      return;
    }
    if (creditReason.trim().length < 3) {
      toast.error("Say why, so the tenant's next bill makes sense.");
      return;
    }
    credit.mutate(
      { invoiceId: invoice.id, amount, reason: creditReason.trim() },
      {
        onSuccess: () => {
          toast.success("Credit added to the next invoice.");
          setCreditAmount("");
          setCreditReason("");
        },
        onError: (error) => fail(error, "Could not add the credit."),
      },
    );
  };

  const submitVoid = () => {
    if (voidReason.trim().length < 3) {
      toast.error("Give a reason for voiding this invoice.");
      return;
    }
    voidInvoice.mutate(
      { invoiceId: invoice.id, reason: voidReason.trim() },
      {
        onSuccess: () => {
          toast.success("Invoice voided.");
          setConfirmVoid(false);
          setVoidReason("");
        },
        onError: (error) => fail(error, "Could not void the invoice."),
      },
    );
  };

  return (
    <SlideOver
      open
      onClose={onClose}
      title={invoice.invoiceNumber ?? "Draft invoice"}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-slate-600">
            {formatPeriod(invoice.periodStart, invoice.periodEnd)}
            {invoice.dueDate ? ` · due ${day(invoice.dueDate)}` : ""}
          </p>
          <StatusBadge status={invoice.status} />
        </div>

        {isVoid && invoice.voidReason && (
          <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
            Voided: {invoice.voidReason}
          </p>
        )}

        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {invoice.lines.map((line) => (
            <li
              key={line.id}
              className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-slate-900">{line.description}</span>
                <span className="text-xs text-slate-500">
                  {line.lineType.replace(/_/g, " ").toLowerCase()}
                </span>
              </span>
              <span
                className={cn(
                  "tabular-nums",
                  toFiniteNumber(line.amount) < 0
                    ? "text-success-700"
                    : "text-slate-900",
                )}
              >
                {formatPeso(line.amount)}
              </span>
              {isDraft && canManage && (
                <button
                  type="button"
                  aria-label={`Remove ${line.description}`}
                  disabled={busy}
                  onClick={() =>
                    removeLine.mutate(
                      { invoiceId: invoice.id, lineId: line.id },
                      {
                        onError: (error) =>
                          fail(error, "Could not remove the charge."),
                      },
                    )
                  }
                  className="text-slate-400 hover:text-danger-600 disabled:opacity-50"
                >
                  <Trash2 className="size-4" />
                </button>
              )}
            </li>
          ))}
          {invoice.lines.length === 0 && (
            <li className="px-3 py-4 text-center text-sm text-slate-500">
              No charges yet.
            </li>
          )}
        </ul>

        <dl className="space-y-1 text-sm">
          <div className="flex justify-between">
            <dt className="text-slate-600">Total</dt>
            <dd className="tabular-nums">{formatPeso(total)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-slate-600">Paid</dt>
            <dd className="tabular-nums">{formatPeso(paid)}</dd>
          </div>
          <div className="flex justify-between border-t border-slate-200 pt-1 font-semibold">
            <dt>Still owed</dt>
            <dd className="tabular-nums">{formatPeso(isVoid ? 0 : balance)}</dd>
          </div>
        </dl>

        {!canManage ? null : isDraft ? (
          <>
            <Section
              icon={<FilePlus2 className="size-4 text-slate-500" />}
              title="Add a charge"
            >
              <form onSubmit={submitLine} className="space-y-3">
                <OptionSelect
                  value={lineType}
                  onChange={(event) =>
                    setLineType(event.target.value as InvoiceLineType)
                  }
                  aria-label="Kind of charge"
                >
                  {ADDABLE_LINES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </OptionSelect>
                <Input
                  value={lineText}
                  onChange={(event) => setLineText(event.target.value)}
                  placeholder="What is it for? The tenant sees this."
                  maxLength={500}
                />
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={lineAmount}
                  onFocus={selectAll}
                  onBlur={(event) =>
                    setLineAmount(tidyAmount(event.target.value))
                  }
                  onChange={(event) => setLineAmount(event.target.value)}
                  placeholder="Amount (₱)"
                />
                <Button type="submit" variant="outline" disabled={busy}>
                  Add charge
                </Button>
              </form>
            </Section>
            <Button
              type="button"
              className="w-full"
              disabled={busy || invoice.lines.length === 0}
              onClick={() =>
                issue.mutate(invoice.id, {
                  onSuccess: () => toast.success("Invoice issued."),
                  onError: (error) =>
                    fail(error, "Could not issue the invoice."),
                })
              }
            >
              <Send className="mr-2 size-4" />
              Issue invoice
            </Button>
            <p className="text-xs text-slate-500">
              Issuing freezes the charges, numbers the invoice and notifies the
              tenant. After that, fix mistakes with a credit.
            </p>
          </>
        ) : isVoid ? null : (
          <>
            <Section
              icon={<HandCoins className="size-4 text-slate-500" />}
              title="Credit the tenant"
            >
              <form onSubmit={submitCredit} className="space-y-3">
                <p className="text-xs text-slate-500">
                  Issued invoices are never edited. A credit is taken off the
                  tenant&apos;s next invoice instead.
                </p>
                <Input
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  value={creditAmount}
                  onFocus={selectAll}
                  onBlur={(event) =>
                    setCreditAmount(tidyAmount(event.target.value))
                  }
                  onChange={(event) => setCreditAmount(event.target.value)}
                  placeholder={`Amount, up to ${formatPeso(total)}`}
                />
                <Input
                  value={creditReason}
                  onChange={(event) => setCreditReason(event.target.value)}
                  placeholder="Reason, e.g. meter misread"
                  maxLength={500}
                />
                <Button type="submit" variant="outline" disabled={busy}>
                  Add credit
                </Button>
              </form>
            </Section>

            {isOwner && (
              <Section
                icon={<Ban className="size-4 text-danger-600" />}
                title="Void this invoice"
              >
                {paid > 0 ? (
                  <p className="text-sm text-slate-600">
                    Payments are already on this invoice, so it can&apos;t be
                    voided. Credit it instead.
                  </p>
                ) : confirmVoid ? (
                  <div className="space-y-3">
                    <Input
                      value={voidReason}
                      onChange={(event) => setVoidReason(event.target.value)}
                      placeholder="Why is it being voided?"
                      maxLength={500}
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        variant="destructive"
                        disabled={busy}
                        onClick={submitVoid}
                      >
                        Void invoice
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setConfirmVoid(false)}
                      >
                        Keep it
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <p className="mb-3 text-xs text-slate-500">
                      For a bill issued by mistake. The tenant stops owing it.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setConfirmVoid(true)}
                    >
                      Void…
                    </Button>
                  </>
                )}
              </Section>
            )}
          </>
        )}
      </div>
    </SlideOver>
  );
}
