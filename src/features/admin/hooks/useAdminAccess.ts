import { useQuery } from "@tanstack/react-query";
import { adminAccessApi } from "@/lib/api/admin-access.api";

const MINUTE = 60_000;

/** The signed-in team member's combined access. Cached; one call per page load. */
export const useAdminAccess = (enabled = true) =>
  useQuery({
    queryKey: ["admin", "me", "access"],
    queryFn: adminAccessApi.getMyAccess,
    enabled,
    staleTime: MINUTE,
    retry: 1,
  });

/** Roles that can be given to a team member (Create / Edit user). */
export const useAssignableRoles = (enabled: boolean) =>
  useQuery({
    queryKey: ["admin", "access", "roles"],
    queryFn: adminAccessApi.getAssignableRoles,
    enabled,
    staleTime: MINUTE,
  });

/**
 * `can(code)` for hiding buttons the API would refuse. While access is still
 * loading it answers false, so a button never flashes up and then disappears.
 */
export function useCan() {
  const { data } = useAdminAccess();
  return (code: string) =>
    !!data && (data.isSuper || data.permissions.includes(code));
}
