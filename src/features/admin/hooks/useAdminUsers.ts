import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { adminApi, type UserFilters } from "@/lib/api/admin.api";
import type { UserRole, UserType } from "@/types/domain.types";
import type { CreateAdminUserDto } from "@/lib/validations/admin.schema";

export const adminUserKeys = {
  all: () => ["adminUsers"] as const,
  list: (f: UserFilters) => ["adminUsers", "list", f] as const,
  details: (id: string) => ["adminUsers", "details", id] as const,
};

export function useAdminUsers(filters: UserFilters) {
  return useQuery({
    queryKey: adminUserKeys.list(filters),
    queryFn: () => adminApi.getUsers(filters),
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  });
}

export function useAdminUserDetails(id?: string, enabled = true) {
  return useQuery({
    queryKey: adminUserKeys.details(id ?? ""),
    queryFn: () => adminApi.getUserDetails(id as string),
    enabled: Boolean(id) && enabled,
    staleTime: 30_000,
  });
}

export function useToggleUserStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      adminApi.updateUser(id, { isActive }),
    onSuccess: (_, { isActive }) => {
      qc.invalidateQueries({ queryKey: adminUserKeys.all() });
      toast.success(isActive ? "Account enabled" : "Account disabled");
    },
    onError: () => toast.error("Failed to update user status"),
  });
}

export function useUpdateUserType() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, userType }: { id: string; userType: UserType }) =>
      adminApi.updateUser(id, { userType }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminUserKeys.all() });
      toast.success("User type updated");
    },
    onError: () => toast.error("Failed to update user type"),
  });
}

export function useCreateAdminUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateAdminUserDto) => adminApi.createUser(data),
    onSuccess: (
      created: { inviteEmailSent?: boolean; inviteRequested?: boolean },
      vars,
    ) => {
      qc.invalidateQueries({ queryKey: adminUserKeys.all() });
      if (vars.userType === "LANDLORD") {
        qc.invalidateQueries({ queryKey: ["adminPropertyGroups"] });
      }
      if (created?.inviteRequested === false) {
        toast.success(
          "User created. They can sign in with the password you set.",
        );
      } else if (created?.inviteEmailSent === false) {
        toast.warning(
          "User created, but the setup email could not be sent. Use Resend invite.",
        );
      } else {
        toast.success("User created. A setup email was sent.");
      }
    },
    onError: (err: Error) =>
      toast.error(err.message || "Failed to create user"),
  });
}

export function useUpdateAdminUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      data,
    }: {
      id: string;
      data: {
        firstName?: string;
        lastName?: string;
        phone?: string;
        email?: string;
        role?: UserRole;
        userType?: UserType;
      };
    }) => adminApi.updateUser(id, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminUserKeys.all() });
      toast.success("User updated");
    },
    onError: (err: Error) =>
      toast.error(err.message || "Failed to update user"),
  });
}

export function useResendUserInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => adminApi.resendUserInvite(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: adminUserKeys.all() });
      toast.success("Invitation email sent");
    },
    onError: (err: Error) =>
      toast.error(err.message || "Failed to resend invitation"),
  });
}
