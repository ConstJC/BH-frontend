"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { FormEvent, use, useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { useProperty } from "@/features/landlord/hooks/useProperties";
import {
  useCreateUnit,
  useUnit,
  useUnits,
} from "@/features/landlord/hooks/useUnits";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Building2,
  MapPin,
  Plus,
  Home,
  Search,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  User,
  RefreshCw,
  LayoutGrid,
  List,
} from "lucide-react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  createLeaseHref,
  daysSince,
  freeSlots,
  summarizeOccupancy,
  vacantForLabel,
} from "@/features/landlord/vacancy/vacancy";
import { cn, formatPeso, toFiniteNumber } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { SlideOver } from "@/components/common/SlideOver";
import { UnitDetailsPanel } from "@/features/properties/UnitDetailsPanel";
import { toast } from "sonner";
import type { UnitType } from "@/types/domain.types";

const UNIT_STATUS_OPTIONS = [
  "ALL",
  "AVAILABLE",
  "PARTIALLY_OCCUPIED",
  "RESERVED",
  "OCCUPIED",
  "MAINTENANCE",
  "NOT_AVAILABLE",
] as const;
const UNIT_TYPE_OPTIONS: Array<{ value: UnitType; label: string }> = [
  { value: "STUDIO", label: "Studio" },
  { value: "BEDROOM", label: "Bedroom" },
  { value: "ENTIRE_UNIT", label: "Entire Unit" },
  { value: "SHARED_ROOM", label: "Shared Room" },
  { value: "DORM", label: "Dorm" },
  { value: "OTHER", label: "Other" },
];

const UNIT_STATUS_META: Record<string, { label: string; dotClass: string }> = {
  AVAILABLE: { label: "Vacant", dotClass: "bg-warning-600" },
  PARTIALLY_OCCUPIED: { label: "Some beds free", dotClass: "bg-warning-200" },
  RESERVED: { label: "Reserved", dotClass: "bg-accent-500" },
  OCCUPIED: { label: "Occupied", dotClass: "bg-success-600" },
  MAINTENANCE: { label: "Under maintenance", dotClass: "bg-orange-500" },
  NOT_AVAILABLE: { label: "Not available", dotClass: "bg-slate-900" },
};

function getActiveTenantName(unit: {
  leases?: Array<{
    status: string;
    tenant: { firstName: string; lastName: string };
  }>;
}) {
  const activeLease = unit.leases?.find((lease) => lease.status === "ACTIVE");
  if (!activeLease) return null;
  return `${activeLease.tenant.firstName} ${activeLease.tenant.lastName}`;
}

type UnitSortColumn =
  | "unitName"
  | "unitType"
  | "monthlyRent"
  | "floorNumber"
  | "maxOccupants"
  | "status";

function getErrorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Unable to process request. Please try again.";
}

