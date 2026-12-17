import { useQuery } from "@tanstack/react-query";
import { adminApi } from "@/lib/api/admin.api";

export const adminDashboardKeys = {
  all: () => ["adminDashboard"] as const,
};

export function useAdminDashboard() {
  return useQuery({
    queryKey: adminDashboardKeys.all(),
    queryFn: async () => {
      const [stats, recentLandlords, audit] = await Promise.all([
        adminApi.getDashboardStats(),
        adminApi.getUsers({
          page: 1,
          limit: 5,
          sort: "createdAt",
          order: "desc",
          userType: "LANDLORD",
        }),
        adminApi.getAuditLog({ page: 1, limit: 8 }),
      ]);
      return { stats, recentLandlords, audit };
    },
    staleTime: 15_000,
  });
}
