import { apiClient } from "./client";
import type {
  Property,
  Unit,
  OrgMember,
  OrgRole,
  Tenant,
  Lease,
  Payment,
  OverviewStats,
  PropertyGroupSubscription,
  CreatePropertyDto,
  CreateUnitDto,
  CreateTenantDto,
  CreateLeaseDto,
  UpdateLeaseDto,
  RecordPaymentDto,
  TerminateLeaseDto,
  AddonCatalogEntry,
  AddonBillingType,
  CreateAddonDto,
  CommitLeaseDto,
  ActivateLeaseDto,
  CancelLeaseDto,
  CloseLeaseDto,
  RenewLeaseDto,
  AddRentScheduleDto,
  BillingRunReport,
  Invoice,
  InvoiceLineType,
  AddDepositEntryDto,
  CollectDepositDto,
  PendingDepositSettlement,
  RecordInspectionDto,
  InvoiceListMeta,
  InvoiceStatus,
} from "@/types/domain.types";
import { shrinkImage } from "@/lib/image";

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

export type SubscriptionState =
  | "NONE"
  | "ACTIVE"
  | "EXPIRING_SOON"
  | "EXPIRED"
  | "PAST_DUE";

export interface OfferedPlan {
  id: string;
  name: string;
  tagline: string | null;
  highlightLabel: string | null;
  priceAmount: number;
  compareAtAmount: number | null;
  currencyCode: string;
  billingInterval: "MONTHLY" | "ANNUAL" | string;
  trialDays: number;
  /** False for a plan an admin assigns, so its price is not a list price. */
  isPublic: boolean;
  /** 0 means unlimited. */
  propertyLimit: number;
  /** Spaces in total: whole units plus bed slots. */
  unitLimit: number;
  /** Spaces in one property. 0 means no per-property cap. */
  unitLimitPerProperty?: number;
  /** Accounts including the owner. 0 means unlimited. */
  memberLimit?: number;
  tenantLimit: number;
  features: string[];
}

export interface SubscriptionOverview {
  state: SubscriptionState;
  daysRemaining: number | null;
  current: {
    status: string;
    planId: string;
    planName: string;
    currentPeriodEnd: string;
    cancelAtPeriodEnd: boolean;
  } | null;
  plans: OfferedPlan[];
}

export async function getSubscriptionOverview(
  pgId: string,
): Promise<SubscriptionOverview> {
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/subscription/overview`,
  );
  return unwrap<SubscriptionOverview>(data);
}

export async function requestPlan(
  pgId: string,
  body: { subscriptionPlanId: string; message?: string },
): Promise<{ requested: boolean; planName: string }> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/subscription/request`,
    body,
  );
  return unwrap(data);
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
  formData.append("image", await shrinkImage(file));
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

/**
 * Every unit, not just the first page: the API returns 20 at a time by default,
 * which used to hide units 21 onward from vacancy counts and lists.
 */
export async function getUnits(
  pgId: string,
  propertyId?: string,
): Promise<Unit[]> {
  const url = propertyId
    ? `/property-groups/${pgId}/properties/${propertyId}/units`
    : `/property-groups/${pgId}/units`;
  const limit = 100;
  const all: Unit[] = [];
  for (let page = 1; page <= 50; page += 1) {
    const { data } = await apiClient.get(url, { params: { page, limit } });
    const rows = unwrapList<Unit>(data);
    all.push(...rows);
    const total = (data as { meta?: { total?: number } })?.meta?.total;
    if (rows.length < limit || (total !== undefined && all.length >= total)) {
      break;
    }
  }
  return all;
}

export async function getUnit(pgId: string, unitId: string): Promise<Unit> {
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/units/${unitId}`,
  );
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
  const { data } = await apiClient.patch(
    `/property-groups/${pgId}/units/${unitId}`,
    dto,
  );
  return unwrap<Unit>(data);
}

export async function deleteUnit(pgId: string, unitId: string): Promise<void> {
  await apiClient.delete(`/property-groups/${pgId}/units/${unitId}`);
}

export async function getMembers(pgId: string): Promise<OrgMember[]> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/members`);
  return unwrapList<OrgMember>(data);
}

export type ReportKind = "income" | "occupancy" | "receivables";

export interface LandlordReports {
  generatedAt: string;
  currencyCode: string;
  timezone: string;
  income: {
    months: {
      month: string;
      collected: number;
      refunded: number;
      net: number;
    }[];
    byProperty: {
      propertyId: string;
      propertyName: string;
      collected: number;
      refunded: number;
      net: number;
    }[];
    totals: { collected: number; refunded: number; net: number };
  };
  occupancy: {
    properties: {
      propertyId: string;
      propertyName: string;
      spaces: number;
      occupied: number;
      vacant: number;
      unavailable: number;
      rate: number;
    }[];
    totals: { spaces: number; occupied: number; vacant: number; rate: number };
  };
  receivables: {
    buckets: { key: string; label: string; count: number; amount: number }[];
    total: number;
    count: number;
    invoices: {
      id: string;
      invoiceNumber: string | null;
      tenantName: string;
      propertyName: string;
      unitName: string;
      dueDate: string | null;
      daysLate: number;
      balance: number;
    }[];
  };
}

