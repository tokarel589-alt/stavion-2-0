/**
 * Firebase Storage security rules — integrační testy proti Storage emulátoru.
 *
 * Vyžaduje `FIREBASE_STORAGE_EMULATOR_HOST` (např. `127.0.0.1:9199` — viz `firebase.json` emulators.storage).
 * Bez něj se celá sada přeskočí (`describe.skipIf`), aby CI zůstalo bez Storage emulatoru zelené.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from "@firebase/rules-unit-testing";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, "../..");
const STORAGE_RULES_PATH = path.join(REPO_ROOT, "storage.rules");

const STORAGE_TEST_ENABLED = Boolean(process.env.FIREBASE_STORAGE_EMULATOR_HOST);
const PROJECT_ID = "demo-stavion-storage-rules";

function gsDefaultBucket(): string {
  return `gs://${PROJECT_ID}.appspot.com`;
}

function parseStorageEmulatorHost(): { host: string; port: number } {
  const raw = process.env.FIREBASE_STORAGE_EMULATOR_HOST ?? "";
  const [host, portStr] = raw.split(":");
  if (!host || !portStr) {
    throw new Error(
      `Expected FIREBASE_STORAGE_EMULATOR_HOST (e.g. 127.0.0.1:9199), got: ${raw || "(empty)"}`
    );
  }
  return { host, port: Number(portStr) };
}

describe.skipIf(!STORAGE_TEST_ENABLED)("Storage rules (emulator)", () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const { host, port } = parseStorageEmulatorHost();
    const rules = readFileSync(STORAGE_RULES_PATH, "utf8");
    testEnv = await initializeTestEnvironment({
      projectId: PROJECT_ID,
      storage: {
        rules,
        host,
        port,
      },
    });
  });

  afterAll(async () => {
    await testEnv.cleanup();
  });

  beforeEach(async () => {
    await testEnv.clearStorage();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const s = ctx.storage(gsDefaultBucket());
      await s.ref("public/readme.txt").putString("hello", "raw");
      await s.ref("orgs/org1/secret.bin").putString("secret", "raw");
    });
  });

  it("veřejný objekt lze číst bez přihlášení", async () => {
    const s = testEnv.unauthenticatedContext().storage(gsDefaultBucket());
    const meta = await assertSucceeds(s.ref("public/readme.txt").getMetadata());
    expect(meta.name).toBe("readme.txt");
  });

  it("klient nesmí číst orgs/... (výchozí zákaz)", async () => {
    const s = testEnv.unauthenticatedContext().storage(gsDefaultBucket());
    await assertFails(s.ref("orgs/org1/secret.bin").getMetadata());
  });

  it("nepřihlášený nesmí zapisovat pod public/", async () => {
    const s = testEnv.unauthenticatedContext().storage(gsDefaultBucket());
    await assertFails(s.ref("public/guest.txt").putString("x", "raw"));
  });

  it("běžný uživatel nesmí zapisovat pod public/ (jen platform admin)", async () => {
    const s = testEnv.authenticatedContext("userUid").storage(gsDefaultBucket());
    await assertFails(s.ref("public/user-upload.txt").putString("u", "raw"));
  });

  it("platform admin smí zapisovat pod public/", async () => {
    const s = testEnv
      .authenticatedContext("adminUid", { stavion_admin: true })
      .storage(gsDefaultBucket());
    await assertSucceeds(s.ref("public/admin-file.txt").putString("ok", "raw"));
  });

  it("platform admin nesmí číst orgs/... (read jen serverem)", async () => {
    const s = testEnv
      .authenticatedContext("adminUid", { stavion_admin: true })
      .storage(gsDefaultBucket());
    await assertFails(s.ref("orgs/org1/secret.bin").getMetadata());
  });
});
