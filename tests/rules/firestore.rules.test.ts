import { afterAll, beforeAll, beforeEach, describe, it } from "vitest";
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from "@firebase/rules-unit-testing";
import { doc, getDoc, setDoc, updateDoc, getDocs, collection, deleteDoc, query, where } from "firebase/firestore";
import { readFileSync } from "node:fs";

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: "chantier-rules-test",
    firestore: { rules: readFileSync("firestore.rules", "utf8"), host: "127.0.0.1", port: 8080 },
  });
});
afterAll(() => env.cleanup());

beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    const u = (role: string, name: string, active = true) => ({ email: `${name}@x.fr`, displayName: name, role, active });
    await setDoc(doc(db, "users/admin1"), u("admin", "Admin"));
    await setDoc(doc(db, "users/mgr1"), u("manager", "Chef"));
    await setDoc(doc(db, "users/w1"), u("worker", "Ouvrier1"));
    await setDoc(doc(db, "users/w2"), u("worker", "Ouvrier2"));
    await setDoc(doc(db, "users/off"), u("worker", "Parti", false));
    await setDoc(doc(db, "userRates/w1"), { hourlyRate: 30 });
    await setDoc(doc(db, "settings/app"), { maintenancePercent: 2 });
    await setDoc(doc(db, "clients/c1"), { name: "Client" });
    await setDoc(doc(db, "projects/p1"), { name: "P1", status: "in_progress", memberIds: ["w1"] });
    await setDoc(doc(db, "projects/p2"), { name: "P2", status: "in_progress", memberIds: ["w2"] });
    await setDoc(doc(db, "projectFinance/p1"), { billed: 10000 });
    await setDoc(doc(db, "rooms/r1"), { projectId: "p1", status: "in_progress" });
    await setDoc(doc(db, "tasks/t1"), { projectId: "p1", assigneeIds: ["w1"], status: "todo", name: "Tâche" });
    await setDoc(doc(db, "tasks/t2"), { projectId: "p1", assigneeIds: ["w2"], status: "todo", name: "Autre" });
    await setDoc(doc(db, "tasks/t3"), { projectId: "p2", assigneeIds: ["w2"], status: "todo", name: "Hors projet" });
  });
});

const as = (uid: string) => env.authenticatedContext(uid).firestore();
const anon = () => env.unauthenticatedContext().firestore();

describe("Accès général", () => {
  it("anonyme : tout est refusé", async () => {
    await assertFails(getDoc(doc(anon(), "clients/c1")));
    await assertFails(getDoc(doc(anon(), "users/admin1")));
  });
  it("utilisateur Auth sans profil : refus partout (sauf lecture de son propre doc inexistant)", async () => {
    await assertFails(getDoc(doc(as("ghost"), "clients/c1")));
    await assertFails(getDoc(doc(as("ghost"), "projects/p1")));
  });
  it("compte désactivé : plus aucun accès", async () => {
    await assertFails(getDoc(doc(as("off"), "projects/p1")));
    await assertFails(getDocs(collection(as("off"), "users")));
  });
  it("collection inconnue : refusée même à l'admin", async () => {
    await assertFails(setDoc(doc(as("admin1"), "autre/x"), { a: 1 }));
  });
});

describe("Utilisateurs", () => {
  it("l'admin crée un utilisateur valide", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "users/new"), { email: "n@x.fr", displayName: "N", role: "worker", active: true }));
  });
  it("refuse rôle invalide / champ inconnu", async () => {
    await assertFails(setDoc(doc(as("admin1"), "users/new"), { email: "n@x.fr", displayName: "N", role: "root", active: true }));
    await assertFails(setDoc(doc(as("admin1"), "users/new"), { email: "n@x.fr", displayName: "N", role: "worker", active: true, hack: 1 }));
  });
  it("chef et intervenant ne peuvent pas créer d'utilisateur", async () => {
    const data = { email: "n@x.fr", displayName: "N", role: "admin", active: true };
    await assertFails(setDoc(doc(as("mgr1"), "users/new"), data));
    await assertFails(setDoc(doc(as("w1"), "users/new"), data));
  });
  it("auto-promotion impossible : un intervenant ne peut pas changer son rôle", async () => {
    await assertFails(updateDoc(doc(as("w1"), "users/w1"), { role: "admin" }));
    await assertFails(updateDoc(doc(as("w1"), "users/w1"), { active: true, role: "manager" }));
  });
  it("un intervenant modifie son nom/téléphone", async () => {
    await assertSucceeds(updateDoc(doc(as("w1"), "users/w1"), { displayName: "Nouveau", phone: "0600000000" }));
  });
  it("l'admin ne peut pas se rétrograder ni se désactiver (anti-verrouillage)", async () => {
    await assertFails(updateDoc(doc(as("admin1"), "users/admin1"), { role: "worker" }));
    await assertFails(updateDoc(doc(as("admin1"), "users/admin1"), { active: false }));
  });
  it("l'admin peut désactiver un autre compte ; suppression interdite", async () => {
    await assertSucceeds(updateDoc(doc(as("admin1"), "users/w1"), { active: false }));
    await assertFails(deleteDoc(doc(as("admin1"), "users/w1")));
  });
  it("un compte lit son profil même si 'inactif' (pour afficher le message)", async () => {
    await assertSucceeds(getDoc(doc(as("off"), "users/off")));
  });
});

