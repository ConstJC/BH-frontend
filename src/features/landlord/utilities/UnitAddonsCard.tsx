"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { utilitiesApi } from "@/lib/api/utilities.api";
import { formatPeso, todayLocalISO } from "@/lib/utils";
import { useAddonCatalog } from "@/features/landlord/hooks/useAddons";
import { useMyOrgRole } from "@/features/landlord/hooks/useMembers";
import {
  useUtilityAction,
  useUtilityQuery,
} from "@/features/landlord/hooks/useUtilities";
import type { AssignedAddon } from "@/types/utility.types";
import { day, Field } from "./fields";

/** Monthly flat charges on a unit. Metered ones live on the Utilities page. */
export function UnitAddonsCard({
  pgId,
  unitId,
  editable,
}: {
  pgId: string;
  unitId: string;
  editable: boolean;
}) {
  const role = useMyOrgRole(pgId);
  const canManage = editable && (role === "OWNER" || role === "ADMIN");
  const { data: catalog } = useAddonCatalog(pgId);
  const { data: assigned } = useUtilityQuery(
    pgId,
    ["unit-addons", unitId],
    () => utilitiesApi.unitAddons(pgId, unitId),
  );
  const { run, pending } = useUtilityAction(pgId);
  const [catalogId, setCatalogId] = useState("");
  const [rate, setRate] = useState("");
  const [basis, setBasis] = useState<AssignedAddon["chargeBasis"]>("PER_UNIT");
  const [from, setFrom] = useState(todayLocalISO());

  const choices = (catalog ?? []).filter(
    (entry) => entry.billingType !== "METERED" && entry.isActive,
  );
  const flat = (assigned ?? []).filter(
    (addon) => addon.addonCatalog.billingType !== "METERED",
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(
      () =>
        utilitiesApi.addUnitAddon(pgId, unitId, {
          addonCatalogId: catalogId,
          rate: rate.trim() || undefined,
          chargeBasis: basis,
          effectiveFrom: from,
        }),
      "Add-on assigned",
    );
    if (saved) {
      setCatalogId("");
      setRate("");
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Monthly add-ons</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {flat.length === 0 ? (
          <p className="text-sm text-slate-500">None assigned.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {flat.map((addon) => (
              <li
                key={addon.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <span>
                  <span className="font-medium text-slate-900">
                    {addon.addonCatalog.name}
                  </span>{" "}
                  · {formatPeso(addon.rate ?? addon.addonCatalog.defaultRate)}
                  {addon.chargeBasis === "PER_OCCUPANT" ? " per person" : ""}
                  <span className="text-slate-500">
                    {" "}
                    from {day(addon.effectiveFrom)}
                    {addon.effectiveUntil
                      ? ` to ${day(addon.effectiveUntil)}`
                      : ""}
                  </span>
                </span>
                {canManage && !addon.effectiveUntil && (
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm("Stop this add-on from today?")) {
                        void run(
                          () =>
                            utilitiesApi.endUnitAddon(
                              pgId,
                              addon.id,
                              todayLocalISO(),
                            ),
                          "Add-on ended",
                        );
                      }
                    }}
                  >
                    End
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {canManage && (
          <p className="text-xs text-slate-500">
            Add-on changes are saved as soon as you press Assign or End.
          </p>
        )}
        {canManage && (
          <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
            <Field label="Add-on">
              <OptionSelect
                value={catalogId}
                required
                onChange={(event) => setCatalogId(event.target.value)}
              >
                <option value="">Choose add-on</option>
                {choices.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.name}
                  </option>
                ))}
              </OptionSelect>
            </Field>
            <Field label="Monthly ₱ (blank = default)">
              <Input
                inputMode="decimal"
                value={rate}
                pattern="\d{1,8}(\.\d{1,4})?"
                onChange={(event) => setRate(event.target.value)}
                className="w-40"
              />
            </Field>
            <Field label="Charged">
              <OptionSelect
                value={basis}
                onChange={(event) =>
                  setBasis(event.target.value as AssignedAddon["chargeBasis"])
                }
              >
                <option value="PER_UNIT">Once per room</option>
                <option value="PER_OCCUPANT">Per person</option>
              </OptionSelect>
            </Field>
            <Field label="From">
              <Input
                type="date"
                value={from}
                required
                onChange={(event) => setFrom(event.target.value)}
              />
            </Field>
            <Button type="submit" variant="outline" disabled={pending}>
              Assign
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
