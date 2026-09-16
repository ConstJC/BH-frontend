import { apiClient } from "./client";
import type {
  Property,
  Unit,
  OrgMember,
  Tenant,
  Lease,
  Payment,
  OverviewStats,
  PropertyGroupSubscription,
  CreatePropertyDto,
  CreateUnitDto,
  CreateTenantDto,
  CreateLeaseDto,
  RecordPaymentDto,
  TerminateLeaseDto,
  Invoice,
  InvoiceListMeta,
  InvoiceStatus,
} from "@/types/domain.types";

function unwrap<T>(payload: T | { data: T }): T {
  if (payload && typeof payload === "object" && "data" in payload) {
    return payload.data;
  }
  return payload;
}

function unwrapList<T>(payload: T[] | { data: T[] }): T[] {
  if (payload && typeof payload === "object" && "data" in payload) {
    return payload.data;
  }
  return payload;
}

export async function getOverviewStats(pgId: string): Promise<OverviewStats> {
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/stats/overview`,
  );
  return unwrap<OverviewStats>(data);
}

export async function getSubscription(
  pgId: string,
): Promise<PropertyGroupSubscription> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/subscription`);
  return unwrap<PropertyGroupSubscription>(data);
}

export async function getProperties(pgId: string): Promise<Property[]> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/properties`);
  return unwrapList<Property>(data);
}

export async function getProperty(
  pgId: string,
  propertyId: string,
): Promise<Property> {
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/properties/${propertyId}`,
  );
  return unwrap<Property>(data);
}

export async function createProperty(
  pgId: string,
  dto: CreatePropertyDto,
): Promise<Property> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/properties`,
    dto,
  );
  return unwrap<Property>(data);
}

export async function updateProperty(
  pgId: string,
  propertyId: string,
  dto: Partial<CreatePropertyDto>,
): Promise<Property> {
  const { data } = await apiClient.patch(
    `/property-groups/${pgId}/properties/${propertyId}`,
    dto,
  );
  return unwrap<Property>(data);
}

export async function deleteProperty(
  pgId: string,
  propertyId: string,
): Promise<void> {
  await apiClient.delete(`/property-groups/${pgId}/properties/${propertyId}`);
}

export async function uploadPropertyImage(
  pgId: string,
  propertyId: string,
  file: File,
): Promise<Property> {
  const formData = new FormData();
  formData.append("image", file);
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/properties/${propertyId}/image`,
    formData,
    { headers: { "Content-Type": "multipart/form-data" } },
  );
  return unwrap<Property>(data);
}

export async function removePropertyImage(
  pgId: string,
  propertyId: string,
): Promise<Property> {
  const { data } = await apiClient.delete(
    `/property-groups/${pgId}/properties/${propertyId}/image`,
  );
  return unwrap<Property>(data);
}

export async function getUnits(
  pgId: string,
  propertyId?: string,
): Promise<Unit[]> {
  const url = propertyId
    ? `/property-groups/${pgId}/properties/${propertyId}/units`
    : `/property-groups/${pgId}/units`;
  const { data } = await apiClient.get(url);
  return unwrapList<Unit>(data);
}

export async function getUnit(pgId: string, unitId: string): Promise<Unit> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/units/${unitId}`);
  return unwrap<Unit>(data);
}

export async function createUnit(
  pgId: string,
  propertyId: string,
  dto: CreateUnitDto,
): Promise<Unit> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/properties/${propertyId}/units`,
    dto,
  );
  return unwrap<Unit>(data);
}

export async function updateUnit(
  pgId: string,
  unitId: string,
  dto: Partial<CreateUnitDto>,
): Promise<Unit> {
  const { data } = await apiClient.patch(`/property-groups/${pgId}/units/${unitId}`, dto);
  return unwrap<Unit>(data);
}

export async function deleteUnit(pgId: string, unitId: string): Promise<void> {
  await apiClient.delete(`/property-groups/${pgId}/units/${unitId}`);
}

export async function getMembers(pgId: string): Promise<OrgMember[]> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/members`);
  return unwrapList<OrgMember>(data);
}

export async function getTenants(pgId: string): Promise<Tenant[]> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/tenants`);
  return unwrapList<Tenant>(data);
}

export async function getTenant(
  pgId: string,
  tenantId: string,
): Promise<Tenant> {
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/tenants/${tenantId}`,
  );
  return unwrap<Tenant>(data);
}

export async function createTenant(
  pgId: string,
  dto: CreateTenantDto,
): Promise<Tenant> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/tenants`,
    dto,
  );
  return unwrap<Tenant>(data);
}

export async function updateTenant(
  pgId: string,
  tenantId: string,
  dto: Partial<CreateTenantDto>,
): Promise<Tenant> {
  const { data } = await apiClient.patch(
    `/property-groups/${pgId}/tenants/${tenantId}`,
    dto,
  );
  return unwrap<Tenant>(data);
}

