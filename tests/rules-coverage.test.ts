import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function walk(dir: string, out: string[] = []): string[] {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) walk(p, out); else if (/\.tsx?$/.test(f)) out.push(p);
  }
  return out;
}

describe("Revue de sécurité : cohérence code ↔ règles", () => {
  const rules = readFileSync("firestore.rules", "utf8");
  const ruled = new Set([...rules.matchAll(/match \/([A-Za-z]+)\/\{/g)].map((m) => m[1]));
  const used = new Set<string>();
  for (const f of walk("src")) {
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/(?:collection|doc)\([^,()]*(?:\([^)]*\))?[^,()]*,\s*"([A-Za-z]+)"/g)) used.add(m[1]);
  }

  it("toute collection utilisée par l'application a une règle explicite", () => {
    expect(used.size).toBeGreaterThan(15);
    for (const c of used) expect(ruled, `collection sans règle : ${c}`).toContain(c);
  });
  it("refus par défaut pour tout le reste", () => {
    expect(rules).toMatch(/match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;/);
  });
  it("aucune règle ouverte à tous (allow … : if true)", () => {
    expect(rules).not.toMatch(/if true/);
  });
  it("aucune clé privée ni mot de passe dans le dépôt", () => {
    for (const f of [...walk("src"), ...walk("scripts/notifier").filter((x) => !x.includes("node_modules"))]) {
      expect(readFileSync(f, "utf8"), f).not.toMatch(/BEGIN (RSA )?PRIVATE KEY|"private_key"\s*:/);
    }
  });
});
