"use client";

import { useMemo, useRef, useState } from "react";
import { Camera, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { utilitiesApi } from "@/lib/api/utilities.api";
import { runBilling } from "@/lib/api/landlord.api";
import { cn, formatPeso, todayLocalISO } from "@/lib/utils";
import {
  useUtilityAction,
  useUtilityQuery,
} from "@/features/landlord/hooks/useUtilities";
import type { OrgRole } from "@/types/domain.types";
import type {
  AllocationRunSummary,
  RecordReadingsResult,
  SettleStatus,
  UtilityAccount,
  WorklistMeter,
} from "@/types/utility.types";
import { day, Field } from "./fields";

type Step = "read" | "check" | "bill";

const DECIMAL = /^\d{1,8}(\.\d{1,4})?$/;

/** More than double the room's usual use, once there is a usual. */
function isHigh(usage: number, average: string | null) {
  if (average === null) return false;
  const usual = Number(average);
  return usual > 0 ? usage > usual * 2 : usage > 0;
}

type AccountMonth = {
  account: UtilityAccount;
  latest: AllocationRunSummary | null;
  /** Finalized charges still waiting to join a tenant's invoice. */
  pendingAmount: number;
  pendingTenants: number;
};

async function loadMonth(
  pgId: string,
  accounts: UtilityAccount[],
): Promise<AccountMonth[]> {
  return Promise.all(
    accounts
      .filter((account) => account.isActive)
      .map(async (account) => {
        const runs = (await utilitiesApi.runs(pgId, account.id)).filter(
          (run) => run.status !== "VOID",
        );
        const finalized = runs
          .filter((run) => run.status === "FINALIZED")
          .slice(0, 3);
        const details = await Promise.all(
          finalized.map((run) => utilitiesApi.run(pgId, run.id)),
        );
        const waiting = details
          .flatMap((run) => run.shares)
          .filter(
            (share) =>
              share.disposition === "BILL_TENANT" && !share.invoiceLineId,
          );
        return {
          account,
          latest: runs[0] ?? null,
          pendingAmount: waiting.reduce(
            (sum, share) => sum + Number(share.amount),
            0,
          ),
          pendingTenants: new Set(waiting.map((share) => share.lease?.id)).size,
        };
      }),
  );
}

type Health = "RATE" | "REVIEW" | "WAITING" | "OK";

function healthOf({ account, latest }: AccountMonth): Health {
  if (!account.tariffRate) return "RATE";
  if (latest?.status !== "DRAFT") return "OK";
  const odd = latest.alerts.some((alert) => alert.severity !== "INFO");
  if (odd || !account.autoFinalize) return "REVIEW";
  return latest.alerts.length > 0 ? "WAITING" : "REVIEW";
}

const SETTLED_TEXT: Record<SettleStatus, string> = {
  FINALIZED: "charges are final and will join the next invoices",
  REVIEW: "charges are ready for you to check",
  INCOMPLETE: "waiting for the other rooms to be read",
  RATE_NEEDED: "needs a rate before it can be charged",
  NOTHING_TO_CHARGE: "nothing new to charge",
  ERROR: "could not work out the charges, try Check again",
};

/**
 * The monthly routine in three steps: 1 Read the meters, 2 Check the charges,
 * 3 Bill them. Staff only ever see step 1.
 */
export function ThisMonthTab({
  pgId,
  propertyId,
  canManage,
  role,
  onSetup,
  onAdvanced,
}: {
  pgId: string;
  propertyId: string;
  canManage: boolean;
  role: OrgRole | undefined;
  onSetup: () => void;
  onAdvanced: () => void;
}) {
  const { data: meters, isLoading } = useUtilityQuery(
    pgId,
    ["worklist", propertyId],
    () => utilitiesApi.worklist(pgId, propertyId),
  );
  const { data: accounts } = useUtilityQuery(
    pgId,
    ["accounts", propertyId],
    () => utilitiesApi.accounts(pgId, propertyId),
    canManage,
  );
  const { data: months } = useUtilityQuery(
    pgId,
    ["month", propertyId],
    () => loadMonth(pgId, accounts ?? []),
    canManage && Boolean(accounts),
  );
  const [picked, setPicked] = useState<Step | null>(null);

  if (isLoading) return <TableSkeleton />;
  if (!meters?.length) {
    return (
      <EmptyState
        title="No meters yet"
        description={
          canManage
            ? "Set up water and electricity once, then this page walks you through each month."
            : "Ask the owner to set up the meters first."
        }
        action={
          canManage ? (
            <Button onClick={onSetup}>Set up utilities</Button>
          ) : undefined
        }
      />
    );
  }

  const done = meters.filter((meter) => meter.readThisMonth).length;
  const readDone = done === meters.length;
  const health = (months ?? []).map(healthOf);
  const needLook = health.filter((h) => h === "RATE" || h === "REVIEW").length;
  const pendingAmount = (months ?? []).reduce(
    (sum, month) => sum + month.pendingAmount,
    0,
  );
  const next: Step | null = !readDone
    ? "read"
    : needLook > 0
      ? "check"
      : pendingAmount > 0
        ? "bill"
        : null;
  const step = canManage ? (picked ?? next ?? "read") : "read";

  return (
    <div className="space-y-4">
      {canManage && (
        <div className="grid gap-3 sm:grid-cols-3">
          <StepCard
            n={1}
            title="Read"
            detail={`${done} of ${meters.length} meters read`}
            complete={readDone}
            active={step === "read"}
            isNext={next === "read"}
            onClick={() => setPicked("read")}
          />
          <StepCard
            n={2}
            title="Check"
            detail={
              !months
                ? "Loading…"
                : needLook > 0
                  ? `${needLook} need${needLook === 1 ? "s" : ""} a look`
                  : readDone
                    ? "All clear"
                    : "After reading"
            }
            complete={readDone && Boolean(months) && needLook === 0}
            active={step === "check"}
            isNext={next === "check"}
            onClick={() => setPicked("check")}
          />
          <StepCard
            n={3}
            title="Bill"
            detail={
              pendingAmount > 0
                ? `${formatPeso(pendingAmount)} ready`
                : "Nothing waiting"
            }
            complete={pendingAmount === 0 && readDone && needLook === 0}
            active={step === "bill"}
            isNext={next === "bill"}
            onClick={() => setPicked("bill")}
          />
        </div>
      )}
      {canManage && next === null && (
        <p className="rounded-lg border border-success-200 bg-success-100 p-3 text-sm text-success-700">
          You are all caught up for this month.
        </p>
      )}

      {step === "read" && (
        <ReadStep
          pgId={pgId}
          propertyId={propertyId}
          meters={meters}
          accounts={accounts ?? []}
          canManage={canManage}
        />
      )}
      {step === "check" && canManage && (
        <CheckStep
          pgId={pgId}
          months={months}
          meters={meters}
          onAdvanced={onAdvanced}
        />
      )}
      {step === "bill" && canManage && (
        <BillStep
          pgId={pgId}
          months={months ?? []}
          isOwner={role === "OWNER"}
        />
      )}
    </div>
  );
}

function StepCard({
  n,
  title,
  detail,
  complete,
  active,
  isNext,
  onClick,
}: {
  n: number;
  title: string;
  detail: string;
  complete: boolean;
  active: boolean;
  isNext: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "step" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg border p-3 text-left transition-colors",
        active
          ? "border-primary-500 bg-primary-50"
          : "border-slate-200 bg-white hover:bg-slate-50",
      )}
    >
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
          complete
            ? "bg-success-100 text-success-700"
            : "bg-slate-100 text-slate-600",
        )}
      >
        {complete ? <Check className="size-4" /> : n}
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-900">
          {title}
          {isNext && (
            <span className="ml-2 rounded bg-primary-100 px-1.5 py-0.5 text-xs font-medium text-primary-700">
              Next
            </span>
          )}
        </span>
        <span className="block truncate text-sm text-slate-500">{detail}</span>
      </span>
    </button>
  );
}

