"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertTriangle, Clock, Sparkles } from "lucide-react";
import { useSubscriptionOverview } from "@/features/landlord/hooks/useOverviewStats";
import { formatDate } from "@/lib/utils";
import type { SubscriptionOverview } from "@/lib/api/landlord.api";

type Tone = "info" | "warning" | "danger";

interface Notice {
  tone: Tone;
  icon: typeof Sparkles;
  title: string;
  text: string;
  cta: string;
}

/** What to tell the landlord, or null when there is nothing to say. */
export function getSubscriptionNotice(
  overview: SubscriptionOverview | undefined,
): Notice | null {
  if (!overview) return null;
  const plan = overview.current?.planName ?? "current";
  const end = overview.current
    ? formatDate(overview.current.currentPeriodEnd)
    : "";

  switch (overview.state) {
    case "NONE":
      return {
        tone: "info",
        icon: Sparkles,
        title: "Upgrade your plan",
        text: "This property group has no subscription yet. Choose a plan to unlock everything BHouse offers.",
        cta: "View plans",
      };
    case "EXPIRED":
      return {
        tone: "danger",
        icon: AlertTriangle,
        title: "Renew your plan now",
        text: `Your ${plan} plan ended on ${end}. Renew it to keep your access.`,
        cta: "Renew now",
      };
    case "PAST_DUE":
      return {
        tone: "danger",
        icon: AlertTriangle,
        title: "Renew your plan now",
        text: `Your ${plan} plan has a payment problem. Renew it to avoid losing access.`,
        cta: "Renew now",
      };
    case "EXPIRING_SOON": {
      const days = Math.max(overview.daysRemaining ?? 0, 0);
      const when =
        days === 0 ? "today" : days === 1 ? "in 1 day" : `in ${days} days`;
      return {
        tone: "warning",
        icon: Clock,
        title: `Your subscription expires ${when}`,
        text: `Your ${plan} plan ends on ${end}. Renew now so nothing is interrupted.`,
        cta: "Renew now",
      };
    }
    default:
      return null;
  }
}

const toneClasses: Record<Tone, string> = {
  info: "border-primary-200 bg-primary-50 text-primary-900",
  warning: "border-warning-200 bg-warning-50 text-warning-700",
  danger: "border-danger-200 bg-danger-50 text-danger-700",
};

const buttonClasses: Record<Tone, string> = {
  info: "bg-primary-700 hover:bg-primary-800",
  warning: "bg-warning-600 hover:bg-warning-700",
  danger: "bg-danger-600 hover:bg-danger-700",
};

/**
 * The banner. On the Subscription page itself it links down to the plans;
 * everywhere else it links to that page.
 */
export function SubscriptionNotice({ pgId }: { pgId: string }) {
  const pathname = usePathname();
  const { data } = useSubscriptionOverview(pgId);
  const notice = getSubscriptionNotice(data);
  if (!notice) return null;

  const subscriptionPath = `/${pgId}/subscription`;
  const onSubscriptionPage = pathname === subscriptionPath;
  const Icon = notice.icon;

  return (
    <div
      role="alert"
      className={`mb-4 flex flex-col gap-3 rounded-xl border px-4 py-3 sm:flex-row sm:items-center sm:justify-between ${toneClasses[notice.tone]}`}
    >
      <div className="flex items-start gap-3">
        <Icon className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="text-sm font-semibold">{notice.title}</p>
          <p className="text-sm opacity-90">{notice.text}</p>
        </div>
      </div>
      <Link
        href={onSubscriptionPage ? "#plans" : `${subscriptionPath}#plans`}
        className={`inline-flex h-9 shrink-0 items-center justify-center rounded-md px-4 text-sm font-medium text-white transition-colors ${buttonClasses[notice.tone]}`}
      >
        {notice.cta}
      </Link>
    </div>
  );
}
