import { Droplets, Gauge, Zap, type LucideIcon } from "lucide-react";

export type UtilityKind = "water" | "electric" | "other";

/** Water and electricity get their own colour so a row is recognised at a glance. */
export function utilityKind(name: string): UtilityKind {
  const text = name.toLowerCase();
  if (/water|h2o/.test(text)) return "water";
  if (/electric|power|kwh|light/.test(text)) return "electric";
  return "other";
}

const THEME: Record<
  UtilityKind,
  { Icon: LucideIcon; tile: string; soft: string }
> = {
  water: {
    Icon: Droplets,
    tile: "bg-sky-100 text-sky-700",
    soft: "bg-sky-50/70",
  },
  electric: {
    Icon: Zap,
    tile: "bg-warning-100 text-warning-700",
    soft: "bg-warning-50/70",
  },
  other: {
    Icon: Gauge,
    tile: "bg-primary-100 text-primary-700",
    soft: "bg-primary-50/70",
  },
};

export function utilityTheme(name: string) {
  return THEME[utilityKind(name)];
}

/** "cubic_meter" reads as "cubic meter". */
export function unitLabel(unit: string | null | undefined, fallback: string) {
  return unit ? unit.replace(/_/g, " ") : fallback;
}