describe("Connexion Google : propriétaire et demandes d'accès", () => {
  const owner = (uid: string, email: string, verified = true) =>
    env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
  const adminDoc = (email: string) => ({ email, displayName: "Djince", role: "superadmin", active: true });
  const OWNER = "donfouetplatini@gmail.com";
  const BOSS = "makendyfrance@gmail.com";

  it("le propriétaire (e-mail des règles) crée son profil super admin", async () => {
    await assertSucceeds(setDoc(doc(owner("own", "donfouetplatini@gmail.com"), "users/own"), adminDoc("x")));
  });
  it("un autre compte Google ne peut pas s'auto-créer admin", async () => {
    await assertFails(setDoc(doc(owner("evil", "pirate@gmail.com"), "users/evil"), adminDoc("pirate@gmail.com")));
  });
  it("e-mail propriétaire non vérifié : refusé", async () => {
    await assertFails(setDoc(doc(owner("own", "donfouetplatini@gmail.com", false), "users/own"), adminDoc("x")));
  });
  it("le propriétaire ne peut créer que SON profil, et uniquement super admin", async () => {
    await assertFails(setDoc(doc(owner("own", "donfouetplatini@gmail.com"), "users/autre"), adminDoc("x")));
    await assertFails(setDoc(doc(owner("own", "donfouetplatini@gmail.com"), "users/own"), { ...adminDoc("x"), role: "worker" }));
  });
  it("demande d'accès : on peut créer la sienne avec son e-mail, pas celle d'un autre", async () => {
    const db = owner("new1", "nouveau@gmail.com");
    await assertSucceeds(setDoc(doc(db, "accessRequests/new1"), { email: "nouveau@gmail.com", displayName: "N" }));
    await assertFails(setDoc(doc(db, "accessRequests/new2"), { email: "nouveau@gmail.com", displayName: "N" }));
    await assertFails(setDoc(doc(db, "accessRequests/new1"), { email: "autre@gmail.com", displayName: "N" }));
  });
  it("demandes : lisibles par l'admin et leur auteur seulement ; l'admin supprime", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "accessRequests/new1"), { email: "nouveau@gmail.com", displayName: "N" });
    });
    await assertSucceeds(getDocs(collection(as("admin1"), "accessRequests")));
    await assertFails(getDocs(collection(owner("new1", "nouveau@gmail.com"), "accessRequests")));
    await assertSucceeds(getDoc(doc(owner("new1", "nouveau@gmail.com"), "accessRequests/new1")));
    await assertFails(getDoc(doc(as("w1"), "accessRequests/new1")));
    await assertSucceeds(deleteDoc(doc(as("admin1"), "accessRequests/new1")));
  });
});

describe("Phase 2 : invitations, profil, taux horaire", () => {
  const google = (uid: string, email: string) =>
    env.authenticatedContext(uid, { email, email_verified: true }).firestore();
  const seedInvite = async (email: string, role: string) =>
    env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), `invitations/${email}`), { email, role, invitedBy: "admin1" });
    });

  it("l'admin invite une adresse ; un chef ou intervenant non", async () => {
    const inv = { email: "nouveau@gmail.com", role: "worker", invitedBy: "admin1" };
    await assertSucceeds(setDoc(doc(as("admin1"), "invitations/nouveau@gmail.com"), inv));
    await assertFails(setDoc(doc(as("mgr1"), "invitations/nouveau@gmail.com"), inv));
    await assertFails(setDoc(doc(as("admin1"), "invitations/autre@gmail.com"), inv)); // id ≠ e-mail
    await assertFails(setDoc(doc(as("admin1"), "invitations/nouveau@gmail.com"), { ...inv, role: "root" }));
  });
  it("la personne invitée crée son profil avec LE rôle de l'invitation, pas un autre", async () => {
    await seedInvite("inv@gmail.com", "manager");
    const db = google("inv1", "inv@gmail.com");
    await assertSucceeds(setDoc(doc(db, "users/inv1"), { email: "inv@gmail.com", displayName: "Inv", role: "manager", active: true }));
  });
  it("invité : élévation de rôle impossible", async () => {
    await seedInvite("inv@gmail.com", "worker");
    await assertFails(setDoc(doc(google("inv1", "inv@gmail.com"), "users/inv1"), { email: "inv@gmail.com", displayName: "Inv", role: "admin", active: true }));
  });
  it("sans invitation, ou avec l'invitation d'un autre : refusé", async () => {
    await seedInvite("inv@gmail.com", "worker");
    await assertFails(setDoc(doc(google("x", "inconnu@gmail.com"), "users/x"), { email: "inconnu@gmail.com", displayName: "X", role: "worker", active: true }));
    await assertFails(setDoc(doc(google("x", "inconnu@gmail.com"), "users/x"), { email: "inv@gmail.com", displayName: "X", role: "worker", active: true }));
  });
  it("l'invité peut lire et supprimer SA propre invitation seulement", async () => {
    await seedInvite("inv@gmail.com", "worker");
    await assertSucceeds(getDoc(doc(google("inv1", "inv@gmail.com"), "invitations/inv@gmail.com")));
    await assertFails(getDoc(doc(google("x", "autre@gmail.com"), "invitations/inv@gmail.com")));
    await assertSucceeds(deleteDoc(doc(google("inv1", "inv@gmail.com"), "invitations/inv@gmail.com")));
  });
  it("profil : champs validés (nom non vide, téléphone ≤ 30), rôle intouchable", async () => {
    await assertSucceeds(updateDoc(doc(as("w1"), "users/w1"), { displayName: "Nom", phone: "06 12 34 56 78" }));
    await assertFails(updateDoc(doc(as("w1"), "users/w1"), { displayName: "" }));
    await assertFails(updateDoc(doc(as("w1"), "users/w1"), { phone: "0".repeat(31) }));
  });
  it("l'admin modifie nom/téléphone/rôle d'un autre, mais pas d'autres champs", async () => {
    await assertSucceeds(updateDoc(doc(as("admin1"), "users/w1"), { displayName: "Renommé", phone: "0600", role: "manager" }));
    await assertFails(updateDoc(doc(as("admin1"), "users/w1"), { email: "autre@x.fr" }));
  });
  it("taux horaire : admin seul, nombre entre 0 et 100000", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "userRates/w2"), { hourlyRate: 3500 }));
    await assertFails(setDoc(doc(as("admin1"), "userRates/w2"), { hourlyRate: -1 }));
    await assertFails(setDoc(doc(as("admin1"), "userRates/w2"), { hourlyRate: "30" }));
    await assertFails(setDoc(doc(as("mgr1"), "userRates/w2"), { hourlyRate: 3500 }));
    await assertFails(getDoc(doc(as("w1"), "userRates/w1")));
  });
});

