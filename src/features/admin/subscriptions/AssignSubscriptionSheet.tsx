"use client";

import { useState } from "react";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  formatCurrency,
  formatDate,
  formatLimitCount,
  intervalUnit,
} from "@/lib/utils";
import { useDebounce } from "@/hooks/useDebounce";
import { useAdminPropertyGroups } from "@/features/admin/hooks/usePropertyGroups";
import { useAdminSubscriptionPlans } from "@/features/admin/hooks/useAdminSubscriptionPlans";
import { useAssignSubscription } from "@/features/admin/hooks/useAdminSubscriptions";

/** A property group, and what it is on today (if anything live). */
export interface AssignTarget {
  id: string;
  groupName: string;
  currentPlanId?: string;
  currentPlanName?: string;
  /** The live subscription's status, when there is one. */
  currentStatus?: string;
  /** True when the group has a subscription that is not expired or cancelled. */
  hasLiveSubscription: boolean;
}

interface AssignSubscriptionSheetProps {
  open: boolean;
  onClose: () => void;
  /** Opens the sheet with this group already chosen (e.g. from a row). */
  initialTarget?: AssignTarget | null;
}

const DEAD_STATUSES = ["EXPIRED", "CANCELLED", "CANCELED"];

const STATUS_OPTIONS = [
  { value: "ACTIVE", label: "Active" },
  { value: "TRIALING", label: "Trial" },
] as const;

const DAY_MS = 24 * 60 * 60 * 1000;
/** The server's trial length when a plan does not set one. */
const FALLBACK_TRIAL_DAYS = 30;

/** yyyy-mm-dd in the admin's own time zone, as a date input wants it. */
function toInputDate(d: Date) {
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}

function monthsFromToday(months: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d;
}

function daysFromToday(days: number) {
  return new Date(Date.now() + days * DAY_MS);
}

/**
 * Billing periods in a term ending on `end` (yyyy-mm-dd), counted in calendar
 * months, rounded up, at least 1. An annual plan bills one period per year.
 */
function billedPeriods(end: string, annual: boolean) {
  const [y, m, d] = end.split("-").map(Number);
  const now = new Date();
  let months = (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
  if (d > now.getDate()) months += 1;
  months = Math.max(1, months);
  return annual ? Math.ceil(months / 12) : months;
}

function plural(count: number, one: string, many: string) {
  return `${count} ${count === 1 ? one : many}`;
}

interface QuickPick {
  label: string;
  date: Date;
}

/** One-tap end dates that fit what is being sold: days for a trial, years for annual. */
function quickPicks(trial: boolean, annual: boolean): QuickPick[] {
  if (trial) {
    return [7, 14, 30].map((d) => ({
      label: `+${d} days`,
      date: daysFromToday(d),
    }));
  }
  if (annual) {
    return [1, 2, 3].map((y) => ({
      label: `+${plural(y, "year", "years")}`,
      date: monthsFromToday(12 * y),
    }));
  }
  return [1, 3, 12].map((m) => ({
    label: `+${plural(m, "month", "months")}`,
    date: monthsFromToday(m),
  }));
}

export function AssignSubscriptionSheet({
  open,
  onClose,
  initialTarget = null,
}: AssignSubscriptionSheetProps) {
  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={
        initialTarget?.hasLiveSubscription
          ? "Change subscription"
          : "Add subscription"
      }
    >
      {/* Mounted only while open, so every opening starts with a fresh form. */}
      {open && <AssignForm onClose={onClose} initialTarget={initialTarget} />}
    </SlideOver>
  );
}

