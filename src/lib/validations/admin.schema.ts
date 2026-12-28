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
  /** Set when a plan is created; the server refuses to change it later. */
  billingInterval: z.enum(["MONTHLY", "ANNUAL"]).optional(),
  /** The original price, shown crossed out. Null clears it. */
  compareAtAmount: z
    .number()
    .min(0, "Original price must be 0 or more")
    .nullable()
    .optional(),
  trialDays: z
    .number()
    .int("Trial days must be a whole number")
    .min(0, "Trial days must be 0 or more")
    .max(365, "A trial can be at most 365 days")
    .optional(),
  tagline: z
    .string()
    .max(160, "Keep the tagline under 160 characters")
    .optional(),
  highlightLabel: z
    .string()
    .max(40, "Keep the label under 40 characters")
    .optional(),
  isPublic: z.boolean().optional(),
  sortOrder: z
    .number()
    .int()
    .min(0, "Display order must be 0 or more")
    .optional(),
  maxUnits: z.number().int().min(0, "Max spaces must be 0 or more"),
  maxUnitsPerProperty: z
    .number()
    .int()
    .min(0, "Max spaces per property must be 0 or more"),
  maxProperties: z.number().int().min(0, "Max properties must be 0 or more"),
  maxTenants: z.number().int().min(0, "Max tenants must be 0 or more"),
  maxMembers: z
    .number()
    .int()
    .min(0, "Staff accounts must be 0 or more")
    .optional(),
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
  ownerUserId: z.string().optional(),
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
    /** RentHub team roles: at least one for a team member, none otherwise. */
    accessRoleIds: z.array(z.string()),
    // Landlord only. The business fields are checked below, and only when the
    // form actually shows them.
    setUpBusiness: z.boolean(),
    businessMode: z.enum(["new", "existing"]),
    propertyGroupId: z.string().optional(),
    propertyGroup: z
      .object({
        groupName: z.string(),
        currencyCode: z.string(),
        timezone: z.string(),
      })
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (value.userType === "SYSTEM_ADMIN" && value.accessRoleIds.length < 1) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Choose at least one team role",
        path: ["accessRoleIds"],
      });
    }
    if (!value.sendInvite && (value.password ?? "").length < 8) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password must be at least 8 characters",
        path: ["password"],
      });
    }
    if (value.userType !== "LANDLORD" || !value.setUpBusiness) return;
    if (value.businessMode === "existing") {
      if (!value.propertyGroupId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Choose a property group",
          path: ["propertyGroupId"],
        });
      }
      return;
    }
    const business = createAdminUserPropertyGroupSchema.safeParse(
      value.propertyGroup,
    );
    for (const issue of business.error?.issues ?? []) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: issue.message,
        path: ["propertyGroup", ...issue.path],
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
  accessRoleIds: z.array(z.string()),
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
