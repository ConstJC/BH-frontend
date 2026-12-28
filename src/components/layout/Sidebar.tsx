"use client";

import { BrandLogo } from "@/components/common/BrandLogo";
import { useEffect, useState } from "react";
import type { ComponentType } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useSidebarStore } from "@/stores/sidebar.store";
import { useSubscription } from "@/features/landlord/hooks/useOverviewStats";
import { useAdminAccess } from "@/features/admin/hooks/useAdminAccess";
import {
  LayoutDashboard,
  Building2,
  Users,
  CreditCard,
  BadgeDollarSign,
  BarChart3,
  Settings,
  ChevronDown,
  Handshake,
  Cable,
  FileClock,
} from "lucide-react";

type NavItem = {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string; "aria-hidden"?: boolean }>;
  menuCode?: string;
  /** Hidden when the plan lacks it, for a paid feature inside a menu the plan has. */
  permissionCode?: string;
  children?: Array<{ href: string; label: string; menuCode?: string }>;
};

function isPathMatch(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function getActiveNavHref(
  pathname: string,
  navItems: readonly NavItem[],
): string | null {
  let active: { href: string; score: number } | null = null;

  for (const item of navItems) {
    let score = -1;

    if (isPathMatch(pathname, item.href)) {
      score = Math.max(score, item.href.length);
    }

    if (item.children) {
      for (const child of item.children) {
        if (isPathMatch(pathname, child.href)) {
          score = Math.max(score, child.href.length);
        }
      }
    }

    if (score >= 0 && (!active || score > active.score)) {
      active = { href: item.href, score };
    }
  }

  return active?.href ?? null;
}

const adminNav: readonly NavItem[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: LayoutDashboard,
    menuCode: "ADMIN_DASHBOARD",
  },
  {
    href: "/dashboard/property-groups",
    label: "Property Groups",
    icon: Building2,
    menuCode: "ADMIN_PROPERTY_GROUPS",
  },
  {
    href: "/dashboard/users",
    label: "Users",
    icon: Users,
    menuCode: "ADMIN_USERS",
  },
  {
    href: "/dashboard/subscriptions",
    label: "Subscriptions",
    icon: CreditCard,
    menuCode: "ADMIN_SUBSCRIPTIONS",
  },
  {
    href: "/dashboard/subscription-plans",
    label: "Subscription Plans",
    icon: BadgeDollarSign,
    menuCode: "ADMIN_SUBSCRIPTION_PLANS",
  },
  {
    href: "/dashboard/reports",
    label: "Reports",
    icon: BarChart3,
    menuCode: "ADMIN_REPORTS",
  },
  {
    href: "/dashboard/settings",
    label: "Settings",
    icon: Settings,
    children: [
      {
        href: "/dashboard/settings/roles",
        label: "Team roles",
        menuCode: "ADMIN_SETTINGS_ROLES",
      },
      {
        href: "/dashboard/settings/menus",
        label: "Admin menus",
        menuCode: "ADMIN_SETTINGS_MENUS",
      },
    ],
  },
];

function getLandlordNav(pgId?: string): NavItem[] {
  if (!pgId) return [];

  return [
    {
      href: `/${pgId}/overview`,
      label: "Overview",
      icon: LayoutDashboard,
      menuCode: "LANDLORD_DASHBOARD",
    },
    {
      href: `/${pgId}/properties`,
      label: "Properties",
      icon: Building2,
      menuCode: "LANDLORD_PROPERTIES",
    },
    {
      href: `/${pgId}/tenants`,
      label: "Tenants",
      icon: Users,
      menuCode: "LANDLORD_TENANTS",
    },
    {
      href: `/${pgId}/leases`,
      label: "Tenant Leases",
      icon: FileClock,
      menuCode: "LANDLORD_LEASES",
    },
    {
      href: `/${pgId}/payments`,
      label: "Payments",
      icon: CreditCard,
      menuCode: "LANDLORD_PAYMENTS",
    },
    {
      href: `/${pgId}/addons`,
      label: "Add-ons",
      icon: Cable,
      menuCode: "LANDLORD_ADDONS",
    },
    {
      href: `/${pgId}/utilities`,
      label: "Utilities",
      icon: Handshake,
      menuCode: "LANDLORD_UTILITIES",
      permissionCode: "UTILITY_READING_VIEW",
    },
    {
      href: `/${pgId}/reports`,
      label: "Reports",
      icon: BarChart3,
      menuCode: "LANDLORD_REPORTS",
    },
    {
      href: `/${pgId}/subscription`,
      label: "Subscription",
      icon: BadgeDollarSign,
      menuCode: "LANDLORD_SUBSCRIPTION",
    },
    {
      href: `/${pgId}/settings`,
      label: "Settings",
      icon: Settings,
      menuCode: "LANDLORD_SETTINGS",
    },
  ];
}

