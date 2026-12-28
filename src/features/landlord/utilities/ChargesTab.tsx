"use client";

import { useState } from "react";
import { toast } from "sonner";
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
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { StatusBadge } from "@/components/common/StatusBadge";
import { utilitiesApi } from "@/lib/api/utilities.api";
import { formatPeso } from "@/lib/utils";
import {
  useUtilityAction,
  useUtilityQuery,
} from "@/features/landlord/hooks/useUtilities";
import type { OrgRole } from "@/types/domain.types";
import type { AllocationShare, UtilityAccount } from "@/types/utility.types";
import { day } from "./fields";

export function ChargesTab({
  pgId,
  propertyId,
  role,
}: {
  pgId: string;
  propertyId: string;
  role: OrgRole | undefined;
}) {
  const { data: accounts, isLoading } = useUtilityQuery(
    pgId,
    ["accounts", propertyId],
    () => utilitiesApi.accounts(pgId, propertyId),
  );

  if (isLoading) return <TableSkeleton />;
  if (!accounts?.length) {
    return (
      <EmptyState
        title="No utility accounts yet"
        description="Create one on the Setup tab to price your readings."
      />
    );
  }

  return (
    <div className="space-y-6">
      {accounts.map((account) => (
        <AccountRuns
          key={account.id}
          pgId={pgId}
          account={account}
          role={role}
        />
      ))}
    </div>
  );
}

function AccountRuns({
  pgId,
  account,
  role,
}: {
  pgId: string;
  account: UtilityAccount;
  role: OrgRole | undefined;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const canManage = role === "OWNER" || role === "ADMIN";
  const { run, pending } = useUtilityAction(pgId);
  const { data: runs } = useUtilityQuery(pgId, ["runs", account.id], () =>
    utilitiesApi.runs(pgId, account.id),
  );
  // Voided runs billed nothing; listing them only buries the live ones.
  const live = (runs ?? []).filter((item) => item.status !== "VOID");
  const openId =
    selected ?? live.find((item) => item.status === "DRAFT")?.id ?? null;

  const compute = () =>
    void run(async () => {
      const result = await utilitiesApi.computeRun(pgId, account.id);
      if (result.run) setSelected(result.run.id);
      else toast.info("No unbilled readings to charge yet.");
    });

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">
            {account.name}
            <span className="ml-2 text-sm font-normal text-slate-500">
              {account.tariffRate ? formatPeso(account.tariffRate) : "Rate not set"}{" "}
              per{" "}
              {account.addonCatalog.unitOfMeasure ?? "unit"}
            </span>
          </CardTitle>
          {canManage && (
            <Button onClick={compute} disabled={pending}>
              Compute charges
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {live.length === 0 ? (
          <p className="text-sm text-slate-500">
            No charges yet. Record readings, then compute.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {live.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => setSelected(item.id)}
                  className="flex w-full flex-wrap items-center justify-between gap-2 py-2 text-left text-sm hover:bg-slate-50"
                >
                  <span>
                    {day(item.periodStart)} – {day(item.periodEnd)}
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="tabular-nums">
                      {formatPeso(item.tenantBilledAmount)}
                    </span>
                    <StatusBadge
                      status={item.status === "DRAFT" ? "DRAFT" : "CONFIRMED"}
                      label={
                        item.status === "DRAFT" ? "To review" : "Finalized"
                      }
                    />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {openId && <RunDetail pgId={pgId} runId={openId} role={role} />}
      </CardContent>
    </Card>
  );
}

function who(share: AllocationShare): string {
  if (!share.lease) return "Vacant";
  const { firstName, lastName } = share.lease.tenant;
  return `${firstName} ${lastName}`;
}

const CHARGED_TO: Record<AllocationShare["disposition"], string> = {
  BILL_TENANT: "Tenant invoice",
  OWNER_ABSORBS: "You (owner)",
  DEPOSIT_DEDUCTION: "Deposit (deduct by hand)",
};

function RunDetail({
  pgId,
  runId,
  role,
}: {
  pgId: string;
  runId: string;
  role: OrgRole | undefined;
}) {
  const [confirm, setConfirm] = useState<"finalize" | "void" | null>(null);
  const { run, pending } = useUtilityAction(pgId);
  const { data } = useUtilityQuery(pgId, ["run", runId], () =>
    utilitiesApi.run(pgId, runId),
  );
  if (!data) return <p className="text-sm text-slate-500">Loading…</p>;
  if (data.status === "VOID") return null;

  const canFinalize =
    data.status === "DRAFT" && (role === "OWNER" || role === "ADMIN");

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 p-3">
      {data.alerts.length > 0 && (
        <ul className="space-y-1 text-sm">
          {data.alerts.map((alert) => (
            <li
              key={`${alert.code}-${alert.subject}`}
              className={
                alert.severity === "INFO"
                  ? "text-slate-500"
                  : "font-medium text-warning-700"
              }
            >
              {alert.subject}
            </li>
          ))}
        </ul>
      )}
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Room</TableHead>
            <TableHead>Who</TableHead>
            <TableHead>Days</TableHead>
            <TableHead className="text-right">
              Usage ({data.account.addonCatalog.unitOfMeasure ?? "unit"})
            </TableHead>
            <TableHead className="text-right">Amount</TableHead>
            <TableHead>Charged to</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {data.shares.map((share) => (
            <TableRow key={share.id}>
              <TableCell>{share.unitName}</TableCell>
              <TableCell>{who(share)}</TableCell>
              <TableCell className="whitespace-nowrap">
                {day(share.segmentStart)} – {day(share.segmentEnd)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {Number(share.quantity)}
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatPeso(share.amount)}
              </TableCell>
              <TableCell>{CHARGED_TO[share.disposition]}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-slate-600">
          Tenants {formatPeso(data.tenantBilledAmount)} · Owner{" "}
          {formatPeso(data.ownerAbsorbedAmount)}
        </span>
        <span className="flex gap-2">
          {role === "OWNER" && (
            <Button
              variant="outline"
              disabled={pending}
              onClick={() => setConfirm("void")}
            >
              Void
            </Button>
          )}
          {canFinalize && (
            <Button disabled={pending} onClick={() => setConfirm("finalize")}>
              Finalize
            </Button>
          )}
        </span>
      </div>
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => !open && setConfirm(null)}
        title={confirm === "void" ? "Void these charges?" : "Finalize charges?"}
        description={
          confirm === "void"
            ? "The readings are released so you can compute them again."
            : "They will be added to the tenants' next draft invoices."
        }
        confirmLabel={confirm === "void" ? "Void" : "Finalize"}
        onConfirm={() => {
          const action = confirm;
          setConfirm(null);
          void run(
            () =>
              action === "void"
                ? utilitiesApi.voidRun(pgId, runId)
                : utilitiesApi.finalizeRun(pgId, runId),
            action === "void" ? "Charges voided" : "Charges finalized",
          );
        }}
      />
    </div>
  );
}
