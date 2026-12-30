/**
 * Domain enums and types aligned with backend Prisma schema.
 * Keep in sync with backend generated enums.
 */

export type UserRole = "ADMIN" | "USER";
export type UserType = "SYSTEM_ADMIN" | "LANDLORD" | "TENANT";
export type OrgRole = "OWNER" | "ADMIN" | "STAFF";

export interface OrgMember {
  id: string;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
  };
  role: {
    code: OrgRole;
    name: string;
  };
  /** Set when the person was invited; acceptedAt stays null until they accept. */
  invitedAt?: string;
  acceptedAt?: string | null;
  /** Staff only: false means limited to propertyIds. */
  hasAllProperties?: boolean;
  propertyIds?: string[];
}

export type PropertyType =
  | "BOARDING_HOUSE"
  | "APARTMENT_BUILDING"
  | "CONDO"
  | "SINGLE_FAMILY"
  | "COMMERCIAL_MIXED"
  | "OTHER";
export type UnitType =
  | "STUDIO"
  | "BEDROOM"
  | "ENTIRE_UNIT"
  | "SHARED_ROOM"
  | "DORM"
  | "OTHER";
export type UnitStatus =
  | "AVAILABLE"
  | "RESERVED"
  | "PARTIALLY_OCCUPIED"
  | "OCCUPIED"
  | "MAINTENANCE"
  | "NOT_AVAILABLE";
export type TenantStatus = "ACTIVE" | "MOVED_OUT" | "BLACKLISTED";
export type LeaseType = "MONTHLY" | "DAILY" | "FIXED";
/** 7 states. Transitions happen only through the named endpoints. */
export type LeaseStatus =
  | "DRAFT"
  | "PENDING_MOVE_IN"
  | "ACTIVE"
  | "EXPIRED"
  | "TERMINATED"
  | "CLOSED"
  | "CANCELLED";

/**
 * A Payment is a receipt, not a bill — what is owed lives on the invoice.
 * v2.1's UNPAID / PAID / OVERDUE / PARTIAL described a bill and are now
 * InvoiceStatus.
 */
export type PaymentStatus =
  | "PENDING_REVIEW"
  | "CONFIRMED"
  | "REJECTED"
  | "REFUNDED";

export type InvoiceStatus =
  | "DRAFT"
  | "ISSUED"
  | "PARTIAL"
  | "PAID"
  | "OVERDUE"
  | "VOID";

export type InvoiceLineType =
  | "RENT"
  | "PRORATED_RENT"
  | "ADVANCE_RENT"
  | "SECURITY_DEPOSIT"
  | "ADDON_FLAT"
  | "ADDON_METERED"
  | "ADDON_AMENITY"
  | "LATE_FEE"
  | "TERMINATION_FEE"
  | "ADJUSTMENT"
  | "CREDIT";

export type PaymentMethod =
  | "CASH"
  | "GCASH"
  | "MAYA"
  | "BANK_TRANSFER"
  | "INSTAPAY"
  | "CARD"
  | "OTHER";

export type TerminationReason =
  | "END_OF_TERM"
  | "TENANT_NOTICE"
  | "LANDLORD_NOTICE"
  | "BREACH"
  | "EVICTION"
  | "MUTUAL"
  | "ABANDONMENT";

export type OccupancyMode = "WHOLE" | "SLOTTED";

export type SlotStatus = "AVAILABLE" | "RESERVED" | "OCCUPIED" | "MAINTENANCE";

export type SubscriptionStatus =
  | "TRIALING"
  | "ACTIVE"
  | "PAST_DUE"
  | "GRACE"
  | "SUSPENDED"
  | "CANCELED"
  | "EXPIRED";
export type AddonBillingType = "FLAT_FEE" | "METERED" | "FIXED_AMENITY";
export type AddonCategory =
  | "internet"
  | "utility"
  | "parking"
  | "laundry"
  | "security"
  | "pet"
  | "amenity";
export type OrgStatus = "ACTIVE" | "SUSPENDED";

/** Why an administrator put an organization on hold. */
export type OrgSuspensionReason =
  | "SECURITY"
  | "FRAUD"
  | "TERMS_VIOLATION"
  | "ADMINISTRATIVE_REVIEW"
  | "OTHER";

