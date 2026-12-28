"use client";
import { useAssignableRoles } from "@/features/admin/hooks/useAdminAccess";

/**
 * Checklist of team roles for a RentHub team member. A person can hold several;
 * what they may do is everything their roles allow, combined.
 */
export function TeamRolePicker({
  value,
  onChange,
  error,
}: {
  value: string[];
  onChange: (ids: string[]) => void;
  error?: string;
}) {
  const { data: roles, isLoading, isError } = useAssignableRoles(true);
  const chosen = (roles ?? []).filter((r) => value.includes(r.id));

  const toggle = (id: string) =>
    onChange(
      value.includes(id) ? value.filter((v) => v !== id) : [...value, id],
    );

  const summary = () => {
    if (!chosen.length) return "Pick at least one role.";
    if (chosen.some((r) => r.isSuper)) {
      return "Super Admin: full access to every screen and action.";
    }
    const menus = new Set(chosen.flatMap((r) => r.menuCodes));
    const actions = new Set(chosen.flatMap((r) => r.permissionCodes));
    return `Together these give access to ${menus.size} screen${menus.size === 1 ? "" : "s"} and ${actions.size} action${actions.size === 1 ? "" : "s"}.`;
  };

  return (
    <fieldset className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
      <legend className="px-1 text-sm font-medium text-slate-700">
        Team roles{" "}
        <span className="font-normal text-slate-500">(pick one or more)</span>
      </legend>
      {isLoading ? (
        <p className="text-sm text-slate-500">Loading roles…</p>
      ) : isError || !roles ? (
        <p className="text-sm text-danger-600">Could not load team roles.</p>
      ) : roles.length === 0 ? (
        <p className="text-sm text-slate-500">
          No team roles exist yet. Add one under Settings → Team roles.
        </p>
      ) : (
        roles.map((role) => (
          <label
            key={role.id}
            className={`flex items-start gap-3 rounded-md border bg-white p-2.5 text-sm ${
              role.assignable
                ? "cursor-pointer border-slate-200"
                : "cursor-not-allowed border-slate-100 opacity-60"
            }`}
          >
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-700"
              disabled={!role.assignable}
              checked={value.includes(role.id)}
              onChange={() => toggle(role.id)}
            />
            <span>
              <span className="block font-medium text-slate-900">
                {role.name}
              </span>
              <span className="block text-xs text-slate-600">
                {role.description ?? "No description."}
                {!role.assignable &&
                  " You cannot give this role because it allows more than yours does."}
              </span>
            </span>
          </label>
        ))
      )}
      <p className="text-xs font-medium text-slate-700">{summary()}</p>
      {error && <p className="text-xs text-danger-600">{error}</p>}
    </fieldset>
  );
}
