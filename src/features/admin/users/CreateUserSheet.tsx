"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { SlideOver } from "@/components/common/SlideOver";
import { SearchSelect } from "@/components/ui/search-select";
import { useAdminPropertyGroups } from "@/features/admin/hooks/usePropertyGroups";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PasswordInput } from "@/components/ui/password-input";
import { useCreateAdminUser } from "@/features/admin/hooks/useAdminUsers";
import { useAdminAccess, useCan } from "@/features/admin/hooks/useAdminAccess";
import { TeamRolePicker } from "@/features/admin/access/TeamRolePicker";
import { ADMIN_PERMISSION } from "@/lib/api/admin-access.api";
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
  accessRoleIds: [],
  setUpBusiness: true,
  businessMode: "new",
  propertyGroupId: "",
  propertyGroup: {
    groupName: "",
    currencyCode: "PHP",
    timezone: "Asia/Manila",
  },
};

/**
 * One plain choice instead of two. The role is not a separate decision: the
 * backend only accepts RentHub team = ADMIN and everyone else = USER, so it is
 * set from this choice below and never shown.
 */
const accountTypes: {
  value: CreateAdminUserDto["userType"];
  title: string;
  hint: string;
}[] = [
  {
    value: "SYSTEM_ADMIN",
    title: "RentHub team",
    hint: "Works for the company. What they can do depends on the team roles you pick.",
  },
  {
    value: "LANDLORD",
    title: "Landlord",
    hint: "Owns properties and rents them out. A business is created for them.",
  },
  {
    value: "TENANT",
    title: "Tenant",
    hint: "Rents a unit. Sees only their own bills and lease.",
  },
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
  });

  const sendInvite = useWatch({ control, name: "sendInvite" });
  const userType = useWatch({ control, name: "userType" });
  const setUpBusiness = useWatch({ control, name: "setUpBusiness" });
  const businessMode = useWatch({ control, name: "businessMode" });
  const propertyGroupId = useWatch({ control, name: "propertyGroupId" });
  const accessRoleIds = useWatch({ control, name: "accessRoleIds" });
  const can = useCan();
  const accessLoaded = !!useAdminAccess().data;
  const canAssignRoles = can(ADMIN_PERMISSION.USER_ASSIGN_ROLE);
  const canPickGroup = can(ADMIN_PERMISSION.ORG_EDIT);
  // ponytail: one page of 1000 filtered in the browser; server search when there are more.
  const groups = useAdminPropertyGroups({ page: 1, limit: 1000 });
  // Adding a team member needs the assign-roles permission; without it the
  // option is not offered, so the form cannot be filled in for nothing.
  const offeredTypes = accountTypes.filter(
    (t) => t.value !== "SYSTEM_ADMIN" || canAssignRoles,
  );

  // A system admin must have the ADMIN role and everyone else USER; any other
  // pairing makes an account every screen refuses.
  useEffect(() => {
    setValue("role", userType === "SYSTEM_ADMIN" ? "ADMIN" : "USER");
  }, [userType, setValue]);

  useEffect(() => {
    if (accessLoaded && !canAssignRoles && userType === "SYSTEM_ADMIN") {
      setValue("userType", "LANDLORD");
    }
  }, [accessLoaded, canAssignRoles, userType, setValue]);

  useEffect(() => {
    if (userType !== "SYSTEM_ADMIN" && accessRoleIds?.length) {
      setValue("accessRoleIds", []);
    }
  }, [userType, accessRoleIds, setValue]);

  const handleClose = () => {
    reset(defaultValues);
    onClose();
  };

  const onSubmit = async ({
    setUpBusiness,
    businessMode,
    ...values
  }: CreateAdminUserDto) => {
    const business =
      values.userType === "LANDLORD" && setUpBusiness ? businessMode : null;
    const payload = {
      ...values,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      email: values.email.trim().toLowerCase(),
      phone: values.phone?.trim() || undefined,
      accessRoleIds:
        values.userType === "SYSTEM_ADMIN" ? values.accessRoleIds : [],
      password: values.sendInvite ? undefined : values.password,
      propertyGroupId:
        business === "existing" ? values.propertyGroupId : undefined,
      propertyGroup:
        business === "new" && values.propertyGroup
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

        <fieldset className="space-y-2">
          <legend className="mb-1 text-sm font-medium text-slate-700">
            What kind of account is this?
          </legend>
          {offeredTypes.map((option) => (
            <label
              key={option.value}
              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${
                userType === option.value
                  ? "border-primary-500 bg-primary-50"
                  : "border-slate-200"
              }`}
            >
              <input
                type="radio"
                name="accountType"
                className="mt-0.5 h-4 w-4 text-primary-700"
                checked={userType === option.value}
                onChange={() => setValue("userType", option.value)}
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
          {errors.userType && (
            <p className="text-xs text-danger-600">{errors.userType.message}</p>
          )}
        </fieldset>

        {userType === "SYSTEM_ADMIN" && (
          <TeamRolePicker
            value={accessRoleIds ?? []}
            onChange={(ids) =>
              setValue("accessRoleIds", ids, { shouldValidate: true })
            }
            error={errors.accessRoleIds?.message}
          />
        )}

        <label className="flex items-start gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            {...register("isActive")}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-700"
          />
          <span>
            <span className="block font-medium text-slate-900">
              Allow sign-in
            </span>
            <span className="block text-xs text-slate-600">
              Turn this off to block the person without deleting them.
            </span>
          </span>
        </label>

        {userType === "LANDLORD" && (
          <label className="flex items-start gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              {...register("setUpBusiness")}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-primary-700"
            />
            <span>
              <span className="block font-medium text-slate-900">
                Set up the landlord&apos;s business
              </span>
              <span className="block text-xs text-slate-600">
                Leave this off to create only the account.
              </span>
            </span>
          </label>
        )}

        {userType === "LANDLORD" && setUpBusiness && (
          <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-sm font-semibold text-slate-900">
              Landlord&apos;s business
            </p>

            {canPickGroup && (
              <div className="flex gap-4 text-sm text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    value="new"
                    {...register("businessMode")}
                  />
                  Create new
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="radio"
                    value="existing"
                    {...register("businessMode")}
                  />
                  Choose existing
                </label>
              </div>
            )}

            {businessMode === "existing" ? (
              <div className="space-y-1.5">
                <Label htmlFor="propertyGroupId">Property group</Label>
                <SearchSelect
                  id="propertyGroupId"
                  placeholder={
                    groups.isLoading ? "Loading..." : "Search property groups"
                  }
                  value={propertyGroupId ?? ""}
                  onChange={(id) =>
                    setValue("propertyGroupId", id, { shouldValidate: true })
                  }
                  options={(groups.data?.data ?? []).map((group) => ({
                    value: group.id,
                    label: group.groupName,
                    description: group.owner
                      ? `Owner: ${group.owner.firstName} ${group.owner.lastName} (${group.owner.email})`
                      : "No owner",
                  }))}
                />
                <p className="text-xs text-slate-600">
                  The landlord becomes the owner, or a co-owner if the group
                  already has one.
                </p>
                {errors.propertyGroupId && (
                  <p className="text-xs text-danger-600">
                    {errors.propertyGroupId.message}
                  </p>
                )}
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="propertyGroup.groupName">Business name</Label>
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
                    <Label htmlFor="propertyGroup.currencyCode">Currency</Label>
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
              </>
            )}
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending
              ? "Creating..."
              : sendInvite
                ? "Create and send invite"
                : "Create user"}
          </Button>
        </div>
      </form>
    </SlideOver>
  );
}

export function AddUserButton() {
  const [open, setOpen] = useState(false);
  const can = useCan();
  if (!can(ADMIN_PERMISSION.USER_CREATE)) return null;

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
