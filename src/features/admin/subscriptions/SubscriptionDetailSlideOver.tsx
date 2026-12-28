"use client";

import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  formatCurrency,
  formatDate,
  formatLimit,
  intervalUnit,
} from "@/lib/utils";
import type { AdminSubscription } from "@/types/domain.types";

const DAY_MS = 24 * 60 * 60 * 1000;

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <p className="mt-1 text-sm font-medium text-slate-900">{children}</p>
    </div>
  );
}

/** How far through its period a subscription is, and how urgent the end is. */
function periodState(s: AdminSubscription) {
  const dead = s.status === "EXPIRED" || s.status === "CANCELLED";
  if (!s.expiresAt)
    return { label: "No end date", pct: 0, tone: "bg-primary-500" };

  const start = new Date(s.startDate).getTime();
  const end = new Date(s.expiresAt).getTime();
  const now = Date.now();
  const days = Math.ceil((end - now) / DAY_MS);
  const pct = Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100));

  if (dead || days < 0) {
    return {
      label: dead
        ? "Ended"
        : `Expired ${-days} day${days === -1 ? "" : "s"} ago`,
      pct: 100,
      tone: "bg-slate-400",
    };
  }
  return {
    label:
      days === 0 ? "Ends today" : `${days} day${days === 1 ? "" : "s"} left`,
    pct,
    tone: days <= 7 ? "bg-warning-600" : "bg-primary-500",
  };
}

export function SubscriptionDetailSlideOver({
  subscription,
  open,
  onClose,
  onChangePlan,
}: {
  subscription: AdminSubscription | null;
  open: boolean;
  onClose: () => void;
  onChangePlan?: (subscription: AdminSubscription) => void;
}) {
  const s = subscription;
  const period = s ? periodState(s) : null;

  return (
    <SlideOver open={open} onClose={onClose} title="Subscription Details">
      {!s || !period ? (
        <p className="text-sm text-slate-500">No subscription selected.</p>
      ) : (
        <div className="space-y-5">
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-base font-semibold text-slate-900">
                  {s.propertyGroup.groupName}
                </p>
                {s.propertyGroup.pgCode && (
                  <p className="text-xs text-slate-500">
                    {s.propertyGroup.pgCode}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <StatusBadge status={`SUB_${s.status}`.toUpperCase()} />
                <StatusBadge status={s.plan.name} />
              </div>
            </div>
            {s.propertyGroup.owner ? (
              <>
                <p className="mt-3 text-sm text-slate-700">
                  {s.propertyGroup.owner.firstName}{" "}
                  {s.propertyGroup.owner.lastName}
                </p>
                <a
                  href={`mailto:${s.propertyGroup.owner.email}`}
                  className="text-xs text-primary-700 hover:underline"
                >
                  {s.propertyGroup.owner.email}
                </a>
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-500">No owner</p>
            )}
          </section>

          <section className="space-y-2">
            <div className="flex items-baseline justify-between">
              <h3 className="text-sm font-semibold text-slate-900">
                Billing period
              </h3>
              <span className="text-sm font-medium text-slate-700">
                {period.label}
              </span>
            </div>
            <div
              className="h-2 overflow-hidden rounded-full bg-slate-200"
              role="progressbar"
              aria-valuenow={Math.round(period.pct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Subscription period elapsed"
            >
              <div
                className={`h-full rounded-full ${period.tone}`}
                style={{ width: `${period.pct}%` }}
              />
            </div>
            <div className="flex justify-between text-xs text-slate-500">
              <span>{formatDate(s.startDate)}</span>
              <span>{s.expiresAt ? formatDate(s.expiresAt) : "—"}</span>
            </div>
          </section>

          <section className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 p-4">
            <Field label="Price">
              {formatCurrency(s.plan.priceAmount, "PHP")} /{" "}
              {intervalUnit(s.plan.billingInterval)}
            </Field>
            <Field label="Auto-renew">{s.autoRenew ? "On" : "Off"}</Field>
          </section>

          <section>
            <h3 className="mb-2 text-sm font-semibold text-slate-900">
              Plan limits
            </h3>
            <div className="grid grid-cols-2 gap-4 rounded-xl border border-slate-200 p-4">
              <Field label="Properties">
                {formatLimit(s.plan.maxProperties)}
              </Field>
              <Field label="Spaces">{formatLimit(s.plan.maxUnits)}</Field>
              <Field label="Spaces / property">
                {formatLimit(s.plan.maxUnitsPerProperty)}
              </Field>
              <Field label="Tenants">{formatLimit(s.plan.maxTenants)}</Field>
            </div>
          </section>

          {onChangePlan && (
            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <Button type="button" variant="outline" onClick={onClose}>
                Close
              </Button>
              <Button type="button" onClick={() => onChangePlan(s)}>
                Change plan
              </Button>
            </div>
          )}
        </div>
      )}
    </SlideOver>
  );
}