export async function getReports(
  pgId: string,
  months: number,
): Promise<LandlordReports> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/reports`, {
    params: { months },
  });
  return unwrap<LandlordReports>(data);
}

/** Saves one report as a CSV file through the browser. */
export async function downloadReport(
  pgId: string,
  report: ReportKind,
  months: number,
): Promise<void> {
  const response = await apiClient.get<Blob>(
    `/property-groups/${pgId}/reports/export`,
    { params: { report, months }, responseType: "blob" },
  );
  const disposition = String(response.headers["content-disposition"] ?? "");
  const filename =
    /filename="?([^";]+)"?/.exec(disposition)?.[1] ?? `${report}.csv`;
  const url = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export interface InviteMemberPayload {
  email: string;
  roleCode: OrgRole;
  hasAllProperties?: boolean;
  propertyIds?: string[];
}

export async function inviteMember(
  pgId: string,
  payload: InviteMemberPayload,
): Promise<void> {
  await apiClient.post(`/property-groups/${pgId}/members`, payload);
}

export async function updateMemberRole(
  pgId: string,
  memberId: string,
  roleCode: OrgRole,
): Promise<void> {
  await apiClient.patch(`/property-groups/${pgId}/members/${memberId}`, {
    roleCode,
  });
}

export async function setMemberPropertyAccess(
  pgId: string,
  memberId: string,
  payload: { hasAllProperties: boolean; propertyIds?: string[] },
): Promise<void> {
  await apiClient.put(
    `/property-groups/${pgId}/members/${memberId}/property-access`,
    payload,
  );
}

export async function removeMember(
  pgId: string,
  memberId: string,
): Promise<void> {
  await apiClient.delete(`/property-groups/${pgId}/members/${memberId}`);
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
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/leases/${leaseId}`,
  );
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
  dto: UpdateLeaseDto,
): Promise<Lease> {
  const { data } = await apiClient.patch(
    `/property-groups/${pgId}/leases/${leaseId}`,
    dto,
  );
  return unwrap<Lease>(data);
}

/**
 * Signs a DRAFT: DRAFT -> PENDING_MOVE_IN.
 *
 * This is the point the lease starts holding its unit or bed exclusively, and
 * it issues the deposit-and-advance invoice. Several drafts may target the
 * same bed; only one may be committed.
 */
export async function commitLease(
  pgId: string,
  leaseId: string,
  dto: CommitLeaseDto = {},
): Promise<Lease> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/commit`,
    dto,
  );
  return unwrap<Lease>(data);
}

/**
 * Moves the tenant in: PENDING_MOVE_IN -> ACTIVE.
 *
 * Seeds the rent schedule and prorates the first invoice from the move-in day.
 * The worker does this on moveInDate; this is the manual override.
 */
export async function activateLease(
  pgId: string,
  leaseId: string,
  dto: ActivateLeaseDto = {},
): Promise<Lease> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/activate`,
    dto,
  );
  return unwrap<Lease>(data);
}

/** Abandons a lease that never started: DRAFT or PENDING_MOVE_IN -> CANCELLED. */
export async function cancelLease(
  pgId: string,
  leaseId: string,
  dto: CancelLeaseDto,
): Promise<Lease> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/cancel`,
    dto,
  );
  return unwrap<Lease>(data);
}

/** Creates the follow-on lease. The old one keeps its own history. */
export async function renewLease(
  pgId: string,
  leaseId: string,
  dto: RenewLeaseDto,
): Promise<Lease> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/renew`,
    dto,
  );
  return unwrap<Lease>(data);
}

/**
 * Schedules a rent change from a date forward.
 *
 * Rent is never edited in place — the schedule is what lets an invoice for a
 * past period keep the rate that applied then.
 */
export async function addRentSchedule(
  pgId: string,
  leaseId: string,
  dto: AddRentScheduleDto,
): Promise<Lease> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/rent-schedule`,
    dto,
  );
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
  dto: CloseLeaseDto = {},
): Promise<Lease> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/close`,
    dto,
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

/**
 * The add-on catalog this organization can charge from.
 *
 * Returns the platform-wide entries — Electricity, Water, WiFi — alongside the
 * organization's own, each row flagged with `isPlatform`. Only the org's own
 * are editable.
 */
export async function getAddonCatalog(
  pgId: string,
  filters?: { category?: string; billingType?: AddonBillingType },
): Promise<AddonCatalogEntry[]> {
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/addon-catalog`,
    { params: { limit: 100, ...filters } },
  );
  return unwrapList<AddonCatalogEntry>(data);
}

/** Creates an add-on owned by this organization. */
export async function createAddon(
  pgId: string,
  dto: CreateAddonDto,
): Promise<AddonCatalogEntry> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/addon-catalog`,
    dto,
  );
  return unwrap<AddonCatalogEntry>(data);
}

