"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable } from "@/components/tables/DataTable";
import { useDebounce } from "@/hooks/useDebounce";
import type { AccessMenu } from "@/lib/api/access-settings.api";
import {
  useAccessMenus,
  useArchiveMenu,
  useRestoreMenu,
  useSaveMenu,
} from "@/features/admin/hooks/useAccessSettings";
import {
  AccessToolbar,
  initialToolbarState,
  type AccessToolbarState,
} from "./AccessToolbar";
import { MenuFormSheet } from "./MenuFormSheet";

const rowBtn =
  "rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50";

export function MenusTable() {
  const [toolbar, setToolbar] =
    useState<AccessToolbarState>(initialToolbarState);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<AccessMenu | null>(null);
  const [archiving, setArchiving] = useState<AccessMenu | null>(null);

  const search = useDebounce(toolbar.search, 300);
  const query = useAccessMenus({
    search: search || undefined,
    scope: toolbar.scope || undefined,
    includeArchived: toolbar.includeArchived || undefined,
  });
  const save = useSaveMenu();
  const archive = useArchiveMenu();
  const restore = useRestoreMenu();

  const columns = useMemo<ColumnDef<AccessMenu, unknown>[]>(
    () => [
      {
        header: "Menu",
        id: "label",
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-slate-900">{row.original.label}</p>
            <p className="font-mono text-xs text-slate-500">
              {row.original.code}
            </p>
          </div>
        ),
      },
      {
        header: "Route",
        id: "routePattern",
        cell: ({ row }) => (
          <span className="font-mono text-xs text-slate-700">
            {row.original.routePattern}
          </span>
        ),
      },
      {
        header: "Scope",
        id: "scope",
        cell: ({ row }) => <StatusBadge status={row.original.scope} />,
      },
      {
        header: "Order",
        id: "sortOrder",
        cell: ({ row }) => (
          <span className="text-slate-700">{row.original.sortOrder}</span>
        ),
      },
      {
        header: "Visible",
        id: "isVisible",
        cell: ({ row }) => (
          <span className="text-slate-700">
            {row.original.isVisible ? "Yes" : "No"}
          </span>
        ),
      },
      {
        header: "Status",
        id: "status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        header: "Actions",
        id: "actions",
        enableSorting: false,
        cell: ({ row }) => {
          const menu = row.original;
          return (
            <div className="flex justify-center gap-2">
              {menu.status === "ARCHIVED" ? (
                <button
                  type="button"
                  className={rowBtn}
                  disabled={restore.isPending}
                  onClick={() => restore.mutate(menu.id)}
                >
                  Restore
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={rowBtn}
                    onClick={() => {
                      setSelected(menu);
                      setFormOpen(true);
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className={rowBtn}
                    onClick={() => setArchiving(menu)}
                  >
                    Archive
                  </button>
                </>
              )}
            </div>
          );
        },
      },
    ],
    [restore],
  );

  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <AccessToolbar
        value={toolbar}
        onChange={setToolbar}
        placeholder="Search code, label or route..."
        addLabel="Add Menu"
        onAdd={() => {
          setSelected(null);
          setFormOpen(true);
        }}
        onRefresh={() => void query.refetch()}
        refreshing={query.isFetching}
      />

      {query.isLoading ? (
        <TableSkeleton rows={6} />
      ) : query.isError ? (
        <EmptyState
          title="Could not load menus"
          description="Check your connection and press Refresh."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No menus found"
          description="Add a menu, or adjust the filters."
        />
      ) : (
        <DataTable columns={columns} data={rows} enableRowSelection={false} />
      )}

      <MenuFormSheet
        key={`${selected?.id ?? "new"}-${formOpen}`}
        open={formOpen}
        onClose={() => setFormOpen(false)}
        menu={selected}
        loading={save.isPending}
        onSubmit={(data) => save.mutateAsync({ id: selected?.id, data })}
      />

      <ConfirmDialog
        open={!!archiving}
        onOpenChange={(o) => !o && setArchiving(null)}
        title="Archive menu?"
        description={`${archiving?.label ?? "This menu"} will stop being offered to roles. Existing role links are kept and return if you restore it.`}
        confirmLabel="Archive"
        variant="destructive"
        loading={archive.isPending}
        onConfirm={async () => {
          if (archiving)
            await archive.mutateAsync(archiving.id).catch(() => {});
        }}
      />
    </div>
  );
}
