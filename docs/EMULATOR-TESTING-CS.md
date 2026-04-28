# Emulátory Firebase + směr integračních testů (M4)

Krátká provozní poznámka k **ostré verzi** z pohledu kvality: unit testy běží v CI (`npm run ci`). **Integrační scénáře** (Auth + Firestore + callable Functions proti lokálním emulátorům) jsou v backlogu — tento dokument popisuje **připravené porty**, **jak emulátory spustit** a **co má smysl testovat jako první**.

## Jak spustit emulátory lokálně

V kořeni monorepa (po `npm install` a přihlášení Firebase CLI pokud řešíš projekt):

```powershell
npm run emulators
```

Definice je v root [`firebase.json`](../firebase.json) v sekci `emulators`. Typické porty (neupravovat bez souhlasu celého týmu — app může očekávat výchozí hodnoty v dokumentaci třetích stran):

| Služba   | Port (výchozí z repa) |
|----------|------------------------|
| Auth     | 9099                   |
| Functions| 5001                   |
| Firestore| 8080                   |
| Storage  | 9199                   |
| Hosting  | 5000                   |

UI emulátorů může být zapnuté (`ui.enabled`). `singleProjectMode` je zapnutý pro jednodušší lokální vývoj.

**Emulátory Firebase (Firestore, Storage …):** v praxi vyžadují **Javu** na `PATH` (`java -version`). Bez ní `firebase emulators` / `emulators:exec` často skončí na `Could not spawn java` — nainstaluj JDK (typicky nutné pro Firestore a Storage emulator).

### Statické kontroly (`repoFirebaseConfig`)

Soubor [`functions/test/repoFirebaseConfig.test.ts`](../functions/test/repoFirebaseConfig.test.ts) v **`npm run ci`** ověří bez emulátoru mimo jiné: přítomnost kořenových `firestore.rules` / `storage.rules`, platnost `firestore.indexes.json`, že [`firebase.json`](../firebase.json) odkazuje na indexy a má Hosting targety **`app`** + **`public`**, a že [`.firebaserc`](../.firebaserc) má výchozí projekt a pod něj zmapované Hosting site ID pro **`app`** i **`public`**.

### Testy Firestore rules (`@firebase/rules-unit-testing`)

Soubor [`functions/test/firestore.rules.test.ts`](../functions/test/firestore.rules.test.ts) ověřuje pravidla z kořenového [`firestore.rules`](../firestore.rules) proti emulátoru mimo jiné: **owner** / **admin** čtou faktury a (u admina) pozvánky, **worker** ne; **worker** čte leady a **metadata dokumentů**, ne pozvánky; **worker** čte jen **vlastní** `memberships/{uid}`, ne cizí; **zakázku** (`projects/{id}`) a **zápisy deníku** (`projects/.../diary_entries/...`); **audit_logs** (owner/admin nebo **platformní admin** s claimem `stavion_admin`); platformní admin **bez členství v org** nesmí číst `orgs/{orgId}`, smí ale **audit_logs**; **`admin_metrics`** jen platformní admin; **`public_leads`** / **`stripe_events`** klientům zakázány; nepřihlášený klient nečte org / projekt / deník.

- **Bez běžícího emulatoru** se sada přeskočí (`describe.skipIf`) — `npm run test` v CI zůstává zelené a v přehledu vidíš *skipped* testy.
- **S emulátorem** v kořeni repa:

```powershell
npm run test:firestore-rules
```

(použije `firebase emulators:exec --only firestore` a uvnitř `vitest run test/firestore.rules.test.ts`.)

Projekt ID pro emulator je `demo-stavion-rules` (vhodné pro lokální testy bez ostrého GCP).

### Testy Storage rules (`@firebase/rules-unit-testing`)

Soubor [`functions/test/storage.rules.test.ts`](../functions/test/storage.rules.test.ts) ověřuje [`storage.rules`](../storage.rules): **`public/`** čitelné všem; **zápis pod `public/`** jen s claimem **`stavion_admin`**; cesta **`orgs/...`** pro klienty vždy **zakázána** (PUT i GET přes pravidla — reálné přístupy k souborům jsou jen přes server / signed URL).

- **Bez `FIREBASE_STORAGE_EMULATOR_HOST`** je sada přeskočena (CI bez Storage emulatoru zůstane zelené).
- Lokálně v kořeni repa:

```powershell
npm run test:storage-rules
```

(emulator projekt **`demo-stavion-storage-rules`**, výchozí bucket `*.appspot.com` jako u projektu ID.)

**Jen oba rule sety bez Functions (`healthz`):** dvě po sobě jdoucí relace emulatoru (`emulators:exec` je vždy izolovaná):

```powershell
npm run test:rules
```

Je to zkratka za **`test:firestore-rules`** pak **`test:storage-rules`**.

**Sekvence rules + Functions smoke (lokálně, ne v CI):** **`test:rules`**, pak smoke Functions **`healthz`**:

```powershell
npm run test:emulators-local
```

Vyžaduje **Javu** (Firestore + Storage emulátory při **`test:rules`**), připravený **`functions/.env`** u kroku `emulators:exec:health` (viz níže). Mezi běhy se emulátory vždy ukončí (`emulators:exec`).

**Častá chyba:** `Could not spawn java -version` / „Please make sure Java is installed…“ — bez **JDK na `PATH`** neběží Firestore ani Storage emulator, tedy ani **`npm run test:firestore-rules`**, **`npm run test:storage-rules`**, **`npm run test:rules`** ani začátek **`npm run test:emulators-local`**. Ověř `java -version`; JDK např. Temurin. Jen Functions bez rule testů a **bez povinnosti mít Java** pro emulator: **`npm run test:emulators-health`** (alias za **`npm run emulators:exec:health`**).

### Jednorázový smoke `healthz` (bez UI emulátoru)

Pro rychlé ověření, že se Functions emulator nahodí a odpoví HTTP endpoint `healthz`:

1. Zkopíruj [`functions/emulator.env.sample`](../functions/emulator.env.sample) do **`functions/.env`** (soubor je v `.gitignore`). Bez toho Firebase CLI často vyžaduje interaktivní doplnění Secret parametrů.
2. Uvolni port **5001** (nesmí běžet jiná instance `firebase emulators` ani proces, který ho drží).
3. V kořeni repa: **`npm run emulators:exec:health`** (stejný příkaz jako **`npm run test:emulators-health`**) — spustí build Functions, krátce naběhne jen Functions emulator, zavolá skript [`scripts/emulator-health-smoke.mjs`](../scripts/emulator-health-smoke.mjs) a emulátory ukončí.

**Není** součástí CI — lokální / ruční kontrola před hlubší integrací.

## Proč ještě nejsou v CI

GitHub Actions job spouští **lint → test → build** bez Firebase emulátorů — jde o **rychlý a deterministický** gate. Spouštět emulátory ve CI lze doplnit později (samostatný workflow, délka běhu, caching), až budou stabilní první integrační sady.

## Backlog kritických scénářů (soulad s README)

Priorita vývoje (viz [`README.md`](../README.md) sekce „Test plan“):

1. Dokončení platby → vytvoření org a **owner membership** (transakční tok napříč Firestore / Functions).
2. **RBAC**: pokus o změnu role / citlivou akci jako ne-admin → očekávané zamítnutí.
3. Stripe **webhook idempotence**: stejné ID události dvakrát → žádný duplicitní vedlejší účinek.
4. Eventuálně **rate limit** pod zátěží (náročnější, často až po monitoringu).

Implementačně je možné kombinovat:

- testy **Firestore rules** přes `@firebase/rules-unit-testing` (izolovaně od Functions),
- testy **Storage rules** stejným balíčkem proti Storage emulátoru (`FIREBASE_STORAGE_EMULATOR_HOST`),
- případně **end-to-end** proti emulovaným Functions (`firebase-functions-test` / HTTP callables na `localhost:5001`), podle toho, co dává menší flaky výsledky.

Rules test soubory: **`firestore.rules.test.ts`**, **`storage.rules.test.ts`** — dokud nepřidáme emulátory do CI, zůstávají **opt-in** přes `npm run test:firestore-rules` / **`npm run test:storage-rules`**.

## Odkazy

- Pilot vs. ostrá roadmapa v [`PREHLED-CS.md`](PREHLED-CS.md) (Dvě trajektorie, sekce „Co zbývá“).
- Po go-live návaznost v [`GO-LIVE-CS.md`](GO-LIVE-CS.md) §**11**.
