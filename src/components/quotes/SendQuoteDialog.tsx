"use client";
import { useEffect, useState } from "react";
import { Download, Mail, Share2 } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import type { Company } from "@/lib/company";
import { logoForPdf } from "@/lib/logoImage";
import { buildQuotePdf } from "@/lib/quotePdf";
import { clientMailto, downloadPdf, pdfFile, sharePdf } from "@/lib/quoteShare";
import { isValidEmail, type Quote } from "@/lib/quotes";

const btn = "flex w-full items-center gap-3 rounded-xl border border-slate-300 px-4 py-3 text-left text-sm dark:border-slate-700";

/** Génère le PDF puis propose : partager (feuille du téléphone), ouvrir l'e-mail adressé au client, télécharger. */
export function SendQuoteDialog({ quote, company, issuer, onClose, onSent }: { quote: Quote; company: Company; issuer: string; onClose: () => void; onSent: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      const logo = await logoForPdf(company.logo);
      if (alive) setFile(pdfFile(quote, buildQuotePdf(quote, company, logo)));
    })();
    return () => { alive = false; };
  }, [quote, company]);
  const [info, setInfo] = useState<string | null>(null);
  const mail = clientMailto(quote, issuer);
  const email = quote.client.email.trim();
  const hasEmail = isValidEmail(email);

  return (
    <Modal title={`Envoyer le devis ${quote.number}`} onClose={onClose}>
      {!file ? <p role="status" className="text-sm">Préparation du PDF…</p> : <div className="space-y-3 text-sm">
        <p>PDF prêt : <strong>{file.name}</strong> ({Math.max(1, Math.round(file.size / 1024))} Ko).</p>
        {hasEmail
          ? <p>Destinataire : <strong>{email}</strong></p>
          : <p role="alert" className="text-amber-700 dark:text-amber-400">Aucune adresse e-mail valide sur le devis. Renseignez-la dans le devis ou la fiche client.</p>}

        <button type="button" className={btn} onClick={async () => {
          const r = await sharePdf(quote, file, issuer);
          if (r === "shared") { setInfo("Devis partagé."); onSent(); }
          else if (r === "unsupported") setInfo("Le partage de fichier n'est pas disponible ici : utilisez les boutons 1 et 2 ci-dessous.");
        }}>
          <Share2 size={20} aria-hidden /> <span><strong className="block">Partager le PDF</strong><span className="text-xs text-slate-500">Mail, Gmail, WhatsApp… le PDF est joint (choisissez ensuite le destinataire).</span></span>
        </button>

        <p className="pt-1 text-xs font-medium uppercase text-slate-500">Ou en deux étapes</p>
        <button type="button" className={btn} onClick={() => { downloadPdf(file); setInfo("PDF enregistré dans vos téléchargements."); }}>
          <Download size={20} aria-hidden /> <span><strong className="block">1. Télécharger le PDF</strong></span>
        </button>
        {mail && hasEmail
          ? <a className={btn} href={mail} onClick={() => { setInfo("E-mail ouvert : joignez le PDF téléchargé, puis envoyez."); onSent(); }}>
              <Mail size={20} aria-hidden /> <span><strong className="block">2. Ouvrir l'e-mail pour le client</strong><span className="text-xs text-slate-500">Adresse, objet et message déjà remplis.</span></span>
            </a>
          : <span className={`${btn} opacity-50`}><Mail size={20} aria-hidden /> 2. Ouvrir l'e-mail (adresse manquante)</span>}

        {info && <p role="status" className="rounded-lg bg-slate-100 p-3 dark:bg-slate-800">{info}</p>}
        <div className="flex justify-end"><button type="button" onClick={onClose} className="rounded-lg border px-4 py-2">Fermer</button></div>
      </div>}
    </Modal>
  );
}
