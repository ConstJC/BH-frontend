import { apiClient } from "./client";
import type { UserRole, UserType } from "@/types/domain.types";

export interface MyProfile {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  role: UserRole;
  userType: UserType;
  isEmailVerified: boolean;
  createdAt: string;
}

export const profileApi = {
  getMe: () =>
    apiClient.get<{ data: MyProfile }>("/users/me").then((r) => r.data.data),
  // The API only accepts first and last name here; email and phone are not
  // self-editable (an email change would need re-verification).
  updateMe: (body: { firstName: string; lastName: string }) =>
    apiClient
      .patch<{ data: MyProfile }>("/users/me", body)
      .then((r) => r.data.data),
};
