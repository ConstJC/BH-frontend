import { apiClient } from "./client";
import type {
  AccountMember,
  AllocationRun,
  AllocationRunSummary,
  AssignedAddon,
  Meter,
  OccupantCount,
  Reading,
  RecordReadingsResult,
  UtilityAccount,
  UtilitySetupInput,
  UtilitySetupResult,
  WorklistMeter,
} from "@/types/utility.types";
import { shrinkImage } from "@/lib/image";

const org = (pgId: string) => `/property-groups/${pgId}`;

async function get<T>(url: string, params?: object): Promise<T> {
  const { data } = await apiClient.get(url, { params });
  return data.data as T;
}

async function post<T>(url: string, body: object = {}): Promise<T> {
  const { data } = await apiClient.post(url, body);
  return data.data as T;
}

export const utilitiesApi = {
  meters: (pgId: string, propertyId: string) =>
    get<Meter[]>(`${org(pgId)}/properties/${propertyId}/meters`),
  createMeter: (
    pgId: string,
    propertyId: string,
    body: {
      addonCatalogId: string;
      kind: "SUBMETER";
      unitId: string;
      label: string;
      serialNumber?: string;
      installedAt: string;
      initialReading: string;
    },
  ) => post(`${org(pgId)}/properties/${propertyId}/meters`, body),
  replaceMeter: (
    pgId: string,
    meterId: string,
    body: {
      date: string;
      finalReading: string;
      finalPhotoKey?: string;
      label: string;
      initialReading: string;
    },
  ) => post(`${org(pgId)}/meters/${meterId}/replace`, body),

  /** Accounts, room meters and billed rooms for the whole grid, all or nothing. */
  setup: (pgId: string, propertyId: string, body: UtilitySetupInput) =>
    post<UtilitySetupResult>(
      `${org(pgId)}/properties/${propertyId}/utility-setup`,
      body,
    ),
  /** A table of readings; charges are refreshed (and, if safe, finalized). */
  recordReadings: (
    pgId: string,
    propertyId: string,
    body: {
      readingDate: string;
      readings: Array<{
        meterId: string;
        currentReading: string;
        photoKey?: string;
      }>;
    },
  ) =>
    post<RecordReadingsResult>(
      `${org(pgId)}/properties/${propertyId}/readings/batch`,
      body,
    ),

  worklist: (pgId: string, propertyId: string) =>
    get<WorklistMeter[]>(`${org(pgId)}/readings/worklist`, { propertyId }),
  readings: (pgId: string, meterId: string) =>
    get<Reading[]>(`${org(pgId)}/meters/${meterId}/readings`),
  addReading: (
    pgId: string,
    meterId: string,
    body: { readingDate: string; currentReading: string; photoKey?: string },
  ) => post<Reading>(`${org(pgId)}/meters/${meterId}/readings`, body),
  voidReading: (pgId: string, readingId: string, reason: string) =>
    post(`${org(pgId)}/readings/${readingId}/void`, { reason }),
  async uploadPhoto(pgId: string, file: File): Promise<{ key: string }> {
    const form = new FormData();
    form.append("photo", await shrinkImage(file));
    const { data } = await apiClient.post(`${org(pgId)}/utility-photos`, form, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return data.data;
  },

  accounts: (pgId: string, propertyId: string) =>
    get<UtilityAccount[]>(
      `${org(pgId)}/properties/${propertyId}/utility-accounts`,
    ),
  createAccount: (
    pgId: string,
    propertyId: string,
    body: {
      addonCatalogId: string;
      name: string;
      tariffRate?: string;
      autoFinalize: boolean;
    },
  ) => post(`${org(pgId)}/properties/${propertyId}/utility-accounts`, body),
  async updateAccount(
    pgId: string,
    accountId: string,
    body: { version: number; tariffRate?: string; autoFinalize?: boolean },
  ) {
    await apiClient.patch(`${org(pgId)}/utility-accounts/${accountId}`, body);
  },
  async removeAccount(pgId: string, accountId: string) {
    await apiClient.delete(`${org(pgId)}/utility-accounts/${accountId}`);
  },
  members: (pgId: string, accountId: string) =>
    get<AccountMember[]>(`${org(pgId)}/utility-accounts/${accountId}/members`),
  async setMembers(
    pgId: string,
    accountId: string,
    body: {
      effectiveFrom: string;
      members: Array<{
        unitId: string;
        role: AccountMember["role"];
        costSplitMode: AccountMember["costSplitMode"];
      }>;
    },
  ) {
    await apiClient.put(
      `${org(pgId)}/utility-accounts/${accountId}/members`,
      body,
    );
  },

  runs: (pgId: string, accountId: string) =>
    get<AllocationRunSummary[]>(
      `${org(pgId)}/utility-accounts/${accountId}/runs`,
    ),
  computeRun: (pgId: string, accountId: string) =>
    post<{ run: AllocationRun | null }>(
      `${org(pgId)}/utility-accounts/${accountId}/runs`,
    ),
  run: (pgId: string, runId: string) =>
    get<AllocationRun>(`${org(pgId)}/allocation-runs/${runId}`),
  finalizeRun: (pgId: string, runId: string) =>
    post(`${org(pgId)}/allocation-runs/${runId}/finalize`),
  voidRun: (pgId: string, runId: string) =>
    post(`${org(pgId)}/allocation-runs/${runId}/void`),

  occupantCounts: (pgId: string, leaseId: string) =>
    get<OccupantCount[]>(`${org(pgId)}/leases/${leaseId}/occupant-counts`),
  setOccupantCount: (
    pgId: string,
    leaseId: string,
    body: { occupantCount: number; effectiveFrom: string },
  ) => post(`${org(pgId)}/leases/${leaseId}/occupant-counts`, body),

  unitAddons: (pgId: string, unitId: string) =>
    get<AssignedAddon[]>(`${org(pgId)}/units/${unitId}/addons`),
  addUnitAddon: (
    pgId: string,
    unitId: string,
    body: {
      addonCatalogId: string;
      rate?: string;
      chargeBasis: AssignedAddon["chargeBasis"];
      effectiveFrom: string;
    },
  ) => post(`${org(pgId)}/units/${unitId}/addons`, body),
  endUnitAddon: (pgId: string, unitAddonId: string, effectiveUntil: string) =>
    post(`${org(pgId)}/unit-addons/${unitAddonId}/end`, { effectiveUntil }),
};
