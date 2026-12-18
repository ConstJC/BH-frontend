"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { landlordApi } from "@/lib/api/landlord.api";
import { landlordKeys } from "./landlord-keys";

export function useOverviewStats(pgId: string) {
  return useQuery({
    queryKey: landlordKeys.overview(pgId),
    queryFn: () => landlordApi.getOverviewStats(pgId),
    enabled: !!pgId,
  });
}

export function useSubscription(pgId: string) {
  return useQuery({
    queryKey: landlordKeys.subscription(pgId),
    queryFn: () => landlordApi.getSubscription(pgId),
    enabled: !!pgId,
  });
}

export function useSubscriptionOverview(pgId: string) {
  return useQuery({
    queryKey: landlordKeys.subscriptionOverview(pgId),
    queryFn: () => landlordApi.getSubscriptionOverview(pgId),
    enabled: !!pgId,
    staleTime: 60_000,
  });
}

export function useRequestPlan(pgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { subscriptionPlanId: string; message?: string }) =>
      landlordApi.requestPlan(pgId, body),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: landlordKeys.subscription(pgId) });
      toast.success(
        `Request sent for the ${res.planName} plan. An admin will activate it.`,
      );
    },
    onError: (err: Error) =>
      toast.error(err.message || "Could not send the request"),
  });
}
