import { z } from "zod";

export const overridePlanSchema = z.object({
  plan: z.enum(["FREE", "BASIC", "PRO"], { message: "Select a plan" }),
});
export type OverridePlanDto = z.infer<typeof overridePlanSchema>;

export const extendSubscriptionSchema = z.object({
  newPeriodEnd: z.string().min(1, "Select a date"),
});
export type ExtendSubscriptionDto = z.infer<typeof extendSubscriptionSchema>;

export const changeUserTypeSchema = z.object({
  userType: z.enum(["SYSTEM_ADMIN", "LANDLORD", "TENANT"]),
});
export type ChangeUserTypeDto = z.infer<typeof changeUserTypeSchema>;

export const suspendOrgSchema = z.object({
  status: z.enum(["ACTIVE", "SUSPENDED"]),
  reason: z.string().optional(),
});
export type SuspendOrgDto = z.infer<typeof suspendOrgSchema>;

export const addonSchema = z
  .object({
    name: z.string().min(1, "Name is required"),
    category: z.enum([
      "internet",
      "utility",
      "parking",
      "laundry",
      "security",
      "pet",
      "amenity",
    ]),
    billingType: z.enum(["FIXED_AMENITY", "FLAT_FEE", "METERED"]),
    defaultRate: z.number().positive().optional(),
    unitOfMeasure: z.string().optional(),
  })
  .refine((d) => d.billingType !== "METERED" || !!d.unitOfMeasure, {
    message: "Unit of measure is required for metered add-ons",
    path: ["unitOfMeasure"],
  });
export type AddonDto = z.infer<typeof addonSchema>;

export const subscriptionPlanSchema = z.object({
  name: z.string().min(1, "Plan name is required"),
  priceAmount: z.number().min(0, "Price must be 0 or more"),
  maxUnits: z.number().int().min(0, "Max units must be 0 or more"),
  maxUnitsPerProperty: z
    .number()
    .int()
    .min(0, "Max units per property must be 0 or more"),
  maxProperties: z.number().int().min(0, "Max properties must be 0 or more"),
  maxTenants: z.number().int().min(0, "Max tenants must be 0 or more"),
  menuCodes: z.array(z.string()).default([]),
  permissionCodes: z.array(z.string()).default([]),
});
export type SubscriptionPlanDto = z.infer<typeof subscriptionPlanSchema>;

export const createAdminPropertyGroupSchema = z.object({
  groupName: z
    .string()
    .trim()
    .min(2, "Property group name is required")
    .max(255, "Property group name is too long"),
  currencyCode: z
    .string()
    .trim()
    .min(3, "Currency code must be at least 3 characters")
    .max(10, "Currency code is too long"),
  timezone: z
    .string()
    .trim()
    .min(2, "Timezone is required")
    .max(64, "Timezone is too long"),
  ownerFirstName: z.string().trim().min(2, "First name is required").max(50),
  ownerLastName: z.string().trim().min(2, "Last name is required").max(50),
  ownerEmail: z.string().trim().email("Enter a valid email address"),
});
export type CreateAdminPropertyGroupDto = z.infer<
  typeof createAdminPropertyGroupSchema
>;

const createAdminUserPropertyGroupSchema = z.object({
  groupName: z
    .string()
    .trim()
    .min(2, "Property group name is required")
    .max(255, "Property group name is too long"),
  currencyCode: z
    .string()
    .trim()
    .min(3, "Currency code must be at least 3 characters")
    .max(10, "Currency code is too long"),
  timezone: z
    .string()
    .trim()
    .min(2, "Timezone is required")
    .max(64, "Timezone is too long"),
});

export const createAdminUserSchema = z
  .object({
    firstName: z
      .string()
      .trim()
      .min(2, "First name is required")
      .max(50, "First name is too long"),
    lastName: z
      .string()
      .trim()
      .min(2, "Last name is required")
      .max(50, "Last name is too long"),
    email: z.string().trim().email("Enter a valid email address"),
    sendInvite: z.boolean(),
    password: z.string().max(128, "Password is too long").optional(),
    role: z.enum(["ADMIN", "USER"]),
    userType: z.enum(["SYSTEM_ADMIN", "LANDLORD", "TENANT"]),
    isActive: z.boolean(),
    phone: z
      .string()
      .trim()
      .max(32, "Phone number is too long")
      .optional()
      .or(z.literal("")),
    propertyGroup: createAdminUserPropertyGroupSchema.optional(),
  })
  .superRefine((value, ctx) => {
    if (!value.sendInvite && (value.password ?? "").length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password must be at least 8 characters",
        path: ["password"],
      });
    }
    if (value.userType === "LANDLORD" && !value.propertyGroup) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Property group details are required for landlord users",
        path: ["propertyGroup"],
      });
    }
  });
export type CreateAdminUserDto = z.infer<typeof createAdminUserSchema>;

export const editAdminUserSchema = z.object({
  firstName: z.string().trim().min(2, "First name is required").max(50),
  lastName: z.string().trim().min(2, "Last name is required").max(50),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(32, "Phone number is too long"),
  role: z.enum(["ADMIN", "USER"]),
  userType: z.enum(["SYSTEM_ADMIN", "LANDLORD", "TENANT"]),
});
export type EditAdminUserDto = z.infer<typeof editAdminUserSchema>;

const accessScope = z.enum(["SYSTEM_ADMIN", "LANDLORD", "BOTH"]);
const accessCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z][A-Z0-9_]{1,63}$/, "Use UPPER_SNAKE_CASE, 2-64 characters");

export const accessMenuSchema = z.object({
  code: accessCode,
  label: z.string().trim().min(1, "Label is required").max(100),
  scope: accessScope,
  routePattern: z
    .string()
    .trim()
    .regex(/^\//, 'Route must start with "/"')
    .max(200),
  sortOrder: z.number().int().min(0).max(10000),
  isVisible: z.boolean(),
});
export type AccessMenuDto = z.infer<typeof accessMenuSchema>;

export const accessRoleSchema = z.object({
  code: accessCode,
  name: z.string().trim().min(1, "Name is required").max(100),
  scope: accessScope,
  description: z.string().trim().max(500).optional(),
});
export type AccessRoleDto = z.infer<typeof accessRoleSchema>;
