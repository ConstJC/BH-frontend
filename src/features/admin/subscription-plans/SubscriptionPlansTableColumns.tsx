"use client";

import type { ColumnDef } from "@tanstack/react-table";
import { StatusBadge } from "@/components/common/StatusBadge";
import {
  formatCurrency,
  formatDate,
  formatLimit,
  intervalUnit,
} from "@/lib/utils";
import type { AdminSubscriptionPlan } from "@/types/domain.types";

export function getSubscriptionPlansColumns({
  onEdit,
  canEdit,
  onToggleStatus,
}: {
  onEdit: (plan: AdminSubscriptionPlan) => void;
  /** Holds the edit-plans permission. */
  canEdit: boolean;
  onToggleStatus: (plan: AdminSubscriptionPlan) => void;
}): ColumnDef<AdminSubscriptionPlan>[] {
  return [
    {
      header: "Plan Name",
      id: "name",
      accessorKey: "name",
      cell: ({ row }) => (
        <span className="font-semibold text-slate-900">
          {row.original.name}
        </span>
      ),
    },
    {
      header: "Price",
      id: "priceAmount",
      accessorKey: "priceAmount",
      cell: ({ row }) => (
        <span className="text-slate-700">
          {formatCurrency(row.original.priceAmount, "PHP")}
          <span className="text-xs text-slate-500">
            {" "}
            / {intervalUnit(row.original.billingInterval)}
          </span>
        </span>
      ),
    },
    {
      header: "Max Spaces",
      id: "maxUnits",
      accessorKey: "maxUnits",
      cell: ({ row }) => (
        <span className="text-slate-700">
          {formatLimit(row.original.maxUnits)}
        </span>
      ),
    },
    {
      header: "Max Spaces / Property",
      id: "maxUnitsPerProperty",
      accessorKey: "maxUnitsPerProperty",
      cell: ({ row }) => (
        <span className="text-slate-700">
          {formatLimit(row.original.maxUnitsPerProperty)}
        </span>
      ),
    },
    {
      header: "Max Properties",
      id: "maxProperties",
      accessorKey: "maxProperties",
      cell: ({ row }) => (
        <span className="text-slate-700">
          {formatLimit(row.original.maxProperties)}
        </span>
      ),
    },
    {
      header: "Max Tenants",
      id: "maxTenants",
      accessorKey: "maxTenants",
      cell: ({ row }) => (
        <span className="text-slate-700">
          {formatLimit(row.original.maxTenants)}
        </span>
      ),
    },
    {
      header: "Listing",
      id: "isPublic",
      accessorKey: "isPublic",
      enableSorting: false,
      cell: ({ row }) => (
        <span
          className={
            row.original.isPublic ? "text-slate-700" : "text-slate-500 italic"
          }
          title={
            row.original.isPublic
              ? "Shown on the pricing page"
              : "Hidden: only an admin can assign this plan"
          }
        >
          {row.original.isPublic ? "Public" : "Hidden"}
        </span>
      ),
    },
    {
      header: "Status",
      id: "status",
      accessorKey: "status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      header: "Created",
      id: "createdAt",
      accessorKey: "createdAt",
      cell: ({ row }) => (
        <span className="text-slate-600">
          {formatDate(row.original.createdAt)}
        </span>
      ),
    },
    {
      header: "Actions",
      id: "actions",
      enableSorting: false,
      cell: ({ row }) =>
        canEdit ? (
          <div className="flex justify-center gap-2">
            <button
              type="button"
              onClick={() => onEdit(row.original)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Edit
            </button>
            <button
              type="button"
              onClick={() => onToggleStatus(row.original)}
              className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {row.original.status === "ACTIVE" ? "Deactivate" : "Activate"}
            </button>
          </div>
        ) : null,
    },
  ];
}
