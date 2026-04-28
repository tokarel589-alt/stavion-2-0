/**
 * Firestore security rules — integrační testy proti emulátoru.
 *
 * Spuštění: musí běžet Firestore emulator a být nastaveno `FIRESTORE_EMULATOR_HOST`
 * (např. `firebase emulators:exec --only firestore …` nebo ručně při `npm run emulators`).
 *
 * Bez emulatoru se celý soubor přeskočí (`describe.skipIf`), aby `npm run test` v CI zůstalo zelené.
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
const RULES_PATH = path.join(REPO_ROOT, "firestore.rules");

/** Jen když má smysl spouštět proti emulátoru. */
const RULES_TEST_ENABLED = Boolean(process.env.FIRESTORE_EMULATOR_HOST);

function parseFirestoreEmulatorHost(): { host: string; port: number } {
  const raw = process.env.FIRESTORE_EMULATOR_HOST ?? "";
  const [host, portStr] = raw.split(":");
  if (!host || !portStr) {
    throw new Error(
      `Expected FIRESTORE_EMULATOR_HOST (e.g. 127.0.0.1:8080), got: ${raw || "(empty)"}`
    );
  }
  return { host, port: Number(portStr) };
}

describe.skipIf(!RULES_TEST_ENABLED)("Firestore rules (emulator)", () => {
  let testEnv: RulesTestEnvironment;

  beforeAll(async () => {
    const { host, port } = parseFirestoreEmulatorHost();
    const rules = readFileSync(RULES_PATH, "utf8");
    testEnv = await initializeTestEnvironment({
      projectId: process.env.GCLOUD_PROJECT ?? "demo-stavion-rules",
      firestore: {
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
    await testEnv.clearFirestore();
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const db = ctx.firestore();
      await db.doc("orgs/org1").set({ name: "Test Org" });
      await db.doc("orgs/org1/memberships/ownerUid").set({ role: "owner", status: "active" });
      await db.doc("orgs/org1/memberships/adminUid").set({ role: "admin", status: "active" });
      await db.doc("orgs/org1/memberships/workerUid").set({ role: "worker", status: "active" });
      await db.doc("orgs/org1/invoices/inv1").set({ amountCents: 1000 });
      await db.doc("orgs/org1/leads/lead1").set({ title: "Lead" });
      await db.doc("orgs/org1/invites/invite1").set({ email: "x@y.z" });
      await db.doc("orgs/org1/documents/doc1").set({ title: "Doc", projectId: "p1" });
      await db.doc("orgs/org1/projects/proj1").set({ title: "Zakázka", state: "active" });
      await db.doc("orgs/org1/projects/proj1/diary_entries/de1").set({ body: "Zápis", createdBy: "ownerUid" });
      await db.doc("orgs/org1/audit_logs/log1").set({ action: "test" });
      await db.doc("admin_metrics/m1").set({ n: 1 });
      await db.doc("public_leads/pl1").set({ email: "a@b.c" });
      await db.doc("stripe_events/ev1").set({ id: "ev1" });
    });
  });

  const PLATFORM_CLAIM = { stavion_admin: true } as const;

  it("owner smí číst faktury v org", async () => {
    const db = testEnv.authenticatedContext("ownerUid").firestore();
    const snap = await assertSucceeds(db.doc("orgs/org1/invoices/inv1").get());
    expect(snap.exists).toBe(true);
  });

  it("worker nesmí číst faktury v org", async () => {
    const db = testEnv.authenticatedContext("workerUid").firestore();
    await assertFails(db.doc("orgs/org1/invoices/inv1").get());
  });

  it("worker smí číst leady v org", async () => {
    const db = testEnv.authenticatedContext("workerUid").firestore();
    const snap = await assertSucceeds(db.doc("orgs/org1/leads/lead1").get());
    expect(snap.exists).toBe(true);
  });

  it("worker nesmí číst pozvánky v org", async () => {
    const db = testEnv.authenticatedContext("workerUid").firestore();
    await assertFails(db.doc("orgs/org1/invites/invite1").get());
  });

  it("admin smí číst faktury a pozvánky v org", async () => {
    const db = testEnv.authenticatedContext("adminUid").firestore();
    const inv = await assertSucceeds(db.doc("orgs/org1/invoices/inv1").get());
    const invite = await assertSucceeds(db.doc("orgs/org1/invites/invite1").get());
    expect(inv.exists).toBe(true);
    expect(invite.exists).toBe(true);
  });

  it("worker smí číst vlastní dokument členství, ne cizí", async () => {
    const worker = testEnv.authenticatedContext("workerUid").firestore();
    const own = await assertSucceeds(worker.doc("orgs/org1/memberships/workerUid").get());
    expect(own.exists).toBe(true);
    await assertFails(worker.doc("orgs/org1/memberships/ownerUid").get());
  });

  it("worker smí číst metadata dokumentu v org", async () => {
    const db = testEnv.authenticatedContext("workerUid").firestore();
    const snap = await assertSucceeds(db.doc("orgs/org1/documents/doc1").get());
    expect(snap.exists).toBe(true);
  });

  it("worker smí číst zakázku a záznam stavebního deníku", async () => {
    const db = testEnv.authenticatedContext("workerUid").firestore();
    const project = await assertSucceeds(db.doc("orgs/org1/projects/proj1").get());
    const entry = await assertSucceeds(db.doc("orgs/org1/projects/proj1/diary_entries/de1").get());
    expect(project.exists).toBe(true);
    expect(entry.exists).toBe(true);
  });

  it("nepřihlášený nesmí číst projekt ani deník", async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(db.doc("orgs/org1/projects/proj1").get());
    await assertFails(db.doc("orgs/org1/projects/proj1/diary_entries/de1").get());
  });

  it("nepřihlášený klient nesmí číst org", async () => {
    const db = testEnv.unauthenticatedContext().firestore();
    await assertFails(db.doc("orgs/org1").get());
  });

  it("owner smí číst audit log v org", async () => {
    const db = testEnv.authenticatedContext("ownerUid").firestore();
    const snap = await assertSucceeds(db.doc("orgs/org1/audit_logs/log1").get());
    expect(snap.exists).toBe(true);
  });

  it("worker nesmí číst audit log v org", async () => {
    const db = testEnv.authenticatedContext("workerUid").firestore();
    await assertFails(db.doc("orgs/org1/audit_logs/log1").get());
  });

  it("platform admin (claim) smí číst audit log i bez členství v org", async () => {
    const db = testEnv.authenticatedContext("platformOpsUid", PLATFORM_CLAIM).firestore();
    const snap = await assertSucceeds(db.doc("orgs/org1/audit_logs/log1").get());
    expect(snap.exists).toBe(true);
  });

  it("platform admin bez členství nesmí číst dokument org (jen serverové cesty)", async () => {
    const db = testEnv.authenticatedContext("platformOpsUid", PLATFORM_CLAIM).firestore();
    await assertFails(db.doc("orgs/org1").get());
  });

  it("platform admin smí číst admin_metrics", async () => {
    const db = testEnv.authenticatedContext("platformOpsUid", PLATFORM_CLAIM).firestore();
    const snap = await assertSucceeds(db.doc("admin_metrics/m1").get());
    expect(snap.exists).toBe(true);
  });

  it("owner nesmí číst admin_metrics (jen platform admin)", async () => {
    const db = testEnv.authenticatedContext("ownerUid").firestore();
    await assertFails(db.doc("admin_metrics/m1").get());
  });

  it("klient nesmí číst public_leads ani stripe_events (jen backend)", async () => {
    const owner = testEnv.authenticatedContext("ownerUid").firestore();
    await assertFails(owner.doc("public_leads/pl1").get());
    await assertFails(owner.doc("stripe_events/ev1").get());
    const anon = testEnv.unauthenticatedContext().firestore();
    await assertFails(anon.doc("public_leads/pl1").get());
  });
});
