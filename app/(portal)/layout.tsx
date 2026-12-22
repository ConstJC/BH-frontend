import { BrandLogo } from "@/components/common/BrandLogo";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth.config";
import { SignOutButton } from "@/features/portal/SignOutButton";

/**
 * The tenant portal shell.
 *
 * v4 reverses v2.1's "tenant is mobile-only" decision, which left tenants
 * locked out of the product entirely — login pointed them at a route that was
 * never built. Mobile-first on purpose: this has to be usable on a phone
 * browser today, and a React Native shell can reuse the same API later.
 */
export default async function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getServerSession(authOptions);
  const userType = (session?.user as { userType?: string })?.userType;

  if (!session?.user) {
    redirect("/login");
  }
  // A landlord or admin landing here is sent to their own surface rather than
  // shown an empty portal.
  if (userType !== "TENANT") {
    redirect(userType === "SYSTEM_ADMIN" ? "/dashboard" : "/");
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <Link
            href="/portal"
            className="inline-flex items-center gap-2 text-base font-semibold text-slate-900"
          >
            <BrandLogo className="h-8" priority />
            BHouse
          </Link>
          <SignOutButton />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-6 pb-16">{children}</main>
    </div>
  );
}
