import { BrandLogo } from "@/components/common/BrandLogo";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { authOptions } from "@/lib/auth.config";
import type { UserType, PropertyGroupSummary } from "@/types/domain.types";

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
const baseUrl = apiUrl.replace(/\/$/, "");

/**
 * "No organization" and "we could not ask" are different answers.
 *
 * Collapsing them told a landlord with an expired token that their account had
 * no property group — and since the login page bounced an authenticated
 * session straight back here, there was no way out of that screen.
 */
type PropertyGroupLookup =
  | { status: "ok"; pgId: string }
  | { status: "unauthenticated" }
  | { status: "none" };

async function getDefaultPropertyGroupId(
  accessToken: string | undefined,
): Promise<PropertyGroupLookup> {
  if (!accessToken || !baseUrl) return { status: "unauthenticated" };
  try {
    const res = await fetch(`${baseUrl}/property-groups`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) {
      return { status: "unauthenticated" };
    }
    if (!res.ok) return { status: "none" };
    const json = await res.json();
    const groups = (json.data ?? json) as PropertyGroupSummary[];
    if (!Array.isArray(groups) || groups.length === 0) {
      return { status: "none" };
    }
    return { status: "ok", pgId: groups[0].id };
  } catch {
    // A network failure is not evidence that the account has no organization.
    return { status: "unauthenticated" };
  }
}

export default async function Home() {
  const session = await getServerSession(authOptions);
  const user = session?.user as
    | { userType?: UserType; role?: string }
    | undefined;

  // Unauthenticated: simple placeholder landing until full design (Phase B)
  if (!session?.user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="mx-4 max-w-md rounded-lg bg-white p-8 shadow">
          <h1 className="sr-only">BHouse</h1>
          <BrandLogo variant="full" className="mx-auto h-28" priority />
          <p className="mt-4 text-center text-slate-600">
            Sign in to manage your properties, tenants, and payments.
          </p>
          <div className="mt-6 flex gap-3">
            <Link
              href="/login"
              className="flex-1 rounded-md bg-primary-700 px-4 py-2 text-center text-sm font-medium text-white hover:bg-primary-600"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="flex-1 rounded-md border border-slate-300 px-4 py-2 text-center text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Register
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const userType = user?.userType;
  const role = user?.role;
  const accessToken = (session as { accessToken?: string }).accessToken;

  if (role === "ADMIN" && userType === "SYSTEM_ADMIN") {
    redirect("/dashboard");
  }

  if (userType === "TENANT") {
    redirect("/portal");
  }

  if (role === "USER" && userType === "LANDLORD") {
    const lookup = await getDefaultPropertyGroupId(accessToken);
    if (lookup.status === "ok") {
      redirect(`/${lookup.pgId}/overview`);
    }

    if (lookup.status === "unauthenticated") {
      // Sign out on the way, or the login page has a live session cookie to
      // bounce off and the user is back here in a loop.
      redirect("/api/auth/signout?callbackUrl=/login");
    }

    // Genuinely no property group.
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-100">
        <div className="mx-4 max-w-md rounded-lg bg-white p-8 text-center shadow">
          <h1 className="text-lg font-semibold text-slate-900">
            No organization found
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            We couldn&apos;t find a Property Group for your account. Please
            contact support.
          </p>
        </div>
      </div>
    );
  }

  // Fallback: unknown combination → send to login
  redirect("/login");
}
