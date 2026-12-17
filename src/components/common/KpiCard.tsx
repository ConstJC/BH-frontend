"use client";

import Link from "next/link";
import { ArrowUpRight, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  default: "bg-primary-50 text-primary-700",
  success: "bg-success-100 text-success-700",
  warning: "bg-warning-100 text-warning-700",
  danger: "bg-danger-100 text-danger-700",
} as const;

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  tone = "default",
  href,
  className,
}: {
  label: string;
  value: React.ReactNode;
  /** One short line of context under the value. */
  hint?: string;
  icon?: LucideIcon;
  tone?: keyof typeof TONES;
  /** Makes the whole card a link to the page that explains the number. */
  href?: string;
  className?: string;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
          {label}
        </p>
        {Icon && (
          <span
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg",
              TONES[tone],
            )}
          >
            <Icon className="size-4" aria-hidden />
          </span>
        )}
      </div>
      <div className="mt-2 text-2xl font-extrabold tabular-nums text-slate-900">
        {value}
      </div>
      {hint && <p className="mt-1 truncate text-xs text-slate-500">{hint}</p>}
      {href && (
        <ArrowUpRight
          aria-hidden
          className="absolute bottom-3 right-3 size-4 text-slate-300 transition-colors group-hover:text-primary-600"
        />
      )}
    </>
  );

  const base =
    "relative block rounded-xl border border-slate-200 bg-white p-4 shadow-sm";

  return href ? (
    <Link
      href={href}
      className={cn(
        base,
        "group transition hover:border-primary-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-primary-600",
        className,
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={cn(base, className)}>{body}</div>
  );
}
