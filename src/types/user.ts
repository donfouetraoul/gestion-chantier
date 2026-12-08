export const ROLES = ["superadmin", "admin", "manager", "worker"] as const;
export type Role = (typeof ROLES)[number];

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: Role;
  active: boolean;
  phone?: string;
}