export const ORG_SUSPENSION_REASONS: {
  value: OrgSuspensionReason;
  label: string;
}[] = [
  { value: "SECURITY", label: "Security concern" },
  { value: "FRAUD", label: "Suspected fraud" },
  { value: "TERMS_VIOLATION", label: "Terms violation" },
  { value: "ADMINISTRATIVE_REVIEW", label: "Administrative review" },
  { value: "OTHER", label: "Other" },
];

// ── Shared pagination helpers ────────────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  meta: { total: number; page: number; limit: number };
}

// ── Admin portal enums/types (SYSTEM_ADMIN) ──────────────────────────────────

export type SubStatus = "ACTIVE" | "TRIAL" | "EXPIRED" | "CANCELLED";
export type AuditAction = "INSERT" | "UPDATE" | "DELETE";

export interface AdminPropertyGroup {
  id: string;
  pgNumber: number;
  pgCode?: string;
  groupName: string;
  currencyCode: string;
  timezone: string;
  status?: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  owner: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    isActive: boolean;
  } | null;
  subscription: {
    planName: string;
    status: SubStatus;
    expiresAt: string | null;
    maxUnits: number;
    maxProperties: number;
  };
  _count: { properties: number; units: number; members: number };
}

export interface PropertyGroupUnitDetail {
  id: string;
  unitName: string;
  unitType: string;
  status: UnitStatus;
  monthlyRent: number;
}

export interface PropertyGroupPropertyDetail {
  id: string;
  propertyName: string;
  propertyType: PropertyType;
  address: string;
  postalCode: string | null;
  unitCount: number;
  unitStatusCounts: Record<string, number>;
  units: PropertyGroupUnitDetail[];
}

export interface AdminPropertyGroupDetail extends AdminPropertyGroup {
  properties: PropertyGroupPropertyDetail[];
}

export interface AdminSubscription {
  id: string;
  status: SubStatus;
  startDate: string;
  expiresAt: string | null;
  autoRenew: boolean;
  propertyGroup: {
    id: string;
    pgNumber?: number;
    pgCode?: string;
    groupName: string;
    owner: { email: string; firstName: string; lastName: string } | null;
  };
  plan: {
    id: string;
    name: string;
    priceAmount: number;
    maxUnits: number;
    maxUnitsPerProperty?: number;
    maxProperties: number;
    maxTenants?: number;
    maxMembers?: number;
    billingInterval?: BillingInterval;
  };
}

export interface AdminSubscriptionPlan {
  id: string;
  name: string;
  priceAmount: number;
  maxUnits: number;
  maxUnitsPerProperty: number;
  maxProperties: number;
  maxTenants: number;
  maxMembers?: number;
  billingInterval?: BillingInterval;
  trialDays?: number;
  compareAtAmount?: number | null;
  tagline?: string | null;
  highlightLabel?: string | null;
  isPublic?: boolean;
  sortOrder?: number;
  menuCodes: string[];
  permissionCodes: string[];
  status: "ACTIVE" | "SUSPENDED";
  createdAt: string;
  updatedAt: string;
}

export interface AdminUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  userType: UserType;
  isActive: boolean;
  isEmailVerified: boolean;
  phone: string | null;
  createdAt: string;
  lastLoginAt: string | null;
  inviteStatus: "PENDING" | "EXPIRED" | null;
  inviteExpiresAt: string | null;
  /** RentHub team roles; empty for landlords and tenants. */
  accessRoles: { id: string; code: string; name: string }[];
  _count: { propertyGroups: number };
}

export interface AdminUserGroupAccess {
  id: string;
  pgCode: string;
  groupName: string;
  status: "ACTIVE" | "SUSPENDED";
  isOwner: boolean;
  orgRole: { code: string; name: string } | null;
  joinedAt: string | null;
  plan: {
    name: string;
    status: string;
    currentPeriodEnd: string | null;
  } | null;
  menus: { code: string; label: string }[];
  permissions: {
    code: string;
    moduleCode: string;
    action: string;
    description: string | null;
  }[];
}

