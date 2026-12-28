/**
 * Which admin menu opens which screen. The sidebar and the page gate both read
 * this, so a screen is hidden and blocked by the same rule. Screens with no
 * entry here (profile, audit, add-ons) are open to every team member; the API
 * still checks the permission behind each action.
 */
export const ADMIN_MENU_ROUTES: readonly {
  code: string;
  href: string;
  exact?: boolean;
}[] = [
  { code: "ADMIN_DASHBOARD", href: "/dashboard", exact: true },
  { code: "ADMIN_PROPERTY_GROUPS", href: "/dashboard/property-groups" },
  { code: "ADMIN_USERS", href: "/dashboard/users" },
  { code: "ADMIN_SUBSCRIPTIONS", href: "/dashboard/subscriptions" },
  { code: "ADMIN_SUBSCRIPTION_PLANS", href: "/dashboard/subscription-plans" },
  { code: "ADMIN_REPORTS", href: "/dashboard/reports" },
  { code: "ADMIN_SETTINGS_ROLES", href: "/dashboard/settings/roles" },
  { code: "ADMIN_SETTINGS_MENUS", href: "/dashboard/settings/menus" },
];

/** The menu that guards `pathname`, or null when the page is open to all. */
export function menuForPath(pathname: string): string | null {
  let best: { code: string; length: number } | null = null;
  for (const route of ADMIN_MENU_ROUTES) {
    const hit = route.exact
      ? pathname === route.href
      : pathname === route.href || pathname.startsWith(`${route.href}/`);
    if (hit && (!best || route.href.length > best.length)) {
      best = { code: route.code, length: route.href.length };
    }
  }
  return best?.code ?? null;
}
