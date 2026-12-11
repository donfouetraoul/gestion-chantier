"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { type ReactNode } from "react";
import { BarChart3, Building2, Contact, Euro, FileText, HardHat, ListChecks, LogOut, Receipt, Settings, Users, Wrench, type LucideIcon } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { InstallButton } from "./InstallButton";
import { NetworkStatus } from "./NetworkStatus";
import { NotificationBell } from "./NotificationBell";
import { ThemeToggle } from "./ThemeToggle";
import { CompanyLogo } from "@/components/CompanyLogo";
import { useCompany } from "@/lib/useCompany";
import { CURRENT_PHASE, ROLE_LABELS, navForRole, type NavItem } from "@/lib/auth/rbac";
import type { UserProfile } from "@/types/user";

const ICONS: Record<NavItem["icon"], LucideIcon> = {
  dashboard: BarChart3,
  clients: Building2,
  projects: HardHat,
  tasks: ListChecks,
  externals: Contact,
  maintenance: Wrench,
  finance: Euro,
  fees: Receipt,
  quotes: FileText,
  users: Users,
  settings: Settings,
};

export function AppShell({ profile, children }: { profile: UserProfile; children: ReactNode }) {
  const company = useCompany();
  const pathname = usePathname();
  const { signOut } = useAuth();
  const items = navForRole(profile.role);
    const available = items.filter((i) => i.phase <= CURRENT_PHASE);
  // Mobile : toutes les entrées visibles, sur deux lignes (5 par ligne).
  const link = (item: NavItem, compact: boolean) => {
    const Icon = ICONS[item.icon];
    const enabled = item.phase <= CURRENT_PHASE;
    const active = pathname.startsWith(item.href);
    const cls = `flex items-center gap-3 rounded-xl text-sm ${
      compact ? "flex-col gap-0.5 px-2 py-2 text-[11px]" : "px-3 py-2.5"
    } ${active ? "bg-brand-600/10 font-medium text-brand-700 dark:text-orange-400" : "text-slate-600 dark:text-slate-400"} ${
      enabled ? "" : "opacity-40"
    }`;
    const content = (
      <>
        <Icon size={compact ? 22 : 18} aria-hidden />
        <span>{item.label}</span>
      </>
    );
    return enabled ? (
      <Link key={item.href} href={item.href} className={cls} aria-current={active ? "page" : undefined}>
        {content}
      </Link>
    ) : (
      <span key={item.href} className={cls} aria-disabled="true" title="Bientôt disponible">
        {content}
      </span>
    );
  };

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[15rem_1fr]">
      <aside className="hidden border-r border-slate-200 bg-white p-3 md:flex md:flex-col dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 px-3 py-4 text-lg font-bold text-brand-600"><CompanyLogo logo={company.logo} name={company.name} size={36} /><span className="truncate">{company.name}</span></div>
        <nav aria-label="Navigation principale" className="flex flex-1 flex-col gap-1">
          {items.map((i) => link(i, false))}
        </nav>
      </aside>

      <div className="flex min-h-dvh flex-col pb-52 md:pb-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <div className="flex min-w-0 items-center gap-2">
            <CompanyLogo logo={company.logo} name={company.name} size={36} className="md:hidden" />
            <Link href="/profile" aria-label="Mon profil" className="min-w-0">
              <p className="truncate text-sm font-medium">{profile.displayName}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">{ROLE_LABELS[profile.role]}</p>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <InstallButton short />
            <NotificationBell profile={profile} />
            <ThemeToggle />
            <button
              onClick={signOut}
              aria-label="Se déconnecter"
              className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 hover:bg-slate-200/70 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <LogOut size={20} aria-hidden />
            </button>
          </div>
        </header>
        <NetworkStatus />
        <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-6">{children}</main>
      </div>

      <nav
        aria-label="Navigation mobile"
        style={{ gridTemplateColumns: `repeat(${Math.ceil(available.length / 2)}, minmax(0, 1fr))` }}
        className="fixed inset-x-0 bottom-0 z-20 grid gap-y-0.5 border-t border-slate-200 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        {available.map((i) => link(i, true))}
      </nav>
    </div>
  );
}
