"use client";
import { useEffect, type ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, ShieldAlert } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { canAccessPath } from "@/lib/auth/rbac";
import { SetupNotice } from "./SetupNotice";
import { NoAccess } from "./NoAccess";
import type { UserProfile } from "@/types/user";

function Centered({ children }: { children: ReactNode }) {
  return <main className="flex min-h-dvh items-center justify-center p-6 text-center">{children}</main>;
}

/** Protège un sous-arbre : exige un utilisateur connecté, actif, avec un rôle autorisé pour la route. */
export function RequireAuth({ children }: { children: (profile: UserProfile) => ReactNode }) {
  const { state, signOut } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (state.status === "signedOut") router.replace("/login/");
  }, [state.status, router]);

  switch (state.status) {
    case "unconfigured":
      return <SetupNotice />;
    case "loading":
    case "signedOut":
      return (
        <Centered>
          <p role="status" className="text-slate-500">Chargement…</p>
        </Centered>
      );
    case "noProfile":
      return <NoAccess user={state.user} onSignOut={signOut} invalidRole={state.invalidRole} />;
    case "inactive":
      return (
        <Centered>
          <div className="max-w-sm space-y-4">
            <ShieldAlert className="mx-auto text-brand-600" size={40} aria-hidden />
            <h1 className="text-lg font-semibold">
              Compte désactivé
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Votre accès a été suspendu. Contactez l'administrateur.
            </p>
            <button onClick={signOut} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm">
              <LogOut size={16} aria-hidden /> Se déconnecter
            </button>
          </div>
        </Centered>
      );
    case "ready":
      if (!canAccessPath(state.profile.role, pathname)) {
        return (
          <Centered>
            <div className="space-y-2">
              <h1 className="text-lg font-semibold">Accès refusé</h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Votre rôle ne permet pas d'ouvrir cette page.
              </p>
            </div>
          </Centered>
        );
      }
      return <>{children(state.profile)}</>;
  }
}
