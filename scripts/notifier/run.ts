/**
 * Job quotidien (GitHub Actions) : e-mails de rappel J-7 / J-1 / jour J.
 * Idempotent : chaque e-mail est enregistré dans Firestore (collection notificationLog) ; relancer le job ne renvoie rien.
 * Variables : FIREBASE_SERVICE_ACCOUNT (JSON), APP_URL, SMTP_USER + SMTP_PASS (optionnels : sans eux, simple simulation), DRY_RUN=1.
 */
import { createHash } from "node:crypto";
import admin from "firebase-admin";
import nodemailer from "nodemailer";
import { buildReminders, emptySources, planEmails, todayParis, type Person } from "../../src/lib/notifications.ts";

const dry = process.env.DRY_RUN === "1" || process.env.DRY_RUN === "true";
const appUrl = (process.env.APP_URL || "https://donfouetraoul.github.io/gestion-chantier").replace(/\/$/, "");
const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!sa) { console.error("Secret FIREBASE_SERVICE_ACCOUNT absent : voir la documentation (Phase 10)."); process.exit(1); }

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(sa)) });
const db = admin.firestore();
const str = (v: unknown) => (typeof v === "string" ? v : "");

const [users, contracts, interventions, cFin, projects, pFin] = await Promise.all(
  ["users", "maintenanceContracts", "maintenanceInterventions", "contractFinance", "projects", "projectFinance"].map((c) => db.collection(c).get()),
);

const src = emptySources();
src.contracts = contracts.docs.map((d) => ({ id: d.id, equipment: str(d.get("equipment")), clientName: str(d.get("clientName")), address: str(d.get("address")), technicianId: str(d.get("technicianId")), status: str(d.get("status")), archived: d.get("archived") === true }));
src.interventions = interventions.docs.map((d) => ({ id: d.id, contractId: str(d.get("contractId")), technicianId: str(d.get("technicianId")), plannedDate: str(d.get("plannedDate")), status: str(d.get("status")) }));
cFin.docs.forEach((d) => { src.contractSchedules[d.id] = (d.get("schedule") ?? []) as never; });
src.projects = projects.docs.map((d) => ({ id: d.id, name: str(d.get("name")), archived: d.get("archived") === true }));
pFin.docs.forEach((d) => { src.projectInstallments[d.id] = (d.get("installments") ?? []) as never; });
const people: Person[] = users.docs.map((d) => ({ uid: d.id, email: str(d.get("email")), displayName: str(d.get("displayName")), role: str(d.get("role")), active: d.get("active") !== false }));

const today = todayParis();
const reminders = buildReminders(src, today);
const hash = (k: string) => createHash("sha256").update(k).digest("hex").slice(0, 40);

// Déjà envoyés
const planned = planEmails(reminders, people, new Set(), appUrl);
const logs = await Promise.all(planned.map((p) => db.collection("notificationLog").doc(hash(p.key)).get()));
const sent = new Set(planned.filter((_, i) => logs[i].exists).map((p) => p.key));
const todo = planEmails(reminders, people, sent, appUrl);

console.log(`${today} : ${reminders.length} rappel(s), ${todo.length} e-mail(s) à envoyer${dry ? " (simulation)" : ""}.`);
const smtpReady = !!(process.env.SMTP_USER && process.env.SMTP_PASS);
const transport = smtpReady ? nodemailer.createTransport({ service: "gmail", auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } }) : null;
if (!smtpReady && !dry) console.warn("SMTP_USER / SMTP_PASS absents : aucun e-mail envoyé (les rappels restent visibles dans l'application).");

let ok = 0, failed = 0;
for (const m of todo) {
  if (dry || !transport) { console.log(`- [simulation] ${m.to} : ${m.subject}`); continue; }
  try {
    await transport.sendMail({ from: `Chantier Djince <${process.env.SMTP_USER}>`, to: m.to, subject: m.subject, text: m.text });
    await db.collection("notificationLog").doc(hash(m.key)).set({ key: m.key, to: m.to, sentAt: admin.firestore.FieldValue.serverTimestamp() });
    ok++;
  } catch (e) { failed++; console.error(`Échec pour ${m.to} :`, (e as Error).message); }
}
console.log(`Terminé : ${ok} envoyé(s), ${failed} échec(s).`);
if (failed > 0) process.exit(1);