/** Updates one. A platform entry is a 403 — only a system admin owns those. */
export async function updateAddon(
  pgId: string,
  catalogId: string,
  dto: Partial<CreateAddonDto> & { isActive?: boolean },
): Promise<AddonCatalogEntry> {
  const { data } = await apiClient.patch(
    `/property-groups/${pgId}/addon-catalog/${catalogId}`,
    dto,
  );
  return unwrap<AddonCatalogEntry>(data);
}

export async function getPayments(pgId: string): Promise<Payment[]> {
  const { data } = await apiClient.get(`/property-groups/${pgId}/payments`);
  return unwrapList<Payment>(data);
}

export async function getPayment(
  pgId: string,
  paymentId: string,
): Promise<Payment> {
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/payments/${paymentId}`,
  );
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

/** OWNER only. Allowed while no payment is allocated to the invoice. */
export async function voidInvoice(
  pgId: string,
  invoiceId: string,
  reason: string,
): Promise<Invoice> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/invoices/${invoiceId}/void`,
    { reason },
  );
  return unwrap<Invoice>(data);
}

/**
 * Takes money off an issued invoice. The credit lands on the lease's next open
 * draft, because an issued invoice is never edited.
 */
export async function creditInvoice(
  pgId: string,
  invoiceId: string,
  input: { amount: number; reason: string },
): Promise<Invoice> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/invoices/${invoiceId}/credit`,
    input,
  );
  return unwrap<Invoice>(data);
}

export interface AddInvoiceLineInput {
  lineType: InvoiceLineType;
  description: string;
  quantity?: number;
  unitRate: number;
}

/** DRAFT invoices only. */
export async function addInvoiceLine(
  pgId: string,
  invoiceId: string,
  input: AddInvoiceLineInput,
): Promise<Invoice> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/invoices/${invoiceId}/lines`,
    input,
  );
  return unwrap<Invoice>(data);
}

export async function removeInvoiceLine(
  pgId: string,
  invoiceId: string,
  lineId: string,
): Promise<Invoice> {
  const { data } = await apiClient.delete(
    `/property-groups/${pgId}/invoices/${invoiceId}/lines/${lineId}`,
  );
  return unwrap<Invoice>(data);
}

/** Ended leases that cannot be closed yet because the deposit is unresolved. */
export async function getPendingDeposits(
  pgId: string,
): Promise<PendingDepositSettlement[]> {
  const { data } = await apiClient.get(
    `/property-groups/${pgId}/deposits/pending`,
  );
  return unwrapList<PendingDepositSettlement>(data);
}

/** Appends a deposit ledger entry: deduct, refund, forfeit, apply to rent or carry forward. */
export async function addDepositEntry(
  pgId: string,
  leaseId: string,
  dto: AddDepositEntryDto | CollectDepositDto,
): Promise<unknown> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/deposit/entries`,
    dto,
  );
  return unwrap<unknown>(data);
}

export async function recordInspection(
  pgId: string,
  leaseId: string,
  dto: RecordInspectionDto,
): Promise<unknown> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/leases/${leaseId}/inspection`,
    dto,
  );
  return unwrap<unknown>(data);
}

/** Replaces a confirmed payment's allocations entirely. */
export async function reallocatePayment(
  pgId: string,
  paymentId: string,
  allocations: Array<{ invoiceId: string; amount: number }>,
): Promise<Payment> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/payments/${paymentId}/allocations`,
    { allocations },
  );
  return unwrap<Payment>(data);
}

export interface RefundPaymentInput {
  reason: string;
  /** Omit to refund everything not yet refunded. */
  amount?: number;
  reference?: string;
}

/** Full or partial refund. Allocations the refund uncovers go back on the bills. */
export async function refundPayment(
  pgId: string,
  paymentId: string,
  input: RefundPaymentInput,
): Promise<Payment> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/payments/${paymentId}/refund`,
    input,
  );
  return unwrap<Payment>(data);
}

/** Runs one billing cycle for the org. Idempotent, so it is safe to repeat. */
export async function runBilling(pgId: string): Promise<BillingRunReport> {
  const { data } = await apiClient.post(
    `/property-groups/${pgId}/billing/run`,
    {},
  );
  return unwrap<BillingRunReport>(data);
}

export const landlordApi = {
  getOverviewStats,
  getSubscription,
  getSubscriptionOverview,
  requestPlan,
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
  getReports,
  downloadReport,
  inviteMember,
  updateMemberRole,
  setMemberPropertyAccess,
  removeMember,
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
  getAddonCatalog,
  createAddon,
  updateAddon,
  commitLease,
  activateLease,
  cancelLease,
  renewLease,
  addRentSchedule,
  closeLease,
  terminateLease,
  getInvoices,
  getInvoice,
  issueInvoice,
  getPendingDeposits,
  addDepositEntry,
  recordInspection,
  reallocatePayment,
  voidInvoice,
  creditInvoice,
  addInvoiceLine,
  removeInvoiceLine,
  runBilling,
  refundPayment,
};