describe("Phase 3 : clients", () => {
  const ok = { name: "Dupont", kind: "individual", phone: "0600000000", archived: false };
  it("chef et admin créent/modifient un client valide ; l'intervenant non", async () => {
    await assertSucceeds(setDoc(doc(as("mgr1"), "clients/c2"), ok));
    await assertSucceeds(setDoc(doc(as("admin1"), "clients/c3"), ok));
    await assertFails(setDoc(doc(as("w1"), "clients/c4"), ok));
    await assertSucceeds(updateDoc(doc(as("mgr1"), "clients/c1"), { archived: true }));
  });
  it("refuse nom vide, type inconnu, champ inconnu, notes trop longues", async () => {
    await assertFails(setDoc(doc(as("mgr1"), "clients/x"), { ...ok, name: "" }));
    await assertFails(setDoc(doc(as("mgr1"), "clients/x"), { ...ok, kind: "alien" }));
    await assertFails(setDoc(doc(as("mgr1"), "clients/x"), { ...ok, vip: true }));
    await assertFails(setDoc(doc(as("mgr1"), "clients/x"), { ...ok, notes: "a".repeat(2001) }));
  });
  it("suppression définitive : admin seulement (le chef archive)", async () => {
    await assertFails(deleteDoc(doc(as("mgr1"), "clients/c1")));
    await assertSucceeds(deleteDoc(doc(as("admin1"), "clients/c1")));
  });
  it("le chef lit les projets d'un client (historique)", async () => {
    await assertSucceeds(getDocs(collection(as("mgr1"), "projects")));
  });
});

describe("Phase 4 : projets", () => {
  const proj = { name: "Rénovation", clientId: "c1", status: "draft", materialIncluded: true, archived: false, memberIds: ["w1"] };
  it("le chef crée et modifie un projet valide", async () => {
    await assertSucceeds(setDoc(doc(as("mgr1"), "projects/n1"), proj));
    await assertSucceeds(updateDoc(doc(as("mgr1"), "projects/n1"), { status: "planned" }));
  });
  it("refuse statut inconnu, client manquant, champ inconnu", async () => {
    await assertFails(setDoc(doc(as("mgr1"), "projects/n2"), { ...proj, status: "fini" }));
    await assertFails(setDoc(doc(as("mgr1"), "projects/n2"), { ...proj, clientId: "" }));
    await assertFails(setDoc(doc(as("mgr1"), "projects/n2"), { ...proj, secret: 1 }));
  });
  it("« Facturé » : admin seulement, en entrée comme en sortie", async () => {
    await assertFails(setDoc(doc(as("mgr1"), "projects/n3"), { ...proj, status: "invoiced" }));
    await assertSucceeds(setDoc(doc(as("admin1"), "projects/n3"), { ...proj, status: "invoiced" }));
    await assertFails(updateDoc(doc(as("mgr1"), "projects/n3"), { status: "done" }));
    await assertSucceeds(updateDoc(doc(as("admin1"), "projects/n3"), { status: "done" }));
  });
  it("l'intervenant liste ses projets uniquement avec array-contains ; la liste complète est refusée", async () => {
    await assertSucceeds(getDocs(query(collection(as("w1"), "projects"), where("memberIds", "array-contains", "w1"))));
    await assertFails(getDocs(collection(as("w1"), "projects")));
  });
  it("finance projet : acompte ≤ facturé, montants ≥ 0", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "projectFinance/p1"), { billedAmount: 100000, depositAmount: 30000, installments: [] }));
    await assertFails(setDoc(doc(as("admin1"), "projectFinance/p1"), { billedAmount: 100, depositAmount: 300, installments: [] }));
    await assertFails(setDoc(doc(as("admin1"), "projectFinance/p1"), { billedAmount: -1, depositAmount: 0, installments: [] }));
    await assertFails(setDoc(doc(as("mgr1"), "projectFinance/p1"), { billedAmount: 1, depositAmount: 0, installments: [] }));
  });
});

describe("Phase 5 : pièces", () => {
  const room = { projectId: "p1", type: "bedroom", label: "Chambre 2", status: "todo", progress: 0, doneCount: 0, totalCount: 0, order: 1, archived: false };
  it("le chef crée et modifie une pièce ; l'intervenant ne crée pas", async () => {
    await assertSucceeds(setDoc(doc(as("mgr1"), "rooms/r9"), room));
    await assertSucceeds(updateDoc(doc(as("mgr1"), "rooms/r9"), { label: "Chambre enfant" }));
    await assertFails(setDoc(doc(as("w1"), "rooms/r10"), room));
  });
  it("refuse statut inconnu, avancement hors 0–100, nom vide, champ inconnu", async () => {
    await assertFails(setDoc(doc(as("mgr1"), "rooms/x"), { ...room, status: "blocked" }));
    await assertFails(setDoc(doc(as("mgr1"), "rooms/x"), { ...room, progress: 101 }));
    await assertFails(setDoc(doc(as("mgr1"), "rooms/x"), { ...room, label: "" }));
    await assertFails(setDoc(doc(as("mgr1"), "rooms/x"), { ...room, extra: 1 }));
  });
  it("l'intervenant du projet met à jour l'avancement, pas le nom", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "rooms/r9"), room); });
    await assertSucceeds(updateDoc(doc(as("w1"), "rooms/r9"), { status: "done", progress: 100, doneCount: 3, totalCount: 3 }));
    await assertFails(updateDoc(doc(as("w1"), "rooms/r9"), { label: "Piraté" }));
    await assertFails(updateDoc(doc(as("w2"), "rooms/r9"), { status: "done", progress: 100 })); // pas membre de p1
  });
  it("liste des pièces : contrainte sur le projet affecté", async () => {
    await assertSucceeds(getDocs(query(collection(as("w1"), "rooms"), where("projectId", "==", "p1"))));
    await assertFails(getDocs(query(collection(as("w1"), "rooms"), where("projectId", "==", "p2"))));
  });
});

describe("Isolation financière", () => {
  it("seul l'admin lit taux horaires, finance projet, paramètres, transactions", async () => {
    for (const path of ["userRates/w1", "projectFinance/p1", "settings/app", "transactions/x", "maintenanceLedger/x", "contractFinance/x"]) {
      await assertSucceeds(getDoc(doc(as("admin1"), path)));
      await assertFails(getDoc(doc(as("mgr1"), path)));
      await assertFails(getDoc(doc(as("w1"), path)));
    }
  });
  it("le chef ne peut pas écrire de données financières", async () => {
    await assertFails(setDoc(doc(as("mgr1"), "projectFinance/p1"), { billed: 1 }));
    await assertFails(setDoc(doc(as("mgr1"), "settings/app"), { maintenancePercent: 50 }));
  });
  it("le pourcentage de maintenance doit être un nombre entre 0 et 100", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "settings/app"), { maintenancePercent: 3.5 }));
    await assertFails(setDoc(doc(as("admin1"), "settings/app"), { maintenancePercent: 150 }));
    await assertFails(setDoc(doc(as("admin1"), "settings/app"), { maintenancePercent: "2" }));
  });
});

