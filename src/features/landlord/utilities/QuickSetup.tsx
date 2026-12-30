"use client";

import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { utilitiesApi } from "@/lib/api/utilities.api";
import { cn, formatPeso, todayLocalISO } from "@/lib/utils";
import { useAddonCatalog } from "@/features/landlord/hooks/useAddons";
import { useUnits } from "@/features/landlord/hooks/useUnits";
import {
  useUtilityAction,
  useUtilityQuery,
} from "@/features/landlord/hooks/useUtilities";
import type { UtilitySetupInput } from "@/types/utility.types";
import { Field } from "./fields";
import { utilityTheme, unitLabel } from "./utilityTheme";

const DECIMAL = /^\d{1,8}(\.\d{1,4})?$/;

type RateMode = "FIXED" | "MONTHLY";
type Choice = { on: boolean; mode: RateMode; rate: string };

function SectionTitle({ n, title }: { n: number; title: string }) {
  return (
    <CardTitle className="flex items-center gap-3 text-lg">
      <span className="flex size-7 items-center justify-center rounded-full bg-primary-600 text-sm font-semibold text-white">
        {n}
      </span>
      {title}
    </CardTitle>
  );
}

/**
 * Set up water and electricity for a property in one screen: pick the
 * utilities, give the rate, and type each room's starting reading. A room left
 * empty has no meter. One save creates everything, or nothing.
 */
