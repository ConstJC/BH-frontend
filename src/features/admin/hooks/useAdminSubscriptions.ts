import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { adminApi, type SubscriptionFilters } from "@/lib/api/admin.api";

export const adminSubscriptionKeys = {
  all: () => ["adminSubscriptions"] as const,
  list: (f: SubscriptionFilters) => ["adminSubscriptions", "list", f] as const,
};

export function useAdminSubscriptions(filters: SubscriptionFilters) {
  return useQuery({
    queryKey: adminSubscriptionKeys.list(filters),
    queryFn: () => adminApi.getSubscriptions(filters),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
}

export function useAssignSubscription() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: Parameters<typeof adminApi.assignSubscription>[0]) =>
      adminApi.assignSubscription(data),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: adminSubscriptionKeys.all() });
      qc.invalidateQueries({ queryKey: ["adminPropertyGroups"] });
      toast.success(
        res.mode === "created"
          ? `${res.propertyGroupName} is now subscribed to ${res.planName}.`
          : `${res.propertyGroupName} was changed to ${res.planName}.`,
      );
    },
    onError: (err: Error) =>
      toast.error(err.message || "Failed to save the subscription"),
  });
}
