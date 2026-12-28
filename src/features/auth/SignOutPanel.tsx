"use client";

import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { ArrowLeft, Loader2 } from "lucide-react";

interface SignOutPanelProps {
  /** Where "Stay signed in" goes. */
  stayHref?: string;
  /** The session is already dead: say so instead of asking a question. */
  expired?: boolean;
}

/**
 * The confirmation shown before a session ends. It replaces NextAuth's
 * unstyled default page (`pages.signOut`), so anything that lands on
 * /api/auth/signout, including the home page redirect, gets this instead.
 */
export function SignOutPanel({ stayHref = "/", expired }: SignOutPanelProps) {
  const [pending, setPending] = useState(false);

  function handleSignOut() {
    setPending(true);
    // signOut() POSTs, so NextAuth does not ask for a second confirmation.
    void signOut({ callbackUrl: "/login" });
  }

  return (
    <div>
      <div className="flex flex-col gap-3 sm:flex-row-reverse">
        <button
          type="button"
          onClick={handleSignOut}
          disabled={pending}
          className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-primary-700 px-5 text-sm font-semibold text-white transition-colors hover:bg-primary-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary-500/25 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing out…
            </>
          ) : expired ? (
            "Continue to sign in"
          ) : (
            "Sign out"
          )}
        </button>

        {!expired && (
          <Link
            href={stayHref}
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300 focus-visible:ring-offset-2"
          >
            <ArrowLeft className="h-4 w-4" />
            Stay signed in
          </Link>
        )}
      </div>
    </div>
  );
}
