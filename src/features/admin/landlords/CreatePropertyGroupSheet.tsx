"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { SlideOver } from "@/components/common/SlideOver";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  ownerFirstName: "",
  ownerLastName: "",
  ownerEmail: "",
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
    formState: { errors },
  } = useForm<CreateAdminPropertyGroupDto>({
    resolver: zodResolver(createAdminPropertyGroupSchema),
    defaultValues,
  });

  const handleClose = () => {
    reset(defaultValues);
    onClose();
  };

  const onSubmit = async (values: CreateAdminPropertyGroupDto) => {
    const payload: CreateAdminPropertyGroupDto = {
      ...values,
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

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ownerFirstName">Owner First Name</Label>
            <Input id="ownerFirstName" {...register("ownerFirstName")} />
            {errors.ownerFirstName && (
              <p className="text-xs text-danger-600">
                {errors.ownerFirstName.message}
              </p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ownerLastName">Owner Last Name</Label>
            <Input id="ownerLastName" {...register("ownerLastName")} />
            {errors.ownerLastName && (
              <p className="text-xs text-danger-600">
                {errors.ownerLastName.message}
              </p>
            )}
          </div>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="ownerEmail">Owner Email</Label>
          <Input id="ownerEmail" type="email" {...register("ownerEmail")} />
          <p className="text-xs text-slate-500">
            The owner receives an email with a link to set their password.
          </p>
          {errors.ownerEmail && (
            <p className="text-xs text-danger-600">
              {errors.ownerEmail.message}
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
