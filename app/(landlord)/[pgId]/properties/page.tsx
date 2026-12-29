"use client";

import { useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { usePropertyGroup } from "@/hooks/usePropertyGroup";
import {
  useDeleteProperty,
  useProperties,
} from "@/features/landlord/hooks/useProperties";
import { useSubscription } from "@/features/landlord/hooks/useOverviewStats";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  ArrowRight,
  Building2,
  LayoutGrid,
  List,
  MapPin,
  MoreHorizontal,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { CardSkeleton } from "@/components/common/LoadingSkeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { SlideOver } from "@/components/common/SlideOver";
import { AddPropertyForm } from "@/features/landlord/components/AddPropertyForm";
import { toFiniteNumber } from "@/lib/utils";
import { useUnits } from "@/features/landlord/hooks/useUnits";
import { OccupancyMeter } from "@/features/landlord/vacancy/OccupancyMeter";
import {
  summarizeOccupancy,
  type OccupancySummary,
} from "@/features/landlord/vacancy/vacancy";
import type { Property } from "@/types/domain.types";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

type ViewMode = "cards" | "list";

function getErrorMessage(error: unknown) {
  if (error && typeof error === "object" && "message" in error) {
    const message = (error as { message?: unknown }).message;
    if (typeof message === "string") return message;
  }
  return "Unable to process request. Please try again.";
}

export default function PropertiesPage() {
  const { pgId } = usePropertyGroup();
  const { data: properties, isLoading } = useProperties(pgId);
  const { data: subscription } = useSubscription(pgId);
  const deleteProperty = useDeleteProperty(pgId);

  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [isPropertySheetOpen, setIsPropertySheetOpen] = useState(false);
  const [propertyToEdit, setPropertyToEdit] = useState<Property | null>(null);

  const currentProperties = toFiniteNumber(
    subscription?.usage.properties ?? properties?.length ?? 0,
  );
  const propertyLimit = toFiniteNumber(subscription?.plan.propertyLimit);
  const remainingProperties =
    propertyLimit === 0 ? null : Math.max(0, propertyLimit - currentProperties);

  // The plan counts spaces: a whole unit, or each bed in a shared room.
  const usedUnits = toFiniteNumber(
    subscription?.usage.spaces ?? subscription?.usage.units,
  );
  const unitLimit = toFiniteNumber(subscription?.plan.unitLimit);
  const unitLimitPerProperty = toFiniteNumber(
    subscription?.plan.unitLimitPerProperty,
  );
  const remainingOrgUnitSlots =
    unitLimit === 0 ? null : Math.max(0, unitLimit - usedUnits);
  const isPropertyLimitReached =
    remainingProperties !== null && remainingProperties <= 0;

  const { data: allUnits } = useUnits(pgId);
  const occupancyByProperty = useMemo(() => {
    const grouped = new Map<string, NonNullable<typeof allUnits>>();
    for (const unit of allUnits ?? []) {
      const list = grouped.get(unit.propertyId) ?? [];
      list.push(unit);
      grouped.set(unit.propertyId, list);
    }
    const out = new Map<string, OccupancySummary>();
    grouped.forEach((units, propertyId) =>
      out.set(propertyId, summarizeOccupancy(units)),
    );
    return out;
  }, [allUnits]);

  const propertyRows = useMemo(() => {
    return (properties ?? []).map((property) => {
      const currentUnits = toFiniteNumber(property._count?.units);
      const currentSpaces = toFiniteNumber(
        property.spaceCount ?? property._count?.units,
      );
      const propertyMaxUnits = toFiniteNumber(
        (property.metadata as { maxUnits?: unknown } | undefined)?.maxUnits,
      );
      // Two caps can apply: the plan's per-property limit, counted in spaces,
      // and the cap set on the property itself, counted in units. Show whichever
      // runs out first.
      const roomLeft = [
        unitLimitPerProperty > 0
          ? Math.max(0, unitLimitPerProperty - currentSpaces)
          : null,
        propertyMaxUnits > 0
          ? Math.max(0, propertyMaxUnits - currentUnits)
          : null,
      ].filter((n): n is number => n !== null);
      const remainingPerProperty = roomLeft.length
        ? Math.min(...roomLeft)
        : null;
      // This is room left on the plan, not vacancy, so it only speaks up when
      // the landlord is about to run out.
      const planRoom =
        remainingPerProperty !== null
          ? remainingPerProperty
          : remainingOrgUnitSlots;
      const remainingLabel =
        planRoom !== null && planRoom <= 2
          ? planRoom === 0
            ? "Plan limit reached. Upgrade to add more."
            : `Plan has room for ${planRoom} more`
          : null;
      const addressLabel = `${property.addressLine}, ${property.city}${property.province ? `, ${property.province}` : ""}`;

      return { property, currentUnits, remainingLabel, addressLabel };
    });
  }, [properties, remainingOrgUnitSlots, unitLimitPerProperty]);

  // null while the unit list is still loading, so nothing misleading flashes.
  const meterFor = (propertyId: string) =>
    allUnits
      ? (occupancyByProperty.get(propertyId) ?? summarizeOccupancy([]))
      : null;

  const closePropertySheet = () => {
    setIsPropertySheetOpen(false);
    setPropertyToEdit(null);
  };

  const openCreatePropertySheet = () => {
    setPropertyToEdit(null);
    setIsPropertySheetOpen(true);
  };

  const openEditPropertySheet = (property: Property) => {
    setPropertyToEdit(property);
    setIsPropertySheetOpen(true);
  };

  async function handleDeleteProperty(property: Property) {
    const confirmed = window.confirm(
      `Delete "${property.propertyName}"? This action cannot be undone.`,
    );
    if (!confirmed) return;

    try {
      await deleteProperty.mutateAsync(property.id);
      toast.success("Property deleted");
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  const renderActionsMenu = (property: Property) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-8">
          <MoreHorizontal className="h-4 w-4" />
          <span className="sr-only">Open menu</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => openEditPropertySheet(property)}>
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          disabled={deleteProperty.isPending}
          onClick={() => {
            void handleDeleteProperty(property);
          }}
        >
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  if (isLoading) {
    return (
      <>
        <PageHeader
          title="Properties"
          description="Manage your properties and units"
        />
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {[1, 2, 3].map((i) => (
            <CardSkeleton key={i} />
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Properties"
        description={
          remainingProperties === null
            ? "Manage your properties and units. Your plan allows unlimited properties."
            : `Manage your properties and units. You can add ${remainingProperties} more propert${remainingProperties === 1 ? "y" : "ies"}.`
        }
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant={viewMode === "cards" ? "default" : "outline"}
              size="sm"
              onClick={() => setViewMode("cards")}
            >
              <LayoutGrid className="mr-2 h-4 w-4" />
              Card View
            </Button>
            <Button
              type="button"
              variant={viewMode === "list" ? "default" : "outline"}
              size="sm"
              onClick={() => setViewMode("list")}
            >
              <List className="mr-2 h-4 w-4" />
              List View
            </Button>
            <Button
              onClick={openCreatePropertySheet}
              disabled={isPropertyLimitReached}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Property
            </Button>
          </div>
        }
      />

      <SlideOver
        open={isPropertySheetOpen}
        onClose={closePropertySheet}
        title={propertyToEdit ? "Edit Property" : "Add Property"}
      >
        <AddPropertyForm
          key={propertyToEdit?.id ?? "create-property"}
          onClose={closePropertySheet}
          propertyToEdit={propertyToEdit}
          onSaved={() => setPropertyToEdit(null)}
        />
      </SlideOver>

      {properties && properties.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-12 w-12" />}
          title="No properties yet"
          description="Get started by adding your first property."
          action={
            <Button
              onClick={openCreatePropertySheet}
              disabled={isPropertyLimitReached}
            >
              <Plus className="mr-2 h-4 w-4" />
              Add Property
            </Button>
          }
          className="mt-6"
        />
      ) : viewMode === "list" ? (
        <div className="mt-6 overflow-hidden rounded-lg border border-slate-200 bg-white">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-50 hover:bg-slate-50">
                <TableHead className="w-20">Image</TableHead>
                <TableHead>Property</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Address</TableHead>
                <TableHead>Units</TableHead>
                <TableHead>Occupancy</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {propertyRows.map(
                ({ property, currentUnits, remainingLabel, addressLabel }) => (
                  <TableRow key={property.id}>
                    <TableCell>
                      <div className="flex h-12 w-16 items-center justify-center overflow-hidden rounded-md bg-blue-50">
                        {property.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={property.imageUrl}
                            alt={property.propertyName}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <Building2 className="h-5 w-5 text-blue-600" />
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="font-medium">
                      {property.propertyName}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={property.propertyType} />
                    </TableCell>
                    <TableCell className="max-w-[360px] text-sm text-slate-600">
                      <div className="line-clamp-2">{addressLabel}</div>
                    </TableCell>
                    <TableCell>{currentUnits}</TableCell>
                    <TableCell className="min-w-[180px] max-w-[320px]">
                      <OccupancyMeter summary={meterFor(property.id)} />
                      {remainingLabel && (
                        <p className="mt-1 text-xs text-slate-500">
                          {remainingLabel}
                        </p>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {renderActionsMenu(property)}
                    </TableCell>
                  </TableRow>
                ),
              )}
            </TableBody>
          </Table>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {propertyRows.map(
            ({ property, currentUnits, remainingLabel, addressLabel }) => (
              <Card
                key={property.id}
                className="overflow-hidden transition-shadow hover:shadow-md"
              >
                <div className="relative flex h-28 w-full items-center justify-center overflow-hidden bg-blue-50">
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
                  <div className="absolute left-3 top-3">
                    <StatusBadge status={property.propertyType} />
                  </div>
                </div>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate text-base font-semibold text-slate-900 capitalize">
                      {property.propertyName}
                    </h3>
                    <div className="-mr-2 -mt-1 shrink-0">
                      {renderActionsMenu(property)}
                    </div>
                  </div>
                  <div className="mt-1 flex items-start text-sm text-slate-600">
                    <MapPin className="mr-1 mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span className="line-clamp-1">{addressLabel}</span>
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-3 border-t border-slate-200 pt-3">
                    <div className="min-w-0 flex-1">
                      <p className="mb-1.5 text-sm font-medium text-slate-900">
                        {currentUnits} unit{currentUnits !== 1 ? "s" : ""}
                      </p>
                      <OccupancyMeter summary={meterFor(property.id)} />
                      {remainingLabel && (
                        <p className="mt-1 truncate text-xs text-slate-500">
                          {remainingLabel}
                        </p>
                      )}
                    </div>
                    <Link
                      href={`/${pgId}/properties/${property.id}`}
                      className="flex shrink-0 items-center gap-1 text-sm font-medium text-blue-600 hover:text-blue-700"
                    >
                      View
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ),
          )}
        </div>
      )}
    </>
  );
}
