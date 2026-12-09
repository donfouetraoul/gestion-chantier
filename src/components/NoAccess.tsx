"use client";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { Hourglass, LogOut } from "lucide-react";
import { acceptInvitationIfAny, claimOwnerIfEligible, ensureAccessRequest } from "@/lib/access";

type Step = "checking" | "requested" | "error";
const VALID_ROLES = "superadmin, admin, manager, worker";

/** Compte Google connecté mais sans profil : demande d'accès automatique (ou création du propriétaire). */
export function NoAccess({ user, onSignOut, invalidRole }: { user: User; onSignOut: () => void; invalidRole?: string }) {
  const [step, setStep] = useState<Step>("checking");
  const [slow, setSlow] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setStep("checking");
    setSlow(false);
    const timer = setTimeout(() => setSlow(true), 10000);
    (async () => {
      try {
        if (await claimOwnerIfEligible(user)) return; // propriétaire : profil admin créé, l'app bascule seule
        if (await acceptInvitationIfAny(user)) return; // personne invitée : accès immédiat
        await ensureAccessRequest(user);
        if (!cancelled) setStep("requested");
      } catch {
        if (!cancelled) setStep("error");
      }
    })();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [user, attempt]);

  return (
    <main className="flex min-h-dvh items-center justify-center p-6 text-center">
      <div className="max-w-sm space-y-4">
        <Hourglass className="mx-auto text-brand-600" size={40} aria-hidden />
        <h1 className="text-lg font-semibold">
          {step === "checking" ? "Vérification…" : step === "requested" ? "Demande d'accès envoyée" : "Accès non disponible"}
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          {step === "requested" &&
            `Votre demande (${user.email}) a été transmise à l'administrateur. Revenez après sa validation.`}
          {step === "error" && "Impossible d'envoyer la demande. Vérifiez votre connexion puis réessayez."}
          {step === "checking" && "Un instant…"}
        </p>
        {invalidRole !== undefined && (
          <p role="alert" className="rounded-lg bg-amber-100 p-3 text-left text-sm text-amber-900">
            Votre profil existe mais son rôle « <strong>{invalidRole}</strong> » n'est pas reconnu. Valeurs possibles : {VALID_ROLES} (en minuscules, sans espace ni accent).
          </p>
        )}
        {step === "checking" && slow && (
          <div className="space-y-2">
            <p className="text-sm text-slate-600 dark:text-slate-400">La vérification prend plus de temps que prévu (connexion lente, ou règles Firebase pas encore publiées).</p>
            <button onClick={() => setAttempt((a) => a + 1)} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">Réessayer</button>
          </div>
        )}
        <button onClick={onSignOut} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm">
          <LogOut size={16} aria-hidden /> Se déconnecter
        </button>
      </div>
    </main>
  );
}
