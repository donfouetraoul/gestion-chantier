import type { Role } from "@/types/user";

export const ROLE_LABELS: Record<Role, string> = {
  superadmin: "Super administrateur",
  admin: "Administrateur",
  manager: "Chef de chantier",
  worker: "Intervenant",
};

/**
 * Matrice des permissions (côté interface).
 * La VRAIE sécurité est dans firestore.rules : ce fichier sert uniquement
 * à masquer ce que l'utilisateur n'a pas le droit d'utiliser.
 * Les deux doivent rester synchronisés (cf. docs/03-roles-et-securite.md).
 */
export type Permission =
  | "users.manage"
  | "finance.view"
  | "finance.manage"
  | "stats.view"
  | "settings.manage"
  | "clients.manage"
  | "projects.manage"
  | "teams.manage"
  | "progress.view"
  | "tasks.updateOwn"
  | "photos.add"
  | "maintenance.manage"
  | "maintenance.executeOwn";

/** Administrateur = chef de chantier gérant ; super admin = propriétaire de l'application (mêmes droits + paramètres). */
export const isAdminRole = (r: Role | null | undefined): boolean => r === "admin" || r === "superadmin";
export const isStaffRole = (r: Role | null | undefined): boolean => isAdminRole(r) || r === "manager";

const ADMIN_PERMISSIONS: readonly Permission[] = [
    "users.manage",
    "finance.view",
    "finance.manage",
    "stats.view",
    "clients.manage",
    "projects.manage",
    "teams.manage",
    "progress.view",
    "tasks.updateOwn",
    "photos.add",
    "maintenance.manage",
    "maintenance.executeOwn",
];

const MATRIX: Record<Role, readonly Permission[]> = {
  superadmin: [...ADMIN_PERMISSIONS, "settings.manage"],
  admin: ADMIN_PERMISSIONS,
  manager: [
    "clients.manage",
    "projects.manage",
    "teams.manage",
    "progress.view",
    "tasks.updateOwn",
    "photos.add",
    "maintenance.manage",
    "maintenance.executeOwn",
  ],
  worker: ["tasks.updateOwn", "photos.add", "maintenance.executeOwn"],
};

export function can(role: Role | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return MATRIX[role].includes(permission);
}

export interface NavItem {
  href: string;
  label: string;
  icon: "dashboard" | "clients" | "projects" | "tasks" | "externals" | "fees" | "maintenance" | "finance" | "users" | "settings" | "quotes";
  roles: readonly Role[];
  /** Phase de livraison ; tant que la phase n'est pas livrée, l'entrée est grisée. */
  phase: number;
}

export const CURRENT_PHASE = 13;

export const NAV_ITEMS: readonly NavItem[] = [
  { href: "/dashboard", label: "Tableau de bord", icon: "dashboard", roles: ["superadmin", "admin", "manager", "worker"], phase: 1 },
  { href: "/projects", label: "Projets", icon: "projects", roles: ["superadmin", "admin", "manager", "worker"], phase: 4 },
  { href: "/tasks", label: "Mes tâches", icon: "tasks", roles: ["superadmin", "admin", "manager", "worker"], phase: 6 },
  { href: "/externals", label: "Équipe", icon: "externals", roles: ["superadmin", "admin", "manager"], phase: 6 },
  { href: "/clients", label: "Clients", icon: "clients", roles: ["superadmin", "admin", "manager"], phase: 3 },
  { href: "/maintenance", label: "Entretien", icon: "maintenance", roles: ["superadmin", "admin", "manager", "worker"], phase: 9 },
  { href: "/quotes", label: "Devis", icon: "quotes", roles: ["superadmin", "admin"], phase: 12 },
  { href: "/finance", label: "Finances", icon: "finance", roles: ["superadmin", "admin"], phase: 7 },
  { href: "/fees", label: "Frais appli", icon: "fees", roles: ["superadmin", "admin"], phase: 8 },
  { href: "/users", label: "Accès", icon: "users", roles: ["superadmin", "admin"], phase: 1 },
  { href: "/settings", label: "Paramètres", icon: "settings", roles: ["superadmin"], phase: 8 },
];

export function navForRole(role: Role): NavItem[] {
  return NAV_ITEMS.filter((item) => item.roles.includes(role));
}

export function canAccessPath(role: Role, pathname: string): boolean {
  const clean = pathname.replace(/\/+$/, "") || "/";
  const item = NAV_ITEMS.find((i) => clean === i.href || clean.startsWith(i.href + "/"));
  // Chemins inconnus : laissés à la page (404) ; seules les routes déclarées sont contrôlées.
  return item ? item.roles.includes(role) : true;
}
