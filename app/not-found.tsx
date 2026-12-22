import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Home } from "lucide-react";
import { BrandLogo } from "@/components/common/BrandLogo";

export const metadata: Metadata = {
  title: "Page not found | BHouse",
};

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-slate-50 px-6 py-12">
      {/* Soft brand glow and dot grid, matching the sign-in side panel. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 [background-image:radial-gradient(circle_at_1px_1px,rgba(20,96,89,0.12)_1px,transparent_0)] [background-size:32px_32px]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary-100/70 blur-3xl"
      />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center text-center">
        <Link href="/" aria-label="BHouse home">
          <BrandLogo className="h-12" priority />
        </Link>

        <p
          aria-hidden
          className="mt-10 select-none bg-gradient-to-b from-primary-600 to-primary-900 bg-clip-text text-8xl font-extrabold leading-none tracking-tight text-transparent sm:text-9xl"
        >
          404
        </p>

        <h1 className="mt-6 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          We can&apos;t find that page
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-600 sm:text-base">
          The link may be broken, or the page may have been moved or removed.
          Let&apos;s get you back on track.
        </p>

        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
          >
            <Home className="h-4 w-4" />
            Go to my dashboard
          </Link>
          <Link
            href="/login"
            className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
          >
            Sign in
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <p className="relative z-10 mt-12 text-xs text-slate-400">
        © 2026 BHouse. All rights reserved.
      </p>
    </main>
  );
}
