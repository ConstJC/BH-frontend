"use client";
import { ShieldAlert } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { EmptyState } from "@/components/common/EmptyState";
import { useAdminAccess } from "@/features/admin/hooks/useAdminAccess";
import { ADMIN_MENU_ROUTES, menuForPath } from "./menu-routes";

/**
 * Wraps every admin page. The API refuses anything a role does not allow; this
 * only stops a person landing on a screen they cannot use (typed URL, old
 * bookmark) and shows a plain "no access" page instead of a stream of errors.
 */
export function AdminAccessGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data, isLoading, isError } = useAdminAccess();

  if (isLoading) {
    return <div className="h-40 animate-pulse rounded-lg bg-slate-100" />;
  }
  if (isError || !data) {
    return (
      <EmptyState
        title="Could not check your access"
        description="Refresh the page. If this keeps happening, sign out and back in."
      />
    );
  }
  if (!data.roles.length) {
    return (
      <NoAccess
        title="Your account has no team role yet"
        description="Ask a Super Admin to give you a team role, then refresh this page."
      />
    );
  }

  const needed = menuForPath(pathname);
  if (needed && !data.menus.includes(needed)) {
    const firstAllowed = ADMIN_MENU_ROUTES.find((r) =>
      data.menus.includes(r.code),
    );
    return (
      <NoAccess
        title="You do not have access to this page"
        description="Your team role does not include it. Ask a Super Admin if you need it."
        href={firstAllowed?.href}
      />
    );
  }
  return <>{children}</>;
}

function NoAccess({
  title,
  description,
  href,
}: {
  title: string;
  description: string;
  href?: string;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-16 text-center">
      <ShieldAlert className="h-10 w-10 text-slate-400" aria-hidden />
      <h1 className="text-lg font-semibold text-slate-900">{title}</h1>
      <p className="text-sm text-slate-600">{description}</p>
      {href && (
        <Link
          href={href}
          className="rounded-md bg-primary-700 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-600"
        >
          Go to a page you can use
        </Link>
      )}
    </div>
  );
}
