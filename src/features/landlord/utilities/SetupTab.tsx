"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { utilitiesApi } from "@/lib/api/utilities.api";
import { formatPeso, todayLocalISO } from "@/lib/utils";
import { useAddonCatalog } from "@/features/landlord/hooks/useAddons";
import { useUnits } from "@/features/landlord/hooks/useUnits";
import {
  useUtilityAction,
  useUtilityQuery,
} from "@/features/landlord/hooks/useUtilities";
import type {
  AccountMember,
  CostSplitMode,
  Meter,
  UtilityAccount,
} from "@/types/utility.types";
import { day, Field } from "./fields";

const DECIMAL = "\\d{1,8}(\\.\\d{1,4})?";

export function SetupTab({
  pgId,
  propertyId,
}: {
  pgId: string;
  propertyId: string;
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
  const metered = (catalog ?? []).filter(
    (entry) => entry.billingType === "METERED" && entry.isActive,
  );
  const live = (meters ?? []).filter(
    (meter) => !meter.removedAt && meter.kind === "SUBMETER",
  );

  return (
    <div className="space-y-6">
      {catalog && metered.length === 0 && (
        <p className="rounded-lg border border-warning-200 bg-warning-100 p-3 text-sm text-warning-700">
          First create a metered add-on (for example Electricity, kWh) on the
          Add-ons page.
        </p>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">
            1. Utility accounts and rates
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {(accounts ?? []).map((account) => (
            <AccountRow key={account.id} pgId={pgId} account={account} />
          ))}
          <NewAccount pgId={pgId} propertyId={propertyId} metered={metered} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">2. Room meters</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {live.length > 0 && (
            <ul className="divide-y divide-slate-100">
              {live.map((meter) => (
                <MeterItem key={meter.id} pgId={pgId} meter={meter} />
              ))}
            </ul>
          )}
          <NewMeter
            pgId={pgId}
            propertyId={propertyId}
            metered={metered}
            units={units ?? []}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">3. Rooms billed per account</CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          {accounts?.length ? (
            accounts.map((account) => (
              <Rooms
                key={account.id}
                pgId={pgId}
                account={account}
                meters={live}
              />
            ))
          ) : (
            <p className="text-sm text-slate-500">Create an account first.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

type Metered = Array<{
  id: string;
  name: string;
  unitOfMeasure?: string | null;
}>;

function AccountRow({
  pgId,
  account,
}: {
  pgId: string;
  account: UtilityAccount;
}) {
  const [rate, setRate] = useState(
    account.tariffRate ? String(Number(account.tariffRate)) : "",
  );
  const [confirming, setConfirming] = useState(false);
  const { run, pending } = useUtilityAction(pgId);
  const update = (body: { tariffRate?: string; autoFinalize?: boolean }) =>
    void run(
      () =>
        utilitiesApi.updateAccount(pgId, account.id, {
          version: account.version,
          ...body,
        }),
      "Account updated",
    );

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        update({ tariffRate: rate.trim() });
      }}
      className="flex flex-wrap items-end gap-3 border-b border-slate-100 pb-3"
    >
      <p className="min-w-40 text-sm font-semibold text-slate-900">
        {account.name}
        <span className="block font-normal text-slate-500">
          {account._count.members} room(s)
        </span>
      </p>
      <Field label={`₱ per ${account.addonCatalog.unitOfMeasure ?? "unit"}`}>
        <Input
          inputMode="decimal"
          value={rate}
          pattern={DECIMAL}
          required
          onChange={(event) => setRate(event.target.value)}
          className="w-32"
        />
      </Field>
      <Button type="submit" variant="outline" disabled={pending}>
        Save rate
      </Button>
      <label className="flex h-10 items-center gap-2 text-sm text-slate-600">
        <input
          type="checkbox"
          checked={account.autoFinalize}
          disabled={pending}
          onChange={(event) => update({ autoFinalize: event.target.checked })}
        />
        Finalize automatically on billing run when there are no warnings
      </label>
      <Button
        type="button"
        variant="ghost"
        className="ml-auto text-danger-600"
        disabled={pending}
        onClick={() => setConfirming(true)}
      >
        Remove
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={`Remove the ${account.name} account?`}
        description="Its rate, room selection and draft charges are removed. Meters, readings and finalized charges are kept."
        confirmLabel="Remove"
        variant="destructive"
        onConfirm={async () => {
          await run(
            () => utilitiesApi.removeAccount(pgId, account.id),
            "Account removed",
          );
        }}
      />
    </form>
  );
}

