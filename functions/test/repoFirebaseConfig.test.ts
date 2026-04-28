/**
 * Statické kontroly kořenové Firebase konfigurace v repu (bez emulátoru).
 * Doplňuje `firestore.rules.test.ts`, který proti emulátoru běží jen s `FIRESTORE_EMULATOR_HOST`.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");

describe("repo Firebase config files (static)", () => {
  it("firestore.rules exists and looks like Firestore rules", () => {
    const text = readFileSync(path.join(REPO_ROOT, "firestore.rules"), "utf8");
    expect(text.length).toBeGreaterThan(200);
    expect(text).toContain("service cloud.firestore");
    expect(text).toContain("match /databases/{database}/documents");
    expect(text).toContain("match /orgs/{orgId}");
  });

  it("firestore.indexes.json is valid JSON with indexes array", () => {
    const raw = readFileSync(path.join(REPO_ROOT, "firestore.indexes.json"), "utf8");
    const parsed = JSON.parse(raw) as { indexes?: unknown[] };
    expect(Array.isArray(parsed.indexes)).toBe(true);
    expect(parsed.indexes!.length).toBeGreaterThan(0);
  });

  it("storage.rules exists and declares strict Storage rules", () => {
    const text = readFileSync(path.join(REPO_ROOT, "storage.rules"), "utf8");
    expect(text).toContain("service firebase.storage");
    expect(text).toContain("rules_version");
  });

  it("firebase.json references rules, indexes, Hosting targets and emulators", () => {
    const raw = readFileSync(path.join(REPO_ROOT, "firebase.json"), "utf8");
    const parsed = JSON.parse(raw) as {
      firestore?: { rules?: string; indexes?: string };
      storage?: { rules?: string };
      hosting?: Array<{ target?: string }>;
      emulators?: {
        functions?: { port?: number };
        firestore?: { port?: number };
        storage?: { port?: number };
      };
    };
    expect(parsed.firestore?.rules).toBe("firestore.rules");
    expect(parsed.firestore?.indexes).toBe("firestore.indexes.json");
    expect(parsed.storage?.rules).toBe("storage.rules");
    const targets = (parsed.hosting ?? []).map((h) => h.target).filter(Boolean);
    expect(targets).toContain("app");
    expect(targets).toContain("public");
    expect(parsed.emulators?.functions?.port).toBeGreaterThan(0);
    expect(parsed.emulators?.firestore?.port).toBeGreaterThan(0);
    expect(parsed.emulators?.storage?.port).toBeGreaterThan(0);
  });

  it(".firebaserc maps default project to Hosting site IDs for app and public", () => {
    const raw = readFileSync(path.join(REPO_ROOT, ".firebaserc"), "utf8");
    const parsed = JSON.parse(raw) as {
      projects?: { default?: string };
      targets?: Record<string, { hosting?: Record<string, string[]> }>;
    };
    const defaultProject = parsed.projects?.default;
    expect(defaultProject && defaultProject.length > 0).toBe(true);
    const hosting = defaultProject ? parsed.targets?.[defaultProject]?.hosting : undefined;
    expect(hosting?.app?.length).toBeGreaterThan(0);
    expect(hosting?.public?.length).toBeGreaterThan(0);
  });
});
