import type { Unit, UnitSlot } from "@/types/domain.types";

/** One thing a landlord can still let: a whole unit, or one free bed in a shared room. */
export interface VacancyItem {
  key: string;
  unitId: string;
  propertyId: string;
  propertyName: string;
  unitName: string;
  /** Set for a bed in a shared room; null for a whole unit. */
  slotId: string | null;
  slotLabel: string | null;
  /** Beds still free in this room, and how many it has. Null for a whole unit. */
  freeBeds: number | null;
  totalBeds: number | null;
  /** Monthly rent this space would earn. */
  rent: number;
  /** Whole days empty; null when the API gave no date. */
  daysVacant: number | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function daysSince(iso: string | null | undefined, now = new Date()) {
  if (!iso) return null;
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return null;
  return Math.max(0, Math.floor((now.getTime() - then) / DAY_MS));
}

/** "Just listed", "12 days", "3 months" — short enough for a badge. */
export function vacantForLabel(days: number | null): string {
  if (days === null) return "Vacant";
  if (days < 1) return "Vacant today";
  if (days < 31) return `Vacant ${days} day${days === 1 ? "" : "s"}`;
  const months = Math.floor(days / 30);
  if (months < 12) return `Vacant ${months} month${months === 1 ? "" : "s"}`;
  const years = Math.floor(months / 12);
  return `Vacant ${years} year${years === 1 ? "" : "s"}`;
}

function slotRent(unit: Unit, slot: UnitSlot) {
  return Number(slot.monthlyRent ?? unit.monthlyRent) || 0;
}

/** Beds that can be let right now (free and not held for someone). */
export function freeSlots(unit: Unit): UnitSlot[] {
  return (unit.slots ?? []).filter((slot) => slot.status === "AVAILABLE");
}

/**
 * Everything that is empty and can be let today. A whole-unit room counts once;
 * a shared room counts once per free bed, so "2 of 4 beds free" is two rows.
 */
export function listVacancies(units: Unit[], now = new Date()): VacancyItem[] {
  const items: VacancyItem[] = [];
  for (const unit of units) {
    const base = {
      unitId: unit.id,
      propertyId: unit.propertyId,
      propertyName: unit.property?.propertyName ?? "",
      unitName: unit.unitName,
    };
    if (unit.occupancyMode === "SLOTTED") {
      const beds = unit.slots ?? [];
      const free = beds.filter((slot) => slot.status === "AVAILABLE");
      for (const slot of free) {
        items.push({
          ...base,
          key: `${unit.id}:${slot.id}`,
          slotId: slot.id,
          slotLabel: slot.slotLabel,
          freeBeds: free.length,
          totalBeds: beds.length,
          rent: slotRent(unit, slot),
          daysVacant: daysSince(unit.vacantSince, now),
        });
      }
      continue;
    }
    if (unit.status === "AVAILABLE") {
      items.push({
        ...base,
        key: unit.id,
        slotId: null,
        slotLabel: null,
        freeBeds: null,
        totalBeds: null,
        rent: Number(unit.monthlyRent) || 0,
        daysVacant: daysSince(unit.vacantSince, now),
      });
    }
  }
  // Longest empty first: that is the money leaking the longest.
  return items.sort(
    (a, b) => (b.daysVacant ?? -1) - (a.daysVacant ?? -1) || b.rent - a.rent,
  );
}

export function createLeaseHref(
  pgId: string,
  item: Pick<VacancyItem, "unitId" | "slotId">,
) {
  const params = new URLSearchParams({ unitId: item.unitId });
  if (item.slotId) params.set("slotId", item.slotId);
  return `/${pgId}/leases/new?${params.toString()}`;
}

export interface OccupancySummary {
  /** Lettable spaces: whole units plus every bed in a shared room. */
  total: number;
  vacant: number;
  occupied: number;
  /** Held for a move-in, under maintenance or switched off. */
  other: number;
}

/** Counts spaces (not units) so a 4-bed dorm with 1 bed left reads "1 vacant" of 4. */
export function summarizeOccupancy(units: Unit[]): OccupancySummary {
  const out: OccupancySummary = { total: 0, vacant: 0, occupied: 0, other: 0 };
  const count = (status: string) => {
    out.total += 1;
    if (status === "AVAILABLE") out.vacant += 1;
    else if (status === "OCCUPIED") out.occupied += 1;
    else out.other += 1;
  };
  for (const unit of units) {
    if (unit.occupancyMode === "SLOTTED" && (unit.slots?.length ?? 0) > 0) {
      for (const slot of unit.slots ?? []) count(slot.status);
    } else {
      count(unit.status);
    }
  }
  return out;
}