function NewAccount({
  pgId,
  propertyId,
  metered,
}: {
  pgId: string;
  propertyId: string;
  metered: Metered;
}) {
  const [catalogId, setCatalogId] = useState("");
  const [rate, setRate] = useState("");
  const { run, pending } = useUtilityAction(pgId);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const entry = metered.find((item) => item.id === catalogId);
    if (!entry) return;
    const saved = await run(
      () =>
        utilitiesApi.createAccount(pgId, propertyId, {
          addonCatalogId: entry.id,
          name: entry.name,
          tariffRate: rate.trim(),
          autoFinalize: false,
        }),
      `${entry.name} account created`,
    );
    if (saved) {
      setCatalogId("");
      setRate("");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <Field label="Utility">
        <OptionSelect
          value={catalogId}
          required
          onChange={(event) => setCatalogId(event.target.value)}
        >
          <option value="">Choose utility</option>
          {metered.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </OptionSelect>
      </Field>
      <Field label="Rate (₱ per unit)">
        <Input
          inputMode="decimal"
          value={rate}
          pattern={DECIMAL}
          required
          onChange={(event) => setRate(event.target.value)}
          className="w-32"
        />
      </Field>
      <Button type="submit" disabled={pending}>
        Add account
      </Button>
    </form>
  );
}

function NewMeter({
  pgId,
  propertyId,
  metered,
  units,
}: {
  pgId: string;
  propertyId: string;
  metered: Metered;
  units: Array<{ id: string; unitName: string }>;
}) {
  const [catalogId, setCatalogId] = useState("");
  const [unitId, setUnitId] = useState("");
  const [label, setLabel] = useState("");
  const [installedAt, setInstalledAt] = useState(todayLocalISO());
  const [initial, setInitial] = useState("");
  const { run, pending } = useUtilityAction(pgId);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(
      () =>
        utilitiesApi.createMeter(pgId, propertyId, {
          addonCatalogId: catalogId,
          kind: "SUBMETER",
          unitId,
          label: label.trim(),
          installedAt,
          initialReading: initial.trim(),
        }),
      "Meter added",
    );
    // Keep the utility and date: meters are usually entered room after room.
    if (saved) {
      setUnitId("");
      setLabel("");
      setInitial("");
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
      <Field label="Room">
        <OptionSelect
          value={unitId}
          required
          onChange={(event) => setUnitId(event.target.value)}
        >
          <option value="">Choose room</option>
          {units.map((unit) => (
            <option key={unit.id} value={unit.id}>
              {unit.unitName}
            </option>
          ))}
        </OptionSelect>
      </Field>
      <Field label="Utility">
        <OptionSelect
          value={catalogId}
          required
          onChange={(event) => setCatalogId(event.target.value)}
        >
          <option value="">Choose utility</option>
          {metered.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.name}
            </option>
          ))}
        </OptionSelect>
      </Field>
      <Field label="Meter label or number">
        <Input
          value={label}
          required
          maxLength={80}
          onChange={(event) => setLabel(event.target.value)}
        />
      </Field>
      <Field label="Starting date">
        <Input
          type="date"
          value={installedAt}
          max={todayLocalISO()}
          required
          onChange={(event) => setInstalledAt(event.target.value)}
        />
      </Field>
      <Field label="Starting reading">
        <Input
          inputMode="decimal"
          value={initial}
          pattern={DECIMAL}
          required
          onChange={(event) => setInitial(event.target.value)}
          className="w-32"
        />
      </Field>
      <Button type="submit" disabled={pending}>
        Add meter
      </Button>
    </form>
  );
}

function MeterItem({ pgId, meter }: { pgId: string; meter: Meter }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(todayLocalISO());
  const [finalReading, setFinalReading] = useState("");
  const [label, setLabel] = useState("");
  const [initial, setInitial] = useState("0");
  const { run, pending } = useUtilityAction(pgId);

  async function replace(event: FormEvent) {
    event.preventDefault();
    const saved = await run(
      () =>
        utilitiesApi.replaceMeter(pgId, meter.id, {
          date,
          finalReading: finalReading.trim(),
          label: label.trim(),
          initialReading: initial.trim(),
        }),
      "Meter replaced",
    );
    if (saved) setOpen(false);
  }

  return (
    <li className="py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          <span className="font-medium text-slate-900">
            {meter.unit?.unitName}
          </span>{" "}
          · {meter.addonCatalog.name} · {meter.label}
          <span className="text-slate-500">
            {" "}
            since {day(meter.installedAt)}
          </span>
        </span>
        <Button variant="ghost" size="sm" onClick={() => setOpen(!open)}>
          {open ? "Cancel" : "Replace meter"}
        </Button>
      </div>
      {open && (
        <form
          onSubmit={replace}
          className="mt-2 flex flex-wrap items-end gap-3"
        >
          <Field label="Date swapped">
            <Input
              type="date"
              value={date}
              max={todayLocalISO()}
              required
              onChange={(event) => setDate(event.target.value)}
            />
          </Field>
          <Field label="Old meter's final reading">
            <Input
              value={finalReading}
              pattern={DECIMAL}
              required
              onChange={(event) => setFinalReading(event.target.value)}
              className="w-32"
            />
          </Field>
          <Field label="New meter label">
            <Input
              value={label}
              required
              maxLength={80}
              onChange={(event) => setLabel(event.target.value)}
            />
          </Field>
          <Field label="New meter's starting reading">
            <Input
              value={initial}
              pattern={DECIMAL}
              required
              onChange={(event) => setInitial(event.target.value)}
              className="w-32"
            />
          </Field>
          <Button type="submit" disabled={pending}>
            Replace
          </Button>
        </form>
      )}
    </li>
  );
}

