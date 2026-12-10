"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { z } from "zod";
import { StatusBadge } from "@/components/common/StatusBadge";
import { getApiError } from "@/lib/api/client";
import { profileApi, type MyProfile } from "@/lib/api/profile.api";
import { formatDate } from "@/lib/utils";

// Mirrors the API's UpdateUserDto: 2-50 characters each.
const nameField = (label: string) =>
  z
    .string()
    .trim()
    .min(2, `${label} must be at least 2 characters`)
    .max(50, `${label} must not exceed 50 characters`);
const profileSchema = z.object({
  firstName: nameField("First name"),
  lastName: nameField("Last name"),
});

const input =
  "h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500 disabled:bg-slate-50 disabled:text-slate-500";

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-center">
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </dt>
      <dd className="mt-1 text-sm text-slate-900">{value}</dd>
    </div>
  );
}

export function ProfileCard() {
  const qc = useQueryClient();
  const query = useQuery({
    queryKey: ["myProfile"],
    queryFn: profileApi.getMe,
  });
  const [editing, setEditing] = useState(false);

  const save = useMutation({
    mutationFn: profileApi.updateMe,
    onSuccess: (profile) => {
      qc.setQueryData(["myProfile"], profile);
      toast.success("Profile updated");
      setEditing(false);
    },
    onError: (e) => toast.error(getApiError(e).message),
  });

  if (query.isLoading) {
    return <div className="h-72 animate-pulse rounded-xl bg-slate-100" />;
  }
  if (!query.data) {
    return (
      <p className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-600">
        Could not load your profile. Refresh the page to try again.
      </p>
    );
  }
  const profile = query.data;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="flex flex-col items-center text-center">
        <div
          aria-hidden
          className="flex h-20 w-20 items-center justify-center rounded-full bg-primary-100 text-2xl font-semibold text-primary-700"
        >
          {(profile.firstName[0] ?? "") + (profile.lastName[0] ?? "")}
        </div>
        <h2 className="mt-4 text-xl font-semibold text-slate-900">
          {profile.firstName} {profile.lastName}
        </h2>
        <p className="text-sm text-slate-500">{profile.email}</p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <StatusBadge status={profile.role} />
          <StatusBadge status={profile.userType} />
          <StatusBadge
            status={profile.isEmailVerified ? "USER_ACTIVE" : "USER_UNVERIFIED"}
          />
        </div>
      </div>

      <div className="mt-6 border-t border-slate-100 pt-6">
        {editing ? (
          <EditForm
            profile={profile}
            saving={save.isPending}
            onCancel={() => setEditing(false)}
            onSave={(v) => save.mutate(v)}
          />
        ) : (
          <>
            {/* A lone last item spans both columns so it stays centered. */}
            <dl className="grid grid-cols-1 gap-5 sm:grid-cols-2 sm:[&>*:last-child:nth-child(odd)]:col-span-2">
              <Detail label="First name" value={profile.firstName} />
              <Detail label="Last name" value={profile.lastName} />
              <Detail label="Email" value={profile.email} />
              <Detail label="Phone" value={profile.phone ?? "Not set"} />
              <Detail
                label="Member since"
                value={formatDate(profile.createdAt)}
              />
            </dl>
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="h-10 rounded-md bg-primary-700 px-5 text-sm font-semibold text-white hover:bg-primary-600"
              >
                Edit profile
              </button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

function EditForm({
  profile,
  saving,
  onCancel,
  onSave,
}: {
  profile: MyProfile;
  saving: boolean;
  onCancel: () => void;
  onSave: (v: { firstName: string; lastName: string }) => void;
}) {
  const [form, setForm] = useState({
    firstName: profile.firstName,
    lastName: profile.lastName,
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = profileSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues)
        next[String(i.path[0])] ??= i.message;
      setErrors(next);
      return;
    }
    setErrors({});
    onSave(parsed.data);
  }

  return (
    <form onSubmit={submit} className="mx-auto max-w-md space-y-4">
      {(["firstName", "lastName"] as const).map((key) => (
        <div key={key} className="space-y-1.5">
          <label
            htmlFor={`profile-${key}`}
            className="text-sm font-medium text-slate-700"
          >
            {key === "firstName" ? "First name" : "Last name"}
          </label>
          <input
            id={`profile-${key}`}
            value={form[key]}
            onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.value }))}
            className={input}
            autoFocus={key === "firstName"}
          />
          {errors[key] && (
            <p className="text-xs text-danger-600">{errors[key]}</p>
          )}
        </div>
      ))}
      <div className="space-y-1.5">
        <label
          htmlFor="profile-email"
          className="text-sm font-medium text-slate-700"
        >
          Email
        </label>
        <input
          id="profile-email"
          value={profile.email}
          disabled
          className={input}
        />
        <p className="text-xs text-slate-500">
          Email and phone can&apos;t be changed here.
        </p>
      </div>
      <div className="flex justify-center gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className="h-10 rounded-md border border-slate-200 px-5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="h-10 rounded-md bg-primary-700 px-5 text-sm font-semibold text-white hover:bg-primary-600 disabled:opacity-50"
        >
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}