export interface AdminUserDetails {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  userType: UserType;
  phone: string | null;
  isActive: boolean;
  isEmailVerified: boolean;
  failedLoginAttempts: number;
  lockedUntil: string | null;
  createdAt: string;
  updatedAt: string;
  inviteStatus: "PENDING" | "EXPIRED" | null;
  inviteExpiresAt: string | null;
  accessRoles: { id: string; code: string; name: string }[];
  propertyGroups: AdminUserGroupAccess[];
}

export interface AuditLogEntry {
  id: string;
  tableName: string;
  recordId: string;
  action: AuditAction;
  oldValues: Record<string, unknown> | null;
  newValues: Record<string, unknown> | null;
  performedBy: { id: string; email: string; userType: string } | null;
  ipAddress: string | null;
  requestId: string | null;
  createdAt: string;
}

export interface AddonCatalog {
  id: string;
  name: string;
  category: AddonCategory;
  billingType: AddonBillingType;
  unitOfMeasure: string | null;
  defaultRate: number | null;
  isActive: boolean;
  propertyGroupId: string | null;
  createdAt: string;
}

/**
 * A row of the add-on catalog as an organization sees it.
 *
 * `isPlatform` is the whole point of the read: a platform entry is visible to
 * every organization and editable by none of them.
 */
export interface AddonCatalogEntry {
  id: string;
  propertyGroupId: string | null;
  isPlatform: boolean;
  name: string;
  category: string;
  billingType: AddonBillingType;
  billingFrequency?: AddonFrequency | null;
  /** METERED only — kWh, cubic_meter, kg, load. */
  unitOfMeasure: string | null;
  /** A rate per unit for METERED, otherwise the amount. Four decimal places. */
  defaultRate: number | null;
  isActive: boolean;
  createdAt: string;
}

export type AddonFrequency = "MONTHLY" | "QUARTERLY" | "ANNUAL" | "ONE_TIME";

export interface CreateAddonDto {
  name: string;
  category: string;
  billingType: AddonBillingType;
  billingFrequency?: AddonFrequency;
  unitOfMeasure?: string;
  defaultRate?: number;
  isActive?: boolean;
}

export type AttentionReason =
  | "PAST_DUE"
  | "GRACE"
  | "SUSPENDED"
  | "OVER_LIMIT"
  | "CANCELS_AT_PERIOD_END";

export interface DashboardSubscriptionRef {
  subscriptionId: string;
  propertyGroupId: string;
  groupName: string;
  planName: string;
}

/** GET /admin/stats — every figure is computed server-side. */
export interface DashboardStats {
  /** Monthly recurring revenue from ACTIVE subscriptions (annual plans / 12). */
  mrr: number;
  /** MRR from PAST_DUE + GRACE subscriptions. */
  atRiskMrr: number;
  /** Canceled/expired in the last 30 days as a % of the paying base. */
  churnRate: number;
  propertyGroups: number;
  activeSubscriptions: number;
  /** ACTIVE, auto-renewing, period ends within 30 days. */
  upcomingRenewals: number;
  /** PAYMENT_FAILED subscription events this month. */
  failedPayments: number;
  statusCounts: Record<string, number>;
  /** Last 6 months, oldest first; month is "YYYY-MM". */
  revenueTrend: Array<{ month: string; revenue: number }>;
  revenueByPlan: Array<{ plan: string; subscribers: number; mrr: number }>;
  attention: {
    total: number;
    items: Array<
      DashboardSubscriptionRef & {
        reason: AttentionReason;
        date: string | null;
      }
    >;
  };
  trialsEnding: {
    total: number;
    items: Array<DashboardSubscriptionRef & { trialEndsAt: string }>;
  };
}

export interface LoginUser {
  id: string;
  email: string;
  role: UserRole;
  userType: UserType;
  isEmailVerified: boolean;
}

export interface PropertyGroupSummary {
  id: string;
  name: string;
  groupName?: string;
  pgNumber?: number;
  pgCode?: string;
  currencyCode?: string;
  timezone?: string;
  subscription?: {
    status: SubscriptionStatus;
    plan?: {
      planName?: string;
      propertyLimit?: number;
      unitLimit?: number;
      unitLimitPerProperty?: number;
      tenantLimit?: number;
      access?: {
        menus: string[];
        permissions: string[];
      };
    };
  };
}

