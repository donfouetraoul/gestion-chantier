"use client";
import { useAuth } from "@/components/AuthProvider";
import { Accordion } from "@/components/ui/Accordion";
import { KebabMenu } from "@/components/ui/KebabMenu";
import { Archive, Copy, Pencil, Trash2 } from "lucide-react";
import { ROLE_LABELS } from "@/lib/auth/rbac";

export default function DashboardPage() {
  const { state } = useAuth();
  if (state.status !== "ready") return null;
  const { profile } = state;
  const noop = () => {};

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Bonjour {profile.displayName.split(" ")[0]} 👋</h1>
      <p className="text-sm text-slate-600 dark:text-slate-400">
        Connecté en tant que <strong>{ROLE_LABELS[profile.role]}</strong>. Les modules arrivent phase par phase.
      </p>
      {/* Démonstration des composants UX communs (menu ⋮ + accordéon), réutilisés partout ensuite. */}
      <Accordion
        title="Exemple d'élément"
        subtitle="Menu ⋮ et accordéon repliable"
        defaultOpen
        actions={
          <KebabMenu
            actions={[
              { label: "Modifier", icon: <Pencil size={16} />, onSelect: noop },
              { label: "Dupliquer", icon: <Copy size={16} />, onSelect: noop },
              { label: "Archiver", icon: <Archive size={16} />, onSelect: noop },
              { label: "Supprimer", icon: <Trash2 size={16} />, onSelect: noop, danger: true },
            ]}
          />
        }
      >
        <p className="text-sm">Ce modèle sera utilisé pour les projets, pièces, tâches, contrats et alertes.</p>
      </Accordion>
    </div>
  );
}
