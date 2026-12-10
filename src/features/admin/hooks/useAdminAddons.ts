"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { adminApi } from "@/lib/api/admin.api";
import { toast } from "sonner";
import type { AddonDto } from "@/lib/validations/admin.schema";

export const adminAddonKeys = {
  all: ["admin", "addons"] as const,
};

export function useAdminAddons() {
  return useQuery({
    queryKey: adminAddonKeys.all,
    queryFn: () => adminApi.getAddons(),
  });
}

export function useCreateAddon() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: AddonDto) => adminApi.createAddon(data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminAddonKeys.all });
      toast.success("Add-on created successfully");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

export function useUpdateAddon() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: Partial<AddonDto> }) =>
      adminApi.updateAddon(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminAddonKeys.all });
      toast.success("Add-on updated successfully");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}

/**
 * Retires or restores a catalog entry.
 *
 * There is no delete, by design: a UnitAddon assignment and every past invoice
 * line point at the catalog row that produced them, so removing it would either
 * fail on the foreign key or strand the history. Retiring hides it from pickers
 * and leaves the record intact.
 */
export function useSetAddonActive() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminApi.updateAddon(id, { isActive }),
    onSuccess: (_data, { isActive }) => {
      qc.invalidateQueries({ queryKey: adminAddonKeys.all });
      toast.success(isActive ? "Add-on restored" : "Add-on retired");
    },
    onError: (err: Error) => toast.error(err.message),
  });
}
