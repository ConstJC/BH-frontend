import { apiClient } from "./client";

const unwrap = <T>(r: { data: { data?: T } & T }) =>
  (r.data.data ?? r.data) as T;

/** What the signed-in RentHub team member may open and do (union of their roles). */
export interface AdminAccessSummary {
  roles: { id: string; code: string; name: string }[];
  isSuper: boolean;
  menus: string[];
  permissions: string[];
}

/** A team role the signed-in person may give to someone else. */
export interface AssignableRole {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSuper: boolean;
  menuCodes: string[];
  permissionCodes: string[];
  /** false when the role allows more than the giver's own roles do. */
  assignable: boolean;
}

export interface AdminPermission {
  id: string;
  code: string;
  label: string;
  groupName: string;
  description: string | null;
}

export const adminAccessApi = {
  getMyAccess: () =>
    apiClient.get("/admin/me/access").then(unwrap<AdminAccessSummary>),
  getAssignableRoles: () =>
    apiClient.get("/admin/access/roles").then(unwrap<AssignableRole[]>),
};

/** Permission codes the screens check; they match the backend constants. */
export const ADMIN_PERMISSION = {
  USER_CREATE: "ADMIN_USER_CREATE",
  USER_EDIT: "ADMIN_USER_EDIT",
  USER_ASSIGN_ROLE: "ADMIN_USER_ASSIGN_ROLE",
  ORG_CREATE: "ADMIN_ORG_CREATE",
  ORG_EDIT: "ADMIN_ORG_EDIT",
  ORG_SUSPEND: "ADMIN_ORG_SUSPEND",
  SUBSCRIPTION_ASSIGN: "ADMIN_SUBSCRIPTION_ASSIGN",
  PLAN_CREATE: "ADMIN_PLAN_CREATE",
  PLAN_EDIT: "ADMIN_PLAN_EDIT",
  ROLE_MANAGE: "ADMIN_ROLE_MANAGE",
  MENU_MANAGE: "ADMIN_MENU_MANAGE",
} as const;