describe("Clients et projets", () => {
  it("clients : staff oui, intervenant non", async () => {
    await assertSucceeds(getDoc(doc(as("mgr1"), "clients/c1")));
    await assertFails(getDoc(doc(as("w1"), "clients/c1")));
  });
  it("l'intervenant ne voit que les projets où il est affecté", async () => {
    await assertSucceeds(getDoc(doc(as("w1"), "projects/p1")));
    await assertFails(getDoc(doc(as("w1"), "projects/p2")));
  });
  it("le chef crée un projet ; l'intervenant non", async () => {
    await assertSucceeds(setDoc(doc(as("mgr1"), "projects/p3"), { name: "N", clientId: "c1", status: "draft", materialIncluded: true, archived: false, memberIds: [] }));
    await assertFails(setDoc(doc(as("w1"), "projects/p4"), { name: "N", clientId: "c1", status: "draft", materialIncluded: true, archived: false, memberIds: ["w1"] }));
  });
  it("l'intervenant ne peut pas modifier le nom du projet, mais peut basculer le statut auto", async () => {
    await assertFails(updateDoc(doc(as("w1"), "projects/p1"), { name: "Piraté" }));
    await assertSucceeds(updateDoc(doc(as("w1"), "projects/p1"), { status: "done" }));
    await assertFails(updateDoc(doc(as("w1"), "projects/p1"), { status: "invoiced" }));
  });
});

describe("Pièces et tâches", () => {
  it("lecture des pièces/tâches limitée aux projets affectés", async () => {
    await assertSucceeds(getDoc(doc(as("w1"), "rooms/r1")));
    await assertSucceeds(getDoc(doc(as("w1"), "tasks/t1")));
    await assertFails(getDoc(doc(as("w1"), "tasks/t3")));
  });
  it("l'intervenant met à jour le statut de SA tâche uniquement", async () => {
    await assertSucceeds(updateDoc(doc(as("w1"), "tasks/t1"), { status: "in_progress" }));
    await assertFails(updateDoc(doc(as("w1"), "tasks/t2"), { status: "done" }));
  });
  it("l'intervenant ne peut modifier ni l'affectation ni le statut invalide", async () => {
    await assertFails(updateDoc(doc(as("w1"), "tasks/t1"), { assigneeIds: ["w1", "w2"] }));
    await assertFails(updateDoc(doc(as("w1"), "tasks/t1"), { status: "cancelled" }));
  });
  it("commentaires : membre du projet seulement, auteur = soi-même", async () => {
    await assertSucceeds(setDoc(doc(as("w1"), "tasks/t1/comments/c1"), { authorId: "w1", text: "Fait" }));
    await assertFails(setDoc(doc(as("w1"), "tasks/t1/comments/c2"), { authorId: "w2", text: "Usurpé" }));
    await assertFails(setDoc(doc(as("w1"), "tasks/t3/comments/c3"), { authorId: "w1", text: "Hors projet" }));
  });
});

describe("Heures et notifications", () => {
  it("l'intervenant saisit ses propres heures, pas celles d'autrui", async () => {
    await assertSucceeds(setDoc(doc(as("w1"), "timeEntries/e1"), { userId: "w1", minutes: 120 }));
    await assertFails(setDoc(doc(as("w1"), "timeEntries/e2"), { userId: "w2", minutes: 120 }));
    await assertFails(setDoc(doc(as("w1"), "timeEntries/e3"), { userId: "w1", minutes: -5 }));
  });
  it("notifications : lecture/lu pour soi uniquement ; création interdite côté client", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "notifications/n1"), { userId: "w1", read: false, title: "J-1" });
    });
    await assertSucceeds(getDoc(doc(as("w1"), "notifications/n1")));
    await assertFails(getDoc(doc(as("w2"), "notifications/n1")));
    await assertSucceeds(updateDoc(doc(as("w1"), "notifications/n1"), { read: true }));
    await assertFails(updateDoc(doc(as("w1"), "notifications/n1"), { title: "modifié" }));
    await assertFails(setDoc(doc(as("admin1"), "notifications/n2"), { userId: "w1", read: false }));
  });
});

describe("Entretien", () => {
  it("le technicien affecté lit son contrat, pas les autres, jamais le prix", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "maintenanceContracts/m1"), { technicianId: "w1" });
      await setDoc(doc(db, "maintenanceContracts/m2"), { technicianId: "w2" });
      await setDoc(doc(db, "contractFinance/m1"), { annualPrice: 300 });
    });
    await assertSucceeds(getDoc(doc(as("w1"), "maintenanceContracts/m1")));
    await assertFails(getDoc(doc(as("w1"), "maintenanceContracts/m2")));
    await assertFails(getDoc(doc(as("w1"), "contractFinance/m1")));
  });
});

