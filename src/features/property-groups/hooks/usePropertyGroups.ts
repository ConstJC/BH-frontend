"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  acceptInvitation,
  declineInvitation,
  listInvitations,
  createPropertyGroup,
  listPropertyGroups,
  updatePropertyGroup,
  type CreatePropertyGroupDto,
  type UpdatePropertyGroupDto,
} from "@/lib/api/property-groups.api";

export const propertyGroupKeys = {
  all: () => ["propertyGroups"] as const,
};

export function usePropertyGroups() {
  return useQuery({
    queryKey: propertyGroupKeys.all(),
    queryFn: listPropertyGroups,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
}

export function useCreatePropertyGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (payload: CreatePropertyGroupDto) =>
      createPropertyGroup(payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: propertyGroupKeys.all() });
      toast.success("Property group created");
    },
    onError: () => {
      toast.error("Failed to create property group");
    },
  });
}

export function useUpdatePropertyGroup() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      payload,
    }: {
      id: string;
      payload: UpdatePropertyGroupDto;
    }) => updatePropertyGroup(id, payload),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: propertyGroupKeys.all() });
      toast.success("Property group updated");
    },
    onError: () => {
      toast.error("Failed to update property group");
    },
  });
}

export function useInvitations() {
  return useQuery({
    queryKey: [...propertyGroupKeys.all(), "invitations"] as const,
    queryFn: listInvitations,
    staleTime: 30_000,
  });
}

/**
 * Accepting can be refused with a 402 (no seat on the plan any more); the API
 * client already shows that message, so only other failures toast here.
 */
export function useAnswerInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      accept ? acceptInvitation(id) : declineInvitation(id),
    onSuccess: (_data, { accept }) => {
      qc.invalidateQueries({ queryKey: propertyGroupKeys.all() });
      toast.success(accept ? "Invitation accepted" : "Invitation declined");
    },
    onError: (err) => {
      const status = (err as { statusCode?: number }).statusCode;
      if (status !== 402) toast.error("Could not answer the invitation");
    },
  });
}
