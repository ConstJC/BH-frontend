"use client";

import { useState } from "react";
import { ClipboardCheck, ExternalLink } from "lucide-react";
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
import { cn, formatDate, formatPeso, toFiniteNumber } from "@/lib/utils";
import type { Lease } from "@/types/domain.types";
import { CollectDepositPanel } from "./CollectDepositPanel";
import { InspectionPanel } from "./InspectionPanel";
import { SettleDepositPanel } from "./SettleDepositPanel";

const ENTRY_LABEL: Record<string, string> = {
  COLLECTED: "Collected",
  DEDUCTION: "Deducted",
  REFUND: "Refunded",
  FORFEITURE: "Kept",
  APPLIED_TO_RENT: "Applied to rent",
  CARRIED_FORWARD: "Carried forward",
};

const INSPECTABLE = ["ACTIVE", "EXPIRED", "TERMINATED"];
const ENDED = ["EXPIRED", "TERMINATED"];

const CONDITION_STYLE: Record<string, string> = {
  GOOD: "bg-success-100 text-success-700",
  FAIR: "bg-warning-100 text-warning-700",
  DAMAGED: "bg-danger-100 text-danger-700",
};

/**
 * Everything about what happens to the deposit when the tenant leaves: the
 * ledger, the inspection that justifies deductions, and the actions to settle
 * it down to zero so the lease can be closed.
 */