describe("Phase 6 : tâches, commentaires, photos", () => {
  const task = { projectId: "p1", roomId: "r1", roomLabel: "Salon", name: "Peindre", description: "", categoryId: "painting", priority: "normal", assigneeIds: ["w1"], estimatedMinutes: 90, actualMinutes: 0, dueDate: "2026-12-10", status: "todo", blockedReason: "", order: 1, createdBy: "mgr1" };
  it("le chef crée une tâche valide ; l'intervenant non ; champs invalides refusés", async () => {
    await assertSucceeds(setDoc(doc(as("mgr1"), "tasks/n1"), task));
    await assertFails(setDoc(doc(as("w1"), "tasks/n2"), task));
    await assertFails(setDoc(doc(as("mgr1"), "tasks/n3"), { ...task, name: "" }));
    await assertFails(setDoc(doc(as("mgr1"), "tasks/n3"), { ...task, status: "paused" }));
    await assertFails(setDoc(doc(as("mgr1"), "tasks/n3"), { ...task, priority: "max" }));
    await assertFails(setDoc(doc(as("mgr1"), "tasks/n3"), { ...task, extra: 1 }));
  });
  it("l'intervenant affecté change statut et temps réel, rien d'autre ; pas les tâches des autres", async () => {
    await assertSucceeds(updateDoc(doc(as("w1"), "tasks/t1"), { status: "done" }));
    await assertSucceeds(updateDoc(doc(as("w1"), "tasks/t1"), { status: "blocked", blockedReason: "Matériel", actualMinutes: 60 }));
    await assertFails(updateDoc(doc(as("w1"), "tasks/t1"), { name: "Piraté" }));
    await assertFails(updateDoc(doc(as("w1"), "tasks/t1"), { assigneeIds: ["w1", "w2"] }));
    await assertFails(updateDoc(doc(as("w1"), "tasks/t1"), { status: "terminé" }));
    await assertFails(updateDoc(doc(as("w1"), "tasks/t2"), { status: "done" }));
  });
  it("« mes tâches » : requête array-contains autorisée ; requête large refusée", async () => {
    await assertSucceeds(getDocs(query(collection(as("w1"), "tasks"), where("assigneeIds", "array-contains", "w1"))));
    await assertSucceeds(getDocs(query(collection(as("w1"), "tasks"), where("projectId", "==", "p1"))));
    await assertFails(getDocs(query(collection(as("w1"), "tasks"), where("projectId", "==", "p2"))));
    await assertFails(getDocs(collection(as("w1"), "tasks")));
  });
  it("commentaires : membres seulement, auteur = soi, pas de modification", async () => {
    const c = { authorId: "w1", authorName: "Ouvrier1", text: "Fait", createdAt: new Date() };
    await assertSucceeds(setDoc(doc(as("w1"), "tasks/t1/comments/c1"), c));
    await assertFails(setDoc(doc(as("w1"), "tasks/t1/comments/c2"), { ...c, authorId: "w2" }));
    await assertFails(setDoc(doc(as("w1"), "tasks/t1/comments/c3"), { ...c, text: "" }));
    await assertFails(setDoc(doc(as("w2"), "tasks/t1/comments/c4"), { ...c, authorId: "w2" })); // w2 hors projet p1
    await assertFails(updateDoc(doc(as("w1"), "tasks/t1/comments/c1"), { text: "Modifié" }));
    await assertSucceeds(deleteDoc(doc(as("w1"), "tasks/t1/comments/c1")));
  });
  it("photos : JPEG ≤ 400 000 caractères, uploadedBy = soi", async () => {
    const p = { data: "data:image/jpeg;base64,AAAA", width: 10, height: 10, uploadedBy: "w1", uploadedByName: "Ouvrier1", createdAt: new Date() };
    await assertSucceeds(setDoc(doc(as("w1"), "tasks/t1/photos/p1"), p));
    await assertFails(setDoc(doc(as("w1"), "tasks/t1/photos/p2"), { ...p, data: "data:image/png;base64,AAAA" }));
    await assertFails(setDoc(doc(as("w1"), "tasks/t1/photos/p3"), { ...p, data: "data:image/jpeg;base64," + "A".repeat(400000) }));
    await assertFails(setDoc(doc(as("w1"), "tasks/t1/photos/p4"), { ...p, uploadedBy: "w2" }));
    await assertFails(setDoc(doc(as("w2"), "tasks/t1/photos/p5"), { ...p, uploadedBy: "w2" }));
  });
  it("avancement du projet seul par un membre ; pas le nom", async () => {
    await assertSucceeds(updateDoc(doc(as("w1"), "projects/p1"), { progress: 40 }));
    await assertFails(updateDoc(doc(as("w1"), "projects/p1"), { progress: 140 }));
    await assertFails(updateDoc(doc(as("w1"), "projects/p1"), { name: "Piraté", progress: 40 }));
    await assertFails(updateDoc(doc(as("w2"), "projects/p1"), { progress: 40 }));
  });
});

describe("Phase 6b : super admin, administrateur (Djince), équipe externe", () => {
  const g = (uid: string, email: string, verified = true) => env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
  const prof = (email: string, role: string) => ({ email, displayName: "X", role, active: true });
  const BOSS = "makendyfrance@gmail.com";

  it("Djince obtient automatiquement le rôle administrateur, pas super admin", async () => {
    await assertSucceeds(setDoc(doc(g("dj", BOSS), "users/dj"), prof(BOSS, "admin")));
    await assertFails(setDoc(doc(g("dj2", BOSS), "users/dj2"), prof(BOSS, "superadmin")));
  });
  it("e-mail de Djince non vérifié ou autre compte : refusé", async () => {
    await assertFails(setDoc(doc(g("dj", BOSS, false), "users/dj"), prof(BOSS, "admin")));
    await assertFails(setDoc(doc(g("x", "autre@gmail.com"), "users/x"), prof("autre@gmail.com", "admin")));
  });
  it("seul le super admin crée/attribue le rôle super admin ; l'admin ne touche pas son compte", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "users/super1"), prof("s@x.fr", "superadmin")); });
    await assertFails(updateDoc(doc(as("admin1"), "users/w1"), { role: "superadmin" }));
    await assertFails(updateDoc(doc(as("admin1"), "users/super1"), { active: false }));
    await assertFails(updateDoc(doc(as("admin1"), "users/admin1"), { role: "superadmin" }));
    await assertSucceeds(updateDoc(doc(as("super1"), "users/w1"), { role: "manager" }));
    await assertFails(setDoc(doc(as("admin1"), "invitations/z@x.fr"), { email: "z@x.fr", role: "superadmin", invitedBy: "admin1" }));
  });
  it("pourcentage de maintenance : lecture admin, écriture super admin seulement", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "users/super1"), prof("s@x.fr", "superadmin")); });
    await assertSucceeds(getDoc(doc(as("admin1"), "settings/app")));
    await assertFails(updateDoc(doc(as("admin1"), "settings/app"), { maintenancePercent: 5 }));
    await assertSucceeds(updateDoc(doc(as("super1"), "settings/app"), { maintenancePercent: 3 }));
  });
  const ext = { kind: "worker", name: "Paul", phone: "0612345678", email: "", trade: "Électricien", notes: "", archived: false, createdBy: "admin1" };
  it("annuaire externe : staff écrit, intervenant ne voit rien", async () => {
    await assertSucceeds(setDoc(doc(as("mgr1"), "externals/e1"), ext));
    await assertFails(setDoc(doc(as("mgr1"), "externals/e2"), { ...ext, kind: "client" }));
    await assertFails(setDoc(doc(as("mgr1"), "externals/e3"), { ...ext, name: "" }));
    await assertFails(getDoc(doc(as("w1"), "externals/e1")));
  });
  const line = { projectId: "p1", externalId: "e1", externalName: "Paul", kind: "worker", label: "Élec", amount: 120000, paid: false, createdBy: "admin1" };
  it("rémunération TTC : administrateur seulement (jamais chef de chantier ni intervenant)", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "projectExternals/l1"), line));
    await assertFails(setDoc(doc(as("admin1"), "projectExternals/l2"), { ...line, amount: -1 }));
    await assertFails(setDoc(doc(as("mgr1"), "projectExternals/l3"), line));
    await assertFails(getDoc(doc(as("mgr1"), "projectExternals/l1")));
    await assertFails(getDoc(doc(as("w1"), "projectExternals/l1")));
  });
  it("matériel TTC : ≤ montant facturé, admin seulement", async () => {
    const f = { billedAmount: 100000, depositAmount: 0, materialAmount: 30000, installments: [] };
    await assertSucceeds(setDoc(doc(as("admin1"), "projectFinance/p1"), f));
    await assertFails(setDoc(doc(as("admin1"), "projectFinance/p1"), { ...f, materialAmount: 100001 }));
    await assertFails(setDoc(doc(as("mgr1"), "projectFinance/p1"), f));
  });
  it("tâche affectée à un intervenant externe : champ externalIds accepté", async () => {
    const task = { projectId: "p1", roomId: "r1", roomLabel: "Salon", name: "Peindre", description: "", categoryId: "", priority: "normal", assigneeIds: [], externalIds: ["e1"], estimatedMinutes: 0, actualMinutes: 0, dueDate: "", status: "todo", blockedReason: "", order: 1, createdBy: "mgr1" };
    await assertSucceeds(setDoc(doc(as("mgr1"), "tasks/ext1"), task));
  });
});

