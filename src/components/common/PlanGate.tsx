"use client";

import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSubscription } from "@/features/landlord/hooks/useOverviewStats";
import { ForbiddenPage } from "@/components/common/ForbiddenPage";
import { getApiError } from "@/lib/api/client";

interface PlanGateProps {
  pgId?: string;
  isAdmin: boolean;
  children: React.ReactNode;
}

/**
 * The module a path belongs to. Overview and Subscription are deliberately
 * not listed: they are where a landlord lands after signing in and where they
 * go to fix their plan, so they must open whatever the plan says. Gating them
 * left a landlord with no plan on an "access denied" page with no way out.
 */
function resolveRequiredMenuCode(
  pathname: string,
  pgId: string,
): string | null {
  const base = `/${pgId}`;
  if (!pathname.startsWith(base)) return null;

  const routeChecks: Array<{ prefix: string; menuCode: string }> = [
    { prefix: `${base}/properties`, menuCode: "LANDLORD_PROPERTIES" },
    { prefix: `${base}/units`, menuCode: "LANDLORD_PROPERTIES" },
    { prefix: `${base}/tenants`, menuCode: "LANDLORD_TENANTS" },
    { prefix: `${base}/leases`, menuCode: "LANDLORD_LEASES" },
    { prefix: `${base}/payments`, menuCode: "LANDLORD_PAYMENTS" },
    { prefix: `${base}/addons`, menuCode: "LANDLORD_ADDONS" },
    { prefix: `${base}/utilities`, menuCode: "LANDLORD_UTILITIES" },
    { prefix: `${base}/reports`, menuCode: "LANDLORD_REPORTS" },
    { prefix: `${base}/settings`, menuCode: "LANDLORD_SETTINGS" },
  ];

  for (const routeCheck of routeChecks) {
    if (
      pathname === routeCheck.prefix ||
      pathname.startsWith(`${routeCheck.prefix}/`)
    ) {
      return routeCheck.menuCode;
    }
  }

  return null;
}

export function PlanGate({ pgId, isAdmin, children }: PlanGateProps) {
  const pathname = usePathname();
  const requiredMenuCode = useMemo(
    () => (pgId ? resolveRequiredMenuCode(pathname, pgId) : null),
    [pathname, pgId],
  );

  const subscriptionQuery = useSubscription(pgId ?? "");

  if (isAdmin || !pgId || !requiredMenuCode) {
    return <>{children}</>;
  }

  const plansHref = `/${pgId}/subscription#plans`;

  if (subscriptionQuery.isSuccess) {
    const allowedMenus = subscriptionQuery.data.plan.access.menus ?? [];
    if (!allowedMenus.includes(requiredMenuCode)) {
      return (
        <ForbiddenPage
          title="Not included in your plan"
          message="Your current plan does not include this module. Pick a plan that does."
          ctaHref={plansHref}
          ctaLabel="View plans"
          fullScreen={false}
        />
      );
    }
  }

  if (subscriptionQuery.isError) {
    // 404 means "no working subscription" (none, expired or cancelled). That is
    // something the landlord can fix, so say so instead of "access denied".
    const noSubscription =
      getApiError(subscriptionQuery.error).statusCode === 404;
    if (noSubscription) {
      return (
        <ForbiddenPage
          title="Choose a plan to use this module"
          message="Your property group has no active subscription. Pick or renew a plan and this opens right away."
          ctaHref={plansHref}
          ctaLabel="View plans"
          fullScreen={false}
        />
      );
    }
    return (
      <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 rounded-lg border border-slate-200 bg-slate-100 px-4">
        <h1 className="text-2xl font-semibold text-slate-900">
          Unable to check your plan
        </h1>
        <p className="text-center text-slate-600">
          Something went wrong while loading your subscription. Try again.
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => void subscriptionQuery.refetch()}
            className="rounded-md bg-primary-700 px-4 py-2 text-sm font-medium text-white hover:bg-primary-600"
          >
            Try again
          </button>
          <Link
            href={`/${pgId}/subscription`}
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            View subscription
          </Link>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
