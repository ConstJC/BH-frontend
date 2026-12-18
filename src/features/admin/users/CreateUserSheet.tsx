"use client";
import { OptionSelect } from "@/components/ui/option-select";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { useCreateAdminUser } from "@/features/admin/hooks/useAdminUsers";
import {
  createAdminUserSchema,
  type CreateAdminUserDto,
} from "@/lib/validations/admin.schema";

interface CreateUserSheetProps {
  open: boolean;
  onClose: () => void;
}

const defaultValues: CreateAdminUserDto = {
  firstName: "",
  lastName: "",
  email: "",
  sendInvite: true,
  password: "",
  role: "ADMIN",
  userType: "SYSTEM_ADMIN",
  isActive: true,
  phone: "",
  propertyGroup: undefined,
};

const roleTypeOptions: CreateAdminUserDto["role"][] = ["ADMIN", "USER"];
const userTypeOptions: CreateAdminUserDto["userType"][] = [
  "SYSTEM_ADMIN",
  "LANDLORD",
  "TENANT",
];

export function CreateUserSheet({ open, onClose }: CreateUserSheetProps) {
  const createMutation = useCreateAdminUser();
  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors },
  } = useForm<CreateAdminUserDto>({
    resolver: zodResolver(createAdminUserSchema),
    defaultValues,
    shouldUnregister: true,
  });

  const role = useWatch({ control, name: "role" });
  const sendInvite = useWatch({ control, name: "sendInvite" });
  const userType = useWatch({ control, name: "userType" });
  const propertyGroup = useWatch({ control, name: "propertyGroup" });

  // A system admin must have the ADMIN role and everyone else USER; any other
  // pairing makes an account every screen refuses.
  useEffect(() => {
    setValue("role", userType === "SYSTEM_ADMIN" ? "ADMIN" : "USER");
  }, [userType, setValue]);

  useEffect(() => {
    if (userType === "LANDLORD" && !propertyGroup) {
      setValue("propertyGroup", {
        groupName: "",
        currencyCode: "PHP",
        timezone: "Asia/Manila",
      });
      return;
    }
    if (userType !== "LANDLORD" && propertyGroup) {
      setValue("propertyGroup", undefined);
    }
  }, [userType, propertyGroup, setValue]);

  const handleClose = () => {
    reset(defaultValues);
    onClose();
  };

  const onSubmit = async (values: CreateAdminUserDto) => {
    const payload: CreateAdminUserDto = {
      ...values,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone?.trim() || undefined,
      password: values.sendInvite ? undefined : values.password,
      propertyGroup:
        values.userType === "LANDLORD" && values.propertyGroup
          ? {
              groupName: values.propertyGroup.groupName.trim(),
              currencyCode:
                values.propertyGroup.currencyCode.trim().toUpperCase() || "PHP",
              timezone: values.propertyGroup.timezone.trim() || "Asia/Manila",
            }
          : undefined,
    };

    await createMutation.mutateAsync(payload);
    handleClose();
  };

  return (
    <SlideOver open={open} onClose={handleClose} title="Create User">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="firstName">First name</Label>
            <Input
              id="firstName"
              placeholder="e.g., Juan"
              autoComplete="off"
              {...register("firstName")}
            />
            {errors.firstName && (
              <p className="text-xs text-danger-600">
                {errors.firstName.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lastName">Last name</Label>
            <Input
              id="lastName"
              placeholder="e.g., Dela Cruz"
              autoComplete="off"
              {...register("lastName")}
            />
            {errors.lastName && (
              <p className="text-xs text-danger-600">
                {errors.lastName.message}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            placeholder="e.g., juan@example.com"
            autoComplete="off"
            {...register("email")}
          />
          {errors.email && (
            <p className="text-xs text-danger-600">{errors.email.message}</p>
          )}
        </div>

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-slate-700">
            How should the account be set up?
          </legend>
          {[
            {
              value: true,
              title: "Invite by email",
              hint: "We email a link so the user sets their own password and completes the account.",
            },
            {
              value: false,
              title: "Create directly",
              hint: "You choose the password now. No email is sent.",
            },
          ].map((option) => (
            <label
              key={option.title}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${
                sendInvite === option.value
                  ? "border-primary-500 bg-primary-50"
                  : "border-slate-200"
              }`}
            >
              <input
                type="radio"
                name="setupMode"
                className="mt-0.5 h-4 w-4 text-primary-700"
                checked={sendInvite === option.value}
                onChange={() => setValue("sendInvite", option.value)}
              />
              <span>
                <span className="block font-medium text-slate-900">
                  {option.title}
                </span>
                <span className="block text-xs text-slate-600">
                  {option.hint}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        {!sendInvite && (
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <PasswordInput
              id="password"
              placeholder="At least 8 characters"
              autoComplete="new-password"
              {...register("password")}
            />
            {errors.password && (
              <p className="text-xs text-danger-600">
                {errors.password.message}
              </p>
            )}
          </div>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="phone">Phone (optional)</Label>
          <Input
            id="phone"
            type="tel"
            placeholder="e.g., +63 917 123 4567"
            {...register("phone")}
          />
          {errors.phone && (
            <p className="text-xs text-danger-600">{errors.phone.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="role">Role Type</Label>
          <OptionSelect
            id="role"
            value={role ?? ""}
            {...register("role")}
            className="w-full"
          >
            {roleTypeOptions.map((role) => (
              <option key={role} value={role}>
                {role}
              </option>
            ))}
          </OptionSelect>
          {errors.role && (
            <p className="text-xs text-danger-600">{errors.role.message}</p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="userType">User Type</Label>
          <OptionSelect
            id="userType"
            value={userType ?? ""}
            {...register("userType")}
            className="w-full"
          >
            {userTypeOptions.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </OptionSelect>
          {errors.userType && (
            <p className="text-xs text-danger-600">{errors.userType.message}</p>
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            {...register("isActive")}
            className="h-4 w-4 rounded border-slate-300 text-primary-700"
          />
          Active account
        </label>

        {userType === "LANDLORD" ? (
          <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-semibold text-slate-900">
              Property Group
            </p>

            {errors.propertyGroup?.message && (
              <p className="text-xs text-danger-600">
                {errors.propertyGroup.message}
              </p>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="propertyGroup.groupName">Group name</Label>
              <Input
                id="propertyGroup.groupName"
                placeholder="e.g., Dela Cruz Rentals"
                {...register("propertyGroup.groupName")}
              />
              {errors.propertyGroup?.groupName && (
                <p className="text-xs text-danger-600">
                  {errors.propertyGroup.groupName.message}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="propertyGroup.currencyCode">
                  Currency Code
                </Label>
                <Input
                  id="propertyGroup.currencyCode"
                  placeholder="e.g., PHP"
                  {...register("propertyGroup.currencyCode")}
                />
                {errors.propertyGroup?.currencyCode && (
                  <p className="text-xs text-danger-600">
                    {errors.propertyGroup.currencyCode.message}
                  </p>
                )}
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="propertyGroup.timezone">Timezone</Label>
                <Input
                  id="propertyGroup.timezone"
                  placeholder="e.g., Asia/Manila"
                  {...register("propertyGroup.timezone")}
                />
                {errors.propertyGroup?.timezone && (
                  <p className="text-xs text-danger-600">
                    {errors.propertyGroup.timezone.message}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : null}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Creating..." : "Create User"}
          </Button>
        </div>
      </form>
    </SlideOver>
  );
}

export function AddUserButton() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        Add User
      </Button>
      <CreateUserSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
