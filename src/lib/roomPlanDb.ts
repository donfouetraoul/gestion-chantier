import { doc, getDoc, onSnapshot, serverTimestamp, setDoc, type DocumentData, type Unsubscribe } from "firebase/firestore";
import { getFirebase } from "@/lib/firebase/client";
import { newId, type QuoteLine } from "@/lib/quotes";
import { emptyPlan, type ProjectPlan, type RoomPlan } from "@/lib/roomPlan";

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

function parseLine(d: DocumentData): QuoteLine {
  return { id: str(d?.id) || newId(), equipmentId: str(d?.equipmentId), name: str(d?.name), description: str(d?.description), unit: str(d?.unit) || "pièce", qty: num(d?.qty), unitCents: num(d?.unitCents) };
}

export function parsePlan(data: DocumentData | undefined): ProjectPlan {
  const out: ProjectPlan = {};
  const rooms = data?.rooms;
  if (rooms && typeof rooms === "object") {
    for (const [id, r] of Object.entries(rooms as Record<string, DocumentData>)) {
      out[id] = { ...emptyPlan(), zone: str(r?.zone), lines: Array.isArray(r?.lines) ? r.lines.map(parseLine) : [], labourLabel: str(r?.labourLabel) || "Main d'œuvre", labourCents: num(r?.labourCents) };
    }
  }
  return out;
}

const ref = (projectId: string) => doc(getFirebase().db, "projectPlans", projectId);

export function watchProjectPlan(projectId: string, cb: (p: ProjectPlan) => void, onError?: (e: unknown) => void): Unsubscribe {
  return onSnapshot(ref(projectId), (s) => cb(parsePlan(s.data())), (e) => onError?.(e));
}

export async function fetchProjectPlan(projectId: string): Promise<ProjectPlan> {
  return parsePlan((await getDoc(ref(projectId))).data());
}

/** Enregistre le plan d'une pièce (les autres pièces du projet ne sont pas touchées). */
export async function saveRoomPlan(projectId: string, roomId: string, plan: RoomPlan, uid: string): Promise<void> {
  await setDoc(ref(projectId), { projectId, rooms: { [roomId]: { ...plan, zone: plan.zone.trim() } }, updatedBy: uid, updatedAt: serverTimestamp() }, { merge: true });
}