describe("Phase 7 : écritures financières", () => {
  const exp = { projectId: "p1", type: "expense", category: "material", amount: 120050, date: "2026-12-01", label: "Câbles", createdBy: "admin1" };
  it("l'administrateur crée une dépense valide ; chef de chantier et intervenant n'y ont aucun accès", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "transactions/t1"), exp));
    await assertSucceeds(getDoc(doc(as("admin1"), "transactions/t1")));
    await assertFails(getDoc(doc(as("mgr1"), "transactions/t1")));
    await assertFails(setDoc(doc(as("mgr1"), "transactions/t2"), exp));
    await assertFails(getDoc(doc(as("w1"), "transactions/t1")));
    await assertFails(setDoc(doc(as("w1"), "transactions/t3"), exp));
  });
  it("dépense générale (projectId vide) permise ; revenu sans projet refusé", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "transactions/g1"), { ...exp, projectId: "" }));
    await assertFails(setDoc(doc(as("admin1"), "transactions/g2"), { ...exp, projectId: "", type: "income", category: "payment" }));
    await assertSucceeds(setDoc(doc(as("admin1"), "transactions/i1"), { ...exp, type: "income", category: "payment" }));
  });
  it("refuse montant nul/négatif, catégorie inconnue, type inconnu, champ inconnu, catégorie incohérente", async () => {
    await assertFails(setDoc(doc(as("admin1"), "transactions/x"), { ...exp, amount: 0 }));
    await assertFails(setDoc(doc(as("admin1"), "transactions/x"), { ...exp, amount: -5 }));
    await assertFails(setDoc(doc(as("admin1"), "transactions/x"), { ...exp, category: "cadeau" }));
    await assertFails(setDoc(doc(as("admin1"), "transactions/x"), { ...exp, type: "transfer" }));
    await assertFails(setDoc(doc(as("admin1"), "transactions/x"), { ...exp, extra: 1 }));
    await assertFails(setDoc(doc(as("admin1"), "transactions/x"), { ...exp, type: "income", category: "material" }));
  });
});

describe("Réparation du profil propriétaire / Djince", () => {
  const g = (uid: string, email: string) => env.authenticatedContext(uid, { email, email_verified: true }).firestore();
  const seed = async (uid: string, email: string, role: string) =>
    env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), `users/${uid}`), { email, displayName: "X", role, active: true }); });
  it("le propriétaire au rôle illisible se remet super admin tout seul ; pas un autre rôle", async () => {
    await seed("own", "donfouetplatini@gmail.com", "Super Administrateur");
    const db = g("own", "donfouetplatini@gmail.com");
    await assertFails(setDoc(doc(db, "users/own"), { email: "donfouetplatini@gmail.com", displayName: "X", role: "admin", active: true }));
    await assertSucceeds(setDoc(doc(db, "users/own"), { email: "donfouetplatini@gmail.com", displayName: "X", role: "superadmin", active: true }));
  });
  it("Djince se remet administrateur ; un autre compte ne peut pas se promouvoir", async () => {
    await seed("dj", "makendyfrance@gmail.com", "worker");
    await assertSucceeds(setDoc(doc(g("dj", "makendyfrance@gmail.com"), "users/dj"), { email: "makendyfrance@gmail.com", displayName: "D", role: "admin", active: true }));
    await seed("evil", "pirate@gmail.com", "worker");
    await assertFails(setDoc(doc(g("evil", "pirate@gmail.com"), "users/evil"), { email: "pirate@gmail.com", displayName: "P", role: "admin", active: true }));
  });
});