function Rooms({
  pgId,
  account,
  meters,
}: {
  pgId: string;
  account: UtilityAccount;
  meters: Meter[];
}) {
  const { data: members } = useUtilityQuery(pgId, ["members", account.id], () =>
    utilitiesApi.members(pgId, account.id),
  );
  const rooms = meters.filter(
    (meter) => meter.addonCatalog.id === account.addonCatalog.id && meter.unit,
  );

  return (
    <div>
      <h3 className="mb-2 text-sm font-semibold text-slate-900">
        {account.name} ·{" "}
        {account.tariffRate ? formatPeso(account.tariffRate) : "rate not set"}
      </h3>
      {rooms.length === 0 ? (
        <p className="text-sm text-slate-500">
          No {account.addonCatalog.name} meters yet.
        </p>
      ) : (
        members && (
          // Remount when the saved membership changes, to reset the ticks.
          <RoomsForm
            key={members.map((m) => `${m.unitId}:${m.costSplitMode}`).join()}
            pgId={pgId}
            accountId={account.id}
            rooms={rooms}
            members={members}
          />
        )
      )}
    </div>
  );
}

function RoomsForm({
  pgId,
  accountId,
  rooms,
  members,
}: {
  pgId: string;
  accountId: string;
  rooms: Meter[];
  members: AccountMember[];
}) {
  const [picked, setPicked] = useState<Record<string, CostSplitMode>>(() =>
    Object.fromEntries(members.map((m) => [m.unitId, m.costSplitMode])),
  );
  // Back-dated to the 1st so readings already taken this month are covered.
  const [from, setFrom] = useState(`${todayLocalISO().slice(0, 7)}-01`);
  const { run, pending } = useUtilityAction(pgId);

  function save(event: FormEvent) {
    event.preventDefault();
    const roles = new Map(members.map((m) => [m.unitId, m.role]));
    void run(
      () =>
        utilitiesApi.setMembers(pgId, accountId, {
          effectiveFrom: from,
          members: Object.entries(picked).map(([unitId, costSplitMode]) => ({
            unitId,
            costSplitMode,
            role: roles.get(unitId) ?? "METERED",
          })),
        }),
      "Rooms saved",
    );
  }

  return (
    <form onSubmit={save} className="space-y-2">
      {rooms.map((meter) => {
        const unit = meter.unit!;
        const split = picked[unit.id];
        return (
          <div key={meter.id} className="flex flex-wrap items-center gap-3">
            <label className="flex min-w-32 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={split !== undefined}
                onChange={(event) =>
                  setPicked((current) => {
                    const next = { ...current };
                    if (event.target.checked) {
                      next[unit.id] = "PER_OCCUPIED_SLOT";
                    } else {
                      delete next[unit.id];
                    }
                    return next;
                  })
                }
              />
              {unit.unitName}
            </label>
            {split !== undefined && (
              <OptionSelect
                aria-label={`How ${unit.unitName} splits its cost`}
                value={split}
                className="w-auto"
                onChange={(event) =>
                  setPicked((current) => ({
                    ...current,
                    [unit.id]: event.target.value as CostSplitMode,
                  }))
                }
              >
                <option value="PER_OCCUPIED_SLOT">
                  Split among tenants staying
                </option>
                <option value="PER_CAPACITY">
                  Split by bed count (empty beds on you)
                </option>
              </OptionSelect>
            )}
          </div>
        );
      })}
      <div className="flex flex-wrap items-end gap-3 pt-2">
        <Field label="Applies from">
          <Input
            type="date"
            value={from}
            required
            onChange={(event) => setFrom(event.target.value)}
          />
        </Field>
        <Button type="submit" variant="outline" disabled={pending}>
          Save rooms
        </Button>
      </div>
    </form>
  );
}
