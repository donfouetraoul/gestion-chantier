export function SetupNotice() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-lg items-center p-6">
      <div className="space-y-3 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-100">
        <h1 className="text-base font-semibold">Configuration Firebase manquante</h1>
        <p>
          Copiez <code>.env.example</code> vers <code>.env.local</code>, renseignez les 4 valeurs de votre
          projet Firebase dédié, puis relancez l'application. Voir <code>docs/04-phase-1.md</code>.
        </p>
      </div>
    </main>
  );
}