// --- Step 1: Read -------------------------------------------------------------

function ReadStep({
  pgId,
  propertyId,
  meters,
  accounts,
  canManage,
}: {
  pgId: string;
  propertyId: string;
  meters: WorklistMeter[];
  accounts: UtilityAccount[];
  canManage: boolean;
}) {
  const [date, setDate] = useState(todayLocalISO());
  const [values, setValues] = useState<Record<string, string>>({});
  const [files, setFiles] = useState<Record<string, File>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [confirm, setConfirm] = useState<WorklistMeter[] | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const { run, pending } = useUtilityAction(pgId);

  const sections = useMemo(() => {
    const byUtility = new Map<string, WorklistMeter[]>();
    for (const meter of meters) {
      const list = byUtility.get(meter.addonCatalog.id) ?? [];
      list.push(meter);
      byUtility.set(meter.addonCatalog.id, list);
    }
    return [...byUtility.values()];
  }, [meters]);
  const rateOf = (meter: WorklistMeter) =>
    accounts.find(
      (account) =>
        account.addonCatalog.id === meter.addonCatalog.id && account.isActive,
    )?.tariffRate ?? null;

  const typed = meters.filter(
    (meter) => !meter.readThisMonth && values[meter.id]?.trim(),
  );
  const usageOf = (meter: WorklistMeter) =>
    Number(values[meter.id]) - Number(meter.lastReading?.currentReading ?? 0);

  function focusNext(list: WorklistMeter[], meterId: string) {
    const open = list.filter((meter) => !meter.readThisMonth);
    const index = open.findIndex((meter) => meter.id === meterId);
    inputs.current[open[index + 1]?.id ?? ""]?.focus();
  }

  async function save(skipConfirm = false) {
    const found: Record<string, string> = {};
    for (const meter of typed) {
      const text = values[meter.id].trim();
      const last = meter.lastReading;
      if (!DECIMAL.test(text)) {
        found[meter.id] = "Type a number, like 1250 or 1250.5";
      } else if (last && Number(text) < Number(last.currentReading)) {
        found[meter.id] =
          `Lower than the last reading (${Number(last.currentReading)}). If the meter was replaced, use Advanced, Setup.`;
      } else if (!canManage && last && !files[meter.id]) {
        found[meter.id] = "Take a photo of the meter";
      }
    }
    setErrors(found);
    if (Object.keys(found).length > 0) {
      toast.error("Fix the rooms marked in red, then save again.");
      return;
    }
    if (typed.length === 0) {
      toast.error("Type at least one reading first.");
      return;
    }
    const high = typed.filter((meter) =>
      isHigh(usageOf(meter), meter.recentUsageAverage),
    );
    if (high.length > 0 && !skipConfirm) {
      setConfirm(high);
      return;
    }

    let result: RecordReadingsResult | undefined;
    const ok = await run(async () => {
      const readings = [];
      for (const meter of typed) {
        const file = files[meter.id];
        readings.push({
          meterId: meter.id,
          currentReading: values[meter.id].trim(),
          photoKey: file
            ? (await utilitiesApi.uploadPhoto(pgId, file)).key
            : undefined,
        });
      }
      result = await utilitiesApi.recordReadings(pgId, propertyId, {
        readingDate: date,
        readings,
      });
    });
    if (!ok || !result) return;

    const failed = result.readings.flatMap((row) => (row.ok ? [] : [row]));
    const saved = result.readings
      .filter((row) => row.ok)
      .map((row) => row.meterId);
    setValues((all) => {
      const rest = { ...all };
      saved.forEach((id) => delete rest[id]);
      return rest;
    });
    setFiles((all) => {
      const rest = { ...all };
      saved.forEach((id) => delete rest[id]);
      return rest;
    });
    setErrors(
      Object.fromEntries(failed.map((row) => [row.meterId, row.message])),
    );

    if (saved.length > 0) {
      toast.success(
        `Saved ${saved.length} reading${saved.length === 1 ? "" : "s"}.`,
      );
    }
    if (failed.length > 0) {
      toast.error(
        `${failed.length} reading${failed.length === 1 ? " was" : "s were"} not saved. See the rooms marked in red.`,
      );
    }
    for (const charge of result.charges) {
      if (charge.status !== "NOTHING_TO_CHARGE") {
        toast.info(`${charge.name}: ${SETTLED_TEXT[charge.status]}`);
      }
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label="Reading date">
          <Input
            type="date"
            value={date}
            max={todayLocalISO()}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <Button
          onClick={() => void save()}
          disabled={pending || typed.length === 0}
        >
          {pending
            ? "Saving…"
            : typed.length > 0
              ? `Save ${typed.length} reading${typed.length === 1 ? "" : "s"}`
              : "Save all"}
        </Button>
      </div>

      {sections.map((list) => {
        const first = list[0];
        const unit = first.addonCatalog.unitOfMeasure ?? "units";
        const rate = rateOf(first);
        return (
          <Card key={first.addonCatalog.id}>
            <CardContent className="space-y-2 p-4">
              <h3 className="font-semibold text-slate-900">
                {first.addonCatalog.name}
                <span className="ml-2 text-sm font-normal text-slate-500">
                  {canManage
                    ? rate
                      ? `${formatPeso(rate)} per ${unit}`
                      : "rate not set yet"
                    : unit}
                </span>
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-slate-500">
                      <th className="py-2 pr-3 font-medium">Room</th>
                      <th className="px-2 py-2 font-medium">Last reading</th>
                      <th className="px-2 py-2 font-medium">Now ({unit})</th>
                      <th className="px-2 py-2 font-medium">Used</th>
                      <th className="px-2 py-2 font-medium">Photo</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {list.map((meter) => {
                      const text = values[meter.id] ?? "";
                      const valid = DECIMAL.test(text.trim());
                      const used = valid ? usageOf(meter) : null;
                      const high =
                        used !== null && isHigh(used, meter.recentUsageAverage);
                      const file = files[meter.id];
                      const last = meter.lastReading;
                      return (
                        <tr key={meter.id} className="align-top">
                          <td className="py-2 pr-3 font-medium text-slate-900">
                            {meter.unit?.unitName ?? "Building"}
                          </td>
                          <td className="px-2 py-2 text-slate-600">
                            {last ? (
                              <>
                                {Number(last.currentReading)}
                                <span className="block text-xs text-slate-400">
                                  {day(last.readingDate)}
                                </span>
                              </>
                            ) : (
                              "None yet"
                            )}
                          </td>
                          <td className="px-2 py-2">
                            {meter.readThisMonth ? (
                              <span className="flex items-center gap-1 text-success-700">
                                <Check className="size-4" /> Read
                              </span>
                            ) : (
                              <>
                                <Input
                                  ref={(element) => {
                                    inputs.current[meter.id] = element;
                                  }}
                                  inputMode="decimal"
                                  aria-label={`${meter.unit?.unitName ?? "Building"} ${meter.addonCatalog.name} reading`}
                                  value={text}
                                  onChange={(event) =>
                                    setValues((all) => ({
                                      ...all,
                                      [meter.id]: event.target.value,
                                    }))
                                  }
                                  onKeyDown={(event) => {
                                    if (event.key === "Enter") {
                                      event.preventDefault();
                                      focusNext(list, meter.id);
                                    }
                                  }}
                                  className={cn(
                                    "w-32",
                                    errors[meter.id] && "border-danger-500",
                                  )}
                                />
                                {errors[meter.id] && (
                                  <p className="mt-1 max-w-56 text-xs text-danger-700">
                                    {errors[meter.id]}
                                  </p>
                                )}
                              </>
                            )}
                          </td>
                          <td className="px-2 py-2 text-slate-700">
                            {used === null || meter.readThisMonth ? (
                              "—"
                            ) : used < 0 ? (
                              <span className="text-danger-700">Too low</span>
                            ) : (
                              <>
                                {Number(used.toFixed(4))} {unit}
                                {canManage && (
                                  <span className="block text-xs text-slate-500">
                                    {rate
                                      ? formatPeso(used * Number(rate))
                                      : "rate needed"}
                                  </span>
                                )}
                                {high && (
                                  <span className="block text-xs text-warning-700">
                                    Higher than usual
                                  </span>
                                )}
                              </>
                            )}
                          </td>
                          <td className="px-2 py-2">
                            {!meter.readThisMonth && (
                              <RowPhoto
                                file={file}
                                required={!canManage && Boolean(last)}
                                onChange={(next) =>
                                  setFiles((all) => {
                                    const rest = { ...all };
                                    if (next) rest[meter.id] = next;
                                    else delete rest[meter.id];
                                    return rest;
                                  })
                                }
                              />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        );
      })}

      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(open) => {
          if (!open) setConfirm(null);
        }}
        title="Some readings look high"
        description={`These rooms used more than double their usual: ${(
          confirm ?? []
        )
          .map((meter) => meter.unit?.unitName ?? meter.label)
          .join(", ")}. Save them anyway?`}
        confirmLabel="Save anyway"
        onConfirm={() => {
          setConfirm(null);
          void save(true);
        }}
      />
    </div>
  );
}

/** A camera button; the real input is hidden so it opens the phone camera. */
function RowPhoto({
  file,
  required,
  onChange,
}: {
  file: File | undefined;
  required: boolean;
  onChange: (file: File | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        aria-label="Photo of the meter"
        onChange={(event) => {
          onChange(event.target.files?.[0] ?? null);
          event.target.value = "";
        }}
      />
      <Button
        type="button"
        variant={file ? "default" : "outline"}
        size="sm"
        onClick={() => (file ? onChange(null) : input.current?.click())}
        title={file ? "Remove photo" : "Take a photo"}
      >
        <Camera className="size-4" />
        <span className="ml-1">
          {file ? "Added" : required ? "Required" : "Add"}
        </span>
      </Button>
    </>
  );
}

// --- Step 2: Check ------------------------------------------------------------

function CheckStep({
  pgId,
  months,
  meters,
  onAdvanced,
}: {
  pgId: string;
  months: AccountMonth[] | undefined;
  meters: WorklistMeter[];
  onAdvanced: () => void;
}) {
  if (!months) return <TableSkeleton />;
  if (months.length === 0) {
    return (
      <EmptyState
        title="No utilities are being charged"
        description="Set up water or electricity first."
      />
    );
  }
  return (
    <div className="space-y-3">
      {months.map((month) => (
        <CheckRow
          key={month.account.id}
          pgId={pgId}
          month={month}
          meters={meters.filter(
            (meter) => meter.addonCatalog.id === month.account.addonCatalog.id,
          )}
          onAdvanced={onAdvanced}
        />
      ))}
    </div>
  );
}

function CheckRow({
  pgId,
  month,
  meters,
  onAdvanced,
}: {
  pgId: string;
  month: AccountMonth;
  meters: WorklistMeter[];
  onAdvanced: () => void;
}) {
  const { account, latest } = month;
  const unit = account.addonCatalog.unitOfMeasure ?? "unit";
  const health = healthOf(month);
  const [rate, setRate] = useState("");
  const [bill, setBill] = useState("");
  const { run, pending } = useUtilityAction(pgId);

  // Units used so far this month by the rooms that were read.
  const usedThisMonth = meters
    .filter((meter) => meter.readThisMonth && meter.lastReading)
    .reduce(
      (sum, meter) =>
        sum +
        Number(meter.lastReading!.currentReading) -
        Number(meter.lastReading!.previousReading),
      0,
    );
  const suggested =
    DECIMAL.test(bill.trim()) && usedThisMonth > 0
      ? (Number(bill) / usedThisMonth).toFixed(4)
      : null;

  const applyRate = (value: string) =>
    void run(async () => {
      await utilitiesApi.updateAccount(pgId, account.id, {
        version: account.version,
        tariffRate: value,
      });
      await utilitiesApi.computeRun(pgId, account.id);
    }, `${account.name} rate saved and charges worked out`);

  const alerts = latest?.status === "DRAFT" ? latest.alerts : [];

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="font-semibold text-slate-900">
            {account.name}
            <span className="ml-2 text-sm font-normal text-slate-500">
              {account.tariffRate
                ? `${formatPeso(account.tariffRate)} per ${unit}`
                : "no rate yet"}
            </span>
          </p>
          <span
            className={cn(
              "rounded px-2 py-0.5 text-xs font-medium",
              health === "OK"
                ? "bg-success-100 text-success-700"
                : "bg-warning-100 text-warning-700",
            )}
          >
            {health === "OK" &&
              (latest?.status === "FINALIZED" ? "Final" : "Nothing to check")}
            {health === "RATE" && "Needs a rate"}
            {health === "REVIEW" && "Needs a look"}
            {health === "WAITING" && "Waiting for readings"}
          </span>
        </div>

        {latest?.status === "DRAFT" && (
          <p className="text-sm text-slate-700">
            Charges so far: {formatPeso(latest.tenantBilledAmount)} to tenants
            {Number(latest.ownerAbsorbedAmount) > 0 &&
              `, ${formatPeso(latest.ownerAbsorbedAmount)} you cover`}
            .
          </p>
        )}
        {alerts.length > 0 && (
          <ul className="space-y-1 text-sm">
            {alerts.map((alert, index) => (
              <li
                key={index}
                className={
                  alert.severity === "INFO"
                    ? "text-slate-500"
                    : "text-warning-700"
                }
              >
                {alert.subject}
              </li>
            ))}
          </ul>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          {(health === "RATE" || health === "REVIEW") && (
            <div className="space-y-2 rounded-lg border border-slate-200 p-3 text-sm">
              <p className="font-medium text-slate-700">
                {health === "RATE"
                  ? "Set this month's rate"
                  : "Change the rate"}
              </p>
              <div className="flex flex-wrap items-end gap-2">
                <Field label={`₱ per ${unit}`}>
                  <Input
                    inputMode="decimal"
                    value={rate}
                    onChange={(event) => setRate(event.target.value)}
                    className="w-28"
                  />
                </Field>
                <Button
                  variant="outline"
                  disabled={pending || !DECIMAL.test(rate.trim())}
                  onClick={() => applyRate(rate.trim())}
                >
                  Save rate
                </Button>
              </div>
              <div className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-2">
                <Field label="Or: provider bill (₱), shared by usage">
                  <Input
                    inputMode="decimal"
                    value={bill}
                    onChange={(event) => setBill(event.target.value)}
                    className="w-32"
                  />
                </Field>
                <Button
                  variant="outline"
                  disabled={pending || !suggested}
                  onClick={() => suggested && applyRate(suggested)}
                >
                  {suggested
                    ? `Use ${suggested} per ${unit}`
                    : usedThisMonth > 0
                      ? "Enter the bill"
                      : "Read the rooms first"}
                </Button>
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={onAdvanced}>
            Open details
          </Button>
          <Button
            variant="outline"
            disabled={pending || !account.tariffRate}
            onClick={() =>
              void run(
                () => utilitiesApi.computeRun(pgId, account.id),
                "Charges refreshed",
              )
            }
          >
            Recalculate
          </Button>
          {latest?.status === "DRAFT" &&
            !alerts.some((alert) => alert.severity === "BLOCK") && (
              <Button
                disabled={pending}
                onClick={() =>
                  void run(
                    () => utilitiesApi.finalizeRun(pgId, latest.id),
                    "Charges finalized",
                  )
                }
              >
                Finalize charges
              </Button>
            )}
        </div>
      </CardContent>
    </Card>
  );
}

// --- Step 3: Bill -------------------------------------------------------------

function BillStep({
  pgId,
  months,
  isOwner,
}: {
  pgId: string;
  months: AccountMonth[];
  isOwner: boolean;
}) {
  const { run, pending } = useUtilityAction(pgId);
  const total = months.reduce((sum, month) => sum + month.pendingAmount, 0);
  const tenants = Math.max(0, ...months.map((month) => month.pendingTenants));

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        {total > 0 ? (
          <p className="text-sm text-slate-700">
            <span className="font-semibold text-slate-900">
              {formatPeso(total)}
            </span>{" "}
            of final charges will join each tenant&apos;s next invoice
            {tenants > 0 &&
              ` (up to ${tenants} tenant${tenants === 1 ? "" : "s"})`}
            . Invoices are also created automatically when billing runs.
          </p>
        ) : (
          <p className="text-sm text-slate-600">
            Nothing is waiting. Final charges show up here once the readings are
            checked.
          </p>
        )}
        {isOwner ? (
          <div className="space-y-2">
            <Button
              disabled={pending}
              onClick={() =>
                void run(async () => {
                  const report = await runBilling(pgId);
                  toast.info(
                    `${report.invoicesCreated} invoice(s) created, ${report.invoicesRefreshed} updated.`,
                  );
                })
              }
            >
              {pending ? "Creating…" : "Create invoices now"}
            </Button>
            <p className="text-xs text-slate-500">
              This runs a full billing cycle for the organization: rent
              invoices, late fees and these utility charges. It is safe to
              repeat.
            </p>
          </div>
        ) : (
          <p className="text-sm text-slate-500">
            Only the owner can create invoices.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
