"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { useState } from "react";
import { SlideOver } from "@/components/common/SlideOver";
import type { AccessMenu } from "@/lib/api/access-settings.api";
import {
  accessMenuSchema,
  type AccessMenuDto,
} from "@/lib/validations/admin.schema";
import { Field, formScopeOptions, inputClass } from "./FormField";

type FormState = Record<
  "code" | "label" | "scope" | "routePattern" | "sortOrder",
  string
> & { isVisible: boolean };

const toForm = (m?: AccessMenu | null): FormState => ({
  code: m?.code ?? "",
  label: m?.label ?? "",
  scope: m?.scope ?? "SYSTEM_ADMIN",
  routePattern: m?.routePattern ?? "",
  sortOrder: String(m?.sortOrder ?? 100),
  isVisible: m?.isVisible ?? true,
});

export function MenuFormSheet({
  open,
  onClose,
  menu,
  onSubmit,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  menu: AccessMenu | null;
  onSubmit: (data: AccessMenuDto) => Promise<unknown>;
  loading: boolean;
}) {
  const [form, setForm] = useState(() => toForm(menu));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<FormState>) =>
    setForm((p) => ({ ...p, ...patch }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = accessMenuSchema.safeParse({
      ...form,
      sortOrder: Number(form.sortOrder),
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues)
        next[String(i.path[0])] ??= i.message;
      setErrors(next);
      return;
    }
    setErrors({});
    try {
      await onSubmit(parsed.data);
      onClose();
    } catch {
      // The mutation already toasted the API's message; keep the form open.
    }
  }

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={menu ? "Edit Menu" : "Add Menu"}
      className="w-full sm:max-w-lg"
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        <Field
          id="menu-code"
          label="Code"
          error={errors.code}
          hint={menu ? "The code cannot be changed." : "e.g. ADMIN_BILLING"}
        >
          <input
            id="menu-code"
            value={form.code}
            onChange={(e) => set({ code: e.target.value.toUpperCase() })}
            disabled={!!menu}
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field id="menu-label" label="Label" error={errors.label}>
          <input
            id="menu-label"
            value={form.label}
            onChange={(e) => set({ label: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field id="menu-scope" label="Scope" error={errors.scope}>
          <OptionSelect
            id="menu-scope"
            value={form.scope}
            onChange={(e) => set({ scope: e.target.value })}
            className="w-full"
          >
            {formScopeOptions(menu?.scope).map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </OptionSelect>
        </Field>
        <Field
          id="menu-route"
          label="Route"
          error={errors.routePattern}
          hint="Must be unique within overlapping scopes."
        >
          <input
            id="menu-route"
            value={form.routePattern}
            onChange={(e) => set({ routePattern: e.target.value })}
            placeholder="/dashboard/..."
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field id="menu-order" label="Sort order" error={errors.sortOrder}>
          <input
            id="menu-order"
            type="number"
            min={0}
            max={10000}
            value={form.sortOrder}
            onChange={(e) => set({ sortOrder: e.target.value })}
            className={inputClass}
          />
        </Field>
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={form.isVisible}
            onChange={(e) => set({ isVisible: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-primary-700"
          />
          Visible in navigation
        </label>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="h-10 rounded-md border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="h-10 rounded-md bg-primary-700 px-4 text-sm font-semibold text-white hover:bg-primary-600 disabled:opacity-50"
          >
            {loading ? "Saving…" : "Save menu"}
          </button>
        </div>
      </form>
    </SlideOver>
  );
}
