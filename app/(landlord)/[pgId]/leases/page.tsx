"use client";

import { useCallback, useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { usePropertyGroup } from "@/hooks/usePropertyGroup";
import { useLeases } from "@/features/landlord/hooks/useLeases";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Plus,
  FileText,
  Search,
  ArrowUpDown,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  UserPlus,
  MoreHorizontal,
  CalendarClock,
  HandCoins,
  Wallet,
  FileCheck2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadge";
import { KpiCard } from "@/components/common/KpiCard";
import { useInvoices } from "@/features/landlord/hooks/usePayments";
import {
  dayCountLabel,
  daysUntil,
  initialsOf,
} from "@/features/landlord/leases/leaseInsights";
import { cn, formatPeso, toDateOrNull, toFiniteNumber } from "@/lib/utils";
import { Input } from "@/components/ui/input";
import type { Lease } from "@/types/domain.types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DataTablePagination } from "@/components/tables/DataTablePagination";

type LeaseFilter =
  | "ALL"
  | "ACTIVE"
  | "ENDING"
  | "OVERDUE"
  | "UPCOMING"
  | "DRAFT"
  | "ENDED";

const ENDED_STATUSES = ["EXPIRED", "TERMINATED", "CLOSED", "CANCELLED"];
const ENDING_SOON_DAYS = 30;

const LEASE_FILTERS: Array<{ id: LeaseFilter; label: string }> = [
  { id: "ALL", label: "All" },
  { id: "ACTIVE", label: "Active" },
  { id: "OVERDUE", label: "Overdue" },
  { id: "ENDING", label: "Ending soon" },
  { id: "UPCOMING", label: "Moving in" },
  { id: "DRAFT", label: "Draft" },
  { id: "ENDED", label: "Ended" },
];
const LEASE_ROWS_PER_PAGE = 10;
type LeaseSortColumn =
  | "tenant"
  | "property"
  | "type"
  | "moveInDate"
  | "nextDueDate"
  | "rentAmount"
  | "status";

export default function LeasesPage() {
  const { pgId } = usePropertyGroup();
  const { data: leases, isLoading, isFetching, refetch } = useLeases(pgId);
  const router = useRouter();
  // Past-due money per lease, so a landlord sees who to chase without opening
  // every lease. A failed lookup just hides the badges.
  const { data: overdueInvoices } = useInvoices(pgId, {
    overdueOnly: true,
    limit: 100,
  });
  const overdueByLease = useMemo(() => {
    const map = new Map<string, number>();
    for (const invoice of overdueInvoices?.data ?? []) {
      const owed = toFiniteNumber(
        invoice.balance ?? Number(invoice.total) - Number(invoice.amountPaid),
      );
      map.set(invoice.leaseId, (map.get(invoice.leaseId) ?? 0) + owed);
    }
    return map;
  }, [overdueInvoices]);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<LeaseFilter>("ALL");
  const [sortColumn, setSortColumn] = useState<LeaseSortColumn>("moveInDate");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);

  const formatDateSafe = (value: unknown, pattern: string) => {
    const d = toDateOrNull(value);
    return d ? format(d, pattern) : "—";
  };

  const getNextDueDate = useCallback((lease: Lease) => {
    if (!lease || lease.status !== "ACTIVE") return null;

    const moveInDate = toDateOrNull(lease.moveInDate);
    if (!moveInDate) return null;

    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const moveIn = new Date(
      moveInDate.getFullYear(),
      moveInDate.getMonth(),
      moveInDate.getDate(),
    );
    const baseline = moveIn > today ? moveIn : today;
    const fallbackBillingDay = moveIn.getDate();
    const normalizedBillingDay = Number.isFinite(lease.billingDay)
      ? Math.min(Math.max(lease.billingDay, 1), 31)
      : fallbackBillingDay;

    const resolveDueDate = (year: number, month: number) => {
      const lastDayOfMonth = new Date(year, month + 1, 0).getDate();
      return new Date(
        year,
        month,
        Math.min(normalizedBillingDay, lastDayOfMonth),
      );
    };

    let nextDueDate = resolveDueDate(
      baseline.getFullYear(),
      baseline.getMonth(),
    );
    if (nextDueDate < baseline) {
      nextDueDate = resolveDueDate(
        baseline.getFullYear(),
        baseline.getMonth() + 1,
      );
    }

    return nextDueDate;
  }, []);

  const matchesFilter = useCallback(
    (lease: Lease, filter: LeaseFilter) => {
      switch (filter) {
        case "ACTIVE":
          return lease.status === "ACTIVE";
        case "ENDING": {
          const days = daysUntil(lease.endDate);
          return (
            lease.status === "ACTIVE" &&
            days !== null &&
            days <= ENDING_SOON_DAYS
          );
        }
        case "OVERDUE":
          return (overdueByLease.get(lease.id) ?? 0) > 0;
        case "UPCOMING":
          return lease.status === "PENDING_MOVE_IN";
        case "DRAFT":
          return lease.status === "DRAFT";
        case "ENDED":
          return ENDED_STATUSES.includes(lease.status);
        default:
          return true;
      }
    },
    [overdueByLease],
  );

  const filterCounts = useMemo(() => {
    const counts = {} as Record<LeaseFilter, number>;
    for (const { id } of LEASE_FILTERS) {
      counts[id] = (leases ?? []).filter((lease) =>
        matchesFilter(lease, id),
      ).length;
    }
    return counts;
  }, [leases, matchesFilter]);

  const summary = useMemo(() => {
    const active = (leases ?? []).filter((lease) => lease.status === "ACTIVE");
    return {
      active: active.length,
      monthlyRent: active.reduce(
        (sum, lease) => sum + toFiniteNumber(lease.rentAmount),
        0,
      ),
      ending: filterCounts.ENDING,
      overdue: Array.from(overdueByLease.values()).reduce((a, b) => a + b, 0),
      overdueLeases: filterCounts.OVERDUE,
    };
  }, [leases, filterCounts, overdueByLease]);

  const filteredLeases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return (leases ?? []).filter((lease) => {
      const matchesStatus = matchesFilter(lease, statusFilter);
      const searchable =
        `${lease.tenant.firstName} ${lease.tenant.lastName} ${lease.unit.property.propertyName} ${lease.unit.unitName} ${lease.leaseType} ${lease.status} ${lease.rentAmount}`.toLowerCase();
      const matchesSearch = q.length === 0 || searchable.includes(q);
      return matchesStatus && matchesSearch;
    });
  }, [leases, searchQuery, statusFilter, matchesFilter]);

  const sortedLeases = useMemo(() => {
    const rows = [...filteredLeases];
    const dir = sortDirection === "asc" ? 1 : -1;
    rows.sort((a, b) => {
      const getVal = (
        lease: (typeof filteredLeases)[number],
      ): string | number => {
        if (sortColumn === "tenant")
          return `${lease.tenant.firstName} ${lease.tenant.lastName}`.toLowerCase();
        if (sortColumn === "property")
          return `${lease.unit.property.propertyName} ${lease.unit.unitName}`.toLowerCase();
        if (sortColumn === "type") return lease.leaseType.toLowerCase();
        if (sortColumn === "nextDueDate")
          return getNextDueDate(lease)?.getTime() ?? 0;
        if (sortColumn === "rentAmount")
          return toFiniteNumber(lease.rentAmount);
        if (sortColumn === "status") return lease.status.toLowerCase();
        return toDateOrNull(lease.moveInDate)?.getTime() ?? 0;
      };
      const aVal = getVal(a);
      const bVal = getVal(b);
      if (typeof aVal === "number" && typeof bVal === "number")
        return (aVal - bVal) * dir;
      return String(aVal).localeCompare(String(bVal)) * dir;
    });
    return rows;
  }, [filteredLeases, sortColumn, sortDirection, getNextDueDate]);

  const totalLeases = sortedLeases.length;
  const totalLeasePages = Math.max(
    1,
    Math.ceil(totalLeases / LEASE_ROWS_PER_PAGE),
  );
  const currentPage = Math.min(page, totalLeasePages);

  const paginatedLeases = useMemo(() => {
    const start = (currentPage - 1) * LEASE_ROWS_PER_PAGE;
    return sortedLeases.slice(start, start + LEASE_ROWS_PER_PAGE);
  }, [sortedLeases, currentPage]);

  const toggleSort = (column: LeaseSortColumn) => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
      return;
    }
    setSortColumn(column);
    setSortDirection(column === "moveInDate" ? "desc" : "asc");
  };

  const renderSortIcon = (column: LeaseSortColumn) => {
    if (sortColumn !== column)
      return <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />;
    return sortDirection === "asc" ? (
      <ChevronUp className="h-3.5 w-3.5 text-slate-700" />
    ) : (
      <ChevronDown className="h-3.5 w-3.5 text-slate-700" />
    );
  };

  if (isLoading) {
    return (
      <>
        <PageHeader
          title="Tenant Leases"
          description="Manage tenant leases and assignments"
        />
        <div className="mt-6 bg-white rounded-lg border border-slate-200 p-6">
          <TableSkeleton rows={5} />
        </div>
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Tenant Leases"
        description="Manage tenant leases and assignments"
        action={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                void refetch();
              }}
              disabled={isFetching}
            >
              <RefreshCw
                className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push(`/${pgId}/tenants/new`)}
            >
              <UserPlus className="w-4 h-4 mr-2" />
              Add Tenant
            </Button>
            <Button onClick={() => router.push(`/${pgId}/leases/new`)}>
              <Plus className="w-4 h-4 mr-2" />
              Create Lease
            </Button>
          </div>
        }
      />

      {leases && leases.length === 0 ? (
        <EmptyState
          icon={<FileText className="w-12 h-12" />}
          title="No tenant leases yet"
          description="Start by adding a tenant or creating your first lease agreement."
          action={
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                onClick={() => router.push(`/${pgId}/tenants/new`)}
              >
                <UserPlus className="w-4 h-4 mr-2" />
                Add Tenant
              </Button>
              <Button onClick={() => router.push(`/${pgId}/leases/new`)}>
                <Plus className="w-4 h-4 mr-2" />
                Create Lease
              </Button>
            </div>
          }
          className="mt-6"
        />
      ) : (
        <div className="mt-6 space-y-4">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label="Active leases"
              icon={FileCheck2}
              value={summary.active}
              hint={`${filterCounts.UPCOMING} moving in · ${filterCounts.DRAFT} draft`}
            />
            <KpiCard
              label="Rent under lease"
              icon={Wallet}
              value={formatPeso(summary.monthlyRent)}
              hint="A month, active leases"
              tone="success"
            />
            <KpiCard
              label="Ending soon"
              icon={CalendarClock}
              value={summary.ending}
              hint={`Within ${ENDING_SOON_DAYS} days`}
              tone={summary.ending > 0 ? "warning" : "default"}
            />
            <KpiCard
              label="Overdue"
              icon={HandCoins}
              value={formatPeso(summary.overdue)}
              hint={
                summary.overdueLeases > 0
                  ? `${summary.overdueLeases} lease${summary.overdueLeases === 1 ? "" : "s"} to chase`
                  : "Nobody is behind"
              }
              tone={summary.overdue > 0 ? "danger" : "success"}
            />
          </div>

          <div
            className="flex flex-wrap gap-2"
            role="group"
            aria-label="Filter leases"
          >
            {LEASE_FILTERS.filter(
              ({ id }) =>
                id === "ALL" || id === statusFilter || filterCounts[id] > 0,
            ).map(({ id, label }) => (
              <button
                key={id}
                type="button"
                aria-pressed={statusFilter === id}
                onClick={() => {
                  setStatusFilter(id);
                  setPage(1);
                }}
                className={cn(
                  "rounded-full border px-3 py-1 text-sm font-medium transition",
                  statusFilter === id
                    ? "border-primary-700 bg-primary-700 text-white"
                    : id === "OVERDUE"
                      ? "border-danger-200 bg-danger-50 text-danger-700 hover:bg-danger-100"
                      : id === "ENDING"
                        ? "border-warning-200 bg-warning-50 text-warning-700 hover:bg-warning-100"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50",
                )}
              >
                {label} · {filterCounts[id]}
              </button>
            ))}
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Search by tenant, property, unit, lease type"
                className="pl-9"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="self-end sm:self-auto"
              onClick={() => {
                setSearchQuery("");
                setStatusFilter("ALL");
              }}
              disabled={searchQuery.length === 0 && statusFilter === "ALL"}
            >
              Reset
            </Button>
          </div>

          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-50 hover:bg-slate-50">
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1"
                      onClick={() => toggleSort("tenant")}
                    >
                      Tenant {renderSortIcon("tenant")}
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1"
                      onClick={() => toggleSort("property")}
                    >
                      Property & Unit {renderSortIcon("property")}
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1"
                      onClick={() => toggleSort("type")}
                    >
                      Lease Type {renderSortIcon("type")}
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1"
                      onClick={() => toggleSort("moveInDate")}
                    >
                      Move-in Date {renderSortIcon("moveInDate")}
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1"
                      onClick={() => toggleSort("nextDueDate")}
                    >
                      Next Due Date {renderSortIcon("nextDueDate")}
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1"
                      onClick={() => toggleSort("rentAmount")}
                    >
                      Rent Amount {renderSortIcon("rentAmount")}
                    </button>
                  </TableHead>
                  <TableHead>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1"
                      onClick={() => toggleSort("status")}
                    >
                      Status {renderSortIcon("status")}
                    </button>
                  </TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paginatedLeases.map((lease) => (
                  <TableRow key={lease.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <span
                          aria-hidden
                          className="grid size-8 shrink-0 place-items-center rounded-full bg-primary-100 text-xs font-bold text-primary-700"
                        >
                          {initialsOf(
                            lease.tenant.firstName,
                            lease.tenant.lastName,
                          )}
                        </span>
                        <span>
                          {lease.tenant.firstName} {lease.tenant.lastName}
                          {lease.leaseNumber && (
                            <span className="block text-xs font-normal text-slate-500">
                              {lease.leaseNumber}
                            </span>
                          )}
                        </span>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">
                        <div className="font-medium">
                          {lease.unit.property.propertyName}
                        </div>
                        <div className="text-slate-500">
                          {lease.unit.unitName}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{lease.leaseType}</Badge>
                    </TableCell>
                    <TableCell>
                      {formatDateSafe(lease.moveInDate, "MMM dd, yyyy")}
                    </TableCell>
                    <TableCell>
                      {formatDateSafe(getNextDueDate(lease), "MMM dd, yyyy")}
                    </TableCell>
                    <TableCell className="font-medium">
                      {formatPeso(lease.rentAmount)}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <StatusBadge status={lease.status} />
                        {(overdueByLease.get(lease.id) ?? 0) > 0 && (
                          <span className="text-xs font-semibold text-danger-600">
                            {formatPeso(overdueByLease.get(lease.id))} overdue
                          </span>
                        )}
                        {lease.status === "ACTIVE" &&
                          (() => {
                            const days = daysUntil(lease.endDate);
                            return days !== null && days <= ENDING_SOON_DAYS ? (
                              <span className="text-xs font-medium text-warning-700">
                                Ends {dayCountLabel(days)}
                              </span>
                            ) : null;
                          })()}
                      </div>
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                            <span className="sr-only">Open menu</span>
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            onClick={() =>
                              router.push(`/${pgId}/leases/${lease.id}`)
                            }
                          >
                            View Details
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() =>
                              router.push(`/${pgId}/tenants/${lease.tenant.id}`)
                            }
                          >
                            View Tenant
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <DataTablePagination
            page={currentPage}
            limit={LEASE_ROWS_PER_PAGE}
            total={totalLeases}
            onPageChange={setPage}
            className="mt-0 rounded-t-none border-t-0"
          />
        </div>
      )}
    </>
  );
}
