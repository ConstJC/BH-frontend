"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { landlordApi, type AddInvoiceLineInput } from "@/lib/api/landlord.api";
import { landlordKeys } from "./landlord-keys";
import type { InvoiceStatus } from "@/types/domain.types";

/** Money received. What is owed is a separate question — see useInvoices. */
export function usePayments(pgId: string) {
  return useQuery({
    queryKey: landlordKeys.payments(pgId),
    queryFn: () => landlordApi.getPayments(pgId),
    enabled: !!pgId,
  });
}

export function usePayment(pgId: string, paymentId: string) {
  return useQuery({
    queryKey: landlordKeys.payment(pgId, paymentId),
    queryFn: () => landlordApi.getPayment(pgId, paymentId),
    enabled: !!pgId && !!paymentId,
  });
}

export function useInvoices(
  pgId: string,
  filters?: {
    status?: InvoiceStatus;
    leaseId?: string;
    overdueOnly?: boolean;
    page?: number;
    limit?: number;
  },
) {
  return useQuery({
    queryKey: landlordKeys.invoices(pgId, filters),
    queryFn: () => landlordApi.getInvoices(pgId, filters),
    enabled: !!pgId,
  });
}

export function useInvoice(pgId: string, invoiceId: string) {
  return useQuery({
    queryKey: landlordKeys.invoice(pgId, invoiceId),
    queryFn: () => landlordApi.getInvoice(pgId, invoiceId),
    enabled: !!pgId && !!invoiceId,
  });
}

/**
 * Anything that moves money invalidates both lists and the overview: a receipt
 * changes what has been collected *and* what is still owed.
 */
function useMoneyMutation<TArgs, TResult>(
  pgId: string,
  mutationFn: (args: TArgs) => Promise<TResult>,
) {
  const queryClient = useQueryClient();
  return useMutation<TResult, Error, TArgs>({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: landlordKeys.payments(pgId) });
      queryClient.invalidateQueries({ queryKey: landlordKeys.invoices(pgId) });
      queryClient.invalidateQueries({ queryKey: landlordKeys.overview(pgId) });
    },
  });
}

/**
 * Records money received against a lease.
 *
 * Replaces v2.1's "mark this bill paid": a payment is a receipt, and
 * allocations decide which invoices it settles.
 */
export function useRecordPayment(pgId: string) {
  return useMoneyMutation(
    pgId,
    (dto: Parameters<typeof landlordApi.recordPayment>[1]) =>
      landlordApi.recordPayment(pgId, dto),
  );
}

/** Approves a tenant-submitted proof of payment. */
export function useConfirmPayment(pgId: string) {
  return useMoneyMutation(pgId, (paymentId: string) =>
    landlordApi.confirmPayment(pgId, paymentId),
  );
}

export function useRejectPayment(pgId: string) {
  return useMoneyMutation(
    pgId,
    ({ paymentId, reason }: { paymentId: string; reason: string }) =>
      landlordApi.rejectPayment(pgId, paymentId, reason),
  );
}

/** DRAFT → ISSUED: freezes the lines and notifies the tenant. */
export function useIssueInvoice(pgId: string) {
  return useMoneyMutation(pgId, (invoiceId: string) =>
    landlordApi.issueInvoice(pgId, invoiceId),
  );
}

/**
 * Invoice corrections touch the lease page too, which carries its invoices in
 * its own payload, so it is refreshed along with the money lists.
 */
function useInvoiceCorrection<TArgs>(
  pgId: string,
  mutationFn: (args: TArgs) => Promise<unknown>,
) {
  const queryClient = useQueryClient();
  return useMutation<unknown, Error, TArgs>({
    mutationFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: landlordKeys.invoices(pgId) });
      queryClient.invalidateQueries({ queryKey: landlordKeys.leases(pgId) });
      queryClient.invalidateQueries({ queryKey: landlordKeys.overview(pgId) });
    },
  });
}

/** Moves a confirmed payment onto different invoices. Both sides are recomputed. */
export function useReallocatePayment(pgId: string) {
  return useMoneyMutation(
    pgId,
    ({
      paymentId,
      allocations,
    }: {
      paymentId: string;
      allocations: Array<{ invoiceId: string; amount: number }>;
    }) => landlordApi.reallocatePayment(pgId, paymentId, allocations),
  );
}

/** OWNER only. Cancels an invoice that has no payments against it. */
export function useVoidInvoice(pgId: string) {
  return useInvoiceCorrection(
    pgId,
    ({ invoiceId, reason }: { invoiceId: string; reason: string }) =>
      landlordApi.voidInvoice(pgId, invoiceId, reason),
  );
}

/** Credits an issued invoice; the credit rides on the lease's next draft. */
export function useCreditInvoice(pgId: string) {
  return useInvoiceCorrection(
    pgId,
    ({
      invoiceId,
      ...input
    }: { invoiceId: string } & Parameters<
      typeof landlordApi.creditInvoice
    >[2]) => landlordApi.creditInvoice(pgId, invoiceId, input),
  );
}

export function useAddInvoiceLine(pgId: string) {
  return useInvoiceCorrection(
    pgId,
    ({ invoiceId, ...input }: { invoiceId: string } & AddInvoiceLineInput) =>
      landlordApi.addInvoiceLine(pgId, invoiceId, input),
  );
}

export function useRemoveInvoiceLine(pgId: string) {
  return useInvoiceCorrection(
    pgId,
    ({ invoiceId, lineId }: { invoiceId: string; lineId: string }) =>
      landlordApi.removeInvoiceLine(pgId, invoiceId, lineId),
  );
}

/** OWNER only. Creates, issues and ages invoices, then refreshes the lists. */
export function useRunBilling(pgId: string) {
  return useMoneyMutation(pgId, () => landlordApi.runBilling(pgId));
}

/** OWNER only. A full or partial refund; invoices it uncovers are owed again. */
export function useRefundPayment(pgId: string) {
  return useMoneyMutation(
    pgId,
    ({
      paymentId,
      ...input
    }: { paymentId: string } & Parameters<
      typeof landlordApi.refundPayment
    >[2]) => landlordApi.refundPayment(pgId, paymentId, input),
  );
}
