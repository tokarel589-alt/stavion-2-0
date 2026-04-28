/** Lidské hlášky pro časté chyby HTTPS callable (Firebase Functions). */

const HAS_CZECH_CHARS = /[áčďéěíňóřšťúůýž]/i;

type PatternEntry = { match: RegExp; cs: string };

const COMMON_PATTERNS: PatternEntry[] = [
  { match: /sign in is required/i, cs: "Je potřeba se přihlásit." },
  { match: /too many requests/i, cs: "Příliš mnoho požadavků. Zkuste to za chvíli." },
  { match: /payment is not completed yet/i, cs: "Platba ještě není dokončená. Pokud už proběhla u Stripe, počkejte pár sekund a zkuste znovu." },
  { match: /user is not a member/i, cs: "Nejste členem této organizace." },
  { match: /membership is not active/i, cs: "Vaše členství v této organizaci není aktivní." },
  { match: /not enough permissions/i, cs: "Na tuto akci nemáte dostatečná oprávnění." },
  { match: /organization not found/i, cs: "Organizace nebyla nalezena." },
  { match: /organisation not found/i, cs: "Organizace nebyla nalezena." },
  { match: /admin claim is required/i, cs: "Vyžaduje se oprávnění správce platformy." },
  { match: /registration belongs to another account/i, cs: "Registrace patří k jinému účtu." },
  { match: /pending registration not found/i, cs: "Čekající registrace nebyla nalezena." },
  { match: /session is not accessible/i, cs: "Relaci platby nelze ověřit pro tento účet." },
  { match: /organization already exists/i, cs: "Organizace už existuje." },
  { match: /selected organization id already exists/i, cs: "Organizace s tímto ID už existuje — zvolte jiné Org ID." },
  { match: /owneruid must match authenticated user/i, cs: "Účet vlastníka nesedí s přihlášeným uživatelem." },
  { match: /invite not found/i, cs: "Pozvánka nebyla nalezena." },
  { match: /invite is not pending/i, cs: "Pozvánka už není ve stavu čekání." },
  { match: /lead not found/i, cs: "Lead nebyl nalezen." },
  { match: /project not found/i, cs: "Zakázka nebyla nalezena." },
  { match: /document not found/i, cs: "Dokument nebyl nalezen." },
  { match: /invalid storage path/i, cs: "Neplatná cesta k souboru ve storage." },
  { match: /organization is not allowed to mutate/i, cs: "U této organizace nelze měnit data (stav předplatného)." },
  {
    match: /this feature is not enabled for the current license or subscription state/i,
    cs: "Tato funkce není v aktuální licenci nebo ve stavu předplatného k dispozici."
  }
];

/** Firebase často přidá prefix „Firebase: …“ — vezmeme jen užitečnou část. */
const normalizeRawMessage = (raw: string) =>
  raw
    .replace(/^Firebase:\s*/i, "")
    .replace(/^Error\s*\([^)]*\)\.\s*/i, "")
    .trim();

/** Chyba z `api.*` callable — lidská zpráva v `message`, volitelně Firebase kód. */
export class CallableUserError extends Error {
  readonly firebaseCode?: string;

  constructor(message: string, firebaseCode?: string) {
    super(message);
    this.name = "CallableUserError";
    this.firebaseCode = firebaseCode?.trim() || undefined;
    Object.setPrototypeOf(this, CallableUserError.prototype);
  }
}

export function formatCallableUserMessage(rawMessage: string, firebaseCode?: string): string {
  const code = firebaseCode?.trim() ?? "";
  const m = normalizeRawMessage(rawMessage);

  if (code === "functions/unauthenticated" || code.endsWith("/unauthenticated")) {
    return "Je potřeba se přihlásit.";
  }
  if (code === "functions/resource-exhausted" || code.endsWith("/resource-exhausted")) {
    return "Příliš mnoho požadavků. Zkuste to za chvíli.";
  }

  if (!m) {
    return "Operace selhala. Zkuste to znovu.";
  }

  if (m.includes("pozvánka je pro jiný e-mail")) {
    return "Tato pozvánka je určena jinému e-mailu. Přihlaste se účtem se stejnou adresou jako v pozvánce.";
  }

  const mapped = COMMON_PATTERNS.find((p) => p.match.test(m));
  if (mapped) return mapped.cs;
  if (HAS_CZECH_CHARS.test(m)) return m;
  return m;
}

export function showCallableTechnicalDetails(): boolean {
  return import.meta.env.DEV || import.meta.env.VITE_SHOW_ERROR_DETAILS === "true";
}

/** Jednotné rozbalení chyby pro UI (řetězec z validace, CallableUserError, Error). */
export function getCallableErrorParts(err: unknown): { message: string; firebaseCode?: string } {
  if (typeof err === "string") {
    return { message: err };
  }
  if (err instanceof CallableUserError) {
    return { message: err.message, firebaseCode: err.firebaseCode };
  }
  if (err instanceof Error) {
    return { message: err.message };
  }
  return { message: String(err ?? "") };
}
