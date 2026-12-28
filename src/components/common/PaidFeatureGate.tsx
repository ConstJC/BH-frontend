"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { usePlanAccess } from "@/features/landlord/hooks/usePlanAccess";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";

interface PaidFeatureGateProps {
  pgId: string;
  /** The permission code the feature needs, e.g. UTILITY_READING_VIEW. */
  permission: string;
  /** What the feature is called to the landlord, e.g. "Utility metering". */
  feature: string;
  /** Where it starts, in plain words, e.g. "the Basic plan and above". */
  availableFrom: string;
  children: React.ReactNode;
}

/**
 * Shows a feature, or says which plan it comes with. Used for paid features
 * that sit inside a menu the Free plan does have, so there is nothing for the
 * route gate to hide and the screen would otherwise fail on every request.
 */
export function PaidFeatureGate({
  pgId,
  permission,
  feature,
  availableFrom,
  children,
}: PaidFeatureGateProps) {
  const access = usePlanAccess(pgId);

  if (access.isLoading) return <TableSkeleton rows={3} />;
  if (access.has(permission)) return <>{children}</>;

  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-slate-200 bg-white px-6 py-12 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-primary-700">
        <Lock className="h-5 w-5" aria-hidden />
      </span>
      <h2 className="text-lg font-semibold text-slate-900">
        {feature} is not on your plan
      </h2>
      <p className="max-w-md text-sm text-slate-600">
        {access.planName ? `${access.planName} does not include it. ` : ""}
        It comes with {availableFrom}. Your existing data is safe and nothing
        else changes.
      </p>
      <Link
        href={`/${pgId}/subscription#plans`}
        className="rounded-md bg-primary-700 px-4 py-2 text-sm font-medium text-white hover:bg-primary-600"
      >
        View plans
      </Link>
    </div>
  );
}
