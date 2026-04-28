/**
 * Volá lokální Functions emulator HTTP endpoint healthz po startu emulátorů
 * (`firebase emulators:exec ...`). Vyžaduje předchozí `npm --workspace functions run build`.
 *
 * URL odpovídá Firebase Functions v2: /:project/:region/:functionName
 * Při `emulators:exec` často nastaví `FUNCTIONS_EMULATOR_HOST` (host:port bez schématu).
 */
function emulatorBaseUrl() {
  const raw = process.env.FUNCTIONS_EMULATOR_HOST ?? process.env.FIREBASE_FUNCTIONS_EMULATOR_HOST;
  if (raw) {
    const s = raw.trim();
    return s.startsWith("http") ? s.replace(/\/$/, "") : `http://${s}`.replace(/\/$/, "");
  }
  return (process.env.FUNCTIONS_EMULATOR_ORIGIN ?? "http://127.0.0.1:5001").replace(/\/$/, "");
}

const projectId = process.env.GCLOUD_PROJECT ?? process.env.GOOGLE_CLOUD_PROJECT ?? "stavion";
const region = process.env.STAVION_FUNCTIONS_REGION ?? "europe-west1";
const base = emulatorBaseUrl();
const url = `${base}/${projectId}/${region}/healthz`;

let res;
try {
  res = await fetch(url, { method: "GET" });
} catch (err) {
  console.error(`healthz fetch failed (${url}):`, err instanceof Error ? err.message : err);
  console.error("Tip: zkopíruj functions/emulator.env.sample → functions/.env; uvolni port 5001 (jiný emulator).");
  process.exit(1);
}
const text = await res.text();
let body;
try {
  body = JSON.parse(text);
} catch {
  body = text;
}

if (!res.ok) {
  console.error(`healthz FAILED: HTTP ${res.status}`, body);
  process.exit(1);
}
if (!body || typeof body !== "object" || body.ok !== true) {
  console.error("healthz FAILED: unexpected body", body);
  process.exit(1);
}

console.log("emulator healthz OK:", body.service ?? "", body.region ?? "");