function AssignForm({
  onClose,
  initialTarget,
}: {
  onClose: () => void;
  initialTarget: AssignTarget | null;
}) {
  const [target, setTarget] = useState<AssignTarget | null>(initialTarget);
  const [search, setSearch] = useState("");
  const [planId, setPlanId] = useState(initialTarget?.currentPlanId ?? "");
  const [status, setStatus] = useState<"ACTIVE" | "TRIALING">("ACTIVE");
  const [periodEnd, setPeriodEnd] = useState("");
  const [error, setError] = useState("");

  const debouncedSearch = useDebounce(search, 300);
  const assign = useAssignSubscription();

  const groups = useAdminPropertyGroups({
    page: 1,
    limit: 6,
    search: debouncedSearch || undefined,
  });
  const plans = useAdminSubscriptionPlans({ page: 1, limit: 100 });
  const activePlans = (plans.data?.data ?? []).filter(
    (p) => p.status === "ACTIVE",
  );

  const selectedPlan = activePlans.find((p) => p.id === planId);
  const changing = !!target?.hasLiveSubscription;
  const trial = status === "TRIALING";
  const annual = selectedPlan?.billingInterval === "ANNUAL";
  const unit = annual ? "year" : "month";
  const trialDays =
    selectedPlan?.trialDays && selectedPlan.trialDays > 0
      ? selectedPlan.trialDays
      : FALLBACK_TRIAL_DAYS;

  // What the server does with an empty end date: a new subscription runs the
  // plan's term (a trial runs the trial length); changing an existing one keeps
  // its end date, unless this starts a trial.
  const startsTrial = trial && target?.currentStatus !== "TRIALING";
  const usesDefaultEnd = !changing || startsTrial;
  const defaultEnd = trial
    ? daysFromToday(trialDays)
    : monthsFromToday(annual ? 12 : 1);
  const defaultTerm = trial
    ? `${plural(trialDays, "day", "days")} from today`
    : `${annual ? "1 year" : "1 month"} from today`;

  const periods = periodEnd
    ? billedPeriods(periodEnd, annual)
    : usesDefaultEnd
      ? 1
      : null;
  const price = Number(selectedPlan?.priceAmount ?? 0);
  const total = periods === null ? null : price * periods;
  // Tomorrow, so the date picker blocks past dates.
  const [minDate] = useState(() => toInputDate(daysFromToday(1)));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!target) return setError("Choose a property group.");
    if (!planId) return setError("Choose a plan.");
    setError("");
    await assign.mutateAsync({
      propertyGroupId: target.id,
      subscriptionPlanId: planId,
      status,
      periodEnd: periodEnd || undefined,
    });
    onClose();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="sub-group-search" className="block">
          Property group
        </Label>
        {target ? (
          <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                {target.groupName}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {target.hasLiveSubscription
                  ? `Currently on ${target.currentPlanName ?? "a plan"}. Saving changes this subscription.`
                  : "No active subscription. Saving creates a new one."}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setTarget(null);
                setPlanId("");
              }}
            >
              Change
            </Button>
          </div>
        ) : (
          <>
            <Input
              id="sub-group-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by group name…"
              autoComplete="off"
            />
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {(groups.data?.data ?? []).map((g) => {
                const live =
                  !!g.subscription &&
                  !DEAD_STATUSES.includes(String(g.subscription.status));
                return (
                  <li key={g.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50"
                      onClick={() => {
                        setTarget({
                          id: g.id,
                          groupName: g.groupName,
                          currentPlanName: g.subscription?.planName,
                          currentStatus: g.subscription?.status,
                          hasLiveSubscription: live,
                        });
                        const match = (plans.data?.data ?? []).find(
                          (p) => p.name === g.subscription?.planName,
                        );
                        setPlanId(live && match ? match.id : "");
                      }}
                    >
                      <span className="font-medium text-slate-900">
                        {g.groupName}
                      </span>
                      <span className="text-xs text-slate-500">
                        {live
                          ? g.subscription.planName
                          : "No active subscription"}
                      </span>
                    </button>
                  </li>
                );
              })}
              {groups.isFetched && (groups.data?.data ?? []).length === 0 && (
                <li className="px-3 py-2 text-sm text-slate-500">
                  No property groups found.
                </li>
              )}
            </ul>
          </>
        )}
      </div>

      <fieldset className="space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">
          Plan
        </legend>
        {plans.isLoading && (
          <p className="text-sm text-slate-500">Loading plans…</p>
        )}
        {plans.isFetched && activePlans.length === 0 && (
          <p className="rounded-lg border border-dashed border-slate-300 p-3 text-sm text-slate-500">
            No active plans. Create one under Subscription Plans first.
          </p>
        )}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {activePlans.map((p) => {
            const selected = p.id === planId;
            return (
              <label
                key={p.id}
                className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
                  selected
                    ? "border-primary-500 bg-primary-50"
                    : "border-slate-200 hover:border-primary-300"
                }`}
              >
                <input
                  type="radio"
                  name="sub-plan"
                  className="mt-0.5"
                  checked={selected}
                  onChange={() => setPlanId(p.id)}
                />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-slate-900">
                    {p.name}
                  </span>
                  <span className="block text-sm text-primary-700">
                    {formatCurrency(p.priceAmount, "PHP")}
                    <span className="text-xs text-slate-500">
                      {" "}
                      / {intervalUnit(p.billingInterval)}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {formatLimitCount(
                      p.maxProperties,
                      "property",
                      "properties",
                    )}{" "}
                    · {formatLimitCount(p.maxUnits, "space", "spaces")} ·{" "}
                    {formatLimitCount(p.maxTenants, "tenant", "tenants")}
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-2">
        <Label className="block">Status</Label>
        <div
          role="group"
          aria-label="Subscription status"
          className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
        >
          {STATUS_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={status === o.value}
              onClick={() => setStatus(o.value)}
              className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors ${
                status === o.value
                  ? "bg-white text-primary-700 shadow-sm"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {trial
            ? "Trial: full plan access, free, until the end date. Each organization gets one trial."
            : selectedPlan
              ? `Active: the organization is billed ${formatCurrency(selectedPlan.priceAmount, "PHP")} per ${unit}.`
              : "Active: the organization is billed at the plan price."}
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor="sub-end" className="block">
          {trial ? "Trial ends on" : "Subscription ends on"} (optional)
        </Label>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="sub-end"
            type="date"
            min={minDate}
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
            className="w-44"
          />
          {quickPicks(trial, annual).map((q) => (
            <Button
              key={q.label}
              type="button"
              variant="outline"
              onClick={() => setPeriodEnd(toInputDate(q.date))}
            >
              {q.label}
            </Button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {!selectedPlan
            ? "Choose a plan to see how long it runs by default."
            : usesDefaultEnd
              ? `Leave empty for ${defaultTerm} (${formatDate(defaultEnd)}).`
              : "Leave empty to keep the current end date."}
        </p>
      </div>

      {target && selectedPlan && (
        <dl className="space-y-1 rounded-lg border border-primary-200 bg-primary-50 p-3 text-sm">
          <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-primary-700">
            Summary
          </p>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Organization</dt>
            <dd className="font-medium text-slate-900">{target.groupName}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Plan</dt>
            <dd className="font-medium text-slate-900">
              {selectedPlan.name} ·{" "}
              {formatCurrency(selectedPlan.priceAmount, "PHP")} / {unit}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Status</dt>
            <dd className="font-medium text-slate-900">
              {trial ? "Trial" : "Active"}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Ends</dt>
            <dd className="font-medium text-slate-900">
              {periodEnd
                ? formatDate(periodEnd)
                : usesDefaultEnd
                  ? `${formatDate(defaultEnd)} (${defaultTerm})`
                  : "Unchanged"}
            </dd>
          </div>
          <div className="mt-2 border-t border-primary-200 pt-2">
            {periods !== null && (
              <div className="flex justify-between gap-3 text-slate-600">
                <dt>
                  {formatCurrency(price, "PHP")} ×{" "}
                  {plural(periods, unit, `${unit}s`)}
                </dt>
                <dd>{formatCurrency(price * periods, "PHP")}</dd>
              </div>
            )}
            {trial && total !== null && (
              <div className="flex justify-between gap-3 text-slate-600">
                <dt>Trial discount</dt>
                <dd>−{formatCurrency(total, "PHP")}</dd>
              </div>
            )}
            <div className="mt-1 flex justify-between gap-3 text-base font-semibold text-slate-900">
              <dt>Total to pay</dt>
              <dd>
                {total === null
                  ? "Set an end date"
                  : formatCurrency(trial ? 0 : total, "PHP")}
              </dd>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Estimate at the plan rate. Saving does not create an invoice or
              charge the organization.
            </p>
          </div>
        </dl>
      )}

      {error && <p className="text-xs text-danger-600">{error}</p>}

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={assign.isPending}>
          {assign.isPending
            ? "Saving…"
            : changing
              ? "Change subscription"
              : "Add subscription"}
        </Button>
      </div>
    </form>
  );
}