// ── Landlord portal types (LANDLORD) ────────────────────────────────────────────

export interface OverviewStats {
  totalProperties: number;
  totalUnits: number;
  occupiedUnits: number;
  availableUnits: number;
  reservedUnits: number;
  totalTenants: number;
  activeTenants: number;
  activeLeases: number;
  /** ACTIVE leases ending within 30 days. */
  expiringLeases: number;
  /** All-time confirmed payments. */
  totalRevenue: number;
  collectedThisMonth: number;
  /** Open balance across ISSUED / PARTIAL / OVERDUE invoices. */
  arrears: number;
  unpaidInvoices: number;
  overdueInvoices: number;
  /** Tenant-submitted payments waiting for confirmation. */
  pendingReviewPayments: number;
  depositLiability: number;
  occupancyRate: number;
  /** Last 6 months, oldest first; month is "YYYY-MM". */
  collectionTrend: Array<{ month: string; billed: number; collected: number }>;
  unitStatusCounts: Record<string, number>;
}

export interface PropertyGroupSubscription {
  status: SubscriptionStatus;
  plan: {
    planName: string;
    propertyLimit: number;
    unitLimit: number;
    unitLimitPerProperty: number;
    tenantLimit: number;
    /** Accounts including the owner. 0 means unlimited. */
    memberLimit?: number;
    access: {
      menus: string[];
      permissions: string[];
    };
  };
  /** Which rule applies now: a trial or paid plan, or the Free fallback. */
  state?: string;
  /** Above the plan's limits after a downgrade; adding more is paused. */
  isOverLimit?: boolean;
  usage: {
    properties: number;
    /** Same number as `spaces`, kept for older responses. */
    units: number;
    /** Whole units plus bed slots, which is what the limits count. */
    spaces?: number;
    maxSpacesPerProperty?: number;
    seats?: number;
    tenants: number;
  };
}

export interface Property {
  id: string;
  propertyGroupId: string;
  propertyType: PropertyType;
  propertyName: string;
  addressLine: string;
  city: string;
  province?: string;
  postalCode?: string;
  imageUrl?: string | null;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  _count?: {
    units: number;
  };
  /** Whole units plus bed slots: what the plan's space limits count. */
  spaceCount?: number;
}

/** A bed within a SLOTTED unit — the level a boarding house actually leases. */
export interface UnitSlot {
  id: string;
  unitId: string;
  slotLabel: string;
  /** Null inherits the unit's rent, so a window bed can price above a corner bed. */
  monthlyRent?: number | null;
  status: SlotStatus;
  isListedPublicly: boolean;
  /** The live lease holding this bed, if any. */
  currentLease?: {
    id: string;
    leaseNumber?: string;
    status: LeaseStatus;
    startDate?: string;
    endDate?: string | null;
    tenant: { id: string; firstName: string; lastName: string };
  } | null;
}

export interface Unit {
  id: string;
  propertyId: string;
  propertyGroupId?: string;
  unitType: UnitType;
  unitName: string;
  monthlyRent: number;
  floorNumber?: number;
  maxOccupants?: number;
  /** WHOLE = one lease for the unit. SLOTTED = every lease carries a bed. */
  occupancyMode?: OccupancyMode;
  /** Number of beds when SLOTTED; kept equal to the count of live slots. */
  capacity?: number;
  /** Derived from the slots for a SLOTTED unit — never set by hand. */
  status: UnitStatus;
  slots?: UnitSlot[];
  isListedPublicly?: boolean;
  isFeatured: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  property?: {
    id: string;
    propertyName: string;
  };
  activeTenantName?: string | null;
  /** Since when an empty unit has been empty. Null while it is let. */
  vacantSince?: string | null;
  leases?: Array<{
    id: string;
    status: string;
    tenant: {
      firstName: string;
      lastName: string;
    };
  }>;
}

