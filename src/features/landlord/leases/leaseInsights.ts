import { formatPeso, toFiniteNumber } from "@/lib/utils";
import type { Invoice, Lease } from "@/types/domain.types";

const DAY_MS = 24 * 60 * 60 * 1000;

/** Today as a UTC-midnight timestamp, so it compares cleanly with stored dates. */
function todayUtc(now = new Date()) {
  return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
}

function dayUtc(value?: string | null) {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return Date.UTC(
    parsed.getUTCFullYear(),
    parsed.getUTCMonth(),
    parsed.getUTCDate(),
  );
}

/** Whole days from today to the date. Negative once it has passed. */
export function daysUntil(value?: string | null, now = new Date()) {
  const target = dayUtc(value);
  if (target === null) return null;
  return Math.round((target - todayUtc(now)) / DAY_MS);
}

export function dayCountLabel(days: number) {
  if (days === 0) return "today";
  const n = Math.abs(days);
  const unit = `${n} day${n === 1 ? "" : "s"}`;
  return days > 0 ? `in ${unit}` : `${unit} ago`;
}

export interface TermProgress {
  /** 0–100. Null when the lease has no end date. */
  pct: number | null;
  /** One line under the bar: "42 days left", "Starts in 6 days", "Open-ended". */
  label: string;
  /** True when the end is within 30 days. */
  endingSoon: boolean;
}

export function termProgress(lease: Lease, now = new Date()): TermProgress {
  const start = dayUtc(lease.startDate ?? lease.moveInDate);
  const end = dayUtc(lease.endDate);
  const today = todayUtc(now);

  if (lease.status === "DRAFT" || lease.status === "PENDING_MOVE_IN") {
    const days = daysUntil(lease.moveInDate, now);
    return {
      pct: 0,
      label:
        days === null
          ? "Not started"
          : days > 0
            ? `Moves in ${dayCountLabel(days)}`
            : days === 0
              ? "Moves in today"
              : "Move-in date has passed",
      endingSoon: false,
    };
  }
  if (end === null || start === null) {
    return { pct: null, label: "Open-ended", endingSoon: false };
  }
  if (lease.status !== "ACTIVE") {
    return { pct: 100, label: "Ended", endingSoon: false };
  }
  const span = Math.max(end - start, DAY_MS);
  const pct = Math.min(100, Math.max(0, ((today - start) / span) * 100));
  const left = Math.round((end - today) / DAY_MS);
  return {
    pct,
    label:
      left > 0
        ? `${left} day${left === 1 ? "" : "s"} left`
        : left === 0
          ? "Ends today"
          : "Past its end date",
    endingSoon: left <= 30,
  };
}

export interface BillingPosition {
  /** Issued, unpaid money still owed. */
  owed: number;
  /** The part of `owed` that is past due. */
  overdue: number;
  overdueCount: number;
  billed: number;
  paid: number;
}

export function billingPosition(invoices: Invoice[]): BillingPosition {
  const out: BillingPosition = {
    owed: 0,
    overdue: 0,
    overdueCount: 0,
    billed: 0,
    paid: 0,
  };
  for (const invoice of invoices) {
    if (invoice.status === "DRAFT" || invoice.status === "VOID") continue;
    const balance = toFiniteNumber(
      invoice.balance ?? Number(invoice.total) - Number(invoice.amountPaid),
    );
    out.billed += toFiniteNumber(invoice.total);
    out.paid += toFiniteNumber(invoice.amountPaid);
    out.owed += Math.max(0, balance);
    if (invoice.status === "OVERDUE") {
      out.overdue += Math.max(0, balance);
      out.overdueCount += 1;
    }
  }
  return out;
}

export interface Headline {
  tone: "danger" | "warning" | "info" | "success";
  title: string;
  detail: string;
}

/** The one thing a landlord most needs to know about this lease right now. */
export function leaseHeadline(
  lease: Lease,
  position: BillingPosition,
  depositBalance: number,
  now = new Date(),
): Headline {
  if (position.overdueCount > 0) {
    return {
      tone: "danger",
      title: `${formatPeso(position.overdue)} is overdue`,
      detail: `${position.overdueCount} invoice${position.overdueCount === 1 ? " is" : "s are"} past due. Record a payment when it arrives.`,
    };
  }
  if (lease.status === "DRAFT") {
    return {
      tone: "info",
      title: "This lease is a draft",
      detail:
        "Nothing is billed yet. Commit it when the tenant has agreed to the terms.",
    };
  }
  if (lease.status === "PENDING_MOVE_IN") {
    const days = daysUntil(lease.moveInDate, now);
    return {
      tone: "info",
      title:
        days === null
          ? "Waiting for move-in"
          : `Move-in ${days === 0 ? "is today" : days > 0 ? dayCountLabel(days) : `was ${dayCountLabel(days)}`}`,
      detail:
        "The lease becomes active when the tenant moves in. The deposit and advance are billed already.",
    };
  }
  if (lease.status === "ACTIVE") {
    const days = daysUntil(lease.endDate, now);
    if (days !== null && days <= 30) {
      return {
        tone: "warning",
        title: days < 0 ? "Past its end date" : `Ends ${dayCountLabel(days)}`,
        detail:
          "Renew it or plan the move-out. It expires on its own at the end date.",
      };
    }
    if (position.owed > 0) {
      return {
        tone: "info",
        title: `${formatPeso(position.owed)} due`,
        detail: "Issued and not yet overdue.",
      };
    }
    return {
      tone: "success",
      title: "All paid up",
      detail: "Nothing is owed on this lease.",
    };
  }
  if (depositBalance !== 0) {
    return {
      tone: "warning",
      title: `${formatPeso(depositBalance)} deposit still held`,
      detail:
        "Refund, apply or forfeit it before closing the books on this lease.",
    };
  }
  return {
    tone: "success",
    title: "Nothing left to do",
    detail: "This lease has ended and is settled.",
  };
}

export function initialsOf(first: string, last: string) {
  return `${first.trim().charAt(0)}${last.trim().charAt(0)}`.toUpperCase();
}
