"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import {
  useRequestPlan,
  useSubscriptionOverview,
} from "@/features/landlord/hooks/useOverviewStats";
import { formatCurrency, formatDate } from "@/lib/utils";
import type { OfferedPlan } from "@/lib/api/landlord.api";

function money(amount: number, currency: string) {
  return new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount);
}

function limitLine(limit: number, noun: string) {
  return limit === 0
    ? `Unlimited ${noun}`
    : `Up to ${limit.toLocaleString()} ${noun}`;
}

export function PlanCards({ pgId }: { pgId: string }) {
  const { data, isLoading } = useSubscriptionOverview(pgId);
  const [chosen, setChosen] = useState<OfferedPlan | null>(null);

  if (isLoading) {
    return <p className="text-sm text-slate-500">Loading plans…</p>;
  }
  if (!data || data.plans.length === 0) {
    return (
      <p className="text-sm text-slate-500">No plans are available yet.</p>
    );
  }

  const currentPlanId = data.current?.planId ?? null;
  const needsRenewal = ["EXPIRED", "PAST_DUE", "EXPIRING_SOON"].includes(
    data.state,
  );
  const currentPrice =
    data.plans.find((p) => p.id === currentPlanId)?.priceAmount ?? 0;
  const inGoodStanding = data.state === "ACTIVE";

  function actionFor(plan: OfferedPlan) {
    if (plan.id === currentPlanId) {
      return needsRenewal
        ? { label: "Renew plan", disabled: false }
        : { label: "Current plan", disabled: true };
    }
    if (data?.state === "NONE")
      return { label: "Choose plan", disabled: false };
    return {
      label:
        plan.priceAmount > currentPrice ? "Upgrade" : "Switch to this plan",
      disabled: false,
    };
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {data.plans.map((plan) => {
          const isCurrent = plan.id === currentPlanId;
          const action = actionFor(plan);
          const save =
            plan.compareAtAmount && plan.compareAtAmount > plan.priceAmount
              ? Math.round((1 - plan.priceAmount / plan.compareAtAmount) * 100)
              : null;
          const interval = plan.billingInterval === "ANNUAL" ? "year" : "month";
          const badge = save ? `Save ${save}%` : plan.highlightLabel;

          return (
            <div
              key={plan.id}
              className={`relative flex flex-col rounded-2xl bg-white p-6 shadow-sm ${
                isCurrent
                  ? "ring-2 ring-primary-600"
                  : plan.highlightLabel
                    ? "ring-1 ring-primary-300"
                    : "ring-1 ring-slate-200"
              }`}
            >
              {badge && (
                <span className="absolute -top-3 right-5 rounded-full bg-primary-700 px-3 py-1 text-xs font-semibold text-white">
                  {badge}
                </span>
              )}

              <h3 className="text-center text-xl font-bold text-primary-700">
                {plan.name}
              </h3>
              {plan.tagline && (
                <p className="mt-1 text-center text-sm text-slate-500">
                  {plan.tagline}
                </p>
              )}

              <p className="mt-5 text-center">
                <span className="text-4xl font-extrabold tracking-tight text-slate-900">
                  {plan.priceAmount === 0
                    ? "Free"
                    : money(plan.priceAmount, plan.currencyCode)}
                </span>
                {plan.priceAmount > 0 && (
                  <span className="ml-1 text-sm text-slate-500">
                    /{interval}
                  </span>
                )}
              </p>
              <p className="mt-1 h-5 text-center text-sm text-slate-400 line-through">
                {plan.compareAtAmount
                  ? money(plan.compareAtAmount, plan.currencyCode)
                  : ""}
              </p>

              <p className="mt-5 text-sm font-semibold text-slate-900">
                Inclusions
              </p>
              <ul className="mt-3 flex-1 space-y-2 text-sm text-slate-700">
                {[
                  limitLine(plan.propertyLimit, "properties"),
                  limitLine(plan.unitLimit, "units"),
                  limitLine(plan.tenantLimit, "tenants"),
                  ...(plan.trialDays > 0
                    ? [`${plan.trialDays}-day free trial`]
                    : []),
                  ...plan.features,
                ].map((line) => (
                  <li key={line} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary-600" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>

              <Button
                type="button"
                className="mt-6 w-full"
                variant={isCurrent && !needsRenewal ? "outline" : "default"}
                disabled={action.disabled}
                onClick={() => setChosen(plan)}
              >
                {action.label}
              </Button>
              {isCurrent && data.current && (
                <p className="mt-2 text-center text-xs text-slate-500">
                  {inGoodStanding || data.state === "EXPIRING_SOON"
                    ? `Ends ${formatDate(data.current.currentPeriodEnd)}`
                    : `Ended ${formatDate(data.current.currentPeriodEnd)}`}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <RequestPlanSheet
        pgId={pgId}
        plan={chosen}
        renewing={!!chosen && chosen.id === currentPlanId}
        onClose={() => setChosen(null)}
      />
    </>
  );
}

function RequestPlanSheet({
  pgId,
  plan,
  renewing,
  onClose,
}: {
  pgId: string;
  plan: OfferedPlan | null;
  renewing: boolean;
  onClose: () => void;
}) {
  return (
    <SlideOver
      open={!!plan}
      onClose={onClose}
      title={renewing ? "Renew plan" : "Request plan"}
    >
      {plan && (
        <RequestForm
          key={plan.id}
          pgId={pgId}
          plan={plan}
          renewing={renewing}
          onClose={onClose}
        />
      )}
    </SlideOver>
  );
}

function RequestForm({
  pgId,
  plan,
  renewing,
  onClose,
}: {
  pgId: string;
  plan: OfferedPlan;
  renewing: boolean;
  onClose: () => void;
}) {
  const [message, setMessage] = useState("");
  const request = useRequestPlan(pgId);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    await request.mutateAsync({
      subscriptionPlanId: plan.id,
      message: message.trim() || undefined,
    });
    onClose();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-semibold text-slate-900">{plan.name}</p>
        <p className="mt-1 text-sm text-slate-600">
          {plan.priceAmount === 0
            ? "Free"
            : `${money(plan.priceAmount, plan.currencyCode)} per ${plan.billingInterval === "ANNUAL" ? "year" : "month"}`}
        </p>
      </div>
      <PaymentSummary plan={plan} />
      <p className="text-sm text-slate-600">
        {renewing
          ? "We will send your renewal request to the BHouse team."
          : "We will send your request to the BHouse team."}{" "}
        They will activate the plan on your property group and your access
        updates right away.
      </p>
      <div className="space-y-1.5">
        <label
          htmlFor="plan-message"
          className="text-sm font-medium text-slate-700"
        >
          Message (optional)
        </label>
        <textarea
          id="plan-message"
          rows={3}
          maxLength={500}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          className="w-full rounded-md border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500"
        />
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" disabled={request.isPending}>
          {request.isPending ? "Sending…" : "Send request"}
        </Button>
      </div>
    </form>
  );
}

/** What the landlord will owe, worked out from the plan alone. */
function PaymentSummary({ plan }: { plan: OfferedPlan }) {
  const annual = plan.billingInterval === "ANNUAL";
  const regular = plan.compareAtAmount ?? plan.priceAmount;
  const discount = Math.max(regular - plan.priceAmount, 0);
  const total = plan.priceAmount;

  // The period starts when an admin activates the plan; "from today" is the
  // earliest it can be, so the dates are labelled as an estimate.
  const start = new Date();
  const end = new Date(start);
  end.setMonth(end.getMonth() + (annual ? 12 : 1));

  const rows: Array<{ label: string; value: string; accent?: boolean }> = [
    {
      label: `${plan.name} plan (${annual ? "1 year" : "1 month"})`,
      value: formatCurrency(regular, plan.currencyCode),
    },
    ...(discount > 0
      ? [
          {
            label: "Discount",
            value: `-${formatCurrency(discount, plan.currencyCode)}`,
            accent: true,
          },
        ]
      : []),
  ];

  return (
    <div className="rounded-lg border border-slate-200">
      <p className="border-b border-slate-200 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Payment summary
      </p>
      <dl className="space-y-2 px-4 py-3 text-sm">
        {rows.map((row) => (
          <div key={row.label} className="flex justify-between gap-4">
            <dt className="text-slate-600">{row.label}</dt>
            <dd className={row.accent ? "text-primary-700" : "text-slate-900"}>
              {row.value}
            </dd>
          </div>
        ))}
        <div className="flex justify-between gap-4 border-t border-slate-200 pt-3">
          <dt className="font-semibold text-slate-900">Total to pay</dt>
          <dd className="text-lg font-bold text-slate-900">
            {formatCurrency(total, plan.currencyCode)}
          </dd>
        </div>
      </dl>
      <p className="border-t border-slate-200 px-4 py-2 text-xs text-slate-500">
        Covers about {formatDate(start.toISOString())} to{" "}
        {formatDate(end.toISOString())}. The dates start when the plan is
        activated.
      </p>
    </div>
  );
}