export function DepositSection({
  pgId,
  lease,
  canManage,
}: {
  pgId: string;
  lease: Lease;
  canManage: boolean;
}) {
  const [settling, setSettling] = useState(false);
  const [inspecting, setInspecting] = useState(false);
  const [collecting, setCollecting] = useState(false);
  const [settleKey, setSettleKey] = useState(0);

  const ledger = lease.depositLedger ?? [];
  const inspections = lease.moveOutInspections ?? [];
  const latest = inspections[0];
  const balance = toFiniteNumber(
    lease.depositBalance ??
      ledger.reduce((sum, e) => sum + Number(e.amount), 0),
  );
  const collected = ledger
    .filter((entry) => Number(entry.amount) > 0)
    .reduce((sum, entry) => sum + Number(entry.amount), 0);
  const heldPct =
    collected > 0 ? Math.min(100, (balance / collected) * 100) : 0;
  const proposed = (latest?.items ?? []).reduce(
    (sum, item) => sum + toFiniteNumber(item.proposedDeduction),
    0,
  );
  const ended = ENDED.includes(lease.status);
  const agreed = toFiniteNumber(lease.securityDeposit);
  const toRecord = Math.max(0, Math.round((agreed - collected) * 100) / 100);
  const canCollect =
    canManage &&
    toRecord > 0 &&
    ["PENDING_MOVE_IN", "ACTIVE"].includes(lease.status);

  return (
    <div className="space-y-6">
      {ended && balance !== 0 && (
        <p className="rounded-xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm text-slate-700">
          <span className="font-semibold">Next:</span>{" "}
          {latest
            ? "apply the deductions, then refund the rest to close the lease."
            : "record the move-out inspection, then settle the deposit to close the lease."}
        </p>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Deposit</CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              {canCollect && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setCollecting(true)}
                >
                  Record deposit paid outside the app
                </Button>
              )}
              {canManage && balance > 0 && (
                <Button
                  type="button"
                  onClick={() => {
                    setSettleKey((k) => k + 1);
                    setSettling(true);
                  }}
                >
                  Settle deposit
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-slate-500">Agreed</p>
              <p className="text-lg font-semibold tabular-nums">
                {formatPeso(lease.securityDeposit)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Collected</p>
              <p className="text-lg font-semibold tabular-nums">
                {formatPeso(collected)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Held now</p>
              <p
                className={cn(
                  "text-lg font-bold tabular-nums",
                  balance > 0 ? "text-primary-700" : "text-success-700",
                )}
              >
                {formatPeso(balance)}
              </p>
            </div>
          </div>
          {collected > 0 && (
            <div
              className="h-2 overflow-hidden rounded-full bg-slate-100"
              role="img"
              aria-label={`${Math.round(heldPct)}% of the deposit is still held`}
            >
              <div
                className="h-full rounded-full bg-primary-600"
                style={{ width: `${heldPct}%` }}
              />
            </div>
          )}

          {ledger.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">
              No deposit movements yet.{" "}
              {agreed > 0
                ? "The deposit appears here once its invoice is paid. If the tenant handed it over outside the app, record it yourself."
                : "This lease has no security deposit."}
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
                {ledger.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell>{formatDate(entry.createdAt)}</TableCell>
                    <TableCell className="font-medium">
                      {ENTRY_LABEL[entry.entryType] ?? entry.entryType}
                    </TableCell>
                    <TableCell className="text-slate-600">
                      {entry.reason ?? "—"}
                      {entry.evidenceUrl && (
                        <a
                          href={entry.evidenceUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-2 inline-flex items-center gap-0.5 text-xs text-primary-700 hover:underline"
                        >
                          photo <ExternalLink className="size-3" />
                        </a>
                      )}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right font-medium tabular-nums",
                        Number(entry.amount) < 0
                          ? "text-danger-600"
                          : "text-slate-900",
                      )}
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

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Move-out inspection</CardTitle>
            {canManage && INSPECTABLE.includes(lease.status) && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setInspecting(true)}
              >
                <ClipboardCheck className="mr-2 size-4" />
                {latest ? "Inspect again" : "Record inspection"}
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {!latest ? (
            <p className="py-4 text-center text-sm text-slate-500">
              No inspection yet. A room-by-room record is what makes a deposit
              deduction easy to defend.
            </p>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                <span className="text-slate-600">
                  Inspected {formatDate(latest.inspectedAt)}
                </span>
                <span
                  className={cn(
                    "rounded-full px-2 py-0.5 text-xs font-medium",
                    latest.tenantAcknowledgedAt
                      ? "bg-success-100 text-success-700"
                      : "bg-slate-100 text-slate-600",
                  )}
                >
                  {latest.tenantAcknowledgedAt
                    ? `Tenant agreed ${formatDate(latest.tenantAcknowledgedAt)}`
                    : "Waiting for the tenant to review"}
                </span>
              </div>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {latest.items.map((item, index) => (
                  <li
                    key={`${item.area}-${index}`}
                    className="flex items-start justify-between gap-3 px-3 py-2.5 text-sm"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="font-medium text-slate-900">
                        {item.area}
                      </span>
                      {item.damageNote && (
                        <span className="block text-xs text-slate-500">
                          {item.damageNote}
                        </span>
                      )}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-xs font-medium",
                        CONDITION_STYLE[item.condition] ??
                          "bg-slate-100 text-slate-600",
                      )}
                    >
                      {item.condition.toLowerCase()}
                    </span>
                    <span className="w-24 text-right tabular-nums text-slate-900">
                      {toFiniteNumber(item.proposedDeduction) > 0
                        ? formatPeso(item.proposedDeduction)
                        : "—"}
                    </span>
                  </li>
                ))}
              </ul>
              {proposed > 0 && (
                <p className="text-sm text-slate-600">
                  Proposed deductions total{" "}
                  <span className="font-semibold text-slate-900">
                    {formatPeso(proposed)}
                  </span>
                  . Nothing is deducted until you record it under Settle
                  deposit.
                </p>
              )}
              {inspections.length > 1 && (
                <p className="text-xs text-slate-500">
                  {inspections.length - 1} earlier inspection
                  {inspections.length === 2 ? "" : "s"} on file.
                </p>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {canManage && (
        <>
          <SettleDepositPanel
            key={`${lease.id}-${settleKey}-${balance}`}
            pgId={pgId}
            lease={lease}
            balance={balance}
            inspection={latest}
            open={settling}
            onClose={() => setSettling(false)}
          />
          <CollectDepositPanel
            key={`${lease.id}-${toRecord}`}
            pgId={pgId}
            leaseId={lease.id}
            outstanding={toRecord}
            open={collecting}
            onClose={() => setCollecting(false)}
          />
          <InspectionPanel
            pgId={pgId}
            leaseId={lease.id}
            open={inspecting}
            onClose={() => setInspecting(false)}
          />
        </>
      )}
    </div>
  );
}
