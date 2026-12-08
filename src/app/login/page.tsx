"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { InstallButton } from "@/components/InstallButton";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { HardHat } from "lucide-react";
import { useAuth } from "@/components/AuthProvider";
import { SetupNotice } from "@/components/SetupNotice";
import { getFirebase } from "@/lib/firebase/client";
import { authErrorMessage } from "@/lib/auth/errors";

export default function LoginPage() {
  const { state } = useAuth();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (state.status === "ready" || state.status === "noProfile" || state.status === "inactive") {
      router.replace("/dashboard/");
    }
  }, [state.status, router]);

  if (state.status === "unconfigured") return <SetupNotice />;

  async function signIn() {
    setError(null);
    setBusy(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      await signInWithPopup(getFirebase().auth, provider);
    } catch (err) {
      setError(authErrorMessage((err as { code?: string }).code) || null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      <div className="w-full max-w-sm space-y-5 text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-600 text-white">
          <HardHat size={34} aria-hidden />
        </span>
        <h1 className="text-xl font-semibold">Chantier Djince</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Connectez-vous avec votre compte Google. Au premier passage, l'administrateur doit valider votre accès.
        </p>
        <button
          onClick={signIn}
          disabled={busy}
          className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-3 font-medium text-slate-800 shadow-sm disabled:opacity-60 dark:border-slate-700"
        >
          <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden>
            <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.5 17.7 9.5 24 9.5z"/>
            <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4.1 7.1-10.1 7.1-17.5z"/>
            <path fill="#FBBC05" d="M10.5 28.7c-.5-1.5-.8-3-.8-4.7s.3-3.2.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/>
            <path fill="#34A853" d="M24 48c6.3 0 11.6-2.1 15.5-5.7l-7.5-5.8c-2.1 1.4-4.8 2.3-8 2.3-6.3 0-11.6-4-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>
          </svg>
          {busy ? "Connexion…" : "Se connecter avec Google"}
        </button>
        <InstallButton className="mt-3 w-full justify-center" />
        {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}
      </div>
    </main>
  );
}
