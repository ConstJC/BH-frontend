"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { useMemo, useState } from "react";
import { SlideOver } from "@/components/common/SlideOver";
import type { AccessMenu, AccessRole } from "@/lib/api/access-settings.api";
import {
  accessRoleSchema,
  type AccessRoleDto,
} from "@/lib/validations/admin.schema";
import {
  Field,
  inputClass,
  SCOPE_OPTIONS,
  scopesCompatible,
} from "./FormField";

type FormState = Record<"code" | "name" | "scope" | "description", string>;

const toForm = (r?: AccessRole | null): FormState => ({
  code: r?.code ?? "",
  name: r?.name ?? "",
  scope: r?.scope ?? "SYSTEM_ADMIN",
  description: r?.description ?? "",
});

export function RoleFormSheet({
  open,
  onClose,
  role,
  menus,
  onSubmit,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  role: AccessRole | null;
  /** Active menus only: archived ones cannot be granted. */
  menus: AccessMenu[];
  onSubmit: (data: AccessRoleDto, menuCodes: string[]) => Promise<unknown>;
  loading: boolean;
}) {
  const [form, setForm] = useState(() => toForm(role));
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(role?.menuCodes ?? []),
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const set = (patch: Partial<FormState>) =>
    setForm((p) => ({ ...p, ...patch }));

  // Only menus this role's scope can reach are offered; changing the scope
  // narrows the list, and anything no longer offered is dropped on save.
  const offered = useMemo(
    () => menus.filter((m) => scopesCompatible(form.scope, m.scope)),
    [menus, form.scope],
  );
  const offeredCodes = useMemo(
    () => new Set(offered.map((m) => m.code)),
    [offered],
  );
  const chosen = [...selected].filter((c) => offeredCodes.has(c));

  const toggle = (code: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(code)) next.add(code);
      return next;
    });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = accessRoleSchema.safeParse({
      ...form,
      description: form.description || undefined,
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
      await onSubmit(parsed.data, chosen);
      onClose();
    } catch {
      // The mutation already toasted the API's message; keep the form open.
    }
  }

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title={role ? "Edit Role" : "Add Role"}
      className="w-full sm:max-w-xl"
    >
      <form className="space-y-5" onSubmit={handleSubmit}>
        {role?.isSystem && (
          <p className="rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-600">
            System role: it cannot be archived and its scope is fixed.
          </p>
        )}
        <Field
          id="role-code"
          label="Code"
          error={errors.code}
          hint={role ? "The code cannot be changed." : "e.g. OPS_MANAGER"}
        >
          <input
            id="role-code"
            value={form.code}
            onChange={(e) => set({ code: e.target.value.toUpperCase() })}
            disabled={!!role}
            className={`${inputClass} font-mono`}
          />
        </Field>
        <Field id="role-name" label="Name" error={errors.name}>
          <input
            id="role-name"
            value={form.name}
            onChange={(e) => set({ name: e.target.value })}
            className={inputClass}
          />
        </Field>
        <Field id="role-scope" label="Scope" error={errors.scope}>
          <OptionSelect
            id="role-scope"
            value={form.scope}
            onChange={(e) => set({ scope: e.target.value })}
            disabled={role?.isSystem}
            className="w-full"
          >
            {SCOPE_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </OptionSelect>
        </Field>
        <Field id="role-desc" label="Description" error={errors.description}>
          <textarea
            id="role-desc"
            rows={2}
            value={form.description}
            onChange={(e) => set({ description: e.target.value })}
            className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-primary-500"
          />
        </Field>

        <fieldset className="space-y-2">
          <div className="flex items-center justify-between">
            <legend className="text-sm font-medium text-slate-700">
              Menu access{" "}
              <span className="font-normal text-slate-500">
                ({chosen.length} of {offered.length})
              </span>
            </legend>
            <div className="flex gap-3 text-xs font-semibold text-primary-700">
              <button
                type="button"
                onClick={() => setSelected(new Set(offered.map((m) => m.code)))}
              >
                Select all
              </button>
              <button type="button" onClick={() => setSelected(new Set())}>
                Clear
              </button>
            </div>
          </div>
          {offered.length === 0 ? (
            <p className="text-sm text-slate-500">
              No menus are available for this scope.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
              {offered.map((m) => (
                <li key={m.id}>
                  <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={selected.has(m.code)}
                      onChange={() => toggle(m.code)}
                      className="h-4 w-4 rounded border-slate-300 text-primary-700"
                    />
                    <span className="flex-1 text-sm text-slate-900">
                      {m.label}
                      <span className="ml-2 font-mono text-xs text-slate-500">
                        {m.routePattern}
                      </span>
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </fieldset>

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
            {loading ? "Saving…" : "Save role"}
          </button>
        </div>
      </form>
    </SlideOver>
  );
}