describe("Phase 8 : grand livre Maintenance Application", () => {
  const seedProject = async (status: string) => env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, "projects/pi"), { name: "Villa", status, materialIncluded: true, memberIds: [] });
    await setDoc(doc(db, "projectFinance/pi"), { billedAmount: 1000000, depositAmount: 0, materialAmount: 300000, installments: [] });
    await setDoc(doc(db, "settings/app"), { maintenancePercent: 2 });
    await setDoc(doc(db, "users/super1"), { email: "s@x.fr", displayName: "S", role: "superadmin", active: true });
  });
  const charge = { sourceType: "project", sourceId: "pi", sourceName: "Villa", kind: "charge", date: "2026-12-09", billedAmount: 1000000, materialAmount: 300000, baseAmount: 700000, percent: 2, amount: 14000, note: "", createdBy: "admin1", createdAt: new Date() };

  it("charge valide (TTC − matériel) × taux, projet facturé : acceptée", async () => {
    await seedProject("invoiced");
    await assertSucceeds(setDoc(doc(as("admin1"), "maintenanceLedger/c1"), charge));
  });
  it("charge falsifiée (montant, taux, base, TTC) : refusée", async () => {
    await seedProject("invoiced");
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/c2"), { ...charge, amount: 100 }));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/c3"), { ...charge, percent: 1, amount: 7000 }));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/c4"), { ...charge, materialAmount: 0, baseAmount: 1000000, amount: 20000 }));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/c5"), { ...charge, billedAmount: 500000, baseAmount: 200000, amount: 4000 }));
  });
  it("charge refusée si le projet n'est pas « Facturé »", async () => {
    await seedProject("done");
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/c6"), charge));
  });
  it("journal en ajout seulement : ni modification ni suppression, même par le super admin", async () => {
    await seedProject("invoiced");
    await assertSucceeds(setDoc(doc(as("admin1"), "maintenanceLedger/c7"), charge));
    await assertFails(updateDoc(doc(as("admin1"), "maintenanceLedger/c7"), { amount: 0 }));
    await assertFails(deleteDoc(doc(as("admin1"), "maintenanceLedger/c7")));
    await assertFails(updateDoc(doc(as("super1"), "maintenanceLedger/c7"), { amount: 0 }));
    await assertFails(deleteDoc(doc(as("super1"), "maintenanceLedger/c7")));
  });
  it("chef de chantier et intervenant : aucun accès", async () => {
    await seedProject("invoiced");
    await assertFails(setDoc(doc(as("mgr1"), "maintenanceLedger/c8"), { ...charge, createdBy: "mgr1" }));
    await assertFails(getDocs(collection(as("mgr1"), "maintenanceLedger")));
    await assertFails(getDocs(collection(as("w1"), "maintenanceLedger")));
    await assertSucceeds(getDocs(collection(as("admin1"), "maintenanceLedger")));
  });
  it("règlement et recalcul : super admin seulement", async () => {
    await seedProject("invoiced");
    const pay = { sourceType: "account", sourceId: "maintenance", sourceName: "Maintenance Application", kind: "payment", date: "2026-12-09", amount: -5000, note: "", createdBy: "super1", createdAt: new Date() };
    await assertSucceeds(setDoc(doc(as("super1"), "maintenanceLedger/p1"), pay));
    await assertFails(setDoc(doc(as("super1"), "maintenanceLedger/p2"), { ...pay, amount: 5000 }));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/p3"), { ...pay, createdBy: "admin1" }));
    const adj = { ...charge, kind: "adjustment", amount: 2000, createdBy: "super1" };
    await assertSucceeds(setDoc(doc(as("super1"), "maintenanceLedger/a1"), adj));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/a2"), { ...adj, createdBy: "admin1" }));
  });
  it("annulation : seulement si le projet n'est plus « Facturé », montant négatif", async () => {
    const rev = { sourceType: "project", sourceId: "pi", sourceName: "Villa", kind: "reversal", date: "2026-12-09", billedAmount: 0, materialAmount: 0, baseAmount: 0, percent: 0, amount: -14000, note: "", createdBy: "admin1", createdAt: new Date() };
    await seedProject("invoiced");
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/r1"), rev));
    await seedProject("done");
    await assertSucceeds(setDoc(doc(as("admin1"), "maintenanceLedger/r2"), rev));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/r3"), { ...rev, amount: 14000 }));
  });
});

describe("Phase 9 : contrats d'entretien", () => {
  const contract = { clientId: "c1", clientName: "Client", equipment: "Chaudière", technicianId: "w1", status: "active", archived: false };
  const charge = {
    sourceType: "contract", sourceId: "k1", sourceName: "Client — Chaudière", kind: "charge", date: "2026-12-09", billedAmount: 48000, materialAmount: 0,
    baseAmount: 48000, percent: 2, amount: 960, dueDate: "2026-12-15", note: "Échéance de contrat encaissée", createdBy: "admin1",
  };
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await setDoc(doc(db, "maintenanceContracts/k1"), contract);
      await setDoc(doc(db, "contractFinance/k1"), { annualPrice: 48000, paymentMode: "annual", schedule: [] });
      await setDoc(doc(db, "maintenanceInterventions/i1"), { contractId: "k1", technicianId: "w1", plannedDate: "2026-12-15", status: "planned" });
    });
  });
  it("le technicien affecté lit son contrat, pas celui des autres ; les tarifs sont réservés à l'administrateur", async () => {
    await assertSucceeds(getDoc(doc(as("w1"), "maintenanceContracts/k1")));
    await assertFails(getDoc(doc(as("w2"), "maintenanceContracts/k1")));
    await assertFails(getDoc(doc(as("mgr1"), "contractFinance/k1")));
    await assertFails(getDoc(doc(as("w1"), "contractFinance/k1")));
    await assertSucceeds(getDoc(doc(as("admin1"), "contractFinance/k1")));
  });
  it("le technicien clôture son intervention et crée la suivante ; pas une intervention sans précédente clôturée", async () => {
    await assertFails(setDoc(doc(as("w1"), "maintenanceInterventions/n0"), { contractId: "k1", technicianId: "w1", plannedDate: "2027-12-15", status: "planned", previousId: "" }));
    await assertFails(setDoc(doc(as("w1"), "maintenanceInterventions/n1"), { contractId: "k1", technicianId: "w1", plannedDate: "2027-12-15", status: "planned", previousId: "i1" }));
    await assertFails(updateDoc(doc(as("w2"), "maintenanceInterventions/i1"), { status: "done" }));
    await assertSucceeds(updateDoc(doc(as("w1"), "maintenanceInterventions/i1"), { status: "done", reportNotes: "RAS", doneAt: "2026-12-15" }));
    await assertSucceeds(setDoc(doc(as("w1"), "maintenanceInterventions/n1"), { contractId: "k1", technicianId: "w1", plannedDate: "2027-12-15", status: "planned", previousId: "i1" }));
  });
  it("frais d'une échéance : administrateur, identifiant fixe, pourcentage en vigueur, une seule fois", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "maintenanceLedger/c_k1_2026-12-15"), charge));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/c_k1_2026-12-15"), charge)); // doublon
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/autre"), { ...charge, dueDate: "2027-01-15" }));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/c_k1_2027-01-15"), { ...charge, dueDate: "2027-01-15", amount: 100 }));
    await assertFails(setDoc(doc(as("mgr1"), "maintenanceLedger/c_k1_2026-12-16"), { ...charge, dueDate: "2026-12-16", createdBy: "mgr1" }));
  });
});

