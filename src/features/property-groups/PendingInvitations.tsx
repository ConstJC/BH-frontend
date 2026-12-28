"use client";

import { MailPlus } from "lucide-react";
import {
  useAnswerInvitation,
  useInvitations,
} from "@/features/property-groups/hooks/usePropertyGroups";

/**
 * Invitations to other people's organizations. An invited person only gets in
 * after accepting, and acceptance re-checks the plan's seat limit, so a seat
 * that has since gone can refuse here even though the invite was valid.
 */
export function PendingInvitations() {
  const { data } = useInvitations();
  const answer = useAnswerInvitation();
  const invitations = data ?? [];
  if (invitations.length === 0) return null;

  return (
    <section
      aria-label="Pending invitations"
      className="mb-6 rounded-lg border border-primary-200 bg-primary-50 p-4"
    >
      <h2 className="flex items-center gap-2 text-sm font-semibold text-primary-900">
        <MailPlus className="h-4 w-4" />
        You have {invitations.length === 1 ? "an invitation" : "invitations"}
      </h2>
      <ul className="mt-3 space-y-2">
        {invitations.map((invite) => (
          <li
            key={invite.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-white px-3 py-2"
          >
            <div>
              <p className="text-sm font-medium text-slate-900">
                {invite.propertyGroup.groupName}
              </p>
              <p className="text-xs text-slate-500">
                As {invite.role.name.toLowerCase()} ·{" "}
                {invite.hasAllProperties
                  ? "all properties"
                  : "selected properties"}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={answer.isPending}
                onClick={() => answer.mutate({ id: invite.id, accept: false })}
                className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
              >
                Decline
              </button>
              <button
                type="button"
                disabled={answer.isPending}
                onClick={() => answer.mutate({ id: invite.id, accept: true })}
                className="rounded-md bg-primary-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-600 disabled:opacity-60"
              >
                Accept
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
