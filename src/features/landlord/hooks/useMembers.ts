"use client";

import { useQuery } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { landlordApi } from "@/lib/api/landlord.api";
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
