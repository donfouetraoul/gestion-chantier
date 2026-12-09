"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { BarChart3, Building2, Contact, Euro, HardHat, ListChecks, LogOut, MoreHorizontal, Receipt, Settings, Users, Wrench, X, type LucideIcon } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { InstallButton } from "./InstallButton";
import { ThemeToggle } from "./ThemeToggle";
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
  users: Users,
  settings: Settings,
};

export function AppShell({ profile, children }: { profile: UserProfile; children: ReactNode }) {
  const pathname = usePathname();
  const { signOut } = useAuth();
  const items = navForRole(profile.role);
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [pathname]);
  const available = items.filter((i) => i.phase <= CURRENT_PHASE);
  // Mobile : 5 entrées maximum ; au-delà, les 4 premières + « Plus » (sinon Finances / Accès seraient inaccessibles).
  const needMore = available.length > 5;
  const bar = needMore ? available.slice(0, 4) : available;
  const rest = needMore ? available.slice(4) : [];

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
        <div className="px-3 py-4 text-lg font-bold text-brand-600">Chantier Djince</div>
        <nav aria-label="Navigation principale" className="flex flex-1 flex-col gap-1">
          {items.map((i) => link(i, false))}
        </nav>
      </aside>

      <div className="flex min-h-dvh flex-col pb-20 md:pb-0">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <Link href="/profile" aria-label="Mon profil" className="min-w-0">
            <p className="truncate text-sm font-medium">{profile.displayName}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{ROLE_LABELS[profile.role]}</p>
          </Link>
          <div className="flex items-center gap-2">
            <InstallButton short />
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
        <main className="mx-auto w-full max-w-5xl flex-1 p-4 md:p-6">{children}</main>
      </div>

      <nav
        aria-label="Navigation mobile"
        className="fixed inset-x-0 bottom-0 z-20 flex justify-around border-t border-slate-200 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        {bar.map((i) => link(i, true))}
        {needMore && (
          <button onClick={() => setMore((m) => !m)} aria-expanded={more} aria-label="Plus de modules"
            className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-2 text-[11px] ${rest.some((i) => pathname.startsWith(i.href)) || more ? "bg-brand-600/10 font-medium text-brand-700 dark:text-orange-400" : "text-slate-600 dark:text-slate-400"}`}>
            {more ? <X size={22} aria-hidden /> : <MoreHorizontal size={22} aria-hidden />}
            <span>Plus</span>
          </button>
        )}
      </nav>
      {needMore && more && (
        <div role="menu" aria-label="Autres modules" className="fixed inset-x-2 bottom-[4.5rem] z-30 grid grid-cols-3 gap-1 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg md:hidden dark:border-slate-800 dark:bg-slate-900">
          {rest.map((i) => link(i, true))}
        </div>
      )}
    </div>
  );
}
