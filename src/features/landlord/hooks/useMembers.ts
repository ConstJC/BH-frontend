"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { useSession } from "next-auth/react";
import { landlordApi, type InviteMemberPayload } from "@/lib/api/landlord.api";
import { landlordKeys } from "./landlord-keys";
import type { OrgRole } from "@/types/domain.types";

export function useMembers(pgId: string) {
  return useQuery({
    queryKey: landlordKeys.members(pgId),
    queryFn: () => landlordApi.getMembers(pgId),
    enabled: !!pgId,
  });
}

/**
 * The session user's own role within this org, or undefined while it's still
 * loading (or unresolved) — callers should treat undefined as "not yet known
 * to be permitted", never as "permitted".
 */
export function useMyOrgRole(pgId: string): OrgRole | undefined {
  const { data: session } = useSession();
  const { data: members } = useMembers(pgId);
  const userId = session?.user?.id;
  if (!userId || !members) return undefined;
  return members.find((member) => member.user.id === userId)?.role.code;
}

function useMemberMutation<TVars>(
  pgId: string,
  mutationFn: (vars: TVars) => Promise<unknown>,
  success: string,
) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: landlordKeys.members(pgId) });
      // The seat count on the subscription page moves with the team.
      qc.invalidateQueries({ queryKey: landlordKeys.subscription(pgId) });
      toast.success(success);
    },
    // A 402 already shows its own "View plans" toast from the API client.
    onError: (error: unknown) => {
      const err = error as {
        response?: { status?: number; data?: { message?: string | string[] } };
      };
      if (err.response?.status === 402) return;
      const message = err.response?.data?.message;
      toast.error(
        (Array.isArray(message) ? message.join(", ") : message) ||
          "Something went wrong. Please try again.",
      );
    },
  });
}

export function useInviteMember(pgId: string) {
  return useMemberMutation(
    pgId,
    (payload: InviteMemberPayload) => landlordApi.inviteMember(pgId, payload),
    "Invitation sent",
  );
}

export function useUpdateMemberRole(pgId: string) {
  return useMemberMutation(
    pgId,
    ({ memberId, roleCode }: { memberId: string; roleCode: OrgRole }) =>
      landlordApi.updateMemberRole(pgId, memberId, roleCode),
    "Role updated",
  );
}

export function useSetMemberPropertyAccess(pgId: string) {
  return useMemberMutation(
    pgId,
    ({
      memberId,
      ...payload
    }: {
      memberId: string;
      hasAllProperties: boolean;
      propertyIds?: string[];
    }) => landlordApi.setMemberPropertyAccess(pgId, memberId, payload),
    "Property access updated",
  );
}

export function useRemoveMember(pgId: string) {
  return useMemberMutation(
    pgId,
    (memberId: string) => landlordApi.removeMember(pgId, memberId),
    "Team member removed",
  );
}
