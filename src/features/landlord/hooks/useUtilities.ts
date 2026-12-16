"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiError } from "@/lib/api/client";

const root = (pgId: string) => ["landlord", "utilities", pgId] as const;

export function useUtilityQuery<T>(
  pgId: string,
  key: ReadonlyArray<string | undefined>,
  queryFn: () => Promise<T>,
  enabled = true,
) {
  return useQuery({
    queryKey: [...root(pgId), ...key],
    queryFn,
    enabled: enabled && key.every(Boolean),
  });
}

/**
 * Runs a change, reports it, and refreshes every utility query: readings,
 * rooms and runs all move together. Resolves to whether it worked, so a form
 * only clears when its values were saved.
 */
export function useUtilityAction(pgId: string) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: (action: () => Promise<unknown>) => action(),
  });

  async function run(action: () => Promise<unknown>, success?: string) {
    try {
      await mutation.mutateAsync(action);
      if (success) toast.success(success);
      await queryClient.invalidateQueries({ queryKey: root(pgId) });
      return true;
    } catch (error) {
      toast.error(getApiError(error).message || "Could not save the change.");
      return false;
    }
  }

  return { run, pending: mutation.isPending };
}
