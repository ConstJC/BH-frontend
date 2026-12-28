"use client";

import { moduleLabel, permissionText } from "@/lib/access-labels";
import { useMemo, useState } from "react";
import { SlideOver } from "@/components/common/SlideOver";
import {
  subscriptionPlanSchema,
  type SubscriptionPlanDto,
} from "@/lib/validations/admin.schema";
import type { AdminSubscriptionPlan } from "@/types/domain.types";
import type {
  AccessMenuCatalogItem,
  AccessPermissionCatalogItem,
} from "@/lib/api/admin.api";
import { SearchSelect } from "@/components/ui/search-select";

interface SubscriptionPlanFormSheetProps {
  open: boolean;
  onClose: () => void;
  initialData?: AdminSubscriptionPlan | null;
  onSubmit: (data: SubscriptionPlanDto) => Promise<void>;
  menuCatalog: AccessMenuCatalogItem[];
  permissionCatalog: AccessPermissionCatalogItem[];
  copySourcePlans: AdminSubscriptionPlan[];
  loading?: boolean;
}

interface FormState {
  name: string;
  billingInterval: "MONTHLY" | "ANNUAL";
  priceAmount: string;
  maxUnits: string;
  maxUnitsPerProperty: string;
  maxProperties: string;
  maxTenants: string;
  maxMembers: string;
  tagline: string;
  highlightLabel: string;
  /** Empty means no original price. */
  compareAtAmount: string;
  trialDays: string;
  isPublic: boolean;
  /** Empty on a new plan puts it last. */
  sortOrder: string;
  menuCodes: string[];
  permissionCodes: string[];
}

const emptyForm: FormState = {
  name: "",
  billingInterval: "MONTHLY",
  priceAmount: "",
  maxUnits: "",
  maxUnitsPerProperty: "",
  maxProperties: "",
  maxTenants: "",
  maxMembers: "1",
  tagline: "",
  highlightLabel: "",
  compareAtAmount: "",
  trialDays: "0",
  isPublic: false,
  sortOrder: "",
  menuCodes: [],
  permissionCodes: [],
};

const BILLING_OPTIONS = [
  { value: "MONTHLY", label: "Monthly" },
  { value: "ANNUAL", label: "Yearly" },
] as const;

function toFormState(initialData?: AdminSubscriptionPlan | null): FormState {
  if (!initialData) return emptyForm;
  return {
    name: initialData.name,
    billingInterval:
      initialData.billingInterval === "ANNUAL" ? "ANNUAL" : "MONTHLY",
    priceAmount: String(initialData.priceAmount),
    maxUnits: String(initialData.maxUnits),
    maxUnitsPerProperty: String(initialData.maxUnitsPerProperty ?? 0),
    maxProperties: String(initialData.maxProperties),
    maxTenants: String(initialData.maxTenants ?? 0),
    maxMembers: String(initialData.maxMembers ?? 1),
    tagline: initialData.tagline ?? "",
    highlightLabel: initialData.highlightLabel ?? "",
    compareAtAmount:
      initialData.compareAtAmount != null
        ? String(initialData.compareAtAmount)
        : "",
    trialDays: String(initialData.trialDays ?? 0),
    isPublic: initialData.isPublic ?? false,
    sortOrder:
      initialData.sortOrder !== undefined ? String(initialData.sortOrder) : "",
    menuCodes: initialData.menuCodes ?? [],
    permissionCodes: initialData.permissionCodes ?? [],
  };
}

