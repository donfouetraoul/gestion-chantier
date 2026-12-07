"use client";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { connectAuthEmulator, getAuth, type Auth } from "firebase/auth";
import {
  connectFirestoreEmulator,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from "firebase/firestore";
import { readFirebaseConfig } from "./config";

// Les variables NEXT_PUBLIC_* doivent être référencées littéralement pour être injectées au build.
const env = {
  NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  NEXT_PUBLIC_FIREBASE_PROJECT_ID: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};
const useEmulators = process.env.NEXT_PUBLIC_USE_EMULATORS === "true";

export const firebaseConfig = readFirebaseConfig(env);
export const isFirebaseConfigured = firebaseConfig !== null;

interface Services {
  app: FirebaseApp;
  auth: Auth;
  db: Firestore;
}
let services: Services | null = null;

/** Initialise Firebase une seule fois (côté navigateur uniquement). */
export function getFirebase(): Services {
  if (services) return services;
  if (!firebaseConfig) throw new Error("Configuration Firebase manquante (.env.local).");

  const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
  const auth = getAuth(app);
  // Cache hors-ligne : indispensable sur chantier (réseau instable). Gratuit, 100 % local.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });

  if (useEmulators) {
    connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
    connectFirestoreEmulator(db, "127.0.0.1", 8080);
  }
  services = { app, auth, db };
  return services;
}
