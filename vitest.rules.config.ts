import { defineConfig } from "vitest/config";

// Tests des règles Firestore : nécessitent l'émulateur Firestore (Java).
export default defineConfig({
  test: { environment: "node", include: ["tests/rules/**/*.test.ts"], testTimeout: 20000 },
});
