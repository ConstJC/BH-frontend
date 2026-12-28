"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { formatDate } from "@/lib/utils";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { AdminUser } from "@/types/domain.types";

function userStatusKey(u: AdminUser) {
  if (u.inviteStatus === "PENDING") return "INVITE_PENDING";
  if (u.inviteStatus === "EXPIRED") return "INVITE_EXPIRED";
  if (!u.isActive) return "USER_INACTIVE";
  if (!u.isEmailVerified) return "USER_UNVERIFIED";
  return "USER_ACTIVE";
}

export function getUsersColumns({
  currentUserId,
  onViewDetails,
  onEdit,
  onResendInvite,
  onToggleStatus,
  canEdit,
}: {
  currentUserId?: string;
  onViewDetails: (u: AdminUser) => void;
  onEdit: (u: AdminUser) => void;
  onResendInvite: (u: AdminUser) => void;
  onToggleStatus: (u: AdminUser) => void;
  /** Holds the edit-users permission; hides the buttons the API would refuse. */
  canEdit: boolean;
}): ColumnDef<AdminUser>[] {
  return [
    {
      header: "Name",
      accessorFn: (u) => `${u.firstName} ${u.lastName}`,
      cell: ({ row }) => (
        <div className="font-semibold text-slate-900">
          {row.original.firstName} {row.original.lastName}
        </div>
      ),
    },
    {
      header: "Email",
      accessorKey: "email",
      cell: ({ row }) => (
        <span className="text-slate-700">{row.original.email}</span>
      ),
    },
    {
      header: "UserType",
      accessorKey: "userType",
      cell: ({ row }) => <StatusBadge status={row.original.userType} />,
    },
    {
      header: "Team roles",
      id: "teamRoles",
      enableSorting: false,
      cell: ({ row }) =>
        row.original.userType === "SYSTEM_ADMIN" ? (
          row.original.accessRoles.length ? (
            <div className="flex flex-wrap gap-1">
              {row.original.accessRoles.map((r) => (
                <span
                  key={r.id}
                  className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-medium text-slate-700"
                >
                  {r.name}
                </span>
              ))}
            </div>
          ) : (
            <span className="text-xs font-medium text-danger-600">
              No role — cannot use the console
            </span>
          )
        ) : (
          <span className="text-slate-400">—</span>
        ),
    },
    {
      header: "Status",
      id: "status",
      accessorFn: (u) => userStatusKey(u),
      cell: ({ row }) => <StatusBadge status={userStatusKey(row.original)} />,
    },
    {
      header: "Email Verified",
      id: "emailVerified",
      accessorFn: (u) => (u.isEmailVerified ? "ACTIVE" : "PENDING"),
      cell: ({ row }) => (
        <StatusBadge
          status={row.original.isEmailVerified ? "ACTIVE" : "PENDING"}
        />
      ),
    },
    {
      header: "Joined",
      accessorKey: "createdAt",
      cell: ({ row }) => (
        <span className="text-slate-600">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      header: "Actions",
      id: "actions",
      enableSorting: false,
      cell: ({ row }) => {
        const u = row.original;
        const canToggle = canEdit && (!currentUserId || u.id !== currentUserId);
        return (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => onViewDetails(u)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              View
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => onEdit(u)}
                className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Edit
              </button>
            )}
            {canEdit && u.inviteStatus && (
              <button
                type="button"
                onClick={() => onResendInvite(u)}
                className="rounded-md border border-primary-200 bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 hover:bg-primary-100"
              >
                Resend Invite
              </button>
            )}
            {canToggle && (
              <button
                type="button"
                onClick={() => onToggleStatus(u)}
                className="rounded-md bg-primary-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-600"
              >
                {u.isActive ? "Disable" : "Enable"}
              </button>
            )}
          </div>
        );
      },
    },
  ];
}