export function QuickSetup({
  pgId,
  propertyId,
  onDone,
}: {
  pgId: string;
  propertyId: string;
  onDone: () => void;
}) {
  const { data: catalog } = useAddonCatalog(pgId);
  const { data: units } = useUnits(pgId, propertyId);
  const { data: accounts } = useUtilityQuery(
    pgId,
    ["accounts", propertyId],
    () => utilitiesApi.accounts(pgId, propertyId),
  );
  const { data: meters } = useUtilityQuery(pgId, ["meters", propertyId], () =>
    utilitiesApi.meters(pgId, propertyId),
  );
  const { run, pending } = useUtilityAction(pgId);

  const [installedAt, setInstalledAt] = useState(todayLocalISO());
  const [autoFinalize, setAutoFinalize] = useState(true);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [readings, setReadings] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState("");

  const metered = useMemo(
    () =>
      (catalog ?? [])
        .filter((entry) => entry.billingType === "METERED" && entry.isActive)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [catalog],
  );
  const rooms = useMemo(
    () =>
      [...(units ?? [])].sort(
        (a, b) =>
          (a.floorNumber ?? 0) - (b.floorNumber ?? 0) ||
          a.unitName.localeCompare(b.unitName, undefined, { numeric: true }),
      ),
    [units],
  );

  if (!catalog || !units || !accounts || !meters) return <TableSkeleton />;

  if (metered.length === 0) {
    return (
      <p className="rounded-lg border border-warning-200 bg-warning-100 p-3 text-sm text-warning-700">
        There is no electricity or water add-on to bill yet. Ask your RentHub
        administrator to turn one on, or create a metered add-on on the Add-ons
        page.
      </p>
    );
  }

  const accountOf = (catalogId: string) =>
    accounts.find(
      (account) => account.addonCatalog.id === catalogId && account.isActive,
    );
  const hasMeter = (unitId: string, catalogId: string) =>
    meters.some(
      (meter) =>
        !meter.removedAt &&
        meter.unit?.id === unitId &&
        meter.addonCatalog.id === catalogId,
    );
  const choice = (id: string, defaultRate: number | null): Choice =>
    choices[id] ?? {
      on: false,
      mode: "FIXED",
      rate: defaultRate ? String(defaultRate) : "",
    };
  const patch = (
    id: string,
    defaultRate: number | null,
    next: Partial<Choice>,
  ) =>
    setChoices((all) => ({
      ...all,
      [id]: { ...choice(id, defaultRate), ...next },
    }));

  const selected = metered.filter(
    (entry) => choice(entry.id, entry.defaultRate).on,
  );
  const cell = (unitId: string, catalogId: string) =>
    readings[`${unitId}:${catalogId}`] ?? "";

  async function submit(event: FormEvent) {
    event.preventDefault();
    setProblem("");

    const utilities: UtilitySetupInput["utilities"] = [];
    for (const entry of selected) {
      const current = choice(entry.id, entry.defaultRate);
      const existing = accountOf(entry.id);
      const rows = rooms
        .filter((room) => !hasMeter(room.id, entry.id))
        .map((room) => ({
          unitId: room.id,
          initialReading: cell(room.id, entry.id).trim(),
        }))
        .filter((row) => row.initialReading !== "");

      const bad = rows.find((row) => !DECIMAL.test(row.initialReading));
      if (bad) {
        const name = rooms.find((room) => room.id === bad.unitId)?.unitName;
        setProblem(
          `${name}: ${entry.name} reading must be a number, like 1250 or 1250.5.`,
        );
        return;
      }
      if (
        !existing &&
        current.mode === "FIXED" &&
        !DECIMAL.test(current.rate.trim())
      ) {
        setProblem(
          `Enter the ${entry.name} rate, or choose to enter it monthly.`,
        );
        return;
      }
      if (rows.length === 0 && existing) continue;
      utilities.push({
        addonCatalogId: entry.id,
        tariffRate:
          current.mode === "FIXED" && current.rate.trim()
            ? current.rate.trim()
            : undefined,
        autoFinalize,
        rooms: rows,
      });
    }
    if (utilities.length === 0) {
      setProblem(
        "Tick a utility and type at least one room's starting reading.",
      );
      return;
    }

    const saved = await run(
      () => utilitiesApi.setup(pgId, propertyId, { installedAt, utilities }),
      "Utilities are set up. You can start reading meters.",
    );
    if (saved) onDone();
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Card>
        <CardHeader>
          <SectionTitle n={1} title="What do you charge for?" />
        </CardHeader>
        <CardContent className="space-y-4">
          {metered.map((entry) => {
            const current = choice(entry.id, entry.defaultRate);
            const existing = accountOf(entry.id);
            const per = unitLabel(entry.unitOfMeasure, "unit");
            const theme = utilityTheme(entry.name);
            return (
              <div
                key={entry.id}
                className={cn(
                  "space-y-3 rounded-xl border p-4 transition-colors",
                  current.on
                    ? "border-primary-500 bg-primary-50/40 ring-1 ring-primary-500"
                    : "border-slate-200 hover:bg-slate-50",
                )}
              >
                <label className="flex cursor-pointer items-center gap-3">
                  <span
                    className={cn(
                      "flex size-11 shrink-0 items-center justify-center rounded-xl",
                      theme.tile,
                    )}
                  >
                    <theme.Icon className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900">
                      {entry.name}
                    </span>
                    <span className="block text-sm text-slate-500">
                      billed per {per}
                    </span>
                  </span>
                  <input
                    type="checkbox"
                    className="size-5 accent-primary-600"
                    checked={current.on}
                    onChange={(event) =>
                      patch(entry.id, entry.defaultRate, {
                        on: event.target.checked,
                      })
                    }
                  />
                </label>
                {current.on &&
                  (existing ? (
                    <p className="text-sm text-slate-600">
                      Already set up
                      {existing.tariffRate
                        ? ` at ${formatPeso(existing.tariffRate)} per ${per}`
                        : ": the rate is entered each month"}
                      . New rooms below are added to it.
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-end gap-4 text-sm">
                      <label className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`mode-${entry.id}`}
                          checked={current.mode === "FIXED"}
                          onChange={() =>
                            patch(entry.id, entry.defaultRate, {
                              mode: "FIXED",
                            })
                          }
                        />
                        Same rate every month
                      </label>
                      {current.mode === "FIXED" && (
                        <Field label={`₱ per ${per}`}>
                          <Input
                            inputMode="decimal"
                            value={current.rate}
                            onChange={(event) =>
                              patch(entry.id, entry.defaultRate, {
                                rate: event.target.value,
                              })
                            }
                            className="w-32"
                          />
                        </Field>
                      )}
                      <label className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`mode-${entry.id}`}
                          checked={current.mode === "MONTHLY"}
                          onChange={() =>
                            patch(entry.id, entry.defaultRate, {
                              mode: "MONTHLY",
                            })
                          }
                        />
                        I enter the rate from the bill each month
                      </label>
                    </div>
                  ))}
              </div>
            );
          })}
        </CardContent>
      </Card>

      {selected.length > 0 && (
        <Card>
          <CardHeader>
            <SectionTitle n={2} title="Starting readings, room by room" />
            <p className="text-sm text-slate-500">
              Type what each meter shows today. Leave a box empty if that room
              has no meter.
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <Field label="Readings as of" className="max-w-48">
              <Input
                type="date"
                value={installedAt}
                max={todayLocalISO()}
                onChange={(event) => setInstalledAt(event.target.value)}
                required
              />
            </Field>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-left text-slate-500">
                    <th className="py-2 pr-4 font-medium">Room</th>
                    {selected.map((entry) => (
                      <th key={entry.id} className="px-2 py-2 font-medium">
                        {entry.name} ({unitLabel(entry.unitOfMeasure, "units")})
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rooms.map((room) => (
                    <tr key={room.id}>
                      <td className="py-1.5 pr-4 font-medium text-slate-900">
                        {room.unitName}
                      </td>
                      {selected.map((entry) => (
                        <td key={entry.id} className="px-2 py-1.5">
                          {hasMeter(room.id, entry.id) ? (
                            <span className="text-slate-500">Has a meter</span>
                          ) : (
                            <Input
                              inputMode="decimal"
                              aria-label={`${room.unitName} ${entry.name} starting reading`}
                              placeholder="No meter"
                              value={cell(room.id, entry.id)}
                              onChange={(event) =>
                                setReadings((all) => ({
                                  ...all,
                                  [`${room.id}:${entry.id}`]:
                                    event.target.value,
                                }))
                              }
                              className="w-36"
                            />
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <details className="rounded-lg border border-slate-200 p-3 text-sm">
              <summary className="cursor-pointer font-medium text-slate-700">
                Advanced
              </summary>
              <div className="mt-3 space-y-2 text-slate-600">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={autoFinalize}
                    onChange={(event) => setAutoFinalize(event.target.checked)}
                  />
                  Finalize charges by themselves when every room is read and
                  nothing looks odd
                </label>
                <p>
                  Bed-space splitting and rooms whose utilities are included in
                  rent are under Advanced, Setup.
                </p>
              </div>
            </details>
          </CardContent>
        </Card>
      )}

      {problem && (
        <p role="alert" className="text-sm text-danger-700">
          {problem}
        </p>
      )}
      <div className="flex justify-end">
        <Button type="submit" disabled={pending || selected.length === 0}>
          {pending ? "Saving…" : "Save setup"}
        </Button>
      </div>
    </form>
  );
}