export function Sidebar({
  pgId,
  isAdmin,
}: {
  pgId?: string;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  const open = useSidebarStore((s) => s.open);
  const setOpen = useSidebarStore((s) => s.setOpen);
  const [settingsOpen, setSettingsOpen] = useState(
    isPathMatch(pathname, "/dashboard/settings"),
  );
  const isSettingsRoute = isPathMatch(pathname, "/dashboard/settings");
  const isSettingsExpanded = open && (settingsOpen || isSettingsRoute);
  const subscriptionQuery = useSubscription(pgId ?? "");
  const allowedMenus = new Set(subscriptionQuery.data?.plan.access.menus ?? []);
  const allowedPermissions = new Set(
    subscriptionQuery.data?.plan.access.permissions ?? [],
  );
  const hasAccessPayload = subscriptionQuery.isSuccess;

  // RentHub team: show only the menus the person's roles open. Until that is
  // known nothing is shown, so a menu never flashes up and then disappears.
  const adminAccess = useAdminAccess(isAdmin);
  const adminMenus = new Set(adminAccess.data?.menus ?? []);
  const adminNavAllowed = adminNav.flatMap((item): NavItem[] => {
    if (item.children) {
      const children = item.children.filter(
        (c) => !c.menuCode || adminMenus.has(c.menuCode),
      );
      return children.length ? [{ ...item, children }] : [];
    }
    return !item.menuCode || adminMenus.has(item.menuCode) ? [item] : [];
  });

  const navItems = isAdmin
    ? adminNavAllowed
    : getLandlordNav(pgId).filter(
        (item) =>
          !item.menuCode ||
          !hasAccessPayload ||
          (allowedMenus.has(item.menuCode) &&
            (!item.permissionCode ||
              allowedPermissions.has(item.permissionCode))),
      );
  const activeNavHref = getActiveNavHref(pathname, navItems);

  useEffect(() => {
    function syncBodyScroll() {
      const mobileOpen = open && window.innerWidth < 1024;
      document.body.style.overflow = mobileOpen ? "hidden" : "";
    }

    function onEsc(e: KeyboardEvent) {
      if (e.key === "Escape" && open && window.innerWidth < 1024) {
        setOpen(false);
      }
    }

    syncBodyScroll();
    window.addEventListener("resize", syncBodyScroll);
    window.addEventListener("keydown", onEsc);

    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("resize", syncBodyScroll);
      window.removeEventListener("keydown", onEsc);
    };
  }, [open, setOpen]);

  return (
    <>
      <button
        type="button"
        aria-label="Close sidebar backdrop"
        className={cn(
          "fixed inset-0 z-30 bg-black/35 transition-opacity duration-300 lg:hidden",
          open ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        onClick={() => setOpen(false)}
      />

      <aside
        className={cn(
          "fixed left-0 top-0 z-40 h-screen border-r border-primary-950 bg-primary-900 text-primary-50 transition-[width,transform] duration-300 ease-out",
          "w-64",
          open
            ? "translate-x-0 lg:w-64"
            : "-translate-x-full lg:w-20 lg:translate-x-0",
        )}
      >
        <div className="flex h-full w-full flex-col pt-6">
          <div
            className={cn(
              "flex items-center gap-3 px-5 pb-6",
              open ? "justify-start" : "justify-center",
            )}
          >
            <BrandLogo tone="white" className="h-10" priority />
            {open && (
              <div>
                <p className="text-sm font-extrabold tracking-tight text-white pt-2">
                  BHouse
                </p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-primary-100/80">
                  {isAdmin ? "System Admin" : "Landlord Portal"}
                </p>
              </div>
            )}
          </div>

          <nav className="flex-1 space-y-1 px-3 py-2">
            {navItems.map((item) => {
              if (item.children) {
                const parentActive = activeNavHref === item.href;
                const Icon = item.icon;

                return (
                  <div key={item.href} className="space-y-1">
                    <button
                      type="button"
                      title={!open ? item.label : undefined}
                      aria-expanded={isSettingsExpanded}
                      aria-controls="settings-submenu"
                      onClick={() => {
                        if (!open) {
                          setOpen(true);
                          setSettingsOpen(true);
                          return;
                        }
                        setSettingsOpen((prev) => !(prev || isSettingsRoute));
                      }}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                        open ? "justify-start" : "justify-center",
                        parentActive
                          ? "bg-primary-200 text-primary-900 shadow-sm"
                          : "text-primary-100 hover:bg-primary-800 hover:text-white",
                      )}
                    >
                      <Icon className="h-4 w-4" aria-hidden />
                      {open ? (
                        <>
                          <span className="ml-1 flex-1 truncate text-left">
                            {item.label}
                          </span>
                          <ChevronDown
                            className={cn(
                              "h-4 w-4 transition-transform",
                              isSettingsExpanded && "rotate-180",
                            )}
                            aria-hidden
                          />
                        </>
                      ) : (
                        <span className="sr-only">{item.label}</span>
                      )}
                    </button>

                    {isSettingsExpanded && (
                      <div id="settings-submenu" className="space-y-1 pl-9">
                        {item.children.map((child) => {
                          const childActive = isPathMatch(pathname, child.href);
                          return (
                            <Link
                              key={child.href}
                              href={child.href}
                              onClick={() => {
                                if (window.innerWidth < 1024) {
                                  setOpen(false);
                                }
                              }}
                              className={cn(
                                "block rounded-md px-2 py-1.5 text-sm transition-colors",
                                childActive
                                  ? "bg-primary-200 text-primary-900"
                                  : "text-primary-100 hover:bg-primary-800 hover:text-white",
                              )}
                            >
                              {child.label}
                            </Link>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              }

              const isActive = activeNavHref === item.href;
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={!open ? item.label : undefined}
                  onClick={() => {
                    if (window.innerWidth < 1024) {
                      setOpen(false);
                    }
                  }}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                    open ? "justify-start" : "justify-center",
                    isActive
                      ? "bg-primary-200 text-primary-900 shadow-sm"
                      : "text-primary-100 hover:bg-primary-800 hover:text-white",
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  <span
                    className={cn(
                      "truncate transition-opacity duration-150",
                      open ? "ml-1 opacity-100" : "sr-only opacity-0",
                    )}
                  >
                    {item.label}
                  </span>
                </Link>
              );
            })}
          </nav>
        </div>
      </aside>
    </>
  );
}
