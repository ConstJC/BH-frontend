"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";
import { Lock, MailPlus, ShieldCheck, Trash2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { SlideOver } from "@/components/common/SlideOver";
import { TableSkeleton } from "@/components/common/LoadingSkeleton";
import {
  useInviteMember,
  useMembers,
  useRemoveMember,
  useSetMemberPropertyAccess,
  useUpdateMemberRole,
} from "@/features/landlord/hooks/useMembers";
import { usePlanAccess } from "@/features/landlord/hooks/usePlanAccess";
import { useProperties } from "@/features/landlord/hooks/useProperties";
import { useSubscription } from "@/features/landlord/hooks/useOverviewStats";
import { formatLimit } from "@/lib/utils";
import type { OrgMember, OrgRole, Property } from "@/types/domain.types";

const ROLE_OPTIONS: { code: OrgRole; label: string; hint: string }[] = [
  {
    code: "OWNER",
    label: "Owner",
    hint: "Full control, including the team and the subscription.",
  },
  {
    code: "ADMIN",
    label: "Administrator",
    hint: "Manages properties, units, tenants and billing. Cannot manage the team.",
  },
  {
    code: "STAFF",
    label: "Staff",
    hint: "Day-to-day work such as tenants, payments and readings. Can be limited to some properties.",
  },
];

const roleLabel = (code: OrgRole) =>
  ROLE_OPTIONS.find((role) => role.code === code)?.label ?? code;

const fieldClass =
  "flex h-10 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500";

function fullName(member: OrgMember) {
  const name = `${member.user.firstName} ${member.user.lastName}`.trim();
  return name || member.user.email;
}

function accessSummary(member: OrgMember, properties: Property[]) {
  if (member.role.code !== "STAFF") return "All properties";
  if (member.hasAllProperties !== false) return "All properties";
  const ids = new Set(member.propertyIds ?? []);
  const names = properties
    .filter((property) => ids.has(property.id))
    .map((property) => property.propertyName);
  if (names.length === 0) return "No properties";
  if (names.length <= 2) return names.join(", ");
  return `${names.length} properties`;
}

interface AccessValue {
  hasAllProperties: boolean;
  propertyIds: string[];
}

/** All properties, or a chosen few. Only meaningful for Staff. */
function PropertyAccessFields({
  properties,
  value,
  onChange,
}: {
  properties: Property[];
  value: AccessValue;
  onChange: (next: AccessValue) => void;
}) {
  function toggle(id: string) {
    const selected = new Set(value.propertyIds);
    if (selected.has(id)) selected.delete(id);
    else selected.add(id);
    onChange({ ...value, propertyIds: [...selected] });
  }

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium text-slate-700">
        Which properties can they work in?
      </legend>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="radio"
          checked={value.hasAllProperties}
          onChange={() => onChange({ ...value, hasAllProperties: true })}
        />
        All properties, including ones you add later
      </label>
      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input
          type="radio"
          checked={!value.hasAllProperties}
          onChange={() => onChange({ ...value, hasAllProperties: false })}
        />
        Only the properties I choose
      </label>
      {!value.hasAllProperties && (
        <div className="ml-6 max-h-48 space-y-1 overflow-y-auto rounded-md border border-slate-200 p-2">
          {properties.length === 0 ? (
            <p className="text-sm text-slate-500">
              Add a property first, then choose it here.
            </p>
          ) : (
            properties.map((property) => (
              <label
                key={property.id}
                className="flex items-center gap-2 text-sm text-slate-700"
              >
                <input
                  type="checkbox"
                  checked={value.propertyIds.includes(property.id)}
                  onChange={() => toggle(property.id)}
                />
                {property.propertyName}
              </label>
            ))
          )}
        </div>
      )}
    </fieldset>
  );
}