export function SubscriptionPlanFormSheet({
  open,
  onClose,
  initialData,
  onSubmit,
  menuCatalog,
  permissionCatalog,
  copySourcePlans,
  loading = false,
}: SubscriptionPlanFormSheetProps) {
  const [form, setForm] = useState<FormState>(() => toFormState(initialData));
  const [errors, setErrors] = useState<
    Partial<Record<keyof FormState, string>>
  >({});
  const [copyFromPlanId, setCopyFromPlanId] = useState("");

  const permissionGroups = useMemo(() => {
    const groups = new Map<string, AccessPermissionCatalogItem[]>();
    for (const permission of permissionCatalog) {
      const list = groups.get(permission.moduleCode) ?? [];
      list.push(permission);
      groups.set(permission.moduleCode, list);
    }
    return Array.from(groups.entries());
  }, [permissionCatalog]);

  const selectableCopyPlans = useMemo(
    () =>
      copySourcePlans.filter(
        (plan) => !initialData || plan.id !== initialData.id,
      ),
    [copySourcePlans, initialData],
  );

  const toggleCode = (field: "menuCodes" | "permissionCodes", code: string) => {
    setForm((prev) => {
      const exists = prev[field].includes(code);
      return {
        ...prev,
        [field]: exists
          ? prev[field].filter((item) => item !== code)
          : [...prev[field], code],
      };
    });
  };

  const applyCopyFromPlan = () => {
    if (!copyFromPlanId) return;
    const source = selectableCopyPlans.find(
      (plan) => plan.id === copyFromPlanId,
    );
    if (!source) return;

    setForm((prev) => ({
      ...prev,
      priceAmount: String(source.priceAmount),
      maxUnits: String(source.maxUnits),
      maxUnitsPerProperty: String(source.maxUnitsPerProperty),
      maxProperties: String(source.maxProperties),
      maxTenants: String(source.maxTenants),
      maxMembers: String(source.maxMembers ?? 1),
      menuCodes: source.menuCodes,
      permissionCodes: source.permissionCodes,
      name: prev.name || `Copy of ${source.name}`,
    }));
  };

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const parsed = subscriptionPlanSchema.safeParse({
      name: form.name.trim(),
      // The server fixes the interval at creation and refuses it on edit.
      ...(initialData ? {} : { billingInterval: form.billingInterval }),
      priceAmount: Number(form.priceAmount),
      maxUnits: Number(form.maxUnits),
      maxUnitsPerProperty: Number(form.maxUnitsPerProperty),
      maxProperties: Number(form.maxProperties),
      maxTenants: Number(form.maxTenants),
      maxMembers: Number(form.maxMembers),
      compareAtAmount:
        form.compareAtAmount.trim() === ""
          ? null
          : Number(form.compareAtAmount),
      trialDays: Number(form.trialDays || 0),
      tagline: form.tagline.trim(),
      highlightLabel: form.highlightLabel.trim(),
      isPublic: form.isPublic,
      sortOrder:
        form.sortOrder.trim() === "" ? undefined : Number(form.sortOrder),
      menuCodes: form.menuCodes,
      permissionCodes: form.permissionCodes,
    });

    if (!parsed.success) {
      const nextErrors: Partial<Record<keyof FormState, string>> = {};
      for (const issue of parsed.error.issues) {
        const field = issue.path[0] as keyof FormState | undefined;
        if (field && !nextErrors[field]) {
          nextErrors[field] = issue.message;
        }
      }
      setErrors(nextErrors);
      return;
    }

    const { compareAtAmount, priceAmount } = parsed.data;
    if (
      compareAtAmount !== null &&
      compareAtAmount !== undefined &&
      compareAtAmount <= priceAmount
    ) {
      setErrors({
        compareAtAmount:
          "The original price must be higher than the price, or empty for no discount.",
      });
      return;
    }

    setErrors({});
    await onSubmit(parsed.data);
    onClose();
  }

  const title = initialData
    ? "Edit Subscription Plan"
    : "Create Subscription Plan";

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={title}
      className="w-full sm:max-w-2xl"
    >
      <form className="space-y-6" onSubmit={handleSubmit}>
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto]">
            <SearchSelect
              value={copyFromPlanId}
              onChange={setCopyFromPlanId}
              options={selectableCopyPlans.map((plan) => ({
                value: plan.id,
                label: plan.name,
              }))}
              placeholder="Copy from existing plan..."
              emptyText="No plans match"
            />
            <button
              type="button"
              onClick={applyCopyFromPlan}
              disabled={!copyFromPlanId}
              className="h-10 rounded-md border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-60"
            >
              Apply
            </button>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            className="text-sm font-medium text-slate-700"
            htmlFor="plan-name"
          >
            Plan Name
          </label>
          <input
            id="plan-name"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
            placeholder="e.g. Starter"
          />
          {errors.name && (
            <p className="text-xs text-danger-600">{errors.name}</p>
          )}
        </div>

        <div className="space-y-2">
          <span className="block text-sm font-medium text-slate-700">
            Billing period
          </span>
          <div
            role="group"
            aria-label="Billing period"
            className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5"
          >
            {BILLING_OPTIONS.map((o) => (
              <button
                key={o.value}
                type="button"
                aria-pressed={form.billingInterval === o.value}
                disabled={!!initialData}
                onClick={() =>
                  setForm((p) => ({ ...p, billingInterval: o.value }))
                }
                className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors disabled:cursor-not-allowed ${
                  form.billingInterval === o.value
                    ? "bg-white text-primary-700 shadow-sm"
                    : "text-slate-600 hover:text-slate-900 disabled:hover:text-slate-600"
                } ${initialData && form.billingInterval !== o.value ? "opacity-50" : ""}`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-slate-500">
            {initialData
              ? "The billing period can't be changed after a plan is created. Create a new plan to sell it another way."
              : form.billingInterval === "ANNUAL"
                ? "Billed once a year. Enter the price for the whole year."
                : "Billed every month."}
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="plan-price"
            >
              Price per {form.billingInterval === "ANNUAL" ? "year" : "month"}
            </label>
            <input
              id="plan-price"
              type="number"
              min={0}
              step="0.01"
              value={form.priceAmount}
              onChange={(e) =>
                setForm((p) => ({ ...p, priceAmount: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
              placeholder="0.00"
            />
            {errors.priceAmount && (
              <p className="text-xs text-danger-600">{errors.priceAmount}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="plan-properties"
            >
              Max Properties (0 = unlimited)
            </label>
            <input
              id="plan-properties"
              type="number"
              min={0}
              step="1"
              value={form.maxProperties}
              onChange={(e) =>
                setForm((p) => ({ ...p, maxProperties: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
              placeholder="0"
            />
            {errors.maxProperties && (
              <p className="text-xs text-danger-600">{errors.maxProperties}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="plan-units"
            >
              Max Spaces, org total (0 = unlimited)
            </label>
            <input
              id="plan-units"
              type="number"
              min={0}
              step="1"
              value={form.maxUnits}
              onChange={(e) =>
                setForm((p) => ({ ...p, maxUnits: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
              placeholder="0"
            />
            {errors.maxUnits && (
              <p className="text-xs text-danger-600">{errors.maxUnits}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="plan-units-per-property"
            >
              Max Spaces per property (0 = unlimited)
            </label>
            <input
              id="plan-units-per-property"
              type="number"
              min={0}
              step="1"
              value={form.maxUnitsPerProperty}
              onChange={(e) =>
                setForm((p) => ({ ...p, maxUnitsPerProperty: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
              placeholder="0"
            />
            {errors.maxUnitsPerProperty && (
              <p className="text-xs text-danger-600">
                {errors.maxUnitsPerProperty}
              </p>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="plan-members"
            >
              Accounts including the owner (0 = unlimited)
            </label>
            <input
              id="plan-members"
              type="number"
              min={0}
              step="1"
              value={form.maxMembers}
              onChange={(e) =>
                setForm((p) => ({ ...p, maxMembers: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
              placeholder="1"
            />
            {errors.maxMembers && (
              <p className="text-xs text-danger-600">{errors.maxMembers}</p>
            )}
          </div>

          <div className="space-y-1.5 sm:col-span-2">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="plan-tenants"
            >
              Max Tenants (0 = unlimited)
            </label>
            <input
              id="plan-tenants"
              type="number"
              min={0}
              step="1"
              value={form.maxTenants}
              onChange={(e) =>
                setForm((p) => ({ ...p, maxTenants: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
              placeholder="0"
            />
            {errors.maxTenants && (
              <p className="text-xs text-danger-600">{errors.maxTenants}</p>
            )}
          </div>
        </div>

        <section className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Pricing page
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              How this plan looks to landlords choosing a plan.
            </p>
          </div>

          <div className="space-y-1.5">
            <label
              className="text-sm font-medium text-slate-700"
              htmlFor="plan-tagline"
            >
              Tagline (optional)
            </label>
            <input
              id="plan-tagline"
              value={form.tagline}
              onChange={(e) =>
                setForm((p) => ({ ...p, tagline: e.target.value }))
              }
              maxLength={160}
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
              placeholder="e.g. Invite staff and limit them to chosen properties"
            />
            <p className="text-xs text-slate-500">
              One short line under the plan name.
            </p>
            {errors.tagline && (
              <p className="text-xs text-danger-600">{errors.tagline}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                className="text-sm font-medium text-slate-700"
                htmlFor="plan-compare"
              >
                Original price (optional)
              </label>
              <input
                id="plan-compare"
                type="number"
                min={0}
                step="0.01"
                value={form.compareAtAmount}
                onChange={(e) =>
                  setForm((p) => ({ ...p, compareAtAmount: e.target.value }))
                }
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
                placeholder="No discount"
              />
              <p className="text-xs text-slate-500">
                Shown crossed out beside the price, like 12 × the monthly price
                on a yearly plan.
              </p>
              {errors.compareAtAmount && (
                <p className="text-xs text-danger-600">
                  {errors.compareAtAmount}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                className="text-sm font-medium text-slate-700"
                htmlFor="plan-trial"
              >
                Free trial (days)
              </label>
              <input
                id="plan-trial"
                type="number"
                min={0}
                max={365}
                step="1"
                value={form.trialDays}
                onChange={(e) =>
                  setForm((p) => ({ ...p, trialDays: e.target.value }))
                }
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
                placeholder="0"
              />
              <p className="text-xs text-slate-500">
                0 means no trial. Also the trial length when an admin starts a
                trial on this plan.
              </p>
              {errors.trialDays && (
                <p className="text-xs text-danger-600">{errors.trialDays}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                className="text-sm font-medium text-slate-700"
                htmlFor="plan-badge"
              >
                Badge (optional)
              </label>
              <input
                id="plan-badge"
                value={form.highlightLabel}
                onChange={(e) =>
                  setForm((p) => ({ ...p, highlightLabel: e.target.value }))
                }
                maxLength={40}
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
                placeholder="e.g. Most popular"
              />
              <p className="text-xs text-slate-500">
                A small label above the plan card.
              </p>
              {errors.highlightLabel && (
                <p className="text-xs text-danger-600">
                  {errors.highlightLabel}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                className="text-sm font-medium text-slate-700"
                htmlFor="plan-order"
              >
                Display order
              </label>
              <input
                id="plan-order"
                type="number"
                min={0}
                step="1"
                value={form.sortOrder}
                onChange={(e) =>
                  setForm((p) => ({ ...p, sortOrder: e.target.value }))
                }
                className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
                placeholder="Last"
              />
              <p className="text-xs text-slate-500">
                Lower numbers come first.
                {initialData ? "" : " Leave empty to put it last."}
              </p>
              {errors.sortOrder && (
                <p className="text-xs text-danger-600">{errors.sortOrder}</p>
              )}
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-white p-3 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.isPublic}
              onChange={(e) =>
                setForm((p) => ({ ...p, isPublic: e.target.checked }))
              }
              className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300"
            />
            <span>
              <span className="block font-medium text-slate-800">
                Show on the pricing page
              </span>
              <span className="block text-xs text-slate-500">
                When off, landlords can&apos;t pick this plan themselves. Only
                an admin can put an organization on it, like Enterprise.
              </span>
            </span>
          </label>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">Menu Access</h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {menuCatalog.map((menu) => {
              const checked = form.menuCodes.includes(menu.code);
              return (
                <label
                  key={menu.code}
                  className="flex items-center gap-2 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleCode("menuCodes", menu.code)}
                    className="h-4 w-4 rounded border-slate-300"
                  />
                  <span>{menu.label}</span>
                </label>
              );
            })}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-slate-900">
            Permission Access
          </h3>
          <div className="space-y-3">
            {permissionGroups.map(([moduleCode, items]) => (
              <div
                key={moduleCode}
                className="rounded-md border border-slate-200 bg-white p-3"
              >
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {moduleLabel(moduleCode)}
                </p>
                <div className="grid grid-cols-1 gap-x-4 gap-y-3 sm:grid-cols-2">
                  {items.map((permission) => {
                    const text = permissionText(permission);
                    const checked = form.permissionCodes.includes(
                      permission.code,
                    );
                    return (
                      <label
                        key={permission.code}
                        className="flex items-start gap-2.5 text-sm text-slate-700"
                        title={permission.code}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            toggleCode("permissionCodes", permission.code)
                          }
                          className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300"
                        />
                        <span className="min-w-0">
                          <span className="block font-medium text-slate-800">
                            {text.label}
                          </span>
                          {text.hint && (
                            <span className="block text-xs text-slate-500">
                              {text.hint}
                            </span>
                          )}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
          <p>
            <span className="font-semibold">Summary:</span>{" "}
            {form.menuCodes.length} menus, {form.permissionCodes.length}{" "}
            permissions selected.
          </p>
        </section>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-md border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="h-10 rounded-md bg-primary-700 px-4 text-sm font-semibold text-white hover:bg-primary-600 disabled:opacity-60"
            disabled={loading}
          >
            {loading
              ? "Saving..."
              : initialData
                ? "Save Changes"
                : "Create Plan"}
          </button>
        </div>
      </form>
    </SlideOver>
  );
}
