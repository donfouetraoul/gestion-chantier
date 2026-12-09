"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { onAuthStateChanged, signOut as fbSignOut, type User } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { getFirebase, isFirebaseConfigured } from "@/lib/firebase/client";
import { parseUserProfile } from "@/lib/auth/profile";
import type { UserProfile } from "@/types/user";

export type AuthState =
  | { status: "loading" }
  | { status: "unconfigured" }
  | { status: "signedOut" }
  /** Compte Firebase Auth existant mais sans profil `users/{uid}` valide (non provisionné). */
  | { status: "noProfile"; user: User; invalidRole?: string }
  | { status: "inactive"; user: User; profile: UserProfile }
  | { status: "ready"; user: User; profile: UserProfile };

interface AuthContextValue {
  state: AuthState;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(
    isFirebaseConfigured ? { status: "loading" } : { status: "unconfigured" },
  );

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    const { auth, db } = getFirebase();
    let unsubProfile: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubProfile?.();
      unsubProfile = null;
      if (!user) {
        setState({ status: "signedOut" });
        return;
      }
      setState({ status: "loading" });
      // Le profil (rôle, actif) est lu en temps réel : un changement de rôle
      // ou une désactivation par l'admin s'applique immédiatement.
      unsubProfile = onSnapshot(
        doc(db, "users", user.uid),
        (snap) => {
          const profile = snap.exists() ? parseUserProfile(user.uid, snap.data()) : null;
          // Profil présent mais illisible (rôle mal écrit…) : on garde la valeur pour l'afficher et aider à corriger.
          if (!profile) setState({ status: "noProfile", user, ...(snap.exists() ? { invalidRole: String(snap.get("role") ?? "(vide)") } : {}) });
          else if (!profile.active) setState({ status: "inactive", user, profile });
          else setState({ status: "ready", user, profile });
        },
        () => setState({ status: "noProfile", user }),
      );
    });

    return () => {
      unsubProfile?.();
      unsubAuth();
    };
  }, []);

  const signOut = useCallback(async () => {
    if (isFirebaseConfigured) await fbSignOut(getFirebase().auth);
  }, []);

  const value = useMemo(() => ({ state, signOut }), [state, signOut]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth doit être utilisé dans <AuthProvider>.");
  return ctx;
}