function InviteSheet({
  pgId,
  open,
  onClose,
  properties,
  canChooseRole,
}: {
  pgId: string;
  open: boolean;
  onClose: () => void;
  properties: Property[];
  /** Only Business and above can invite anything other than Staff. */
  canChooseRole: boolean;
}) {
  const invite = useInviteMember(pgId);
  const [email, setEmail] = useState("");
  const [roleCode, setRoleCode] = useState<OrgRole>("STAFF");
  const [access, setAccess] = useState<AccessValue>({
    hasAllProperties: true,
    propertyIds: [],
  });

  const isStaff = roleCode === "STAFF";
  const needsProperties =
    isStaff && !access.hasAllProperties && access.propertyIds.length === 0;
  const emailOk = /^\S+@\S+\.\S+$/.test(email.trim());

  function reset() {
    setEmail("");
    setRoleCode("STAFF");
    setAccess({ hasAllProperties: true, propertyIds: [] });
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await invite.mutateAsync({
        email: email.trim(),
        roleCode,
        ...(isStaff
          ? {
              hasAllProperties: access.hasAllProperties,
              propertyIds: access.hasAllProperties ? [] : access.propertyIds,
            }
          : {}),
      });
      reset();
      onClose();
    } catch {
      // The hook already showed the reason; keep the form open.
    }
  }

  return (
    <SlideOver open={open} onClose={onClose} title="Invite a team member">
      <form onSubmit={submit} className="space-y-5">
        <div className="space-y-1.5">
          <Label htmlFor="invite-email">Email address</Label>
          <Input
            id="invite-email"
            type="email"
            autoComplete="off"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="name@example.com"
          />
          <p className="text-xs text-slate-500">
            If they do not have an account yet, we email them a link to set one
            up. Their seat is held until they accept.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="invite-role">Role</Label>
          <select
            id="invite-role"
            className={fieldClass}
            value={roleCode}
            onChange={(event) => setRoleCode(event.target.value as OrgRole)}
          >
            {ROLE_OPTIONS.map((role) => (
              <option key={role.code} value={role.code}>
                {role.label}
              </option>
            ))}
          </select>
          <p className="text-xs text-slate-500">
            {ROLE_OPTIONS.find((role) => role.code === roleCode)?.hint}
          </p>
          {!canChooseRole && roleCode !== "STAFF" && (
            <p className="text-xs text-slate-500">
              Changing roles later needs the Business plan.
            </p>
          )}
        </div>

        {isStaff && (
          <PropertyAccessFields
            properties={properties}
            value={access}
            onChange={setAccess}
          />
        )}

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            disabled={!emailOk || needsProperties || invite.isPending}
          >
            <MailPlus className="mr-2 h-4 w-4" />
            {invite.isPending ? "Sending…" : "Send invitation"}
          </Button>
        </div>
        {needsProperties && (
          <p className="text-right text-xs text-warning-700">
            Choose at least one property, or pick all properties.
          </p>
        )}
      </form>
    </SlideOver>
  );
}

function AccessSheet({
  pgId,
  member,
  properties,
  onClose,
}: {
  pgId: string;
  member: OrgMember | null;
  properties: Property[];
  onClose: () => void;
}) {
  const save = useSetMemberPropertyAccess(pgId);
  const [draft, setDraft] = useState<AccessValue | null>(null);
  const value: AccessValue = draft ?? {
    hasAllProperties: member?.hasAllProperties !== false,
    propertyIds: member?.propertyIds ?? [],
  };
  const invalid = !value.hasAllProperties && value.propertyIds.length === 0;

  function close() {
    setDraft(null);
    onClose();
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!member) return;
    try {
      await save.mutateAsync({
        memberId: member.id,
        hasAllProperties: value.hasAllProperties,
        propertyIds: value.hasAllProperties ? [] : value.propertyIds,
      });
      close();
    } catch {
      // Reason already shown.
    }
  }

  return (
    <SlideOver
      open={!!member}
      onClose={close}
      title={
        member ? `Property access · ${fullName(member)}` : "Property access"
      }
    >
      <form onSubmit={submit} className="space-y-5">
        <PropertyAccessFields
          properties={properties}
          value={value}
          onChange={setDraft}
        />
        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" disabled={invalid || save.isPending}>
            {save.isPending ? "Saving…" : "Save access"}
          </Button>
        </div>
        {invalid && (
          <p className="text-right text-xs text-warning-700">
            Choose at least one property, or pick all properties.
          </p>
        )}
      </form>
    </SlideOver>
  );
}