export async function deleteTenant(
  pgId: string,
  tenantId: string,
): Promise<void> {
  await apiClient.delete(`/property-groups/${pgId}/tenants/${tenantId}`);
}

export async function getLeases(pgId: string): Promise<Lease[]> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/leases`);
  return unwrapList<Lease>(data);
}

export async function getLease(pgId: string, leaseId: string): Promise<Lease> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/leases/${leaseId}`);
  return unwrap<Lease>(data);
}

export async function createLease(
  pgId: string,
  dto: CreateLeaseDto,
): Promise<Lease> {
  const { data } = await apiClient.post(`/property-groups/${pgId}/leases`, dto);
  return unwrap<Lease>(data);
}

export async function updateLease(
  pgId: string,
  leaseId: string,
  dto: Partial<CreateLeaseDto>,
): Promise<Lease> {
  const { data } = await apiClient.patch(`/property-groups/${pgId}/leases/${leaseId}`, dto);
  return unwrap<Lease>(data);
}

/**
 * Closes the books on a lease that has already ended.
 *
 * Returns 422 DEPOSIT_UNRESOLVED if the deposit ledger balance is not zero.
 * This is no longer "delete a lease": v4 separates ending a tenancy
 * (terminate / expire, which frees the unit) from closing the accounting.
 */
export async function closeLease(
  pgId: string,
  leaseId: string,
): Promise<Lease> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/close`,
    {},
  );
  return unwrap<Lease>(data);
}

/** Ends a live lease early, prorating the final period. */
export async function terminateLease(
  pgId: string,
  leaseId: string,
  dto: TerminateLeaseDto,
): Promise<Lease> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/terminate`,
    dto,
  );
  return unwrap<Lease>(data);
}

export async function getPayments(pgId: string): Promise<Payment[]> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/payments`);
  return unwrapList<Payment>(data);
}

export async function getPayment(
  pgId: string,
  paymentId: string,
): Promise<Payment> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/payments/${paymentId}`);
  return unwrap<Payment>(data);
}

/**
 * Records money received against a lease.
 *
 * Replaces v2.1's `PATCH /payments/:id/manual` ("mark this bill paid"), which
 * no longer exists: a payment is a receipt, and allocations decide which
 * invoices it settles. Omit `allocations` to auto-allocate oldest-invoice-first.
 */
export async function recordPayment(
  pgId: string,
  dto: RecordPaymentDto,
): Promise<Payment> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/payments`,
    dto,
  );
  return unwrap<Payment>(data);
}

/** Approves a tenant-submitted proof of payment. */
export async function confirmPayment(
  pgId: string,
  paymentId: string,
): Promise<Payment> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/payments/${paymentId}/confirm`,
    {},
  );
  return unwrap<Payment>(data);
}

/** Rejects a tenant-submitted proof, with a reason the tenant is shown. */
export async function rejectPayment(
  pgId: string,
  paymentId: string,
  reason: string,
): Promise<Payment> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/payments/${paymentId}/reject`,
    { reason },
  );
  return unwrap<Payment>(data);
}

// ── Invoices — what is owed, as distinct from what was received ────────────

export async function getInvoices(
  pgId: string,
  params?: {
    status?: InvoiceStatus;
    leaseId?: string;
    overdueOnly?: boolean;
    page?: number;
    limit?: number;
  },
): Promise<{ data: Invoice[]; meta: InvoiceListMeta }> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/invoices`, {
    params,
  });
  return {
    data: unwrapList<Invoice>(data),
    meta: (data?.meta ?? {}) as InvoiceListMeta,
  };
}

export async function getInvoice(
  pgId: string,
  invoiceId: string,
): Promise<Invoice> {
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/invoices/${invoiceId}`,
  );
  return unwrap<Invoice>(data);
}

/** DRAFT → ISSUED. Freezes the lines and notifies the tenant. */
export async function issueInvoice(
  pgId: string,
  invoiceId: string,
): Promise<Invoice> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/invoices/${invoiceId}/issue`,
    {},
  );
  return unwrap<Invoice>(data);
}

export const landlordApi = {
  getOverviewStats,
  getSubscription,
  getProperties,
  getProperty,
  createProperty,
  updateProperty,
  deleteProperty,
  uploadPropertyImage,
  removePropertyImage,
  getUnits,
  getUnit,
  createUnit,
  updateUnit,
  deleteUnit,
  getMembers,
  getTenants,
  getTenant,
  createTenant,
  updateTenant,
  deleteTenant,
  getLeases,
  getLease,
  createLease,
  updateLease,
  getPayments,
  getPayment,
  recordPayment,
  confirmPayment,
  rejectPayment,
  closeLease,
  terminateLease,
  getInvoices,
  getInvoice,
  issueInvoice,
};
