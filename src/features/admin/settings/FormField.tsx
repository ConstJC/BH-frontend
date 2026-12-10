export const inputClass =
  "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

export function Field({
  id,
  label,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-medium text-slate-700" htmlFor={id}>
        {label}
      </label>
      {children}
      {hint && !error && <p className="text-xs text-slate-500">{hint}</p>}
      {error && <p className="text-xs text-danger-600">{error}</p>}
    </div>
  );
}

export const SCOPE_OPTIONS = [
  { value: "SYSTEM_ADMIN", label: "System Admin" },
  { value: "LANDLORD", label: "Landlord" },
  { value: "BOTH", label: "Both" },
] as const;

/** Mirrors the backend rule: scopes match, or either side is BOTH. */
export const scopesCompatible = (a: string, b: string) =>
  a === b || a === "BOTH" || b === "BOTH";