export function TeamPanel({ pgId }: { pgId: string }) {
  const { data: session } = useSession();
  const membersQuery = useMembers(pgId);
  const propertiesQuery = useProperties(pgId);
  const subscription = useSubscription(pgId);
  const access = usePlanAccess(pgId);
  const updateRole = useUpdateMemberRole(pgId);
  const removeMember = useRemoveMember(pgId);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [accessFor, setAccessFor] = useState<OrgMember | null>(null);
  const [removing, setRemoving] = useState<OrgMember | null>(null);

  const members = useMemo(() => membersQuery.data ?? [], [membersQuery.data]);
  const properties = useMemo(
    () => propertiesQuery.data ?? [],
    [propertiesQuery.data],
  );
  const userId = session?.user?.id;
  const me = members.find((member) => member.user.id === userId);
  const isOwner = me?.role.code === "OWNER";

  const canInvite = access.has("MEMBER_INVITE");
  const canChangeRoles = access.has("MEMBER_ROLE_UPDATE");
  const seatLimit = subscription.data?.plan.memberLimit;
  const seatsUsed = members.length;
  const seatsFull =
    typeof seatLimit === "number" && seatLimit > 0 && seatsUsed >= seatLimit;

  if (membersQuery.isLoading) return <TableSkeleton rows={4} />;

  return (
    <Card className="mt-6 max-w-5xl">
      <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <CardTitle className="text-lg">Team</CardTitle>
          <p className="mt-1 text-sm text-slate-500">
            {seatsUsed} of {formatLimit(seatLimit)} accounts used
            {seatLimit === 0 ? "" : ", including pending invitations"}.
          </p>
        </div>
        {isOwner && canInvite && (
          <Button
            onClick={() => setInviteOpen(true)}
            disabled={seatsFull}
            title={
              seatsFull
                ? "Your plan has no free accounts left. Upgrade to add more."
                : undefined
            }
          >
            <UserPlus className="mr-2 h-4 w-4" />
            Invite team member
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {!canInvite && (
          <div className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              Inviting staff comes with the Pro plan and above.{" "}
              <Link
                href={`/${pgId}/subscription#plans`}
                className="font-medium text-primary-700 underline"
              >
                View plans
              </Link>
            </p>
          </div>
        )}
        {canInvite && seatsFull && (
          <div className="rounded-md border border-warning-200 bg-warning-50 p-3 text-sm text-warning-700">
            All {seatLimit} accounts on your plan are in use.{" "}
            <Link
              href={`/${pgId}/subscription#plans`}
              className="font-medium underline"
            >
              Upgrade to add more
            </Link>
            , or remove someone first.
          </div>
        )}
        {me && !isOwner && (
          <p className="text-sm text-slate-500">
            Only an owner can invite people or change the team.
          </p>
        )}

        {members.length === 0 ? (
          <EmptyState
            title="No team members yet"
            description="People you invite will show up here."
          />
        ) : (
          <ul className="divide-y divide-slate-100 rounded-md border border-slate-200">
            {members.map((member) => {
              const isSelf = member.user.id === userId;
              const pending = member.acceptedAt === null;
              const canEdit = isOwner && !isSelf;
              return (
                <li
                  key={member.id}
                  className="flex flex-col gap-3 p-4 md:flex-row md:items-center md:justify-between"
                >
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-slate-900">
                      {fullName(member)}
                      {isSelf && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-normal text-slate-600">
                          You
                        </span>
                      )}
                      {pending && (
                        <span className="rounded-full border border-warning-200 bg-warning-100 px-2 py-0.5 text-xs font-normal text-warning-700">
                          Invitation pending
                        </span>
                      )}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {member.user.email}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                      {accessSummary(member, properties)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {canEdit && canChangeRoles ? (
                      <select
                        aria-label={`Role for ${fullName(member)}`}
                        className={`${fieldClass} h-9 w-40`}
                        value={member.role.code}
                        disabled={updateRole.isPending}
                        onChange={(event) =>
                          updateRole.mutate({
                            memberId: member.id,
                            roleCode: event.target.value as OrgRole,
                          })
                        }
                      >
                        {ROLE_OPTIONS.map((role) => (
                          <option key={role.code} value={role.code}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span
                        className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700"
                        title={
                          canEdit && !canChangeRoles
                            ? "Changing roles needs the Business plan."
                            : undefined
                        }
                      >
                        {roleLabel(member.role.code)}
                      </span>
                    )}
                    {canEdit && member.role.code === "STAFF" && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setAccessFor(member)}
                      >
                        Property access
                      </Button>
                    )}
                    {canEdit && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Remove ${fullName(member)}`}
                        onClick={() => setRemoving(member)}
                      >
                        <Trash2 className="h-4 w-4 text-danger-600" />
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {isOwner && canInvite && !canChangeRoles && (
          <p className="text-xs text-slate-500">
            Changing someone&apos;s role after inviting them comes with the
            Business plan.
          </p>
        )}
      </CardContent>

      <InviteSheet
        pgId={pgId}
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        properties={properties}
        canChooseRole={canChangeRoles}
      />
      <AccessSheet
        key={accessFor?.id ?? "none"}
        pgId={pgId}
        member={accessFor}
        properties={properties}
        onClose={() => setAccessFor(null)}
      />
      <ConfirmDialog
        open={!!removing}
        onOpenChange={(open) => {
          if (!open) setRemoving(null);
        }}
        title="Remove this team member?"
        description={
          removing
            ? `${fullName(removing)} loses access to this organization straight away and their seat is freed. Their past activity stays in your records.`
            : undefined
        }
        confirmLabel="Remove"
        variant="destructive"
        loading={removeMember.isPending}
        onConfirm={async () => {
          if (!removing) return;
          try {
            await removeMember.mutateAsync(removing.id);
          } catch {
            // Reason already shown.
          }
        }}
      />
    </Card>
  );
}
