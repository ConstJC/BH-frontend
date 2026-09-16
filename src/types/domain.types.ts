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
  };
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
    owner: { email: string; firstName: string; lastName: string };
  };
  plan: {
    id: string;
    name: string;
    priceAmount: number;
    maxUnits: number;
    maxUnitsPerProperty?: number;
    maxProperties: number;
    maxTenants?: number;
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
  _count: { propertyGroups: number };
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

export interface DashboardStats {
  totalPropertyGroups: number;
  activeSubscriptions: number;
  monthlyRevenue: number;
  activeTenants: number;
  revenueTrend: Array<{ month: string; amount: number }>;
  subscriptionsByPlan: Array<{ plan: string; count: number }>;
  orgRegistrations: Array<{ month: string; count: number }>;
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
  totalTenants: number;
  activeTenants: number;
  totalRevenue: number;
  pendingPayments: number;
  overduePayments: number;
  occupancyRate: number;
}

export interface PropertyGroupSubscription {
  status: SubscriptionStatus;
  plan: {
    planName: string;
    propertyLimit: number;
    unitLimit: number;
    unitLimitPerProperty: number;
    tenantLimit: number;
    access: {
      menus: string[];
      permissions: string[];
    };
  };
  usage: {
    properties: number;
    units: number;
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
}

export interface Unit {
  id: string;
  propertyId: string;
  unitType: UnitType;
  unitName: string;
  monthlyRent: number;
  floorNumber?: number;
  maxOccupants?: number;
  status: UnitStatus;
  isFeatured: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  property?: {
    id: string;
    propertyName: string;
  };
  activeTenantName?: string | null;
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
  moveInDate: string;
  moveOutDate?: string | null;
  /** Opening rent. Live rent is read from the rent schedule after activation. */
  rentAmount: number;
  securityDeposit: number;
  status: LeaseStatus;
  terminationReason?: TerminationReason | null;
  terminatedAt?: string | null;
  renewedFromLeaseId?: string | null;
  /** Transitions legal from the current state, for the UI to offer. */
  availableTransitions?: string[];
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
    property: {
      id: string;
      propertyName: string;
    };
  };
  payments?: Array<{
    id: string;
    status: string;
    amountDue: number;
    amountPaid: number;
    dueDate: string;
  }>;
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
  allocations: PaymentAllocation[];
  createdAt: string;
  updatedAt: string;
  lease: LeaseRef;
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
  leaseType: LeaseType;
  billingDay?: number;
  advanceMonths?: number;
  gracePeriodDays?: number;
  moveInDate: string;
  moveOutDate?: string;
  rentAmount: number;
  securityDeposit: number;
}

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

export interface TerminateLeaseDto {
  terminationReason: TerminationReason;
  /** Last day of occupancy. The final period is prorated to it. */
  effectiveDate: string;
  terminationFee?: number;
  notes?: string;
}
