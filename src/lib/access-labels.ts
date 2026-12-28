/**
 * Plain-language names for the menus and access permissions a plan can include.
 *
 * The catalog the API returns is made for code: `INVOICE_VOID`, `LEASE_COMMIT`.
 * Someone choosing what a plan includes needs to read "Cancel issued invoices"
 * instead. Codes this file does not know fall back to the API description, then
 * to a tidied-up version of the code, so a new permission shows up readable
 * (if blunt) before anyone remembers to add it here.
 */

interface PermissionText {
  label: string;
  /** One line on what ticking it lets someone do. */
  hint: string;
}

const MODULE_LABELS: Record<string, string> = {
  PROPERTIES: "Properties",
  UNITS: "Units and rooms",
  SLOTS: "Bed spaces",
  TENANTS: "Tenants",
  LEASES: "Leases",
  INVOICES: "Invoices",
  PAYMENTS: "Payments",
  DEPOSITS: "Security deposits",
  ADDONS: "Add-ons and extra charges",
  UTILITIES: "Utilities and meter readings",
  REPORTS: "Reports",
  MEMBERS: "Team members",
};

const PERMISSION_TEXT: Record<string, PermissionText> = {
  PROPERTY_VIEW: {
    label: "See properties",
    hint: "Open and browse properties",
  },
  PROPERTY_CREATE: { label: "Add properties", hint: "Register a new property" },
  PROPERTY_UPDATE: {
    label: "Edit properties",
    hint: "Change a property's name, address and details",
  },
  PROPERTY_DELETE: { label: "Remove properties", hint: "Delete a property" },

  UNIT_VIEW: { label: "See units", hint: "Open and browse units and rooms" },
  UNIT_CREATE: { label: "Add units", hint: "Add a unit or room to a property" },
  UNIT_UPDATE: {
    label: "Edit units",
    hint: "Change a unit's details, rent and status",
  },
  UNIT_DELETE: { label: "Remove units", hint: "Delete a unit or room" },

  SLOT_VIEW: { label: "See bed spaces", hint: "Open and browse bed spaces" },
  SLOT_MANAGE: {
    label: "Manage bed spaces",
    hint: "Add, edit and remove bed spaces",
  },

  TENANT_VIEW: { label: "See tenants", hint: "Open tenant profiles" },
  TENANT_CREATE: { label: "Add tenants", hint: "Register a new tenant" },
  TENANT_UPDATE: {
    label: "Edit tenants",
    hint: "Change a tenant's contact details and profile",
  },
  TENANT_DELETE: { label: "Remove tenants", hint: "Delete a tenant" },

  LEASE_VIEW: { label: "See leases", hint: "Open lease agreements" },
  LEASE_CREATE: { label: "Draft new leases", hint: "Start a new lease draft" },
  LEASE_UPDATE: { label: "Edit leases", hint: "Change a lease's terms" },
  LEASE_COMMIT: {
    label: "Activate leases",
    hint: "Turn a draft into an active lease",
  },
  LEASE_TERMINATE: {
    label: "End leases early",
    hint: "Terminate a lease before its end date",
  },
  LEASE_RENEW: { label: "Renew leases", hint: "Extend a lease for a new term" },
  LEASE_CLOSE: {
    label: "Close leases",
    hint: "Finish a lease once the stay is over",
  },

  INVOICE_VIEW: { label: "See invoices", hint: "Open and browse invoices" },
  INVOICE_MANAGE: {
    label: "Edit draft invoices",
    hint: "Change the lines and amounts on a draft",
  },
  INVOICE_ISSUE: {
    label: "Send invoices to tenants",
    hint: "Issue a draft so the tenant owes it",
  },
  INVOICE_VOID: {
    label: "Cancel issued invoices",
    hint: "Void an invoice that was sent by mistake",
  },

  PAYMENT_VIEW: { label: "See payments", hint: "Open and browse payments" },
  PAYMENT_RECORD_MANUAL: {
    label: "Record cash and bank payments",
    hint: "Log a payment received outside the app",
  },
  PAYMENT_CONFIRM: {
    label: "Confirm payments",
    hint: "Approve a payment so it counts toward invoices",
  },
  PAYMENT_REFUND_RECORD: {
    label: "Record refunds",
    hint: "Log money that was paid back to a tenant",
  },
  PAYMENT_REFUND_PROVIDER: {
    label: "Refund through the payment provider (not available yet)",
    hint: "Reserved. RentHub has no online payment provider connected, so refunds are recorded by hand",
  },

  DEPOSIT_VIEW: {
    label: "See security deposits",
    hint: "Open deposits held for tenants",
  },
  DEPOSIT_MANAGE: {
    label: "Manage security deposits",
    hint: "Hold, deduct from and return deposits",
  },

  ADDON_VIEW: {
    label: "See add-ons",
    hint: "Open the list of extra charges",
  },
  ADDON_MANAGE: {
    label: "Manage add-ons",
    hint: "Create and edit extra charges such as parking or Wi-Fi",
  },

  UTILITY_READING_VIEW: {
    label: "See meter readings",
    hint: "Open water and electricity readings",
  },
  UTILITY_READING_RECORD: {
    label: "Record meter readings",
    hint: "Enter new water and electricity readings",
  },

  REPORT_VIEW: { label: "See reports", hint: "Open reports and charts" },
  REPORT_EXPORT: {
    label: "Download reports",
    hint: "Export reports to a file",
  },

  MEMBER_VIEW: {
    label: "See team members",
    hint: "Open the list of staff and admins",
  },
  MEMBER_INVITE: {
    label: "Invite team members",
    hint: "Send an invitation to join the account",
  },
  MEMBER_ROLE_UPDATE: {
    label: "Change team roles",
    hint: "Change what a team member can do",
  },
};

