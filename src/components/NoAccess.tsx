"use client";
import { useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { Hourglass, LogOut } from "lucide-react";
import { acceptInvitationIfAny, claimOwnerIfEligible, ensureAccessRequest } from "@/lib/access";

type Step = "checking" | "requested" | "error";

/** Compte Google connecté mais sans profil : demande d'accès automatique (ou création du propriétaire). */
export function NoAccess({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  const [step, setStep] = useState<Step>("checking");

  useEffect(() => {
    let cancelled = false;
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
    };
  }, [user]);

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
        <button onClick={onSignOut} className="inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm">
          <LogOut size={16} aria-hidden /> Se déconnecter
        </button>
      </div>
    </main>
  );
}
