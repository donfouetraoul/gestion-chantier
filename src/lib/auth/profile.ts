import { z } from "zod";
import { ROLES, type UserProfile } from "@/types/user";

const schema = z.object({
  email: z.string().min(3),
  displayName: z.string().min(1),
  role: z.enum(ROLES),
  active: z.boolean(),
  phone: z.string().optional(),
});

/** Convertit un document Firestore `users/{uid}` en profil typé, ou null s'il est invalide. */
export function parseUserProfile(uid: string, data: unknown): UserProfile | null {
  const parsed = schema.safeParse(data);
  if (!parsed.success) return null;
  return { uid, ...parsed.data };
}
