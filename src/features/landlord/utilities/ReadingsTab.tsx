"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/common/EmptyState";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import { StatusBadge } from "@/components/common/StatusBadge";
import { utilitiesApi } from "@/lib/api/utilities.api";
import { cn, todayLocalISO } from "@/lib/utils";
import {
  useUtilityAction,
  useUtilityQuery,
} from "@/features/landlord/hooks/useUtilities";
import type { WorklistMeter } from "@/types/utility.types";
import { day, Field } from "./fields";

export function ReadingsTab({
  pgId,
  propertyId,
  canManage,
}: {
  pgId: string;
  propertyId: string;
  canManage: boolean;
}) {
  const [date, setDate] = useState(todayLocalISO());
  const { data: meters, isLoading } = useUtilityQuery(
    pgId,
    ["worklist", propertyId],
    () => utilitiesApi.worklist(pgId, propertyId),
  );

  if (isLoading) return <TableSkeleton />;
  if (!meters?.length) {
    return (
      <EmptyState
        title="No meters yet"
        description="Add a submeter for each room on the Setup tab."
      />
    );
  }

  const done = meters.filter((meter) => meter.readThisMonth).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label="Reading date">
          <Input
            type="date"
            value={date}
            max={todayLocalISO()}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>
        <p className="text-sm text-slate-600">
          {done} of {meters.length} meters read this month
        </p>
      </div>
      {meters.map((meter) => (
        <MeterRow
          key={meter.id}
          pgId={pgId}
          meter={meter}
          date={date}
          canManage={canManage}
        />
      ))}
    </div>
  );
}

function MeterRow({
  pgId,
  meter,
  date,
  canManage,
}: {
  pgId: string;
  meter: WorklistMeter;
  date: string;
  canManage: boolean;
}) {
  const [value, setValue] = useState("");
  const [historyOpen, setHistoryOpen] = useState(false);
  const photo = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const { run, pending } = useUtilityAction(pgId);
  const unit = meter.addonCatalog.unitOfMeasure ?? "";
  const last = meter.lastReading;

  async function submit(event: FormEvent) {
    event.preventDefault();
    const saved = await run(async () => {
      const photoKey = file
        ? (await utilitiesApi.uploadPhoto(pgId, file)).key
        : undefined;
      await utilitiesApi.addReading(pgId, meter.id, {
        readingDate: date,
        currentReading: value.trim(),
        photoKey,
      });
    }, `Reading saved for ${meter.label}`);
    if (saved) {
      setValue("");
      setFile(null);
      if (photo.current) photo.current.value = "";
    }
  }

  return (
    <Card>
      <CardContent className="space-y-3 p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="font-semibold text-slate-900">
              {meter.unit?.unitName ?? "Building"} · {meter.addonCatalog.name}
            </p>
            <p className="text-sm text-slate-500">
              {meter.label}
              {last
                ? ` · last ${Number(last.currentReading)} ${unit} on ${day(last.readingDate)}`
                : " · no reading yet"}
            </p>
          </div>
          <StatusBadge
            status={meter.readThisMonth ? "CONFIRMED" : "PENDING"}
            label={meter.readThisMonth ? "Read" : "To read"}
          />
        </div>

        <form
          onSubmit={submit}
          className="grid gap-3 border-t border-slate-100 pt-3 sm:grid-cols-[11rem_minmax(0,1fr)] sm:items-end"
        >
          <Field label={last ? `Current (${unit})` : `Initial (${unit})`}>
            <Input
              inputMode="decimal"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              pattern="\d{1,8}(\.\d{1,4})?"
              placeholder="0.00"
              required
            />
          </Field>
          <PhotoPicker
            inputRef={photo}
            file={file}
            onChange={setFile}
            // Staff must attach one; the server enforces it too.
            required={!canManage && Boolean(last)}
          />
          <div className="flex items-center justify-between gap-2 sm:col-span-2">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setHistoryOpen((open) => !open)}
            >
              {historyOpen ? "Hide history" : "History"}
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save reading"}
            </Button>
          </div>
        </form>

        {historyOpen && (
          <History pgId={pgId} meterId={meter.id} canManage={canManage} />
        )}
      </CardContent>
    </Card>
  );
}

/** A tap-to-photograph target; the real input covers it so validation and keyboard focus still work. */
function PhotoPicker({
  inputRef,
  file,
  onChange,
  required,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  file: File | null;
  onChange: (file: File | null) => void;
  required: boolean;
}) {
  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  return (
    <div className="text-sm">
      <span className="mb-1 flex items-center justify-between font-medium text-slate-600">
        Photo of the dial
        <span className="text-xs font-normal text-slate-400">
          {required ? "Required" : "Optional"}
        </span>
      </span>
      <div
        className={cn(
          "relative flex h-10 items-center gap-2 rounded-md border px-3 transition-colors focus-within:ring-2 focus-within:ring-primary-500",
          file
            ? "border-primary-300 bg-white"
            : "border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100",
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          required={required}
          aria-label="Photo of the dial"
          onChange={(event) => onChange(event.target.files?.[0] ?? null)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt=""
            className="size-6 shrink-0 rounded object-cover"
          />
        ) : (
          <Camera className="size-4 shrink-0 text-slate-400" />
        )}
        <span
          className={cn(
            "min-w-0 flex-1 truncate",
            file ? "text-slate-900" : "text-slate-500",
          )}
        >
          {file ? file.name : "Take or upload a photo"}
        </span>
        {file && (
          <button
            type="button"
            aria-label="Remove photo"
            onClick={() => {
              onChange(null);
              if (inputRef.current) inputRef.current.value = "";
            }}
            className="relative z-10 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
    </div>
  );
}

function History({
  pgId,
  meterId,
  canManage,
}: {
  pgId: string;
  meterId: string;
  canManage: boolean;
}) {
  const { data: readings } = useUtilityQuery(pgId, ["readings", meterId], () =>
    utilitiesApi.readings(pgId, meterId),
  );
  const { run, pending } = useUtilityAction(pgId);
  if (!readings) return <p className="text-sm text-slate-500">Loading…</p>;

  // Only the newest live, unbilled reading can be voided.
  const latest = readings.find((reading) => reading.status !== "VOIDED");

  return (
    <ul className="divide-y divide-slate-100 text-sm">
      {readings.map((reading) => (
        <li
          key={reading.id}
          className="flex flex-wrap items-center justify-between gap-2 py-2"
        >
          <span
            className={
              reading.status === "VOIDED"
                ? "text-slate-400 line-through"
                : "text-slate-700"
            }
          >
            {day(reading.readingDate)} · {Number(reading.currentReading)}
            {reading.kind === "INITIAL"
              ? " (initial)"
              : ` · used ${Number((Number(reading.currentReading) - Number(reading.previousReading)).toFixed(4))}`}
            {reading.allocationRunId ? " · billed" : ""}
          </span>
          <span className="flex items-center gap-2">
            {reading.photoUrl && (
              <a
                href={reading.photoUrl}
                target="_blank"
                rel="noreferrer"
                className="text-primary-700 underline"
              >
                Photo
              </a>
            )}
            {canManage &&
              reading.id === latest?.id &&
              !reading.allocationRunId && (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pending}
                  onClick={() => {
                    const reason = window.prompt("Why void this reading?");
                    if (reason?.trim()) {
                      void run(
                        () =>
                          utilitiesApi.voidReading(pgId, reading.id, reason),
                        "Reading voided",
                      );
                    }
                  }}
                >
                  Void
                </Button>
              )}
          </span>
        </li>
      ))}
    </ul>
  );
}
