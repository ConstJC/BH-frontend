"use client";

import { useMemo } from "react";
import { useSubscription } from "./useOverviewStats";

/**
 * What the organization's current plan includes, from the same payload the
 * sidebar uses. The server is the authority (a paid route answers 402 whatever
 * the screen shows); this only keeps people off screens that cannot work.
 *
 * While the plan is loading, or if it cannot be read, nothing is hidden:
 * `isReady` is false and `has` answers true, so a slow request never takes a
 * working screen away.
 */
export function usePlanAccess(pgId: string) {
  const query = useSubscription(pgId);
  const permissions = useMemo(
    () => new Set(query.data?.plan.access.permissions ?? []),
    [query.data],
  );
  const isReady = query.isSuccess;
  return {
    isReady,
    isLoading: query.isLoading,
    planName: query.data?.plan.planName,
    has: (permissionCode: string) =>
      !isReady || permissions.has(permissionCode),
  };
}