export default function PropertyDetailPage({
  params,
}: {
  params: Promise<{ pgId: string; propertyId: string }>;
}) {
  const { pgId, propertyId } = use(params);
  const { data: property, isLoading: propertyLoading } = useProperty(
    pgId,
    propertyId,
  );
  const {
    data: units,
    isLoading: unitsLoading,
    isFetching: unitsRefreshing,
    refetch: refetchUnits,
  } = useUnits(pgId, propertyId);
  const createUnit = useCreateUnit(pgId, propertyId);
  const router = useRouter();

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<(typeof UNIT_STATUS_OPTIONS)[number]>("ALL");
  const [sortColumn, setSortColumn] = useState<UnitSortColumn>("unitName");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  const [unitsViewMode, setUnitsViewMode] = useState<"cards" | "list">("cards");

  const [unitSheetOpen, setUnitSheetOpen] = useState(false);
  const [unitSheetMode, setUnitSheetMode] = useState<"add" | "view">("add");
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null);

  const { data: selectedUnit, isLoading: selectedUnitLoading } = useUnit(
    pgId,
    selectedUnitId ?? "",
  );

  const [unitType, setUnitType] = useState<UnitType>("BEDROOM");
  const [unitName, setUnitName] = useState("");
  const [monthlyRent, setMonthlyRent] = useState("");
  const [floorNumber, setFloorNumber] = useState("");
  const [maxOccupants, setMaxOccupants] = useState("");

  const filteredUnits = useMemo(() => {
    const normalizedQuery = searchQuery.trim().toLowerCase();

    return (units ?? []).filter((unit) => {
      const matchesStatus =
        statusFilter === "ALL" || unit.status === statusFilter;
      const searchable =
        `${unit.unitName} ${unit.unitType} ${unit.status} ${unit.floorNumber ?? ""} ${unit.maxOccupants ?? ""} ${unit.monthlyRent ?? ""}`.toLowerCase();
      const matchesSearch =
        normalizedQuery.length === 0 || searchable.includes(normalizedQuery);
      return matchesStatus && matchesSearch;
    });
  }, [searchQuery, statusFilter, units]);

  const sortedUnits = useMemo(() => {
    const sorted = [...filteredUnits];

    sorted.sort((a, b) => {
      const directionFactor = sortDirection === "asc" ? 1 : -1;

      const readValue = (
        unit: (typeof filteredUnits)[number],
      ): string | number => {
        if (sortColumn === "monthlyRent")
          return toFiniteNumber(unit.monthlyRent);
        if (sortColumn === "floorNumber")
          return unit.floorNumber ?? Number.POSITIVE_INFINITY;
        if (sortColumn === "maxOccupants")
          return unit.maxOccupants ?? Number.POSITIVE_INFINITY;
        if (sortColumn === "unitName") return unit.unitName.toLowerCase();
        if (sortColumn === "unitType") return unit.unitType.toLowerCase();
        return unit.status.toLowerCase();
      };

      const aValue = readValue(a);
      const bValue = readValue(b);

      if (typeof aValue === "number" && typeof bValue === "number") {
        return (aValue - bValue) * directionFactor;
      }

      return String(aValue).localeCompare(String(bValue)) * directionFactor;
    });

    return sorted;
  }, [filteredUnits, sortColumn, sortDirection]);

  const unitStats = useMemo(() => {
    return (units ?? []).reduce(
      (acc, unit) => {
        acc.total += 1;
        if (unit.status === "AVAILABLE") acc.available += 1;
        return acc;
      },
      { total: 0, available: 0 },
    );
  }, [units]);

  const occupancy = useMemo(() => summarizeOccupancy(units ?? []), [units]);
  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const unit of units ?? []) {
      counts[unit.status] = (counts[unit.status] ?? 0) + 1;
    }
    return counts;
  }, [units]);

  const unitsByFloor = useMemo(() => {
    const sorted = [...filteredUnits].sort((a, b) => {
      const floorA = a.floorNumber ?? Number.POSITIVE_INFINITY;
      const floorB = b.floorNumber ?? Number.POSITIVE_INFINITY;
      if (floorA !== floorB) return floorA - floorB;
      return a.unitName.localeCompare(b.unitName, undefined, {
        numeric: true,
      });
    });

    const groups = new Map<string, typeof sorted>();
    for (const unit of sorted) {
      const key =
        unit.floorNumber != null ? `Floor ${unit.floorNumber}` : "Other Units";
      const group = groups.get(key) ?? [];
      group.push(unit);
      groups.set(key, group);
    }

    return Array.from(groups.entries());
  }, [filteredUnits]);

  const toggleSort = (column: UnitSortColumn) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }

    setSortColumn(column);
    setSortDirection("asc");
  };

  const renderSortIcon = (column: UnitSortColumn) => {
    if (sortColumn !== column)
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;

    return sortDirection === "asc" ? (
      <ChevronUp className="h-3.5 w-3.5 text-slate-700" />
    ) : (
      <ChevronDown className="h-3.5 w-3.5 text-slate-700" />
    );
  };

  const openAddUnitSheet = () => {
    setUnitSheetMode("add");
    setSelectedUnitId(null);
    setUnitType("BEDROOM");
    setUnitName("");
    setMonthlyRent("");
    setFloorNumber("");
    setMaxOccupants("");
    setUnitSheetOpen(true);
  };

  const openViewUnitSheet = (unitId: string) => {
    setUnitSheetMode("view");
    setSelectedUnitId(unitId);
    setUnitSheetOpen(true);
  };

  const closeUnitSheet = () => {
    setUnitSheetOpen(false);
    setSelectedUnitId(null);
  };

  async function handleCreateUnit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const monthlyRentValue = Number(monthlyRent);
    if (!Number.isFinite(monthlyRentValue) || monthlyRentValue < 0) {
      toast.error("Monthly rent must be a valid non-negative amount.");
      return;
    }

    try {
      await createUnit.mutateAsync({
        unitType,
        unitName,
        monthlyRent: monthlyRentValue,
        floorNumber: floorNumber ? Number(floorNumber) : undefined,
        maxOccupants: maxOccupants ? Number(maxOccupants) : undefined,
      });
      toast.success("Unit created");
      closeUnitSheet();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  if (propertyLoading) {
    return (
      <>
        <PageHeader title="Property Details" />
        <div className="mt-6 space-y-6">
          <div className="h-48 bg-slate-100 animate-pulse rounded-lg" />
          <div className="h-64 bg-slate-100 animate-pulse rounded-lg" />
        </div>
      </>
    );
  }

  if (!property) {
    return (
      <>
        <PageHeader title="Property Not Found" />
        <div className="mt-6 text-center py-12 bg-white rounded-lg border border-slate-200">
          <p className="text-slate-500">Property not found.</p>
          <Button
            onClick={() => router.push(`/${pgId}/properties`)}
            className="mt-4"
          >
            Back to Properties
          </Button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-20 w-28 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-blue-50">
              {property.imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={property.imageUrl}
                  alt={property.propertyName}
                  className="h-full w-full object-cover"
                />
              ) : (
                <Building2 className="h-8 w-8 text-blue-600" />
              )}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold capitalize tracking-tight text-slate-900">
                  {property.propertyName}
                </h1>
                <StatusBadge status={property.propertyType} />
              </div>
              <div className="mt-1 flex items-start text-sm text-slate-500">
                <MapPin className="mr-1 mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {property.addressLine}, {property.city}
                  {property.province && `, ${property.province}`}
                  {property.postalCode && ` ${property.postalCode}`}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-lg border border-slate-200 px-4 py-2 text-center">
              <p className="text-xs text-slate-500">Total Units</p>
              <p className="text-lg font-semibold text-slate-900">
                {units?.length ?? 0}
              </p>
            </div>
            <div className="rounded-lg border border-slate-200 px-4 py-2 text-center">
              <p className="text-xs text-slate-500">Vacant now</p>
              <p
                className={cn(
                  "text-lg font-semibold",
                  occupancy.vacant > 0
                    ? "text-warning-700"
                    : "text-success-600",
                )}
              >
                {occupancy.vacant}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 space-y-6">
        <div>
          <div className="mb-4 flex items-center justify-between">
            <CardTitle>
              Units{" "}
              <span className="text-sm font-normal text-slate-500">
                ({filteredUnits.length}/{unitStats.total})
              </span>
            </CardTitle>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant={unitsViewMode === "cards" ? "default" : "outline"}
                size="sm"
                onClick={() => setUnitsViewMode("cards")}
              >
                <LayoutGrid className="mr-2 h-4 w-4" />
                Card View
              </Button>
              <Button
                type="button"
                variant={unitsViewMode === "list" ? "default" : "outline"}
                size="sm"
                onClick={() => setUnitsViewMode("list")}
              >
                <List className="mr-2 h-4 w-4" />
                List View
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void refetchUnits();
                }}
                disabled={unitsRefreshing}
              >
                <RefreshCw
                  className={`mr-2 h-4 w-4 ${unitsRefreshing ? "animate-spin" : ""}`}
                />
                Refresh
              </Button>
              <Button size="sm" onClick={openAddUnitSheet}>
                <Plus className="w-4 h-4 mr-2" />
                Add Unit
              </Button>
            </div>
          </div>
          <div className="space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full sm:max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Search by unit, type, status, floor, rent"
                  className="pl-9"
                />
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <label
                  htmlFor="unit-status-filter"
                  className="text-xs font-medium uppercase tracking-wide text-slate-500"
                >
                  Status
                </label>
                <OptionSelect
                  id="unit-status-filter"
                  value={statusFilter}
                  onChange={(event) =>
                    setStatusFilter(
                      event.target
                        .value as (typeof UNIT_STATUS_OPTIONS)[number],
                    )
                  }
                >
                  {UNIT_STATUS_OPTIONS.map((status) => (
                    <option key={status} value={status}>
                      {status === "ALL"
                        ? "All statuses"
                        : status.replace(/_/g, " ")}
                    </option>
                  ))}
                </OptionSelect>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery("");
                    setStatusFilter("ALL");
                  }}
                  disabled={searchQuery.length === 0 && statusFilter === "ALL"}
                >
                  Reset
                </Button>
              </div>
            </div>

            {units && units.length > 0 && (
              <div
                className="mb-4 flex flex-wrap gap-2"
                role="group"
                aria-label="Filter units by status"
              >
                {(
                  [
                    ["ALL", "All", units.length],
                    ...(
                      [
                        "AVAILABLE",
                        "PARTIALLY_OCCUPIED",
                        "RESERVED",
                        "OCCUPIED",
                        "MAINTENANCE",
                        "NOT_AVAILABLE",
                      ] as const
                    ).map(
                      (status) =>
                        [
                          status,
                          UNIT_STATUS_META[status]?.label ?? status,
                          statusCounts[status] ?? 0,
                        ] as const,
                    ),
                  ] as Array<readonly [string, string, number]>
                )
                  .filter(([status, , count]) => status === "ALL" || count > 0)
                  .map(([status, label, count]) => {
                    const active = statusFilter === status;
                    const vacant =
                      status === "AVAILABLE" || status === "PARTIALLY_OCCUPIED";
                    return (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setStatusFilter(
                            status as (typeof UNIT_STATUS_OPTIONS)[number],
                          )
                        }
                        className={cn(
                          "rounded-full border px-3 py-1 text-sm font-medium transition",
                          active
                            ? "border-primary-700 bg-primary-700 text-white"
                            : vacant
                              ? "border-warning-200 bg-warning-50 text-warning-700 hover:bg-warning-100"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                        )}
                      >
                        {label} · {count}
                      </button>
                    );
                  })}
              </div>
            )}

            {unitsLoading ? (
              <div className="h-32 bg-slate-100 animate-pulse rounded" />
            ) : units && units.length === 0 ? (
              <div className="text-center py-8">
                <Home className="w-12 h-12 text-slate-400 mx-auto mb-4" />
                <p className="text-slate-500 mb-4">
                  No units yet. Add your first unit.
                </p>
                <Button size="sm" onClick={openAddUnitSheet}>
                  <Plus className="w-4 h-4 mr-2" />
                  Add Unit
                </Button>
              </div>
            ) : filteredUnits.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-white px-4 py-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  No units match your filters.
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Try changing the search term or selecting a different status.
                </p>
              </div>
            ) : unitsViewMode === "cards" ? (
              <div className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
                  <div className="flex flex-wrap items-center gap-4">
                    {Object.entries(UNIT_STATUS_META).map(([status, meta]) => (
                      <span key={status} className="flex items-center gap-1.5">
                        <span
                          className={cn("h-2 w-2 rounded-full", meta.dotClass)}
                        />
                        {meta.label}
                      </span>
                    ))}
                  </div>
                  <p className="text-slate-500">
                    Select a unit to view its tenant and details.
                  </p>
                </div>

                {unitsByFloor.map(([floorLabel, floorUnits]) => (
                  <div key={floorLabel}>
                    <h3 className="mb-3 border-b border-slate-200 pb-2 text-sm font-medium text-slate-500">
                      {floorLabel}
                    </h3>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                      {floorUnits.map((unit) => {
                        const meta = UNIT_STATUS_META[unit.status] ?? {
                          label: unit.status.replace(/_/g, " "),
                          dotClass: "bg-slate-300",
                        };
                        const isSelected = selectedUnitId === unit.id;
                        const beds = freeSlots(unit);
                        const isSlotted = unit.occupancyMode === "SLOTTED";
                        const canLease = isSlotted
                          ? beds.length > 0
                          : unit.status === "AVAILABLE";
                        const subtitle =
                          unit.status === "OCCUPIED"
                            ? (getActiveTenantName(unit) ?? meta.label)
                            : isSlotted && (unit.slots?.length ?? 0) > 0
                              ? `${beds.length} of ${unit.slots?.length} beds free`
                              : meta.label;

                        return (
                          <div
                            key={unit.id}
                            className={cn(
                              "flex flex-col rounded-lg border transition-shadow hover:shadow-sm",
                              canLease
                                ? "border-warning-200 bg-warning-50"
                                : "bg-white",
                              isSelected
                                ? "border-primary-500 ring-2 ring-primary-500"
                                : canLease
                                  ? ""
                                  : "border-slate-200",
                            )}
                          >
                            <button
                              type="button"
                              onClick={() => openViewUnitSheet(unit.id)}
                              className="flex-1 p-4 text-left"
                            >
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "h-2 w-2 shrink-0 rounded-full",
                                    meta.dotClass,
                                  )}
                                />
                                <span className="text-lg font-bold text-slate-900">
                                  {unit.unitName}
                                </span>
                              </div>
                              <p className="mt-1 truncate text-sm text-slate-600">
                                {subtitle}
                              </p>
                              {canLease && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {formatPeso(unit.monthlyRent)}/month ·{" "}
                                  {vacantForLabel(daysSince(unit.vacantSince))}
                                </p>
                              )}
                            </button>
                            {canLease && (
                              <Link
                                href={createLeaseHref(pgId, {
                                  unitId: unit.id,
                                  slotId: isSlotted
                                    ? (beds[0]?.id ?? null)
                                    : null,
                                })}
                                className="mx-3 mb-3 inline-flex items-center justify-center gap-1 rounded-md bg-primary-700 px-2 py-1.5 text-xs font-semibold text-white hover:bg-primary-800"
                              >
                                <Plus className="size-3.5" aria-hidden />
                                Create lease
                              </Link>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 hover:bg-slate-50">
                      <TableHead>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          onClick={() => toggleSort("unitName")}
                        >
                          Unit {renderSortIcon("unitName")}
                        </button>
                      </TableHead>
                      <TableHead>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          onClick={() => toggleSort("unitType")}
                        >
                          Type {renderSortIcon("unitType")}
                        </button>
                      </TableHead>
                      <TableHead>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          onClick={() => toggleSort("monthlyRent")}
                        >
                          Monthly Rent {renderSortIcon("monthlyRent")}
                        </button>
                      </TableHead>
                      <TableHead>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          onClick={() => toggleSort("floorNumber")}
                        >
                          Floor {renderSortIcon("floorNumber")}
                        </button>
                      </TableHead>
                      <TableHead>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          onClick={() => toggleSort("maxOccupants")}
                        >
                          Max Occupants {renderSortIcon("maxOccupants")}
                        </button>
                      </TableHead>
                      <TableHead>
                        <button
                          type="button"
                          className="inline-flex items-center gap-1"
                          onClick={() => toggleSort("status")}
                        >
                          Status {renderSortIcon("status")}
                        </button>
                      </TableHead>
                      <TableHead className="text-center">Action</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sortedUnits.map((unit) => (
                      <TableRow key={unit.id}>
                        <TableCell className="font-medium text-slate-900">
                          {unit.unitName}
                        </TableCell>
                        <TableCell>
                          {unit.unitType.replace(/_/g, " ")}
                        </TableCell>
                        <TableCell>
                          {formatPeso(unit.monthlyRent)}/month
                        </TableCell>
                        <TableCell>{unit.floorNumber ?? "—"}</TableCell>
                        <TableCell>{unit.maxOccupants ?? "—"}</TableCell>
                        <TableCell>
                          <StatusBadge status={unit.status} />
                        </TableCell>
                        <TableCell className="text-center">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={(event) => {
                              event.stopPropagation();
                              openViewUnitSheet(unit.id);
                            }}
                          >
                            View
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </div>
      </div>

      <SlideOver
        open={unitSheetOpen}
        onClose={closeUnitSheet}
        title={unitSheetMode === "add" ? "Add Unit" : "Unit Details"}
      >
        {unitSheetMode === "add" ? (
          <form className="space-y-5" onSubmit={handleCreateUnit}>
            <p className="text-sm text-slate-500">
              {property
                ? `Create a unit for ${property.propertyName}`
                : "Create a new unit"}
            </p>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div className="space-y-2">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="sheet-unitType"
                >
                  Unit Type
                </label>
                <OptionSelect
                  id="sheet-unitType"
                  value={unitType}
                  onChange={(event) =>
                    setUnitType(event.target.value as UnitType)
                  }
                  className="w-full"
                  required
                >
                  {UNIT_TYPE_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </OptionSelect>
              </div>

              <div className="space-y-2">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="sheet-unitName"
                >
                  Unit Name / Number
                </label>
                <Input
                  id="sheet-unitName"
                  value={unitName}
                  onChange={(event) => setUnitName(event.target.value)}
                  placeholder="Room 101"
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="sheet-monthlyRent"
                >
                  Monthly Rent
                </label>
                <Input
                  id="sheet-monthlyRent"
                  type="number"
                  min={0}
                  step="0.01"
                  value={monthlyRent}
                  onChange={(event) => setMonthlyRent(event.target.value)}
                  placeholder="5000"
                  required
                />
              </div>

              <div className="space-y-2">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="sheet-floorNumber"
                >
                  Floor Number (Optional)
                </label>
                <Input
                  id="sheet-floorNumber"
                  type="number"
                  value={floorNumber}
                  onChange={(event) => setFloorNumber(event.target.value)}
                  placeholder="1"
                />
              </div>

              <div className="space-y-2 md:col-span-2">
                <label
                  className="text-sm font-medium text-slate-700"
                  htmlFor="sheet-maxOccupants"
                >
                  Maximum Occupants (Optional)
                </label>
                <Input
                  id="sheet-maxOccupants"
                  type="number"
                  min={1}
                  value={maxOccupants}
                  onChange={(event) => setMaxOccupants(event.target.value)}
                  placeholder="2"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={closeUnitSheet}>
                Cancel
              </Button>
              <Button type="submit" disabled={createUnit.isPending}>
                {createUnit.isPending ? "Saving..." : "Create Unit"}
              </Button>
            </div>
          </form>
        ) : selectedUnitLoading ? (
          <div className="h-48 animate-pulse rounded-lg bg-slate-100" />
        ) : !selectedUnit ? (
          <div className="rounded-lg border border-slate-200 p-4 text-sm text-slate-600">
            The unit record could not be loaded.
          </div>
        ) : (
          <div className="space-y-6">
            {/* key: edit mode must not carry over from one unit to the next */}
            <UnitDetailsPanel
              key={selectedUnit.id}
              pgId={pgId}
              unit={selectedUnit}
            />

            <Card>
              <CardHeader>
                <CardTitle className="text-lg">Occupancy</CardTitle>
              </CardHeader>
              <CardContent>
                {selectedUnit.leases?.find(
                  (lease) => lease.status === "ACTIVE",
                ) ? (
                  <div className="space-y-2">
                    <div className="flex items-center text-slate-900">
                      <User className="mr-2 h-4 w-4 text-slate-400" />
                      {
                        selectedUnit.leases.find(
                          (lease) => lease.status === "ACTIVE",
                        )?.tenant.firstName
                      }{" "}
                      {
                        selectedUnit.leases.find(
                          (lease) => lease.status === "ACTIVE",
                        )?.tenant.lastName
                      }
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center text-slate-600">
                    <Home className="mr-2 h-4 w-4 text-slate-400" />
                    No active lease for this unit.
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </SlideOver>
    </>
  );
}
