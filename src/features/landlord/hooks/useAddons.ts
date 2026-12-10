"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { landlordApi } from "@/lib/api/landlord.api";
import { landlordKeys } from "./landlord-keys";
import type { CreateAddonDto } from "@/types/domain.types";

/** Platform add-ons plus this organization's own. */
export function useAddonCatalog(pgId: string) {
  return useQuery({
    queryKey: landlordKeys.addons(pgId),
    queryFn: () => landlordApi.getAddonCatalog(pgId),
    enabled: !!pgId,
  });
}

export function useCreateAddon(pgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dto: CreateAddonDto) => landlordApi.createAddon(pgId, dto),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: landlordKeys.addons(pgId) }),
  });
}

/** Only the organization's own entries are editable; a platform one is a 403. */
export function useUpdateAddon(pgId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      catalogId,
      dto,
    }: {
      catalogId: string;
      dto: Partial<CreateAddonDto> & { isActive?: boolean };
    }) => landlordApi.updateAddon(pgId, catalogId, dto),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: landlordKeys.addons(pgId) }),
  });
}