export interface Tenant {
  id: string;
  userId?: string;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  internalNotes?: string;
  emergencyContact?: Record<string, unknown>;
  status: TenantStatus;
  createdAt: string;
  updatedAt: string;
  leases?: Array<{
    id: string;
    status: string;
    unit: {
      unitName: string;
      property: {
        propertyName: string;
      };
    };
  }>;
}

export interface Lease {
  id: string;
  propertyGroupId?: string;
  propertyId?: string;
  tenantId: string;
  unitId: string;
  /** NULL for a whole unit, required for a bed slot. */
  unitSlotId?: string | null;
  /** Human reference on documents, unique per organization. */
  leaseNumber?: string;
  leaseType: LeaseType;
  /** startDate and endDate are what make EXPIRED reachable at all. */
  startDate?: string;
  endDate?: string | null;
  billingDay: number;
  billingCutoffDays?: number;
  advanceMonths: number;
  gracePeriodDays: number;
  lateFeeType?: LateFeeType | null;
  lateFeeValue?: number | string | null;
  moveInDate: string;
  moveOutDate?: string | null;
  /** Opening rent. Live rent is read from the rent schedule after activation. */
  rentAmount: number;
  securityDeposit: number;
  status: LeaseStatus;
  terminationReason?: TerminationReason | null;
  terminatedAt?: string | null;
  renewedFromLeaseId?: string | null;
  /** Every transition legal from the current state, worker-driven included. */
  availableTransitions?: LeaseTransition[] | string[];
  /**
   * The subset an operator can actually trigger — what the UI builds buttons
   * from. `expire` is legal out of ACTIVE but has no endpoint: the worker
   * performs it when endDate passes.
   */
  operatorTransitions?: LeaseTransition[];
  createdAt: string;
  updatedAt: string;
  unitSlot?: { id: string; slotLabel: string } | null;
  tenant: {
    id: string;
    firstName: string;
    lastName: string;
    phone: string;
    email?: string;
  };
  unit: {
    id: string;
    unitName: string;
    occupancyMode?: OccupancyMode;
    capacity?: number;
    status?: UnitStatus;
    property: {
      id: string;
      propertyName: string;
    };
  };
  /**
   * Rent over time, newest first. Rent is never edited in place, so an invoice
   * for a past period keeps the rate that applied then.
   */
  rentSchedule?: RentScheduleEntry[];
  /** The bills. Payments are receipts and live on their own resource. */
  invoices?: Invoice[];
  depositLedger?: DepositLedgerEntry[];
  moveOutInspections?: MoveOutInspection[];
  /** Sum of the ledger. Must be zero before the lease can be closed. */
  depositBalance?: number;
  documents?: Array<{
    id: string;
    documentType: string;
    fileName: string;
    fileUrl: string;
    isTenantVisible: boolean;
    createdAt: string;
  }>;
  renewedFrom?: { id: string; leaseNumber?: string } | null;
  renewedTo?: Array<{ id: string; leaseNumber?: string; status: LeaseStatus }>;
}

export interface RentScheduleEntry {
  id: string;
  rentAmount: number;
  effectiveFrom: string;
  effectiveUntil?: string | null;
  reason?: string | null;
}

/** Matches the backend enum. Collections are positive, every other type is stored negative. */
export type DepositLedgerEntryType =
  | "COLLECTED"
  | "DEDUCTION"
  | "REFUND"
  | "FORFEITURE"
  | "APPLIED_TO_RENT"
  | "CARRIED_FORWARD";

export interface DepositLedgerEntry {
  id: string;
  entryType: DepositLedgerEntryType | string;
  /** Signed: collections add, everything else subtracts. */
  amount: number;
  reason?: string | null;
  evidenceUrl?: string | null;
  relatedInvoiceId?: string | null;
  relatedLeaseId?: string | null;
  createdAt: string;
}

export type InspectionCondition = "GOOD" | "FAIR" | "DAMAGED";

export interface InspectionItem {
  area: string;
  condition: InspectionCondition | string;
  damageNote?: string | null;
  /** What the landlord proposes to deduct. Recording it moves no money. */
  proposedDeduction: number;
}

export interface MoveOutInspection {
  id: string;
  inspectedAt: string;
  items: InspectionItem[];
  photoUrls?: string[];
  tenantAcknowledgedAt?: string | null;
  createdAt: string;
}

