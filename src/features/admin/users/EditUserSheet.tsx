"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useSession } from "next-auth/react";
import { useForm, useWatch } from "react-hook-form";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  useAdminUserDetails,
  useUpdateAdminUser,
} from "@/features/admin/hooks/useAdminUsers";
import {
  editAdminUserSchema,
  type EditAdminUserDto,
} from "@/lib/validations/admin.schema";
import { formatDate } from "@/lib/utils";
import type { AdminUser } from "@/types/domain.types";
import { UserAccessSummary } from "./UserAccessSummary";

interface EditUserSheetProps {
  user: AdminUser | null;
  open: boolean;
  onClose: () => void;
}

export function EditUserSheet({ user, open, onClose }: EditUserSheetProps) {
  const updateMutation = useUpdateAdminUser();
  const { data: session } = useSession();
  const { data: details } = useAdminUserDetails(user?.id, open);
  const isSelf = !!user && session?.user?.id === user.id;
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<EditAdminUserDto>({ resolver: zodResolver(editAdminUserSchema) });
  const role = useWatch({ control, name: "role" });
  const userType = useWatch({ control, name: "userType" });

  useEffect(() => {
    if (user && open) {
      reset({
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone ?? "",
        role: user.role,
        userType: user.userType,
      });
    }
  }, [user, open, reset]);

  // Email is a login identity: only editable while the invite is unaccepted.
  const emailEditable = user?.inviteStatus != null;

  const onSubmit = async (values: EditAdminUserDto) => {
    if (!user) return;
    await updateMutation.mutateAsync({
      id: user.id,
      data: {
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone,
        ...(isSelf ? {} : { role: values.role, userType: values.userType }),
        ...(emailEditable && values.email !== user.email
          ? { email: values.email }
          : {}),
      },
    });
    onClose();
  };

  return (
    <SlideOver open={open} onClose={onClose} title="Edit User">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="editFirstName">First name</Label>
            <Input id="editFirstName" {...register("firstName")} />
            {errors.firstName && (
              <p className="text-xs text-danger-600">
                {errors.firstName.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="editLastName">Last name</Label>
            <Input id="editLastName" {...register("lastName")} />
            {errors.lastName && (
              <p className="text-xs text-danger-600">
                {errors.lastName.message}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="editEmail">Email</Label>
          <Input
            id="editEmail"
            type="email"
            disabled={!emailEditable}
            {...register("email")}
          />
          <p className="text-xs text-slate-500">
            {emailEditable
              ? "Changing the email sends a new invitation to the new address and cancels the old link."
              : "Email can't be changed once the account is set up."}
          </p>
          {errors.email && (
            <p className="text-xs text-danger-600">{errors.email.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="editPhone">Phone (optional)</Label>
          <Input id="editPhone" {...register("phone")} />
          {errors.phone && (
            <p className="text-xs text-danger-600">{errors.phone.message}</p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="editRole">Account role</Label>
            <OptionSelect
              id="editRole"
              disabled={isSelf}
              value={role ?? ""}
              {...register("role")}
              className="w-full"
            >
              <option value="ADMIN">Admin</option>
              <option value="USER">User</option>
            </OptionSelect>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="editUserType">User type</Label>
            <OptionSelect
              id="editUserType"
              disabled={isSelf}
              value={userType ?? ""}
              {...register("userType")}
              className="w-full"
            >
              <option value="SYSTEM_ADMIN">System Admin</option>
              <option value="LANDLORD">Landlord</option>
              <option value="TENANT">Tenant</option>
            </OptionSelect>
          </div>
        </div>
        {isSelf && (
          <p className="text-xs text-slate-500">
            You can&apos;t change your own role or user type.
          </p>
        )}

        {user?.inviteStatus && user.inviteExpiresAt && (
          <p className="text-xs text-slate-500">
            {user.inviteStatus === "EXPIRED"
              ? "Invitation expired on "
              : "Invitation expires on "}
            {formatDate(user.inviteExpiresAt)}.
          </p>
        )}

        {details && (
          <section className="space-y-2 border-t border-slate-200 pt-4">
            <h3 className="text-sm font-semibold text-slate-900">
              Property groups &amp; access (read-only)
            </h3>
            <UserAccessSummary details={details} />
          </section>
        )}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={updateMutation.isPending}>
            {updateMutation.isPending ? "Saving..." : "Save changes"}
          </Button>
        </div>
      </form>
    </SlideOver>
  );
}