const MENU_LABELS: Record<string, string> = {
  LANDLORD_DASHBOARD: "Overview",
  LANDLORD_PROPERTIES: "Properties",
  LANDLORD_TENANTS: "Tenants",
  LANDLORD_LEASES: "Tenant leases",
  LANDLORD_PAYMENTS: "Payments",
  LANDLORD_ADDONS: "Add-ons",
  LANDLORD_UTILITIES: "Utilities",
  LANDLORD_REPORTS: "Reports",
  LANDLORD_SUBSCRIPTION: "Subscription",
  LANDLORD_SETTINGS: "Settings",
};

/** The prefix of a permission code mapped to the module the catalog files it under. */
const MODULE_BY_PREFIX: Record<string, string> = {
  PROPERTY: "PROPERTIES",
  UNIT: "UNITS",
  SLOT: "SLOTS",
  TENANT: "TENANTS",
  LEASE: "LEASES",
  INVOICE: "INVOICES",
  PAYMENT: "PAYMENTS",
  DEPOSIT: "DEPOSITS",
  ADDON: "ADDONS",
  UTILITY: "UTILITIES",
  REPORT: "REPORTS",
  MEMBER: "MEMBERS",
};

function titleCase(value: string): string {
  const words = value.toLowerCase().split("_").filter(Boolean);
  const text = words.join(" ");
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export function moduleLabel(moduleCode: string): string {
  return MODULE_LABELS[moduleCode] ?? titleCase(moduleCode);
}

export function permissionText(permission: {
  code: string;
  description?: string | null;
}): PermissionText {
  const known = PERMISSION_TEXT[permission.code];
  if (known) return known;
  return {
    label: titleCase(permission.code),
    hint: permission.description ?? "",
  };
}

/** A menu as it appears in the sidebar. */
export function menuLabel(code: string): string {
  return MENU_LABELS[code] ?? titleCase(code.replace(/^LANDLORD_/, ""));
}

/** The module a permission code belongs to, for grouping a list of codes. */
export function permissionModule(code: string): string {
  const prefix = code.split("_")[0];
  return MODULE_BY_PREFIX[prefix] ?? prefix;
}
