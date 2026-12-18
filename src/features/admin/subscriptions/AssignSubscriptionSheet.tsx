"use client";

import { useState } from "react";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency, formatDate } from "@/lib/utils";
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

/** Billed months for a term ending on `end` (yyyy-mm-dd): 30-day blocks, rounded up, at least 1. */
function billedMonths(end: string) {
  const days = (new Date(end).getTime() - Date.now()) / (24 * 60 * 60 * 1000);
  return Math.max(1, Math.ceil(days / 30));
}

function monthsFromToday(months: number) {
  const d = new Date();
  d.setMonth(d.getMonth() + months);
  return d.toISOString().slice(0, 10);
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
  // Terms we can price: an explicit end date, or a new subscription's default month.
  const months = periodEnd ? billedMonths(periodEnd) : changing ? null : 1;
  const monthly = Number(selectedPlan?.priceAmount ?? 0);
  const total = months === null ? null : monthly * months;
  // Tomorrow, as a yyyy-mm-dd string, so the date picker blocks past dates.
  const [minDate] = useState(() =>
    new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  );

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
        <Label htmlFor="sub-group-search">Property group</Label>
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
                    <span className="text-xs text-slate-500"> / month</span>
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {p.maxProperties} properties · {p.maxUnits} units ·{" "}
                    {p.maxTenants} tenants
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="space-y-1.5">
        <Label>Status</Label>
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
          {status === "TRIALING"
            ? "Trial: full plan access until the end date."
            : "Active: the organization is billed at the plan price."}
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="sub-end">Ends on (optional)</Label>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            id="sub-end"
            type="date"
            min={minDate}
            value={periodEnd}
            onChange={(e) => setPeriodEnd(e.target.value)}
            className="w-44"
          />
          {[1, 3, 12].map((m) => (
            <Button
              key={m}
              type="button"
              variant="outline"
              onClick={() => setPeriodEnd(monthsFromToday(m))}
            >
              +{m} {m === 1 ? "month" : "months"}
            </Button>
          ))}
        </div>
        <p className="text-xs text-slate-500">
          {changing
            ? "Leave empty to keep the current end date."
            : "Leave empty for one month from today."}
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
              {formatCurrency(selectedPlan.priceAmount, "PHP")}/mo
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Status</dt>
            <dd className="font-medium text-slate-900">
              {status === "TRIALING" ? "Trial" : "Active"}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-slate-600">Ends</dt>
            <dd className="font-medium text-slate-900">
              {periodEnd
                ? formatDate(periodEnd)
                : changing
                  ? "Unchanged"
                  : "1 month from today"}
            </dd>
          </div>
          <div className="mt-2 border-t border-primary-200 pt-2">
            {months !== null && (
              <div className="flex justify-between gap-3 text-slate-600">
                <dt>
                  {formatCurrency(monthly, "PHP")} × {months}{" "}
                  {months === 1 ? "month" : "months"}
                </dt>
                <dd>{formatCurrency(monthly * months, "PHP")}</dd>
              </div>
            )}
            {status === "TRIALING" && total !== null && (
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
                  : formatCurrency(status === "TRIALING" ? 0 : total, "PHP")}
              </dd>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Estimate at the monthly rate. Saving does not create an invoice or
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