export interface RecordInspectionDto {
  inspectedAt?: string;
  items: InspectionItem[];
  photoUrls?: string[];
}

export interface AddDepositEntryDto {
  entryType: Exclude<DepositLedgerEntryType, "COLLECTED">;
  /** Positive magnitude; the server applies the sign. */
  amount: number;
  reason: string;
  evidenceUrl?: string;
  relatedInvoiceId?: string;
  relatedLeaseId?: string;
}

/** Money the tenant handed over as the deposit. */
export interface CollectDepositDto {
  entryType: "COLLECTED";
  amount: number;
  reason: string;
}

/** A lease, as summarised on a payment or invoice row. */
export interface LeaseRef {
  id: string;
  leaseNumber?: string;
  tenant: {
    id: string;
    firstName: string;
    lastName: string;
  };
  unit: {
    id: string;
    unitName: string;
    property?: {
      id: string;
      propertyName: string;
    };
  };
  unitSlot?: {
    id: string;
    slotLabel: string;
  } | null;
}

/**
 * Money that actually arrived.
 *
 * `allocations` say which invoices it settled — which is what makes a partial
 * payment, an overpayment held as a credit, and a refund expressible at all.
 */
export interface Payment {
  id: string;
  leaseId: string;
  propertyGroupId: string;
  amount: number;
  currencyCode: string;
  method: PaymentMethod;
  receivedAt: string;
  reference?: string | null;
  status: PaymentStatus;
  proofUrl?: string | null;
  rejectionReason?: string | null;
  recordedBy?: string | null;
  confirmedBy?: string | null;
  /** Sum of this payment's allocations. */
  allocatedAmount: number;
  /** Received but not yet applied to an invoice — a credit on account. */
  unallocatedAmount: number;
  /** Money already given back, in full or in part. */
  refundedAmount?: number;
  /** What can still be refunded. 0 unless the payment is confirmed. */
  refundableAmount?: number;
  refunds?: PaymentRefundRecord[];
  allocations: PaymentAllocation[];
  createdAt: string;
  updatedAt: string;
  lease: LeaseRef;
}

/** One refund. Append-only: a correction is a new record. */
export interface PaymentRefundRecord {
  id: string;
  amount: number | string;
  method: PaymentMethod;
  refundedAt: string;
  reason: string;
  reference?: string | null;
}

export interface PaymentAllocation {
  id: string;
  amount: number;
  allocatedAt?: string;
  invoice: {
    id: string;
    invoiceNumber?: string | null;
    periodStart?: string;
  };
}

/** A typed charge on an invoice. Rate is snapshotted, so history is stable. */
export interface InvoiceLine {
  id: string;
  lineType: InvoiceLineType;
  description: string;
  quantity: number;
  unitRate: number;
  amount: number;
  periodStart?: string | null;
  periodEnd?: string | null;
}

/**
 * The bill. `balance` is a generated column — total minus what has been
 * allocated to it — and is the single source of "what is still owed".
 */
export interface Invoice {
  id: string;
  leaseId: string;
  propertyGroupId: string;
  /** Assigned at issue; a draft has no number. */
  invoiceNumber?: string | null;
  status: InvoiceStatus;
  currencyCode: string;
  periodStart: string;
  periodEnd: string;
  issuedAt?: string | null;
  dueDate?: string | null;
  subtotal: number;
  total: number;
  amountPaid: number;
  balance?: number;
  voidReason?: string | null;
  lines: InvoiceLine[];
  lease?: LeaseRef;
}

export interface InvoiceListMeta {
  page?: number;
  limit?: number;
  total?: number;
  totals?: {
    billed: number;
    paid: number;
    outstanding: number;
  };
}

// ── DTOs for creating/updating entities ──────────────────────────────────────────

export interface CreatePropertyDto {
  propertyType: PropertyType;
  propertyName: string;
  addressLine: string;
  city: string;
  province?: string;
  postalCode?: string;
  metadata?: Record<string, unknown>;
}

