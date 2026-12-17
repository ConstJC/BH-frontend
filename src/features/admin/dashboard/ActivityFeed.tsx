"use client";

import Link from "next/link";
import { StatusBadge } from "@/components/common/StatusBadge";
import { formatDate } from "@/lib/utils";
import type { AuditLogEntry } from "@/types/domain.types";

function actionKey(action: string) {
  return `AUDIT_${action}`.toUpperCase();
}

export function ActivityFeed({ entries }: { entries: AuditLogEntry[] }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Platform activity
          </h3>
          <p className="mt-0.5 text-sm text-slate-500">
            Latest 8 audit log entries.
          </p>
        </div>
        <Link
          href="/dashboard/audit"
          className="shrink-0 text-sm font-medium text-primary-700 hover:underline"
        >
          View audit log
        </Link>
      </div>
      <ul className="divide-y divide-slate-200">
        {entries.map((e) => (
          <li key={e.id} className="px-5 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={actionKey(e.action)} />
                  <span className="truncate text-sm font-semibold text-slate-900">
                    {e.tableName.replaceAll("_", " ")}
                  </span>
                </div>
                <p className="mt-1 truncate text-xs text-slate-500">
                  {e.performedBy ? e.performedBy.email : "System"} · record{" "}
                  {e.recordId}
                </p>
              </div>
              <span className="shrink-0 text-xs text-slate-500">
                {formatDate(e.createdAt)}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
