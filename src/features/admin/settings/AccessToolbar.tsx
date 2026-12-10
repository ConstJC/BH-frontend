"use client";

import { RefreshCw } from "lucide-react";
import type { AccessScope } from "@/lib/api/access-settings.api";
import { SCOPE_OPTIONS } from "./FormField";

export interface AccessToolbarState {
  search: string;
  scope: AccessScope | "";
  includeArchived: boolean;
}

export const initialToolbarState: AccessToolbarState = {
  search: "",
  scope: "",
  includeArchived: false,
};

export function AccessToolbar({
  value,
  onChange,
  placeholder,
  addLabel,
  onAdd,
  onRefresh,
  refreshing,
}: {
  value: AccessToolbarState;
  onChange: (next: AccessToolbarState) => void;
  placeholder: string;
  addLabel: string;
  onAdd: () => void;
  onRefresh: () => void;
  refreshing: boolean;
}) {
  const btn =
    "h-10 rounded-md border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50";
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-1 flex-col gap-2 sm:flex-row">
        <input
          value={value.search}
          onChange={(e) => onChange({ ...value, search: e.target.value })}
          placeholder={placeholder}
          aria-label="Search"
          className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-primary-500 focus:outline-none focus:ring-1 focus:ring-primary-500 sm:max-w-sm"
        />
        <select
          value={value.scope}
          onChange={(e) =>
            onChange({ ...value, scope: e.target.value as AccessScope | "" })
          }
          aria-label="Filter by scope"
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900"
        >
          <option value="">All scopes</option>
          {SCOPE_OPTIONS.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={value.includeArchived}
            onChange={(e) =>
              onChange({ ...value, includeArchived: e.target.checked })
            }
            className="h-4 w-4 rounded border-slate-300 text-primary-700"
          />
          Show archived
        </label>
        <button
          type="button"
          onClick={onRefresh}
          disabled={refreshing}
          className={btn}
        >
          <span className="inline-flex items-center">
            <RefreshCw
              className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
            />
            Refresh
          </span>
        </button>
        <button
          type="button"
          onClick={onAdd}
          className="h-10 rounded-md bg-primary-700 px-4 text-sm font-semibold text-white hover:bg-primary-600"
        >
          {addLabel}
        </button>
      </div>
    </div>
  );
}
