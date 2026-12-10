"use client";

/** Affichée quand l'application s'ouvre sans réseau et que la page demandée n'est pas en mémoire. */
export default function OfflinePage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">Vous êtes hors ligne</h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Cette page n'est pas encore disponible sans connexion. Les pages que vous avez déjà ouvertes restent accessibles, et vos modifications sont envoyées dès le retour du réseau.
      </p>
      <button onClick={() => window.location.reload()} className="rounded-lg bg-brand-600 px-4 py-2.5 font-medium text-white">Réessayer</button>
    </main>
  );
}