describe("Catalogue d'équipements et devis", () => {
  const item = { name: "Prise 2P+T", category: "Électricité", brand: "Legrand", reference: "", unit: "pièce", priceCents: 1250, archived: false };
  const quote = {
    number: "DEV-2026-001", title: "Rénovation", status: "draft", date: "2026-12-10", sections: [], client: { name: "C" },
    totalCents: 0, globalLabourCents: 0,
  };
  it("catalogue : l'administrateur gère, chef de chantier et intervenant n'y ont pas accès", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "equipmentCatalog/e1"), item));
    await assertSucceeds(getDoc(doc(as("admin1"), "equipmentCatalog/e1")));
    await assertFails(getDoc(doc(as("mgr1"), "equipmentCatalog/e1")));
    await assertFails(getDoc(doc(as("w1"), "equipmentCatalog/e1")));
    await assertFails(setDoc(doc(as("mgr1"), "equipmentCatalog/e2"), item));
  });
  it("catalogue : prix négatif ou nom vide refusés", async () => {
    await assertFails(setDoc(doc(as("admin1"), "equipmentCatalog/e3"), { ...item, priceCents: -1 }));
    await assertFails(setDoc(doc(as("admin1"), "equipmentCatalog/e4"), { ...item, name: "" }));
  });
  it("devis : administrateur seulement ; statut et total contrôlés", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "quotes/q1"), quote));
    await assertFails(getDoc(doc(as("mgr1"), "quotes/q1")));
    await assertFails(getDoc(doc(as("w1"), "quotes/q1")));
    await assertFails(setDoc(doc(as("mgr1"), "quotes/q2"), quote));
    await assertFails(setDoc(doc(as("admin1"), "quotes/q3"), { ...quote, status: "bidon" }));
    await assertFails(setDoc(doc(as("admin1"), "quotes/q4"), { ...quote, totalCents: -5 }));
    await assertSucceeds(deleteDoc(doc(as("admin1"), "quotes/q1")));
  });
});

describe("Mode de facturation des frais (forfait)", () => {
  const flat = (period: string, amount = 5000) => ({
    sourceType: "account", sourceId: "forfait", sourceName: "Forfait mensuel", kind: "charge", date: `${period}-01`, dueDate: period,
    billedAmount: 0, materialAmount: 0, baseAmount: 0, percent: 0, amount, note: "", createdBy: "admin1", createdAt: new Date(),
  });
  beforeEach(async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await setDoc(doc(ctx.firestore(), "users/super1"), { email: "s@x.fr", displayName: "S", role: "superadmin", active: true });
      await setDoc(doc(ctx.firestore(), "settings/app"), { maintenancePercent: 2, feeMode: "monthly", feeFlatAmount: 5000, feeStart: "2026-12" });
    });
  });
  it("seul le super admin change le mode ; valeurs contrôlées", async () => {
    await assertFails(updateDoc(doc(as("admin1"), "settings/app"), { feeMode: "annual" }));
    await assertSucceeds(updateDoc(doc(as("super1"), "settings/app"), { feeMode: "annual", feeFlatAmount: 60000, feeStart: "2026-12" }));
    await assertFails(updateDoc(doc(as("super1"), "settings/app"), { feeMode: "hebdo" }));
    await assertFails(updateDoc(doc(as("super1"), "settings/app"), { feeFlatAmount: -1 }));
  });
  it("forfait mensuel : montant exact, identifiant f_<période>, une seule fois", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "maintenanceLedger/f_2026-12"), flat("2026-12")));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/f_2026-12"), flat("2026-12")));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/f_2027-01"), flat("2027-01", 9999)));
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/x_2027-02"), flat("2027-02")));
    await assertFails(setDoc(doc(as("mgr1"), "maintenanceLedger/f_2027-03"), flat("2027-03")));
  });
  it("en mode forfait, plus de frais en pourcentage sur les contrats ; en mode pourcentage, pas de forfait", async () => {
    await env.withSecurityRulesDisabled(async (ctx) => { await setDoc(doc(ctx.firestore(), "settings/app"), { maintenancePercent: 2, feeMode: "percent" }); });
    await assertFails(setDoc(doc(as("admin1"), "maintenanceLedger/f_2026-12"), flat("2026-12")));
  });
});

describe("Fiche entreprise et facturation depuis un devis", () => {
  const company = { name: "DJINCE ELEC", siret: "89788106600020", phone: "", email: "", address: "", paymentTerms: "", logo: "" };
  it("fiche entreprise : lue par tout utilisateur actif, écrite par administrateur/super admin seulement", async () => {
    await assertSucceeds(setDoc(doc(as("admin1"), "settings/company"), company));
    await assertSucceeds(getDoc(doc(as("w1"), "settings/company")));
    await assertSucceeds(getDoc(doc(as("mgr1"), "settings/company")));
    await assertFails(getDoc(doc(as("w1"), "settings/app")));
    await assertFails(setDoc(doc(as("mgr1"), "settings/company"), company));
    await assertFails(setDoc(doc(as("w1"), "settings/company"), company));
    await assertFails(setDoc(doc(as("admin1"), "settings/company"), { ...company, name: "" }));
    await assertFails(setDoc(doc(as("admin1"), "settings/company"), { ...company, logo: "x".repeat(150001) }));
  });
  it("l'administrateur ne peut toujours pas modifier les réglages de frais", async () => {
    await assertFails(setDoc(doc(as("admin1"), "settings/app"), { maintenancePercent: 5 }));
  });
  it("devis accepté appliqué au projet : finance du projet écrite par l'administrateur seulement", async () => {
    const fin = { billedAmount: 30000, depositAmount: 0, materialAmount: 5000, installments: [], updatedAt: new Date() };
    await assertSucceeds(setDoc(doc(as("admin1"), "projectFinance/p1"), fin));
    await assertFails(setDoc(doc(as("mgr1"), "projectFinance/p1"), fin));
    await assertFails(setDoc(doc(as("admin1"), "projectFinance/p1"), { ...fin, materialAmount: 40000 }));
  });
});
