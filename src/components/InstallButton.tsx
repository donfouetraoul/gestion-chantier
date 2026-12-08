"use client";
import { useEffect, useState } from "react";
import { Download, Share, SquarePlus } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { installState, isIosSafari, type BeforeInstallPromptEvent, type InstallState } from "@/lib/pwa";

/** Bouton « Installer l'application » : installation en un clic sur Android, mode d'emploi sur iPhone. Masqué si déjà installée. */
export function InstallButton({ className = "", short = false }: { className?: string; short?: boolean }) {
  const [state, setState] = useState<InstallState | null>(null);
  const [safari, setSafari] = useState(true);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [help, setHelp] = useState(false);

  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setState(installState({ standalone, ua: navigator.userAgent, maxTouchPoints: navigator.maxTouchPoints }));
    setSafari(isIosSafari(navigator.userAgent));
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BeforeInstallPromptEvent); };
    const onInstalled = () => { setState("installed"); setDeferred(null); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => { window.removeEventListener("beforeinstallprompt", onPrompt); window.removeEventListener("appinstalled", onInstalled); };
  }, []);

  if (state === null || state === "installed") return null;

  async function click() {
    if (deferred) {
      await deferred.prompt();
      await deferred.userChoice.catch(() => undefined);
      setDeferred(null);
    } else {
      setHelp(true);
    }
  }

  return (
    <>
      <button onClick={click} className={`inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white ${className}`}>
        <Download size={16} aria-hidden /> {short ? "Installer" : "Installer l'application"}
      </button>
      {help && (
        <Modal title="Installer l'application" onClose={() => setHelp(false)}>
          {state === "ios" ? (
            <div className="space-y-3 text-sm">
              {!safari && <p role="alert" className="rounded-lg bg-amber-100 p-2 text-amber-900">Ouvrez d'abord ce site dans <strong>Safari</strong> : l'installation n'est pas disponible depuis un autre navigateur sur iPhone.</p>}
              <ol className="space-y-3">
                <li className="flex items-start gap-2"><Share size={18} aria-hidden className="mt-0.5 shrink-0" /> <span>Touchez le bouton <strong>Partager</strong> (carré avec une flèche vers le haut) en bas de l'écran Safari.</span></li>
                <li className="flex items-start gap-2"><SquarePlus size={18} aria-hidden className="mt-0.5 shrink-0" /> <span>Faites défiler puis touchez <strong>Sur l'écran d'accueil</strong>.</span></li>
                <li className="flex items-start gap-2"><Download size={18} aria-hidden className="mt-0.5 shrink-0" /> <span>Touchez <strong>Ajouter</strong> : l'icône apparaît sur votre écran d'accueil.</span></li>
              </ol>
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <p>Si le bouton d'installation automatique n'apparaît pas :</p>
              <ol className="list-decimal space-y-2 pl-5">
                <li>Ouvrez ce site dans <strong>Chrome</strong>.</li>
                <li>Touchez le menu <strong>⋮</strong> en haut à droite.</li>
                <li>Touchez <strong>Installer l'application</strong> (ou <strong>Ajouter à l'écran d'accueil</strong>).</li>
              </ol>
            </div>
          )}
          <button onClick={() => setHelp(false)} className="mt-4 w-full rounded-lg border border-slate-300 px-4 py-2 dark:border-slate-700">Fermer</button>
        </Modal>
      )}
    </>
  );
}
