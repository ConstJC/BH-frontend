import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiError } from "@/lib/api/client";
import {
  accessSettingsApi,
  type AccessFilters,
} from "@/lib/api/access-settings.api";
import type {
  AccessMenuDto,
  AccessRoleDto,
} from "@/lib/validations/admin.schema";

const keys = {
  menus: (f: AccessFilters) => ["accessSettings", "menus", f] as const,
  roles: (f: AccessFilters) => ["accessSettings", "roles", f] as const,
};
// Menus and roles reference each other (a role lists its menus), so any write
// to either refreshes both.
const ALL = ["accessSettings"] as const;

export const useAccessMenus = (filters: AccessFilters) =>
  useQuery({
    queryKey: keys.menus(filters),
    queryFn: () => accessSettingsApi.listMenus(filters),
    placeholderData: (prev) => prev,
  });

export const useAdminPermissionCatalog = () =>
  useQuery({
    queryKey: ["accessSettings", "permissions"],
    queryFn: accessSettingsApi.listPermissions,
    staleTime: 5 * 60_000,
  });

export const useAccessRoles = (filters: AccessFilters) =>
  useQuery({
    queryKey: keys.roles(filters),
    queryFn: () => accessSettingsApi.listRoles(filters),
    placeholderData: (prev) => prev,
  });

/** One mutation factory: refresh both lists, toast success or the API's message. */
function useAccessMutation<TVars>(
  fn: (vars: TVars) => Promise<unknown>,
  success: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: fn,
    // onSettled, not onSuccess: a role save is two calls, so a failure in the
    // second still leaves a changed list behind.
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: ALL });
      // A role change can change what the signed-in person may open.
      void qc.invalidateQueries({ queryKey: ["admin", "me", "access"] });
      void qc.invalidateQueries({ queryKey: ["admin", "access", "roles"] });
    },
    onSuccess: () => toast.success(success),
    onError: (e) => toast.error(getApiError(e).message),
  });
}

export const useSaveMenu = () =>
  useAccessMutation(({ id, data }: { id?: string; data: AccessMenuDto }) => {
    if (!id) return accessSettingsApi.createMenu(data);
    const rest: Partial<AccessMenuDto> = { ...data };
    delete rest.code; // immutable: the API rejects it on update
    return accessSettingsApi.updateMenu(id, rest);
  }, "Menu saved");
export const useArchiveMenu = () =>
  useAccessMutation(accessSettingsApi.archiveMenu, "Menu archived");
export const useRestoreMenu = () =>
  useAccessMutation(accessSettingsApi.restoreMenu, "Menu restored");

/**
 * Role details and its menu set are separate endpoints, so a save from the
 * form issues both. Menus go second: a scope change in the first call can
 * prune links, and the menu set must be validated against the new scope.
 */
export const useSaveRole = () =>
  useAccessMutation(
    async ({
      id,
      data,
      menuCodes,
      permissionCodes,
    }: {
      id?: string;
      data: AccessRoleDto;
      menuCodes: string[];
      /** Left out for Super Admin, which always allows everything. */
      permissionCodes?: string[];
    }) => {
      const rest: Partial<AccessRoleDto> = { ...data };
      delete rest.code;
      const role = id
        ? await accessSettingsApi.updateRole(id, rest)
        : await accessSettingsApi.createRole(data);
      await accessSettingsApi.setRoleMenus(role.id, menuCodes);
      if (permissionCodes) {
        await accessSettingsApi.setRolePermissions(role.id, permissionCodes);
      }
    },
    "Role saved",
  );
export const useArchiveRole = () =>
  useAccessMutation(accessSettingsApi.archiveRole, "Role archived");
export const useRestoreRole = () =>
  useAccessMutation(accessSettingsApi.restoreRole, "Role restored");
