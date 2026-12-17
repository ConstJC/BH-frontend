"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { useMemo } from "react";
import { formatDate } from "@/lib/utils";
import { DataTable } from "@/components/tables/DataTable";
import Link from "next/link";
import type { AdminUser } from "@/types/domain.types";

export function RecentSignupsTable({ users }: { users: AdminUser[] }) {
  const columns = useMemo<ColumnDef<AdminUser, unknown>[]>(
    () => [
      {
        header: "Name",
        id: "name",
        accessorFn: (u) => `${u.firstName} ${u.lastName}`,
        cell: ({ row }) => (
          <span className="font-semibold text-slate-900">
            {row.original.firstName} {row.original.lastName}
          </span>
        ),
      },
      {
        header: "Email",
        accessorKey: "email",
        cell: ({ row }) => (
          <span className="text-slate-700">{row.original.email}</span>
        ),
      },
      {
        header: "Joined",
        accessorKey: "createdAt",
        cell: ({ row }) => (
          <span className="text-slate-600">
            {formatDate(row.original.createdAt)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">Recent signups</h3>
          <p className="mt-0.5 text-sm text-slate-500">
            Latest 5 landlord registrations.
          </p>
        </div>
        <Link
          href="/dashboard/landlords"
          className="shrink-0 text-sm font-medium text-primary-700 hover:underline"
        >
          View all
        </Link>
      </div>
      <DataTable
        columns={columns}
        data={users}
        className="rounded-none border-0"
        enableRowSelection={false}
      />
    </div>
  );
}
