"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SearchSelect } from "@/components/ui/search-select";
import { useAdminUsers } from "@/features/admin/hooks/useAdminUsers";
import { useCan } from "@/features/admin/hooks/useAdminAccess";
import { ADMIN_PERMISSION } from "@/lib/api/admin-access.api";
import { useCreateAdminPropertyGroup } from "@/features/admin/hooks/usePropertyGroups";
import {
  createAdminPropertyGroupSchema,
  type CreateAdminPropertyGroupDto,
} from "@/lib/validations/admin.schema";

interface CreatePropertyGroupSheetProps {
  open: boolean;
  onClose: () => void;
}

const defaultValues: CreateAdminPropertyGroupDto = {
  groupName: "",
  currencyCode: "PHP",
  timezone: "Asia/Manila",
  ownerUserId: "",
};

export function CreatePropertyGroupSheet({
  open,
  onClose,
}: CreatePropertyGroupSheetProps) {
  const createMutation = useCreateAdminPropertyGroup();
  const {
    register,
    handleSubmit,
    reset,
    control,
    setValue,
    formState: { errors },
  } = useForm<CreateAdminPropertyGroupDto>({
    resolver: zodResolver(createAdminPropertyGroupSchema),
    defaultValues,
  });

  const ownerUserId = useWatch({ control, name: "ownerUserId" });
  // ponytail: one page of 1000 filtered in the browser; server search when there are more.
  const landlords = useAdminUsers({
    userType: "LANDLORD",
    page: 1,
    limit: 1000,
  });
  // A landlord can create only one group, so those who have one are left out.
  const owners = (landlords.data?.data ?? []).filter(
    (user) => !user._count?.propertyGroups,
  );

  const handleClose = () => {
    reset(defaultValues);
    onClose();
  };

  const onSubmit = async (values: CreateAdminPropertyGroupDto) => {
    const payload: CreateAdminPropertyGroupDto = {
      ...values,
      ownerUserId: values.ownerUserId || undefined,
      groupName: values.groupName.trim(),
      currencyCode: values.currencyCode.trim().toUpperCase(),
      timezone: values.timezone.trim(),
    };
    await createMutation.mutateAsync(payload);
    handleClose();
  };

  return (
    <SlideOver open={open} onClose={handleClose} title="Create Property Group">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        <div className="space-y-1.5">
          <Label htmlFor="groupName">Group Name</Label>
          <Input id="groupName" {...register("groupName")} />
          {errors.groupName && (
            <p className="text-xs text-danger-600">
              {errors.groupName.message}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="currencyCode">Currency Code</Label>
            <Input id="currencyCode" {...register("currencyCode")} />
            {errors.currencyCode && (
              <p className="text-xs text-danger-600">
                {errors.currencyCode.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="timezone">Timezone</Label>
            <Input id="timezone" {...register("timezone")} />
            {errors.timezone && (
              <p className="text-xs text-danger-600">
                {errors.timezone.message}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ownerUserId">Owner (optional)</Label>
          <SearchSelect
            id="ownerUserId"
            placeholder={
              landlords.isLoading ? "Loading..." : "Search landlords"
            }
            emptyText="No landlord without a property group"
            value={ownerUserId ?? ""}
            onChange={(id) =>
              setValue("ownerUserId", id, { shouldValidate: true })
            }
            options={[
              { value: "", label: "No owner yet" },
              ...owners.map((user) => ({
                value: user.id,
                label: `${user.firstName} ${user.lastName}`,
                description: user.email,
              })),
            ]}
          />
          <p className="text-xs text-slate-500">
            Only landlords without a property group are listed. Add new
            landlords under Users.
          </p>
          {errors.ownerUserId && (
            <p className="text-xs text-danger-600">
              {errors.ownerUserId.message}
            </p>
          )}
        </div>

        <div className="flex gap-3 pt-2">
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Creating..." : "Create Property Group"}
          </Button>
        </div>
      </form>
    </SlideOver>
  );
}

export function CreatePropertyGroupButton() {
  const [open, setOpen] = useState(false);
  const can = useCan();
  if (!can(ADMIN_PERMISSION.ORG_CREATE)) return null;

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="mr-2 h-4 w-4" />
        Add Property Group
      </Button>
      <CreatePropertyGroupSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}
