/** Shapes returned by the utility endpoints. Decimals arrive as strings. */

export type MeterKind = "MAIN" | "SUBMETER" | "COMMON_AREA";
export type ReadingKind = "INITIAL" | "REGULAR" | "FINAL" | "ESTIMATE";
export type RunStatus = "DRAFT" | "FINALIZED" | "VOID";
export type CostSplitMode = "WHOLE_UNIT" | "PER_OCCUPIED_SLOT" | "PER_CAPACITY";

interface UnitRef {
  id: string;
  unitName: string;
  floorNumber: number | null;
}

interface CatalogRef {
  id: string;
  name: string;
  unitOfMeasure: string | null;
}

export interface Meter {
  id: string;
  label: string;
  serialNumber: string | null;
  kind: MeterKind;
  installedAt: string;
  removedAt: string | null;
  unit: UnitRef | null;
  addonCatalog: CatalogRef;
}

export interface Reading {
  id: string;
  readingDate: string;
  previousReading: string;
  currentReading: string;
  kind: ReadingKind;
  status: "RECORDED" | "BILLED" | "VOIDED";
  allocationRunId: string | null;
  photoUrl: string | null;
}

export interface WorklistMeter extends Meter {
  lastReading: Reading | null;
  readThisMonth: boolean;
}

export interface UtilityAccount {
  id: string;
  name: string;
  tariffRate: string;
  autoFinalize: boolean;
  isActive: boolean;
  version: number;
  addonCatalog: CatalogRef;
  _count: { members: number };
}

export interface AccountMember {
  unitId: string;
  role: "METERED" | "INCLUDED";
  costSplitMode: CostSplitMode;
  unit: UnitRef;
}

export interface AllocationRunSummary {
  id: string;
  status: RunStatus;
  periodStart: string;
  periodEnd: string;
  effectiveRate: string;
  tenantBilledAmount: string;
  ownerAbsorbedAmount: string;
  alerts: Array<{
    code: string;
    severity: "INFO" | "WARN" | "BLOCK";
    subject: string;
  }>;
}

export interface AllocationShare {
  id: string;
  unitName: string;
  segmentStart: string;
  segmentEnd: string;
  quantity: string;
  amount: string;
  disposition: "BILL_TENANT" | "OWNER_ABSORBS" | "DEPOSIT_DEDUCTION";
  invoiceLineId: string | null;
  lease: {
    id: string;
    leaseNumber: string;
    tenant: { firstName: string; lastName: string };
  } | null;
}

export interface AllocationRun extends AllocationRunSummary {
  account: { id: string; name: string; addonCatalog: CatalogRef };
  shares: AllocationShare[];
}

export interface OccupantCount {
  id: string;
  occupantCount: number;
  effectiveFrom: string;
  effectiveUntil: string | null;
}

export interface AssignedAddon {
  id: string;
  rate: string | null;
  chargeBasis: "PER_UNIT" | "PER_OCCUPANT";
  isIncluded: boolean;
  unitSlotId: string | null;
  effectiveFrom: string;
  effectiveUntil: string | null;
  addonCatalog: {
    id: string;
    name: string;
    billingType: "FLAT_FEE" | "METERED" | "FIXED_AMENITY";
    defaultRate: string | null;
  };
}
