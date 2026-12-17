import Link from "next/link";
import { cn } from "@/lib/utils";

/** Shared card chrome: title, one-line description, optional "view all" link. */
export function Panel({
  title,
  description,
  href,
  linkLabel = "View all",
  className,
  children,
}: {
  title: string;
  description?: string;
  href?: string;
  linkLabel?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-slate-200 bg-white p-5 shadow-sm",
        className,
      )}
    >
      <header className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          {description && (
            <p className="mt-0.5 text-sm text-slate-500">{description}</p>
          )}
        </div>
        {href && (
          <Link
            href={href}
            className="shrink-0 text-sm font-medium text-primary-700 hover:underline"
          >
            {linkLabel}
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}