export interface CreateUnitDto {
  unitType: UnitType;
  unitName: string;
  monthlyRent: number;
  floorNumber?: number;
  maxOccupants?: number;
  status?: UnitStatus;
  isFeatured?: boolean;
  metadata?: Record<string, unknown>;
}

export interface CreateTenantDto {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  internalNotes?: string;
  emergencyContact?: Record<string, unknown>;
}

export interface CreateLeaseDto {
  tenantId: string;
  unitId: string;
  /** Required when the unit is SLOTTED, forbidden when it is WHOLE. */
  unitSlotId?: string;
  leaseType: LeaseType;
  /** Required by the API. Omitting it is a 400. */
  startDate: string;
  /** Drives the EXPIRED transition — without it a lease never ends. */
  endDate?: string;
  moveInDate?: string;
  billingDay?: number;
  billingCutoffDays?: number;
  gracePeriodDays?: number;
  prorationMethod?: ProrationMethod;
  advanceMonths?: number;
  rentAmount?: number;
  securityDeposit?: number;
  lateFeeType?: LateFeeType;
  lateFeeValue?: number;
}

/**
 * What a lease edit may carry. `null` clears a value. Which of these the
 * server accepts depends on the lease's status: a DRAFT takes all of them,
 * a committed lease only dates, grace and late-fee terms.
 */
export interface UpdateLeaseDto {
  startDate?: string;
  endDate?: string | null;
  moveInDate?: string;
  billingDay?: number;
  billingCutoffDays?: number;
  gracePeriodDays?: number;
  advanceMonths?: number;
  rentAmount?: number;
  securityDeposit?: number;
  lateFeeType?: LateFeeType | null;
  lateFeeValue?: number | null;
}

export type ProrationMethod = "DAILY" | "NONE";
export type LateFeeType = "FLAT" | "PERCENT";

export interface RecordPaymentDto {
  /** A payment attaches to the lease, then allocates to invoices. */
  leaseId: string;
  amount: number;
  method: PaymentMethod;
  receivedAt?: string;
  reference?: string;
  proofUrl?: string;
  /** Omit to auto-allocate oldest-issued-invoice-first. */
  allocations?: { invoiceId: string; amount: number }[];
}

/** Every lease transition an operator can drive, per the v4 state machine. */
export type LeaseTransition =
  | "commit"
  | "activate"
  | "terminate"
  | "cancel"
  | "close";

export interface CommitLeaseDto {
  /** Defaults to now. */
  committedAt?: string;
  /** Due date for the deposit-and-advance invoice. */
  dueDate?: string;
}

export interface ActivateLeaseDto {
  /** Defaults to the lease's moveInDate. */
  activatedOn?: string;
}

export interface CancelLeaseDto {
  reason: string;
}

export interface CloseLeaseDto {
  notes?: string;
}

export interface RenewLeaseDto {
  startDate: string;
  endDate?: string;
  rentAmount?: number;
  billingDay?: number;
}

export interface AddRentScheduleDto {
  rentAmount: number;
  effectiveFrom: string;
  reason: string;
}

export interface TerminateLeaseDto {
  terminationReason: TerminationReason;
  /** Last day of occupancy. The final period is prorated to it. */
  effectiveDate: string;
  terminationFee?: number;
  notes?: string;
}

/** What one billing run did. Mirrors the backend's BillingRunReport. */
export interface BillingRunReport {
  propertyGroupId: string;
  asOf: string;
  leasesActivated: number;
  leasesExpired: number;
  invoicesCreated: number;
  invoicesRefreshed: number;
  invoicesIssued: number;
  invoicesMarkedOverdue: number;
  lateFeesApplied: number;
  utilityRunsFinalized: number;
  utilityRunsNeedingReview: number;
  skipped: string[];
}

/** How often a plan is billed. A plan row has exactly one interval. */
export type BillingInterval = "MONTHLY" | "ANNUAL";

/** An ended lease whose deposit is not yet down to zero. */
export interface PendingDepositSettlement {
  id: string;
  leaseNumber?: string;
  status: LeaseStatus;
  depositBalance: number;
  hasInspection: boolean;
  tenant: { id: string; firstName: string; lastName: string };
  unit: { id: string; unitName: string };
}
