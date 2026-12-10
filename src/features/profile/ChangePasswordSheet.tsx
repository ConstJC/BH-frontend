"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { SlideOver } from "@/components/common/SlideOver";
import { changePassword } from "@/lib/api/auth.api";
import { getApiError } from "@/lib/api/client";
import { changePasswordSchema } from "@/lib/validations/auth.schema";

const FIELDS = [
  {
    key: "currentPassword",
    label: "Current password",
    auto: "current-password",
  },
  { key: "newPassword", label: "New password", auto: "new-password" },
  {
    key: "confirmPassword",
    label: "Confirm new password",
    auto: "new-password",
  },
] as const;

const empty = { currentPassword: "", newPassword: "", confirmPassword: "" };

export function ChangePasswordSheet({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: changePassword,
    onSuccess: async () => {
      toast.success("Password changed. Please sign in again.");
      // The server revoked every session, so staying signed in would only
      // fail on the next token refresh.
      await signOut({ callbackUrl: "/login" });
    },
    // A wrong current password is shown on its field, not just as a toast.
    onError: (e) => {
      const message = getApiError(e).message;
      if (/current password/i.test(message)) {
        setErrors({ currentPassword: message });
      } else {
        toast.error(message);
      }
    },
  });

  function close() {
    setForm(empty);
    setErrors({});
    onClose();
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse(form);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const i of parsed.error.issues)
        next[String(i.path[0])] ??= i.message;
      setErrors(next);
      return;
    }
    setErrors({});
    mutation.mutate({
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
    });
  }

  return (
    <SlideOver
      open={open}
      onClose={close}
      title="Change Password"
      className="w-full sm:max-w-md"
    >
      <form className="space-y-5" onSubmit={submit} noValidate>
        <p className="text-sm text-slate-600">
          Use at least 8 characters with an uppercase letter, a lowercase
          letter, a number and a special character (@$!%*?&). You will be signed
          out on all devices afterwards.
        </p>
        {FIELDS.map(({ key, label, auto }) => (
          <div key={key} className="space-y-1.5">
            <label
              htmlFor={`pw-${key}`}
              className="text-sm font-medium text-slate-700"
            >
              {label}
            </label>
            <input
              id={`pw-${key}`}
              type="password"
              autoComplete={auto}
              value={form[key]}
              onChange={(e) =>
                setForm((p) => ({ ...p, [key]: e.target.value }))
              }
              className="h-10 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-primary-500"
            />
            {errors[key] && (
              <p className="text-xs text-danger-600">{errors[key]}</p>
            )}
          </div>
        ))}
        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={close}
            disabled={mutation.isPending}
            className="h-10 rounded-md border border-slate-200 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={mutation.isPending}
            className="h-10 rounded-md bg-primary-700 px-4 text-sm font-semibold text-white hover:bg-primary-600 disabled:opacity-50"
          >
            {mutation.isPending ? "Changing…" : "Change password"}
          </button>
        </div>
      </form>
    </SlideOver>
  );
}
