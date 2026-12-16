"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { utilitiesApi } from "@/lib/api/utilities.api";
import { todayLocalISO } from "@/lib/utils";
import { useMyOrgRole } from "@/features/landlord/hooks/useMembers";
import {
  useUtilityAction,
  useUtilityQuery,
} from "@/features/landlord/hooks/useUtilities";
import { day, Field } from "./fields";

/** How many people the lease covers, for add-ons charged per person. */
export function OccupantsCard({
  pgId,
  leaseId,
}: {
  pgId: string;
  leaseId: string;
}) {
  const role = useMyOrgRole(pgId);
  const [count, setCount] = useState("");
  const [from, setFrom] = useState(todayLocalISO());
  const [isEditing, setIsEditing] = useState(false);
  const { run, pending } = useUtilityAction(pgId);
  const { data: history } = useUtilityQuery(pgId, ["occupants", leaseId], () =>
    utilitiesApi.occupantCounts(pgId, leaseId),
  );
  const current = history?.find((row) => !row.effectiveUntil);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(
      () =>
        utilitiesApi.setOccupantCount(pgId, leaseId, {
          occupantCount: Number(count),
          effectiveFrom: from,
        }),
      "Headcount saved",
    );
    if (saved) stopEditing();
  }

  function stopEditing() {
    setCount("");
    setFrom(todayLocalISO());
    setIsEditing(false);
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Occupants</CardTitle>
          {!isEditing && (role === "OWNER" || role === "ADMIN") && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditing(true)}
            >
              Edit
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-slate-600">
          {current
            ? `${current.occupantCount} since ${day(current.effectiveFrom)}`
            : "1 (not recorded)"}
        </p>
        {isEditing && (
          <form onSubmit={submit} className="flex flex-wrap items-end gap-3">
            <Field label="People">
              <Input
                type="number"
                min={1}
                max={100}
                required
                value={count}
                onChange={(event) => setCount(event.target.value)}
                className="w-24"
              />
            </Field>
            <Field label="From">
              <Input
                type="date"
                required
                value={from}
                onChange={(event) => setFrom(event.target.value)}
              />
            </Field>
            <Button type="submit" variant="outline" disabled={pending}>
              Update
            </Button>
            <Button type="button" variant="outline" onClick={stopEditing}>
              Cancel
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
