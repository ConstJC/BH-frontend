import Link from "next/link";
import { PageHeader } from "@/components/common/PageHeader";

export default function AdminDashboardSettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        description="Platform settings and administration controls."
      />
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Link
          href="/dashboard/settings/roles"
          className="rounded-lg border border-slate-200 bg-white p-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          <span className="block">Team roles</span>
          <span className="mt-1 block text-xs font-normal text-slate-500">
            Roles for the RentHub team: which screens open and what each person
            can do.
          </span>
        </Link>
        <Link
          href="/dashboard/settings/menus"
          className="rounded-lg border border-slate-200 bg-white p-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
        >
          <span className="block">Admin menus</span>
          <span className="mt-1 block text-xs font-normal text-slate-500">
            The admin screens a team role can be given.
          </span>
        </Link>
      </div>
    </>
  );
}
