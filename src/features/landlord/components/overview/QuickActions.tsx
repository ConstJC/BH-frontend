import Link from "next/link";
import { Building2, FilePlus2, HandCoins, UserPlus } from "lucide-react";

export function QuickActions({ pgId }: { pgId: string }) {
  const actions = [
    { label: "New lease", href: `/${pgId}/leases/new`, icon: FilePlus2 },
    { label: "Record payment", href: `/${pgId}/payments/new`, icon: HandCoins },
    { label: "Add tenant", href: `/${pgId}/tenants/new`, icon: UserPlus },
    { label: "Add property", href: `/${pgId}/properties/new`, icon: Building2 },
  ];

  return (
    <nav aria-label="Quick actions" className="flex flex-wrap gap-2">
      {actions.map(({ label, href, icon: Icon }) => (
        <Link
          key={label}
          href={href}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-primary-300 hover:text-primary-700"
        >
          <Icon className="size-4" aria-hidden />
          {label}
        </Link>
      ))}
    </nav>
  );
}
