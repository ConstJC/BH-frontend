"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { getApiError } from "@/lib/api/client";
import { useRecordInspection } from "@/features/landlord/hooks/useLeases";
import {
  cn,
  formatPeso,
  selectAll,
  tidyAmount,
  todayLocalISO,
} from "@/lib/utils";
import type { InspectionCondition } from "@/types/domain.types";

const DEFAULT_AREAS = [
  "Living area",
  "Bedroom",
  "Bathroom",
  "Kitchen",
  "Walls & paint",
  "Floors",
  "Doors & windows",
  "Furniture & appliances",
  "Keys returned",
];

const CONDITIONS: Array<{
  value: InspectionCondition;
  label: string;
  active: string;
}> = [
  {
    value: "GOOD",
    label: "Good",
    active: "border-success-600 bg-success-50 text-success-700",
  },
  {
    value: "FAIR",
    label: "Fair",
    active: "border-warning-600 bg-warning-50 text-warning-700",
  },
  {
    value: "DAMAGED",
    label: "Damaged",
    active: "border-danger-600 bg-danger-50 text-danger-700",
  },
];

interface Row {
  key: number;
  area: string;
  condition: InspectionCondition;
  note: string;
  deduction: string;
}

const freshRows = (): Row[] =>
  DEFAULT_AREAS.map((area, index) => ({
    key: index,
    area,
    condition: "GOOD",
    note: "",
    deduction: "",
  }));

/**
 * A room-by-room walkthrough. Everything starts as Good, so a clean move-out is
 * one tap; only what is wrong needs a note and a proposed deduction. Recording
 * it moves no money — the deductions are then applied from the deposit panel.
 */
export function InspectionPanel({
  pgId,
  leaseId,
  open,
  onClose,
}: {
  pgId: string;
  leaseId: string;
  open: boolean;
  onClose: () => void;
}) {
  const record = useRecordInspection(pgId, leaseId);
  const [date, setDate] = useState(todayLocalISO());
  const [rows, setRows] = useState<Row[]>(freshRows);
  const [nextKey, setNextKey] = useState(DEFAULT_AREAS.length);

  const patch = (key: number, change: Partial<Row>) =>
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, ...change } : row)),
    );

  const proposed = rows.reduce(
    (sum, row) => sum + (Number(row.deduction) || 0),
    0,
  );
  const issues = rows.filter((row) => row.condition !== "GOOD").length;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const named = rows.filter((row) => row.area.trim());
    if (named.length === 0) {
      toast.error("Add at least one area.");
      return;
    }
    const bad = named.find(
      (row) => row.condition === "DAMAGED" && !row.note.trim(),
    );
    if (bad) {
      toast.error(`Say what is damaged in "${bad.area}".`);
      return;
    }
    record.mutate(
      {
        inspectedAt: date,
        items: named.map((row) => ({
          area: row.area.trim(),
          condition: row.condition,
          damageNote: row.note.trim() || undefined,
          proposedDeduction: Number(row.deduction) || 0,
        })),
      },
      {
        onSuccess: () => {
          toast.success("Inspection recorded. The tenant has been notified.");
          setRows(freshRows());
          setNextKey(DEFAULT_AREAS.length);
          onClose();
        },
        onError: (error) =>
          toast.error(
            getApiError(error).message || "Could not record the inspection.",
          ),
      },
    );
  };

  return (
    <SlideOver
      open={open}
      onClose={onClose}
      title="Move-out inspection"
      className="sm:max-w-xl"
    >
      <form onSubmit={submit} className="space-y-5">
        <div className="space-y-1.5">
          <label
            htmlFor="inspection-date"
            className="text-sm font-medium text-slate-700"
          >
            Inspected on
          </label>
          <Input
            id="inspection-date"
            type="date"
            value={date}
            max={todayLocalISO()}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </div>

        <ul className="space-y-3">
          {rows.map((row) => (
            <li
              key={row.key}
              className="rounded-lg border border-slate-200 p-3"
            >
              <div className="flex items-center gap-2">
                <Input
                  value={row.area}
                  onChange={(event) =>
                    patch(row.key, { area: event.target.value })
                  }
                  placeholder="Area"
                  aria-label="Area"
                  className="h-9"
                />
                <button
                  type="button"
                  aria-label={`Remove ${row.area || "row"}`}
                  onClick={() =>
                    setRows((current) =>
                      current.filter((item) => item.key !== row.key),
                    )
                  }
                  className="text-slate-400 hover:text-danger-600"
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
              <div
                className="mt-2 flex gap-2"
                role="radiogroup"
                aria-label={`Condition of ${row.area}`}
              >
                {CONDITIONS.map((option) => (
                  <button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={row.condition === option.value}
                    onClick={() => patch(row.key, { condition: option.value })}
                    className={cn(
                      "flex-1 rounded-md border px-2 py-1.5 text-sm font-medium transition",
                      row.condition === option.value
                        ? option.active
                        : "border-slate-200 text-slate-500 hover:bg-slate-50",
                    )}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {row.condition !== "GOOD" && (
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Input
                    value={row.note}
                    onChange={(event) =>
                      patch(row.key, { note: event.target.value })
                    }
                    placeholder="What is wrong?"
                    aria-label="Damage note"
                    className="h-9 sm:col-span-2"
                  />
                  <Input
                    type="number"
                    inputMode="decimal"
                    step="0.01"
                    min="0"
                    value={row.deduction}
                    onFocus={selectAll}
                    onBlur={(event) =>
                      patch(row.key, {
                        deduction: tidyAmount(event.target.value),
                      })
                    }
                    onChange={(event) =>
                      patch(row.key, { deduction: event.target.value })
                    }
                    placeholder="Deduct ₱"
                    aria-label="Proposed deduction"
                    className="h-9"
                  />
                </div>
              )}
            </li>
          ))}
        </ul>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setRows((current) => [
              ...current,
              {
                key: nextKey,
                area: "",
                condition: "GOOD",
                note: "",
                deduction: "",
              },
            ]);
            setNextKey((value) => value + 1);
          }}
        >
          <Plus className="mr-1 size-4" />
          Add an area
        </Button>

        <div className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-700">
          {issues === 0
            ? "Everything is in good condition."
            : `${issues} issue${issues === 1 ? "" : "s"} found · proposed deductions ${formatPeso(proposed)}`}
          <p className="mt-1 text-xs text-slate-500">
            Nothing is charged yet. Apply deductions from the deposit panel
            after the tenant has seen the findings.
          </p>
        </div>

        <Button type="submit" className="w-full" disabled={record.isPending}>
          {record.isPending ? "Recording…" : "Record inspection"}
        </Button>
      </form>
    </SlideOver>
  );
}
