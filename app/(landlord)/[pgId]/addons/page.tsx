"use client";

import { use, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Plus, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { SlideOver } from "@/components/common/SlideOver";
import { StatusBadge } from "@/components/common/StatusBadge";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import {
  useAddonCatalog,
  useCreateAddon,
  useUpdateAddon,
} from "@/features/landlord/hooks/useAddons";
import { getApiError } from "@/lib/api/client";
import { formatPeso } from "@/lib/utils";
import type {
  AddonBillingType,
  AddonCatalogEntry,
  AddonFrequency,
} from "@/types/domain.types";

const BILLING_TYPES: Array<{ value: AddonBillingType; label: string; hint: string }> = [
  {
    value: "FIXED_AMENITY",
    label: "Fixed amenity",
    hint: "A set amount for something the unit comes with.",
  },
  {
    value: "FLAT_FEE",
    label: "Flat fee",
    hint: "A recurring charge of the same amount each cycle.",
  },
  {
    value: "METERED",
    label: "Metered",
    hint: "A rate charged against a reading. Needs a unit of measure.",
  },
];

const FREQUENCIES: AddonFrequency[] = [
  "MONTHLY",
  "QUARTERLY",
  "ANNUAL",
  "ONE_TIME",
];

const CATEGORIES = [
  "utility",
  "internet",
  "parking",
  "laundry",
  "security",
  "pet",
  "amenity",
];

export default function AddonsPage({
  params,
}: {
  params: Promise<{ pgId: string }>;
}) {
  const { pgId } = use(params);
  const { data: addons, isLoading, isFetching, refetch } = useAddonCatalog(pgId);
  const createAddon = useCreateAddon(pgId);
  const updateAddon = useUpdateAddon(pgId);

  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<AddonCatalogEntry | null>(null);
  const [name, setName] = useState("");
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [billingType, setBillingType] = useState<AddonBillingType>("FLAT_FEE");
  const [billingFrequency, setBillingFrequency] =
    useState<AddonFrequency>("MONTHLY");
  const [unitOfMeasure, setUnitOfMeasure] = useState("");
  const [defaultRate, setDefaultRate] = useState("");

  const rows = useMemo(() => addons ?? [], [addons]);
  const { platform, own } = useMemo(
    () => ({
      platform: rows.filter((addon) => addon.isPlatform),
      own: rows.filter((addon) => !addon.isPlatform),
    }),
    [rows],
  );
  const isMetered = billingType === "METERED";

  function openCreate() {
    setEditing(null);
    setName("");
    setCategory(CATEGORIES[0]);
    setBillingType("FLAT_FEE");
    setBillingFrequency("MONTHLY");
    setUnitOfMeasure("");
    setDefaultRate("");
    setOpen(true);
  }

  function openEdit(addon: AddonCatalogEntry) {
    setEditing(addon);
    setName(addon.name);
    setCategory(addon.category);
    setBillingType(addon.billingType);
    setBillingFrequency(addon.billingFrequency ?? "MONTHLY");
    setUnitOfMeasure(addon.unitOfMeasure ?? "");
    setDefaultRate(addon.defaultRate == null ? "" : String(addon.defaultRate));
    setOpen(true);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      toast.error("Give the add-on a name of at least 2 characters.");
      return;
    }
    // The server enforces this too — a metered charge with no unit produces
    // invoice lines nobody can check.
    if (isMetered && !unitOfMeasure.trim()) {
      toast.error("A metered add-on needs a unit of measure, such as kWh.");
      return;
    }
    const rate = defaultRate.trim();
    if (rate && !(Number(rate) >= 0)) {
      toast.error("The rate must be zero or more.");
      return;
    }

    const dto = {
      name: trimmedName,
      category,
      billingType,
      billingFrequency,
      ...(isMetered ? { unitOfMeasure: unitOfMeasure.trim() } : {}),
      ...(rate ? { defaultRate: Number(rate) } : {}),
    };

    try {
      if (editing) {
        await updateAddon.mutateAsync({ catalogId: editing.id, dto });
        toast.success(`${trimmedName} updated`);
      } else {
        await createAddon.mutateAsync(dto);
        toast.success(`${trimmedName} added to your catalog`);
      }
      setOpen(false);
    } catch (error) {
      toast.error(getApiError(error).message || "Could not save the add-on.");
    }
  }

  async function toggleActive(addon: AddonCatalogEntry) {
    try {
      await updateAddon.mutateAsync({
        catalogId: addon.id,
        dto: { isActive: !addon.isActive },
      });
      toast.success(addon.isActive ? "Add-on retired" : "Add-on restored");
    } catch (error) {
      toast.error(getApiError(error).message || "Could not update the add-on.");
    }
  }

  function rate(addon: AddonCatalogEntry) {
    if (addon.defaultRate == null) return "—";
    return addon.billingType === "METERED"
      ? `${formatPeso(addon.defaultRate)} / ${addon.unitOfMeasure ?? "unit"}`
      : formatPeso(addon.defaultRate);
  }

  return (
    <>
      <PageHeader
        title="Add-ons"
        description="What a unit can be charged for beyond rent."
        action={
          <div className="flex gap-2">
            <Button onClick={openCreate}>
              <Plus className="mr-2 h-4 w-4" />
              New Add-on
            </Button>
            <Button
              variant="outline"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="mt-6 space-y-6">
        {isLoading ? (
          <TableSkeleton />
        ) : (
          <>
            <Section
              title="Your add-ons"
              subtitle="Defined by your organization. Only these are editable here."
              addons={own}
              rate={rate}
              onEdit={openEdit}
              onToggle={toggleActive}
              empty="You have not defined any custom add-ons yet."
            />
            <Section
              title="Platform add-ons"
              subtitle="Provided to every organization. A system administrator maintains them."
              addons={platform}
              rate={rate}
              empty="No platform add-ons are published."
            />
          </>
        )}
      </div>

      {open && (
        <SlideOver
          open
          onClose={() => setOpen(false)}
          title={editing ? `Edit ${editing.name}` : "New add-on"}
        >
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="name" className="text-sm font-medium text-slate-700">
                Name
              </label>
              <Input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Laundry"
                required
              />
            </div>

            <div className="space-y-2">
              <label
                htmlFor="category"
                className="text-sm font-medium text-slate-700"
              >
                Category
              </label>
              <select
                id="category"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {CATEGORIES.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="billingType"
                className="text-sm font-medium text-slate-700"
              >
                Billing type
              </label>
              <select
                id="billingType"
                value={billingType}
                onChange={(event) =>
                  setBillingType(event.target.value as AddonBillingType)
                }
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {BILLING_TYPES.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-slate-500">
                {BILLING_TYPES.find((option) => option.value === billingType)?.hint}
              </p>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="billingFrequency"
                className="text-sm font-medium text-slate-700"
              >
                Frequency
              </label>
              <select
                id="billingFrequency"
                value={billingFrequency}
                onChange={(event) =>
                  setBillingFrequency(event.target.value as AddonFrequency)
                }
                className="flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
              >
                {FREQUENCIES.map((option) => (
                  <option key={option} value={option}>
                    {option.replace(/_/g, " ").toLowerCase()}
                  </option>
                ))}
              </select>
            </div>

            {isMetered && (
              <div className="space-y-2">
                <label
                  htmlFor="unitOfMeasure"
                  className="text-sm font-medium text-slate-700"
                >
                  Unit of measure
                </label>
                <Input
                  id="unitOfMeasure"
                  value={unitOfMeasure}
                  onChange={(event) => setUnitOfMeasure(event.target.value)}
                  placeholder="kWh"
                  required
                />
              </div>
            )}

            <div className="space-y-2">
              <label
                htmlFor="defaultRate"
                className="text-sm font-medium text-slate-700"
              >
                {isMetered ? "Rate per unit" : "Default amount"}
              </label>
              <Input
                id="defaultRate"
                type="number"
                min={0}
                step="0.0001"
                value={defaultRate}
                onChange={(event) => setDefaultRate(event.target.value)}
                placeholder="0.00"
              />
              <p className="text-xs text-slate-500">
                Optional. A unit can override it when the add-on is assigned.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createAddon.isPending || updateAddon.isPending}
              >
                {createAddon.isPending || updateAddon.isPending
                  ? "Saving…"
                  : editing
                    ? "Save changes"
                    : "Create add-on"}
              </Button>
            </div>
          </form>
        </SlideOver>
      )}
    </>
  );
}

function Section({
  title,
  subtitle,
  addons,
  rate,
  onEdit,
  onToggle,
  empty,
}: {
  title: string;
  subtitle: string;
  addons: AddonCatalogEntry[];
  rate: (addon: AddonCatalogEntry) => string;
  onEdit?: (addon: AddonCatalogEntry) => void;
  onToggle?: (addon: AddonCatalogEntry) => void;
  empty: string;
}) {
  return (
    <Card>
      <CardContent className="p-0">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="font-semibold text-slate-900">{title}</h2>
          <p className="text-sm text-slate-500">{subtitle}</p>
        </div>
        {addons.length === 0 ? (
          <div className="px-5 py-8">
            <EmptyState title={empty} />
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {addons.map((addon) => (
              <li
                key={addon.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-slate-900">
                      {addon.name}
                    </span>
                    <StatusBadge status={addon.billingType} />
                    {!addon.isActive && (
                      <span className="text-xs text-slate-500">retired</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">
                    {addon.category}
                    {addon.billingFrequency
                      ? ` · ${addon.billingFrequency.replace(/_/g, " ").toLowerCase()}`
                      : ""}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <span className="text-sm tabular-nums text-slate-700">
                    {rate(addon)}
                  </span>
                  {onEdit && (
                    <Button variant="outline" size="sm" onClick={() => onEdit(addon)}>
                      Edit
                    </Button>
                  )}
                  {onToggle && (
                    <Button
                      variant={addon.isActive ? "destructive" : "outline"}
                      size="sm"
                      onClick={() => onToggle(addon)}
                    >
                      {addon.isActive ? "Retire" : "Restore"}
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
