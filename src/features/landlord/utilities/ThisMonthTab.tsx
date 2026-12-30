"use client";

import { Fragment, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Check,
  CheckCircle2,
  ClipboardList,
  Droplets,
  Info,
  Receipt,
  Settings2,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { utilitiesApi } from "@/lib/api/utilities.api";
import { useUnits } from "@/features/landlord/hooks/useUnits";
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
import { utilityTheme, unitLabel } from "./utilityTheme";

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
      <Welcome
        pgId={pgId}
        propertyId={propertyId}
        canManage={canManage}
        onSetup={onSetup}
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
  const checkDone = readDone && Boolean(months) && needLook === 0;
  const billDone = pendingAmount === 0 && readDone && needLook === 0;

  return (
    <div className="space-y-5">
      <MonthHero
        done={done}
        total={meters.length}
        canManage={canManage}
        loaded={Boolean(months)}
        pendingAmount={pendingAmount}
        needLook={needLook}
        caughtUp={next === null}
      />

      {canManage && (
        <Stepper
          steps={[
            {
              key: "read",
              title: "Read",
              detail: `${done} of ${meters.length} meters`,
              complete: readDone,
              isNext: next === "read",
            },
            {
              key: "check",
              title: "Check",
              detail: !months
                ? "Loading…"
                : needLook > 0
                  ? `${needLook} need${needLook === 1 ? "s" : ""} a look`
                  : readDone
                    ? "All clear"
                    : "After reading",
              complete: checkDone,
              isNext: next === "check",
            },
            {
              key: "bill",
              title: "Bill",
              detail:
                pendingAmount > 0
                  ? `${formatPeso(pendingAmount)} ready`
                  : "Nothing waiting",
              complete: billDone,
              isNext: next === "bill",
            },
          ]}
          active={step}
          onPick={setPicked}
        />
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

// --- First visit ----------------------------------------------------------------

const HOW_IT_WORKS = [
  {
    Icon: Settings2,
    title: "Set up once",
    text: "Pick water and electricity, give the rate, and type each meter's starting number.",
  },
  {
    Icon: ClipboardList,
    title: "Read each month",
    text: "Type what the meters show. Staff can snap a photo as proof.",
  },
  {
    Icon: Receipt,
    title: "Billed with rent",
    text: "Each tenant pays only what their room used, on their normal invoice.",
  },
];

function Welcome({
  pgId,
  propertyId,
  canManage,
  onSetup,
}: {
  pgId: string;
  propertyId: string;
  canManage: boolean;
  onSetup: () => void;
}) {
  const { data: units } = useUnits(pgId, propertyId);
  const rooms = units?.length ?? 0;
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="relative overflow-hidden bg-gradient-to-br from-primary-900 via-primary-700 to-primary-600 px-6 py-10 text-white sm:px-10 sm:py-12">
        <div
          aria-hidden
          className="absolute -right-10 -top-12 size-56 rounded-full bg-white/10"
        />
        <div
          aria-hidden
          className="absolute -bottom-16 right-24 size-40 rounded-full bg-white/5"
        />
        <div className="relative">
          <div className="flex items-center gap-2">
            <span className="flex size-11 items-center justify-center rounded-xl bg-sky-100 text-sky-700 shadow-sm">
              <Droplets className="size-5" />
            </span>
            <span className="flex size-11 items-center justify-center rounded-xl bg-warning-100 text-warning-700 shadow-sm">
              <Zap className="size-5" />
            </span>
          </div>
          <h2 className="mt-6 max-w-xl text-2xl font-semibold leading-tight sm:text-3xl">
            Bill water and electricity without the spreadsheet
          </h2>
          <p className="mt-3 max-w-xl text-sm text-primary-100 sm:text-base">
            Read each room&apos;s meter once a month. RentHub works out who owes
            what and adds it to their invoice.
          </p>
          {canManage ? (
            <div className="mt-7 flex flex-wrap items-center gap-4">
              <Button
                onClick={onSetup}
                className="bg-white text-primary-900 hover:bg-primary-50"
              >
                Set up utilities
                <ArrowRight className="ml-2 size-4" />
              </Button>
              <span className="text-sm text-primary-100">
                About 2 minutes
                {rooms > 0 &&
                  ` · ${rooms} room${rooms === 1 ? "" : "s"} ready to add`}
              </span>
            </div>
          ) : (
            <p className="mt-7 text-sm text-primary-100">
              Ask the owner to set up the meters first.
            </p>
          )}
        </div>
      </div>
      <ol className="grid gap-px bg-slate-200 sm:grid-cols-3">
        {HOW_IT_WORKS.map(({ Icon, title, text }, index) => (
          <li key={title} className="bg-white p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-lg bg-primary-50 text-primary-700">
                <Icon className="size-4" />
              </span>
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Step {index + 1}
              </span>
            </div>
            <p className="mt-3 font-semibold text-slate-900">{title}</p>
            <p className="mt-1 text-sm text-slate-600">{text}</p>
          </li>
        ))}
      </ol>
    </div>
  );
}

// --- This month at a glance ----------------------------------------------------------

function MonthHero({
  done,
  total,
  canManage,
  loaded,
  pendingAmount,
  needLook,
  caughtUp,
}: {
  done: number;
  total: number;
  canManage: boolean;
  loaded: boolean;
  pendingAmount: number;
  needLook: number;
  caughtUp: boolean;
}) {
  const month = new Intl.DateTimeFormat("en-PH", {
    month: "long",
    year: "numeric",
  }).format(new Date());
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-primary-900 via-primary-700 to-primary-600 p-5 text-white shadow-sm sm:p-6">
      <Droplets
        aria-hidden
        className="absolute -right-3 -top-3 size-28 text-white/10"
      />
      <Zap
        aria-hidden
        className="absolute bottom-2 right-24 size-20 text-white/10"
      />
      <div className="relative flex flex-wrap items-end justify-between gap-6">
        <div className="min-w-56 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary-100">
            {month}
          </p>
          <p className="mt-1 flex items-baseline gap-2">
            <span className="text-4xl font-bold tabular-nums">{done}</span>
            <span className="text-lg text-primary-100">
              of {total} meter{total === 1 ? "" : "s"} read
            </span>
          </p>
          <div
            className="mt-3 h-2 max-w-sm overflow-hidden rounded-full bg-white/20"
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Meters read this month"
          >
            <div
              className="h-full rounded-full bg-white transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
        {canManage && loaded && (
          <div className="flex flex-wrap gap-3">
            <HeroStat
              label="Ready to invoice"
              value={formatPeso(pendingAmount)}
            />
            <HeroStat
              label={caughtUp ? "Status" : "To check"}
              value={caughtUp ? "All caught up" : String(needLook)}
              good={caughtUp}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function HeroStat({
  label,
  value,
  good,
}: {
  label: string;
  value: string;
  good?: boolean;
}) {
  return (
    <div className="min-w-32 rounded-xl bg-white/10 px-4 py-3 backdrop-blur-sm">
      <p className="text-xs text-primary-100">{label}</p>
      <p className="mt-0.5 flex items-center gap-1.5 text-lg font-semibold tabular-nums">
        {good && <CheckCircle2 className="size-4" />}
        {value}
      </p>
    </div>
  );
}

type StepInfo = {
  key: Step;
  title: string;
  detail: string;
  complete: boolean;
  isNext: boolean;
};

function Stepper({
  steps,
  active,
  onPick,
}: {
  steps: StepInfo[];
  active: Step;
  onPick: (step: Step) => void;
}) {
  return (
    <ol className="flex items-center rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
      {steps.map((item, index) => (
        <Fragment key={item.key}>
          <li className="min-w-0 flex-1 sm:flex-none">
            <button
              type="button"
              onClick={() => onPick(item.key)}
              aria-current={active === item.key ? "step" : undefined}
              className={cn(
                "flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors",
                active === item.key
                  ? "bg-primary-50 ring-1 ring-primary-200"
                  : "hover:bg-slate-50",
              )}
            >
              <span
                className={cn(
                  "flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                  item.complete
                    ? "bg-success-600 text-white"
                    : active === item.key || item.isNext
                      ? "bg-primary-600 text-white"
                      : "bg-slate-100 text-slate-500",
                )}
              >
                {item.complete ? <Check className="size-4" /> : index + 1}
              </span>
              <span className="hidden min-w-0 sm:block">
                <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  {item.title}
                  {item.isNext && (
                    <span className="rounded-full bg-primary-100 px-1.5 py-0.5 text-[11px] font-medium text-primary-700">
                      Next
                    </span>
                  )}
                </span>
                <span className="block truncate text-xs text-slate-500">
                  {item.detail}
                </span>
              </span>
            </button>
          </li>
          {index < steps.length - 1 && (
            <div
              aria-hidden
              className={cn(
                "mx-1 h-0.5 min-w-6 flex-1 rounded-full",
                item.complete ? "bg-success-600" : "bg-slate-200",
              )}
            />
          )}
        </Fragment>
      ))}
    </ol>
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

  const estimate = typed.reduce((sum, meter) => {
    if (!DECIMAL.test(values[meter.id].trim())) return sum;
    const used = usageOf(meter);
    const rate = rateOf(meter);
    return used > 0 && rate ? sum + used * Number(rate) : sum;
  }, 0);

  return (
    <div className="space-y-4">
      {sections.map((list) => {
        const first = list[0];
        const unit = unitLabel(first.addonCatalog.unitOfMeasure, "units");
        const rate = rateOf(first);
        const theme = utilityTheme(first.addonCatalog.name);
        const readCount = list.filter((meter) => meter.readThisMonth).length;
        return (
          <section
            key={first.addonCatalog.id}
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <header
              className={cn(
                "flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3",
                theme.soft,
              )}
            >
              <span
                className={cn(
                  "flex size-10 shrink-0 items-center justify-center rounded-xl",
                  theme.tile,
                )}
              >
                <theme.Icon className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <h3 className="font-semibold text-slate-900">
                  {first.addonCatalog.name}
                </h3>
                <p className="text-xs text-slate-500">
                  {canManage
                    ? rate
                      ? `${formatPeso(rate)} per ${unit}`
                      : "Rate not set yet"
                    : `Readings in ${unit}`}
                </p>
              </div>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-xs font-medium",
                  readCount === list.length
                    ? "bg-success-100 text-success-700"
                    : "bg-white text-slate-600 ring-1 ring-slate-200",
                )}
              >
                {readCount} of {list.length} read
              </span>
            </header>

            <ul className="divide-y divide-slate-100">
              {list.map((meter) => {
                const text = values[meter.id] ?? "";
                const valid = DECIMAL.test(text.trim());
                const used = valid ? usageOf(meter) : null;
                const high =
                  used !== null && isHigh(used, meter.recentUsageAverage);
                const file = files[meter.id];
                const last = meter.lastReading;
                const roomName = meter.unit?.unitName ?? "Building";
                const readUsed =
                  meter.readThisMonth && last
                    ? Number(last.currentReading) - Number(last.previousReading)
                    : null;
                return (
                  <li
                    key={meter.id}
                    className={cn(
                      "grid items-center gap-x-4 gap-y-2 px-4 py-3 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1.1fr)_auto]",
                      meter.readThisMonth && "bg-success-50/60",
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-xs font-semibold text-slate-600">
                        {roomName
                          .replace(/[^A-Za-z0-9]/g, "")
                          .slice(-3)
                          .toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-slate-900">
                          {roomName}
                        </p>
                        <p className="text-xs text-slate-500">
                          {last
                            ? `Last ${Number(last.currentReading)} · ${day(last.readingDate)}`
                            : "First reading"}
                        </p>
                      </div>
                    </div>

                    <div>
                      {meter.readThisMonth ? (
                        <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success-700">
                          <CheckCircle2 className="size-4" />
                          Read
                          {last && (
                            <span className="font-normal tabular-nums text-slate-600">
                              · {Number(last.currentReading)} {unit}
                            </span>
                          )}
                        </span>
                      ) : (
                        <>
                          <div className="relative">
                            <Input
                              ref={(element) => {
                                inputs.current[meter.id] = element;
                              }}
                              inputMode="decimal"
                              aria-label={`${roomName} ${meter.addonCatalog.name} reading`}
                              placeholder={
                                last ? String(Number(last.currentReading)) : "0"
                              }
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
                                "pr-14 text-base font-medium tabular-nums",
                                errors[meter.id] && "border-danger-500",
                              )}
                            />
                            <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                              {unit}
                            </span>
                          </div>
                          {errors[meter.id] && (
                            <p className="mt-1 text-xs text-danger-700">
                              {errors[meter.id]}
                            </p>
                          )}
                        </>
                      )}
                    </div>

                    <div className="text-sm">
                      {readUsed !== null ? (
                        <span className="text-slate-700">
                          Used{" "}
                          <span className="font-medium tabular-nums">
                            {Number(readUsed.toFixed(4))} {unit}
                          </span>
                          {canManage && rate && (
                            <span className="ml-1 text-slate-500">
                              · {formatPeso(readUsed * Number(rate))}
                            </span>
                          )}
                        </span>
                      ) : used === null ? (
                        meter.recentUsageAverage !== null && (
                          <span className="text-xs text-slate-400">
                            Usually about{" "}
                            {Number(Number(meter.recentUsageAverage).toFixed(1))}{" "}
                            {unit}
                          </span>
                        )
                      ) : used < 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-danger-50 px-2 py-0.5 text-xs font-medium text-danger-700">
                          <AlertTriangle className="size-3" />
                          Lower than last time
                        </span>
                      ) : (
                        <span
                          className={cn(
                            "inline-flex flex-wrap items-center gap-x-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium",
                            high
                              ? "bg-warning-100 text-warning-700"
                              : "bg-primary-50 text-primary-700",
                          )}
                        >
                          {high && <AlertTriangle className="size-3" />}+
                          {Number(used.toFixed(4))} {unit}
                          {canManage && rate && (
                            <span className="tabular-nums">
                              · {formatPeso(used * Number(rate))}
                            </span>
                          )}
                          {high && <span>· higher than usual</span>}
                        </span>
                      )}
                    </div>

                    <div className="sm:justify-self-end">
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
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}

      <div className="sticky bottom-4 z-10 flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur">
        <Field label="Reading date">
          <Input
            type="date"
            value={date}
            max={todayLocalISO()}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <div className="flex flex-wrap items-center gap-4">
          {typed.length > 0 && (
            <p className="text-sm text-slate-600">
              {typed.length} typed
              {canManage && estimate > 0 && (
                <>
                  {" "}
                  · about{" "}
                  <span className="font-semibold text-slate-900">
                    {formatPeso(estimate)}
                  </span>{" "}
                  to charge
                </>
              )}
            </p>
          )}
          <Button
            onClick={() => void save()}
            disabled={pending || typed.length === 0}
          >
            {pending
              ? "Saving…"
              : typed.length > 0
                ? `Save ${typed.length} reading${typed.length === 1 ? "" : "s"}`
                : "Save readings"}
          </Button>
        </div>
      </div>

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
  const unit = unitLabel(account.addonCatalog.unitOfMeasure, "unit");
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
  const theme = utilityTheme(account.name);
  const readRooms = meters.filter((meter) => meter.readThisMonth).length;
  const draft = latest?.status === "DRAFT" || latest?.status === "FINALIZED";

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <header
        className={cn(
          "flex flex-wrap items-center gap-3 border-b border-slate-100 px-4 py-3",
          theme.soft,
        )}
      >
        <span
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-xl",
            theme.tile,
          )}
        >
          <theme.Icon className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-slate-900">{account.name}</h3>
          <p className="text-xs text-slate-500">
            {account.tariffRate
              ? `${formatPeso(account.tariffRate)} per ${unit}`
              : "No rate yet"}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
            health === "OK"
              ? "bg-success-100 text-success-700"
              : health === "WAITING"
                ? "bg-white text-slate-600 ring-1 ring-slate-200"
                : "bg-warning-100 text-warning-700",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "size-1.5 rounded-full",
              health === "OK"
                ? "bg-success-600"
                : health === "WAITING"
                  ? "bg-slate-400"
                  : "bg-warning-600",
            )}
          />
          {health === "OK" &&
            (latest?.status === "FINALIZED" ? "Final" : "Nothing to check")}
          {health === "RATE" && "Needs a rate"}
          {health === "REVIEW" && "Needs a look"}
          {health === "WAITING" && "Waiting for readings"}
        </span>
      </header>

      <div className="space-y-4 p-4">
        <dl className="grid grid-cols-3 gap-3">
          <MiniStat
            label="Tenants pay"
            value={draft ? formatPeso(latest!.tenantBilledAmount) : "—"}
          />
          <MiniStat
            label="You cover"
            value={draft ? formatPeso(latest!.ownerAbsorbedAmount) : "—"}
            tone={
              draft && Number(latest!.ownerAbsorbedAmount) > 0
                ? "warning"
                : undefined
            }
          />
          <MiniStat
            label="Rooms read"
            value={`${readRooms} of ${meters.length}`}
          />
        </dl>

        {alerts.length > 0 && (
          <ul className="space-y-1.5">
            {alerts.map((alert, index) => (
              <li
                key={index}
                className={cn(
                  "flex items-start gap-2 rounded-lg px-3 py-2 text-sm",
                  alert.severity === "BLOCK"
                    ? "bg-danger-50 text-danger-700"
                    : alert.severity === "WARN"
                      ? "bg-warning-50 text-warning-700"
                      : "bg-slate-50 text-slate-600",
                )}
              >
                {alert.severity === "INFO" ? (
                  <Info className="mt-0.5 size-4 shrink-0" />
                ) : (
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                )}
                {alert.subject}
              </li>
            ))}
          </ul>
        )}

        {(health === "RATE" || health === "REVIEW") && (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-sm">
            <p className="font-medium text-slate-800">
              {health === "RATE" ? "Set this month's rate" : "Change the rate"}
            </p>
            <div className="flex flex-wrap items-end gap-2">
              <Field label={`₱ per ${unit}`}>
                <Input
                  inputMode="decimal"
                  value={rate}
                  onChange={(event) => setRate(event.target.value)}
                  className="w-28 bg-white"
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
            <div className="flex flex-wrap items-end gap-2 border-t border-slate-200 pt-3">
              <Field label="Or: provider bill (₱), shared by usage">
                <Input
                  inputMode="decimal"
                  value={bill}
                  onChange={(event) => setBill(event.target.value)}
                  className="w-32 bg-white"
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
      </div>
    </section>
  );
}

function MiniStat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "warning";
}) {
  return (
    <div className="rounded-xl bg-slate-50 px-3 py-2.5">
      <dt className="text-xs text-slate-500">{label}</dt>
      <dd
        className={cn(
          "mt-0.5 text-lg font-semibold tabular-nums",
          tone === "warning" ? "text-warning-700" : "text-slate-900",
        )}
      >
        {value}
      </dd>
    </div>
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

  const waiting = months.filter((month) => month.pendingAmount > 0);

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-6 p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Ready to invoice
          </p>
          <p className="mt-1 text-4xl font-bold tabular-nums text-slate-900">
            {formatPeso(total)}
          </p>
          <p className="mt-1 max-w-md text-sm text-slate-600">
            {total > 0
              ? `Final charges join each tenant's next invoice${
                  tenants > 0
                    ? ` (up to ${tenants} tenant${tenants === 1 ? "" : "s"})`
                    : ""
                }. Invoices are also created automatically when billing runs.`
              : "Nothing is waiting. Final charges show up here once the readings are checked."}
          </p>
        </div>
        {isOwner ? (
          <div className="max-w-xs space-y-2">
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
              <Receipt className="mr-2 size-4" />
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
      </div>

      {waiting.length > 0 && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100">
          {waiting.map((month) => {
            const theme = utilityTheme(month.account.name);
            return (
              <li
                key={month.account.id}
                className="flex items-center gap-3 px-6 py-3"
              >
                <span
                  className={cn(
                    "flex size-9 items-center justify-center rounded-lg",
                    theme.tile,
                  )}
                >
                  <theme.Icon className="size-4" />
                </span>
                <span className="flex-1 text-sm font-medium text-slate-900">
                  {month.account.name}
                  <span className="ml-2 font-normal text-slate-500">
                    {month.pendingTenants} tenant
                    {month.pendingTenants === 1 ? "" : "s"}
                  </span>
                </span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {formatPeso(month.pendingAmount)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
