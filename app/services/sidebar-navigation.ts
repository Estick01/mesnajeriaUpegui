import type { ComponentProps } from "react";
import type { Ionicons } from "@expo/vector-icons";
import type { RoleFamily } from "../lib/auth";

export type SidebarRole = RoleFamily;

export type SidebarNavItem = {
  key: string;
  label: string;
  icon: ComponentProps<typeof Ionicons>["name"];
  href: string;
  roles: SidebarRole[];
  roleCodes?: string[];
  badge?: string | number;
  disabled?: boolean;
};

export type SidebarSectionConfig = {
  title: string;
  items: SidebarNavItem[];
};

export type SidebarContentSection = "diligencias" | "routes";

const allSections: SidebarSectionConfig[] = [
  {
    title: "Mi trabajo",
    items: [
      { key: "ops-delivery", label: "Reparto", icon: "cube-outline", href: "/(operations-tabs)/my-delivery", roles: ["operations"] },
      { key: "ops-available", label: "Disponibles", icon: "file-tray-outline", href: "/(operations-tabs)/available", roles: ["operations"] },
      { key: "ops-assigned", label: "Asignadas", icon: "briefcase-outline", href: "/(operations-tabs)/assigned", roles: ["operations"] },
      { key: "ops-active", label: "En curso", icon: "walk-outline", href: "/(operations-tabs)/active", roles: ["operations"] },
      { key: "ops-history", label: "Historial", icon: "time-outline", href: "/(operations-tabs)/history", roles: ["operations"] },
    ],
  },
  {
    title: "Operacion",
    items: [
      {
        key: "dashboard",
        label: "Dashboard",
        icon: "grid-outline",
        href: "/(client-tabs)",
        roles: ["client", "admin"],
      },
      {
        key: "requests",
        label: "Solicitudes",
        icon: "briefcase-outline",
        href: "/(client-tabs)/services",
        roles: ["client", "admin"],
      },
      {
        key: "packages",
        label: "Paquetes",
        icon: "cube-outline",
        href: "/(admin-tabs)/packages",
        roles: ["admin"],
      },
      {
        key: "tracking",
        label: "Seguimiento",
        icon: "pulse-outline",
        href: "/(admin-tabs)/tracking",
        roles: ["admin"],
      },
      {
        key: "delivery",
        label: "Reparto",
        icon: "navigate-circle-outline",
        href: "/(admin-tabs)/delivery",
        roles: ["admin"],
      },
      {
        key: "routes",
        label: "Rutas",
        icon: "navigate-outline",
        href: "/(admin-tabs)/routes",
        roles: ["admin"],
        roleCodes: ["admin_super"],
        disabled: true,
      },
    ],
  },
  {
    title: "Gestion",
    items: [
      {
        key: "employees",
        label: "Operadores",
        icon: "people-outline",
        href: "/(client-tabs)/services",
        roles: ["admin"],
      },
      {
        key: "vehicles",
        label: "Vehiculos",
        icon: "car-outline",
        href: "/(client-tabs)/services",
        roles: ["admin"],
        disabled: true,
      },
      {
        key: "clients",
        label: "Clientes",
        icon: "business-outline",
        href: "/(client-tabs)/services",
        roles: ["admin"],
      },
      {
        key: "pricing",
        label: "Precios y tarifas",
        icon: "cash-outline",
        href: "/(admin-tabs)/catalogs",
        roles: ["admin"],
      },
      {
        key: "evidence",
        label: "Evidencias",
        icon: "document-attach-outline",
        href: "/(client-tabs)/services",
        roles: ["client", "admin"],
      },
      {
        key: "reports",
        label: "Reportes",
        icon: "bar-chart-outline",
        href: "/(client-tabs)/services",
        roles: ["client", "admin"],
        disabled: true,
      },
    ],
  },
  {
    title: "Sistema",
    items: [
      {
        key: "settings",
        label: "Configuracion",
        icon: "settings-outline",
        href: "/(client-tabs)/account",
        roles: ["client", "admin", "operations"],
      },
    ],
  },
];

export function getSidebarSections(role: SidebarRole, roleCode?: string | null) {
  return allSections
    .map((section) => ({
      ...section,
      items: section.items.filter((item) => {
        if (item.disabled) return false;
        if (!item.roles.includes(role)) return false;
        return !item.roleCodes?.length || item.roleCodes.includes(roleCode ?? "");
      }),
    }))
    .filter((section) => section.items.length > 0);
}

export function resolveSidebarHref(item: SidebarNavItem, role: SidebarRole) {
  if (role === "admin") {
    if (item.key === "dashboard") return "/(admin-tabs)";
    if (item.key === "requests") return "/(admin-tabs)/services";
    if (item.key === "packages") return "/(admin-tabs)/packages";
    if (item.key === "delivery") return "/(admin-tabs)/delivery";
    if (item.key === "tracking") return "/(admin-tabs)/tracking";
    if (item.key === "routes") return "/(admin-tabs)/routes";
    if (item.key === "employees") return "/(admin-tabs)/employees";
    if (item.key === "vehicles") return "/(admin-tabs)/vehicles";
    if (item.key === "clients") return "/(admin-tabs)/clients";
    if (item.key === "pricing") return "/(admin-tabs)/catalogs";
    if (item.key === "settings") return "/(admin-tabs)/account";
  }

  if (role === "operations") {
    if (item.key === "dashboard") return "/(operations-tabs)/assigned";
    if (item.key === "requests") return "/(operations-tabs)/assigned";
    if (item.key === "settings") return "/(operations-tabs)/account";
  }

  return item.href;
}

export function getActiveSidebarKey(pathname: string, section?: SidebarContentSection) {
  if (pathname.includes("/my-delivery")) return "ops-delivery";
  if (pathname.includes("/available")) return "ops-available";
  if (pathname.includes("/assigned")) return "ops-assigned";
  if (pathname.endsWith("/active")) return "ops-active";
  if (pathname.includes("/history")) return "ops-history";
  if (pathname.includes("/employees")) return "employees";
  if (pathname.includes("/vehicles")) return "vehicles";
  if (pathname.includes("/clients")) return "clients";
  if (pathname.includes("/packages")) return "packages";
  if (pathname.includes("/delivery")) return "delivery";
  if (pathname.includes("/tracking")) return "tracking";
  if (pathname.includes("/routes")) return "routes";
  if (pathname.includes("/services")) {
    if (section === "routes") return "routes";
    return "requests";
  }
  if (pathname.includes("/service/")) return "requests";
  if (pathname.includes("/catalogs")) return "pricing";
  if (pathname.includes("/account")) return "settings";
  return "dashboard";
}
