import { AuthSplitShell } from "@/features/auth/AuthSplitShell";
import { SignOutPanel } from "@/features/auth/SignOutPanel";

interface SignOutPageProps {
  searchParams: Promise<{ reason?: string }>;
}

export const metadata = { title: "Sign out" };

export default async function SignOutPage({ searchParams }: SignOutPageProps) {
  const { reason } = await searchParams;
  const expired = reason === "expired";

  return (
    <AuthSplitShell
      title={expired ? "Session ended" : "Sign out"}
      description={
        expired
          ? "Your session is no longer valid, so we need to sign you out before you can sign in again."
          : "Are you sure you want to sign out of BHouse?"
      }
    >
      <SignOutPanel expired={expired} />
    </AuthSplitShell>
  );
}
