"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { landlordApi } from "@/lib/api/landlord.api";
import { landlordKeys } from "./landlord-keys";
import type { QueryClient } from "@tanstack/react-query";
import type {
  ActivateLeaseDto,
  AddRentScheduleDto,
  CancelLeaseDto,
  CloseLeaseDto,
  CommitLeaseDto,
  Lease,
  RenewLeaseDto,
  TerminateLeaseDto,
} from "@/types/domain.types";

/**
 * Everything a lease transition can move.
 *
 * A transition is never only about the lease: committing issues an invoice and
 * takes a bed, activating seeds the rent schedule, terminating frees the unit.
 * Invalidating one key at a time is how a page ends up showing a stale unit
 * status next to a fresh lease status.
 */
function invalidateLeaseGraph(
  queryClient: QueryClient,
  pgId: string,
  leaseId: string,
) {
  for (const queryKey of [
    landlordKeys.leases(pgId),
    landlordKeys.lease(pgId, leaseId),
    landlordKeys.units(pgId),
    landlordKeys.invoices(pgId),
    landlordKeys.payments(pgId),
    landlordKeys.overview(pgId),
  ]) {
    queryClient.invalidateQueries({ queryKey });
  }
}

/** Builds a hook for one `POST /leases/:id/<transition>` endpoint. */
function leaseTransitionHook<TDto>(
  call: (pgId: string, leaseId: string, dto: TDto) => Promise<Lease>,
) {
  return function useLeaseTransition(pgId: string) {
    const queryClient = useQueryClient();
    return useMutation({
      mutationFn: ({ leaseId, dto }: { leaseId: string; dto: TDto }) =>
        call(pgId, leaseId, dto),
      onSuccess: (_data, { leaseId }) =>
        invalidateLeaseGraph(queryClient, pgId, leaseId),
    });
  };
}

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
 * DRAFT -> PENDING_MOVE_IN.
 *
 * The moment the lease starts holding its unit or bed exclusively, and the
 * deposit-and-advance invoice is issued.
 */
export const useCommitLease = leaseTransitionHook<CommitLeaseDto>(
  (pgId, leaseId, dto) => landlordApi.commitLease(pgId, leaseId, dto),
);

/** PENDING_MOVE_IN -> ACTIVE. Seeds the rent schedule, prorates the first bill. */
export const useActivateLease = leaseTransitionHook<ActivateLeaseDto>(
  (pgId, leaseId, dto) => landlordApi.activateLease(pgId, leaseId, dto),
);

/** Ends a live lease early, prorating the final period. */
export const useTerminateLease = leaseTransitionHook<TerminateLeaseDto>(
  (pgId, leaseId, dto) => landlordApi.terminateLease(pgId, leaseId, dto),
);

/** Abandons a lease that never started. Requires a reason. */
export const useCancelLease = leaseTransitionHook<CancelLeaseDto>(
  (pgId, leaseId, dto) => landlordApi.cancelLease(pgId, leaseId, dto),
);

/**
 * Closes the books on a lease that has already ended.
 *
 * Not a delete: v4 separates ending a tenancy — terminate, or expiry, which is
 * what frees the unit — from closing the accounting, which is gated on the
 * deposit ledger reaching zero and returns 422 until it does.
 */
export const useCloseLease = leaseTransitionHook<CloseLeaseDto>(
  (pgId, leaseId, dto) => landlordApi.closeLease(pgId, leaseId, dto),
);

/** Creates the follow-on lease; the old one keeps its own history. */
export const useRenewLease = leaseTransitionHook<RenewLeaseDto>(
  (pgId, leaseId, dto) => landlordApi.renewLease(pgId, leaseId, dto),
);

/** Schedules a rent change from a date forward, rather than editing rent. */
export const useAddRentSchedule = leaseTransitionHook<AddRentScheduleDto>(
  (pgId, leaseId, dto) => landlordApi.addRentSchedule(pgId, leaseId, dto),
);

/** Deposit and inspection writes change the lease page and the pending-settlement worklists. */
function useLeaseSideEffect<TArgs>(
  pgId: string,
  leaseId: string,
  mutationFn: (args: TArgs) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, TArgs>({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: landlordKeys.leases(pgId) });
      queryClient.invalidateQueries({
        queryKey: landlordKeys.lease(pgId, leaseId),
      });
      queryClient.invalidateQueries({ queryKey: landlordKeys.overview(pgId) });
    },
  });
}

export function useAddDepositEntry(pgId: string, leaseId: string) {
  return useLeaseSideEffect(
    pgId,
    leaseId,
    (dto: Parameters<typeof landlordApi.addDepositEntry>[2]) =>
      landlordApi.addDepositEntry(pgId, leaseId, dto),
  );
}

export function useRecordInspection(pgId: string, leaseId: string) {
  return useLeaseSideEffect(
    pgId,
    leaseId,
    (dto: Parameters<typeof landlordApi.recordInspection>[2]) =>
      landlordApi.recordInspection(pgId, leaseId, dto),
  );
}
