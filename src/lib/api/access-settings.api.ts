import { apiClient } from "./client";
import type { AdminPermission } from "./admin-access.api";
import type {
  AccessMenuDto,
  AccessRoleDto,
} from "@/lib/validations/admin.schema";

export type AccessScope = "SYSTEM_ADMIN" | "LANDLORD" | "BOTH";
export type AccessStatus = "ACTIVE" | "ARCHIVED";

export interface AccessMenu {
  id: string;
  code: string;
  label: string;
  scope: AccessScope;
  routePattern: string;
  sortOrder: number;
  iconKey: string | null;
  isVisible: boolean;
  status: AccessStatus;
  updatedAt: string;
}

export interface AccessRole {
  id: string;
  code: string;
  name: string;
  scope: AccessScope;
  description: string | null;
  isSystem: boolean;
  status: AccessStatus;
  /** Codes of the (non-archived) menus this role can open. */
  menuCodes: string[];
  /** Codes of the actions this role allows (Super Admin allows everything). */
  permissionCodes: string[];
  /** People who currently hold this role. */
  memberCount: number;
  updatedAt: string;
}

export interface AccessFilters {
  search?: string;
  scope?: AccessScope;
  includeArchived?: boolean;
}

const base = "/admin/settings";
const unwrap = <T>(r: { data: { data: T } }) => r.data.data;

export const accessSettingsApi = {
  listMenus: (params: AccessFilters) =>
    apiClient.get(`${base}/menus`, { params }).then(unwrap<AccessMenu[]>),
  // `code` is immutable, so it is only ever sent on create.
  createMenu: (body: AccessMenuDto) =>
    apiClient.post(`${base}/menus`, body).then(unwrap<AccessMenu>),
  updateMenu: (id: string, body: Partial<AccessMenuDto>) =>
    apiClient.patch(`${base}/menus/${id}`, body).then(unwrap<AccessMenu>),
  archiveMenu: (id: string) =>
    apiClient.patch(`${base}/menus/${id}/archive`).then(unwrap<AccessMenu>),
  restoreMenu: (id: string) =>
    apiClient.patch(`${base}/menus/${id}/restore`).then(unwrap<AccessMenu>),

  listRoles: (params: AccessFilters) =>
    apiClient.get(`${base}/roles`, { params }).then(unwrap<AccessRole[]>),
  createRole: (body: AccessRoleDto) =>
    apiClient.post(`${base}/roles`, body).then(unwrap<AccessRole>),
  updateRole: (id: string, body: Partial<AccessRoleDto>) =>
    apiClient.patch(`${base}/roles/${id}`, body).then(unwrap<AccessRole>),
  archiveRole: (id: string) =>
    apiClient.patch(`${base}/roles/${id}/archive`).then(unwrap<AccessRole>),
  restoreRole: (id: string) =>
    apiClient.patch(`${base}/roles/${id}/restore`).then(unwrap<AccessRole>),
  setRoleMenus: (id: string, menuCodes: string[]) =>
    apiClient
      .put(`${base}/roles/${id}/access/menus`, { menuCodes })
      .then(unwrap<{ menus: string[] }>),
  listPermissions: () =>
    apiClient.get(`${base}/permissions`).then(unwrap<AdminPermission[]>),
  setRolePermissions: (id: string, permissionCodes: string[]) =>
    apiClient
      .put(`${base}/roles/${id}/access/permissions`, { permissionCodes })
      .then(unwrap<{ permissions: string[] }>),
};
