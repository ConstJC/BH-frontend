"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { landlordApi } from "@/lib/api/landlord.api";
import { landlordKeys } from "./landlord-keys";

export function useLeases(pgId: string) {
  return useQuery({
    queryKey: landlordKeys.leases(pgId),
    queryFn: () => landlordApi.getLeases(pgId),
    enabled: !!pgId,
  });
}

export function useLease(pgId: string, leaseId: string) {
  return useQuery({
    queryKey: landlordKeys.lease(pgId, leaseId),
    queryFn: () => landlordApi.getLease(pgId, leaseId),
    enabled: !!pgId && !!leaseId,
  });
}

export function useCreateLease(pgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: Parameters<typeof landlordApi.createLease>[1]) =>
      landlordApi.createLease(pgId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: landlordKeys.leases(pgId) });
      queryClient.invalidateQueries({ queryKey: landlordKeys.units(pgId) });
      queryClient.invalidateQueries({ queryKey: landlordKeys.overview(pgId) });
    },
  });
}

export function useUpdateLease(pgId: string, leaseId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (dto: Parameters<typeof landlordApi.updateLease>[2]) =>
      landlordApi.updateLease(pgId, leaseId, dto),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: landlordKeys.leases(pgId) });
      queryClient.invalidateQueries({
        queryKey: landlordKeys.lease(pgId, leaseId),
      });
      queryClient.invalidateQueries({ queryKey: landlordKeys.overview(pgId) });
    },
  });
}

/**
 * Closes the books on a lease that has already ended.
 *
 * Not a delete: v4 separates ending a tenancy — terminate, or expiry, which is
 * what frees the unit — from closing the accounting, which is gated on the
 * deposit ledger reaching zero and returns 422 until it does.
 */
export function useCloseLease(pgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (leaseId: string) => landlordApi.closeLease(pgId, leaseId),
    onSuccess: (_data, leaseId) => {
      queryClient.invalidateQueries({ queryKey: landlordKeys.leases(pgId) });
      queryClient.invalidateQueries({
        queryKey: landlordKeys.lease(pgId, leaseId),
      });
      queryClient.invalidateQueries({ queryKey: landlordKeys.units(pgId) });
      queryClient.invalidateQueries({ queryKey: landlordKeys.overview(pgId) });
    },
  });
}

/** Ends a live lease early, prorating the final period. */
export function useTerminateLease(pgId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      leaseId,
      dto,
    }: {
      leaseId: string;
      dto: Parameters<typeof landlordApi.terminateLease>[2];
    }) => landlordApi.terminateLease(pgId, leaseId, dto),
    onSuccess: (_data, { leaseId }) => {
      queryClient.invalidateQueries({ queryKey: landlordKeys.leases(pgId) });
      queryClient.invalidateQueries({
        queryKey: landlordKeys.lease(pgId, leaseId),
      });
      queryClient.invalidateQueries({ queryKey: landlordKeys.units(pgId) });
      queryClient.invalidateQueries({ queryKey: landlordKeys.invoices(pgId) });
      queryClient.invalidateQueries({ queryKey: landlordKeys.overview(pgId) });
    },
  });
}
