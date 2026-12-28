"use client";

import { SlideOver } from "@/components/common/SlideOver";
import { StatusBadge } from "@/components/common/StatusBadge";
import { useAdminUserDetails } from "@/features/admin/hooks/useAdminUsers";
import { formatDate } from "@/lib/utils";
import type { AdminUser } from "@/types/domain.types";
import { UserAccessSummary } from "./UserAccessSummary";

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </p>
      <div className="mt-1 text-sm text-slate-800">{children}</div>
    </div>
  );
}

export function UserDetailSlideOver({
  user,
  open,
  onClose,
}: {
  user: AdminUser | null;
  open: boolean;
  onClose: () => void;
}) {
  const { data: d, isLoading, isError } = useAdminUserDetails(user?.id, open);

  return (
    <SlideOver open={open} onClose={onClose} title="User Details">
      {!user ? (
        <p className="text-sm text-slate-500">No user selected.</p>
      ) : isLoading ? (
        <div className="animate-pulse space-y-3">
          <div className="h-5 w-1/2 rounded bg-slate-200" />
          <div className="h-5 w-2/3 rounded bg-slate-200" />
          <div className="h-24 rounded bg-slate-200" />
        </div>
      ) : isError || !d ? (
        <p className="text-sm text-danger-600">Failed to load user details.</p>
      ) : (
        <div className="space-y-6">
          <div>
            <p className="text-lg font-semibold text-slate-900">
              {d.firstName} {d.lastName}
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <StatusBadge status={d.userType} />
              {d.inviteStatus ? (
                <StatusBadge
                  status={
                    d.inviteStatus === "PENDING"
                      ? "INVITE_PENDING"
                      : "INVITE_EXPIRED"
                  }
                />
              ) : (
                <StatusBadge
                  status={d.isActive ? "USER_ACTIVE" : "USER_INACTIVE"}
                />
              )}
              <StatusBadge
                status={d.isEmailVerified ? "ACTIVE" : "USER_UNVERIFIED"}
                label={d.isEmailVerified ? "Email verified" : undefined}
              />
              {d.lockedUntil && (
                <StatusBadge status="SUSPENDED" label="Locked" />
              )}
            </div>
          </div>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">Account</h3>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Email">
                <span className="break-all">{d.email}</span>
              </Field>
              <Field label="Phone">{d.phone || "—"}</Field>
              <Field label="Account role">
                {d.role === "ADMIN" ? "Admin" : "User"}
              </Field>
              <Field label="User type">{d.userType.replace("_", " ")}</Field>
              {d.userType === "SYSTEM_ADMIN" && (
                <Field label="Team roles">
                  {d.accessRoles.length
                    ? d.accessRoles.map((r) => r.name).join(", ")
                    : "None — cannot use the console"}
                </Field>
              )}
              <Field label="Joined">{formatDate(d.createdAt)}</Field>
              <Field label="Last updated">{formatDate(d.updatedAt)}</Field>
              <Field label="Failed logins">{d.failedLoginAttempts}</Field>
              {d.lockedUntil && (
                <Field label="Locked until">{formatDate(d.lockedUntil)}</Field>
              )}
              {d.inviteStatus && d.inviteExpiresAt && (
                <Field
                  label={
                    d.inviteStatus === "EXPIRED"
                      ? "Invite expired"
                      : "Invite expires"
                  }
                >
                  {formatDate(d.inviteExpiresAt)}
                </Field>
              )}
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              Property groups &amp; access
            </h3>
            <UserAccessSummary details={d} />
          </section>
        </div>
      )}
    </SlideOver>
  );
}
