"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { StatusBadge } from "@/components/common/StatusBadge";
import { DataTable } from "@/components/tables/DataTable";
import { useDebounce } from "@/hooks/useDebounce";
import type { AccessRole } from "@/lib/api/access-settings.api";
import {
  useAccessMenus,
  useAccessRoles,
  useAdminPermissionCatalog,
  useArchiveRole,
  useRestoreRole,
  useSaveRole,
} from "@/features/admin/hooks/useAccessSettings";
import {
  AccessToolbar,
  initialToolbarState,
  type AccessToolbarState,
} from "./AccessToolbar";
import { RoleFormSheet } from "./RoleFormSheet";

const rowBtn =
  "rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50";

export function RolesTable() {
  const [toolbar, setToolbar] =
    useState<AccessToolbarState>(initialToolbarState);
  const [formOpen, setFormOpen] = useState(false);
  const [selected, setSelected] = useState<AccessRole | null>(null);
  const [archiving, setArchiving] = useState<AccessRole | null>(null);

  const search = useDebounce(toolbar.search, 300);
  const query = useAccessRoles({
    search: search || undefined,
    scope: toolbar.scope || undefined,
    includeArchived: toolbar.includeArchived || undefined,
  });
  // Unfiltered active menus feed the form's access checklist.
  const menusQuery = useAccessMenus({});
  const permissionsQuery = useAdminPermissionCatalog();
  const save = useSaveRole();
  const archive = useArchiveRole();
  const restore = useRestoreRole();

  const columns = useMemo<ColumnDef<AccessRole, unknown>[]>(
    () => [
      {
        header: "Role",
        id: "name",
        cell: ({ row }) => (
          <div>
            <p className="flex items-center gap-2 font-semibold text-slate-900">
              {row.original.name}
              {row.original.isSystem && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-500">
                  System
                </span>
              )}
            </p>
            <p className="font-mono text-xs text-slate-500">
              {row.original.code}
            </p>
          </div>
        ),
      },
      {
        header: "Description",
        id: "description",
        cell: ({ row }) => (
          <span className="text-slate-600">
            {row.original.description ?? "—"}
          </span>
        ),
      },
      {
        header: "Scope",
        id: "scope",
        cell: ({ row }) => <StatusBadge status={row.original.scope} />,
      },
      {
        header: "Screens",
        id: "menus",
        cell: ({ row }) => (
          <span className="text-slate-700">
            {row.original.code === "SUPER_ADMIN"
              ? "All"
              : row.original.menuCodes.length}
          </span>
        ),
      },
      {
        header: "Actions",
        id: "permissions",
        cell: ({ row }) => (
          <span className="text-slate-700">
            {row.original.code === "SUPER_ADMIN"
              ? "All"
              : row.original.permissionCodes.length}
          </span>
        ),
      },
      {
        header: "People",
        id: "people",
        cell: ({ row }) => (
          <span className="text-slate-700">{row.original.memberCount}</span>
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
          const role = row.original;
          return (
            <div className="flex justify-center gap-2">
              {role.status === "ARCHIVED" ? (
                <button
                  type="button"
                  className={rowBtn}
                  disabled={restore.isPending}
                  onClick={() => restore.mutate(role.id)}
                >
                  Restore
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    className={rowBtn}
                    onClick={() => {
                      setSelected(role);
                      setFormOpen(true);
                    }}
                  >
                    Edit
                  </button>
                  {!role.isSystem && (
                    <button
                      type="button"
                      className={rowBtn}
                      onClick={() => setArchiving(role)}
                    >
                      Archive
                    </button>
                  )}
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
        placeholder="Search code or name..."
        addLabel="Add Role"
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
          title="Could not load roles"
          description="Check your connection and press Refresh."
        />
      ) : rows.length === 0 ? (
        <EmptyState
          title="No roles found"
          description="Add a role, or adjust the filters."
        />
      ) : (
        <DataTable columns={columns} data={rows} enableRowSelection={false} />
      )}

      <RoleFormSheet
        key={`${selected?.id ?? "new"}-${formOpen}`}
        open={formOpen}
        onClose={() => setFormOpen(false)}
        role={selected}
        menus={menusQuery.data ?? []}
        permissions={permissionsQuery.data ?? []}
        loading={save.isPending}
        onSubmit={(data, menuCodes, permissionCodes) =>
          save.mutateAsync({
            id: selected?.id,
            data,
            menuCodes,
            permissionCodes,
          })
        }
      />

      <ConfirmDialog
        open={!!archiving}
        onOpenChange={(o) => !o && setArchiving(null)}
        title="Archive role?"
        description={`${archiving?.name ?? "This role"} will no longer be active. You can restore it later. A role that people still hold cannot be archived.`}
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
