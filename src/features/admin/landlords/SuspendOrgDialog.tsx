"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import {
  ORG_SUSPENSION_REASONS,
  type AdminPropertyGroup,
  type OrgSuspensionReason,
} from "@/types/domain.types";
import { useUpdatePropertyGroupStatus } from "@/features/admin/hooks/usePropertyGroups";

export function SuspendOrgDialog({
  group,
  open,
  onClose,
}: {
  group: AdminPropertyGroup | null;
  open: boolean;
  onClose: () => void;
}) {
  const mutation = useUpdatePropertyGroupStatus();
  const [reason, setReason] = useState<OrgSuspensionReason | "">("");
  const [note, setNote] = useState("");

  if (!group) return null;

  const nextStatus = group.status === "SUSPENDED" ? "ACTIVE" : "SUSPENDED";
  const suspending = nextStatus === "SUSPENDED";

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(v) => (v ? null : onClose())}
      title={
        suspending ? "Suspend property group" : "Reactivate property group"
      }
      description={
        suspending
          ? `Suspend ${group.groupName}. Nobody in this organization can sign in to it until it is reactivated. Its data is kept.`
          : `Reactivate ${group.groupName}.`
      }
      confirmLabel={suspending ? "Suspend" : "Reactivate"}
      variant={suspending ? "destructive" : "default"}
      loading={mutation.isPending}
      confirmDisabled={suspending && reason === ""}
      onConfirm={async () => {
        await mutation.mutateAsync({
          id: group.id,
          status: nextStatus,
          ...(suspending && reason
            ? {
                suspensionReason: reason,
                suspensionNote: note.trim() || undefined,
              }
            : {}),
        });
        setReason("");
        setNote("");
        onClose();
      }}
    >
      {suspending && (
        <div className="space-y-3">
          <label className="block text-sm font-medium text-slate-700">
            Reason
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as OrgSuspensionReason)}
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            >
              <option value="">Choose a reason</option>
              {ORG_SUSPENSION_REASONS.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium text-slate-700">
            Note (optional)
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              rows={3}
              className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2 text-sm"
            />
          </label>
        </div>
      )}
    </ConfirmDialog>
  );
}
