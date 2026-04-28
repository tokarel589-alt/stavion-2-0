# STAVION Go-live (dnes) — rychlý runbook

Praktický postup pro spuštění produkce bez improvizace.

## 0) Před startem (5–10 min)

- máš přístup do Firebase projektu, Stripe dashboardu a DNS
- domény jsou připravené: `stavion.cz` (public) a `app.stavion.cz` (app)
- v lokálním prostředí funguje `npm install`

## 1) Jednorázové nastavení Firebase

1. nastav projekt:
   - `firebase use <project-id>`
2. ověř hosting targety:
   - `firebase target:apply hosting public <public-site-id>`
   - `firebase target:apply hosting app <app-site-id>`
3. ověř, že jsou zapnuté služby:
   - Auth
   - Firestore
   - Storage
   - Functions v2

## 2) Nastavení tajných hodnot (Functions)

Spusť v kořeni projektu:

- `firebase functions:secrets:set STRIPE_API_KEY`
- `firebase functions:secrets:set STRIPE_WEBHOOK_SECRET`
- `firebase functions:secrets:set SMTP_HOST`
- `firebase functions:secrets:set SMTP_PORT`
- `firebase functions:secrets:set SMTP_USER`
- `firebase functions:secrets:set SMTP_PASS`

Volitelné parametry:

- `STAVION_APP_BASE` (výchozí `https://app.stavion.cz`)
- `PUBLIC_LEAD_ALLOWED_ORIGINS` (např. `https://stavion.cz,https://www.stavion.cz,http://localhost:5173`)
- `PUBLIC_LEAD_NOTIFY_TO` (např. `info@stavion.cz`)
- `PUBLIC_LEAD_BLOCKLIST` (CSV seznam spam zdrojů)

## 3) Build + quality gate (blokuje release při chybě)

V kořeni projektu:

- `npm run env:init:production` (jen když ještě nemáš soubory `.env.production`)
- `npm run ci` — ekvivalent **lint + test + build** (stejné kroky jako GitHub Actions po `npm install`)

Alternativně jednotlivě: `npm run lint`, `npm run test`, `npm run build`.

Pokud nějaký krok selže, **nedeployuj** — nejdřív oprav.

### PowerShell — doporučená sekvence před deployem

`preflight:all` znovu spouští lint, test a build (stejně jako `ci`) **navíc** kontrolu env a Firebase. Po úspěšném `ci` tedy stačí **doplnit konfiguraci**, ne duplikovat celý test/build:

```powershell
npm run ci
npm run preflight:doctor
npm run deploy
```

- `preflight:doctor` shrne env, Firebase a secrets; při problému ukáže další krok.
- Plná brána jako u release skriptu (včetně secrets): `npm run preflight:release` nebo jedním příkazem `npm run release:run` / `npm run release:dry-run`.

### One-command release runner

```powershell
npm run release:run
```

Kompaktní varianta:

```powershell
npm run release:run:compact
```

Dry-run (bez deploye):

```powershell
npm run release:dry-run
```

Dry-run kompaktní:

```powershell
npm run release:dry-run:compact
```

**Poznámky:**

- Bezpečný dry-run bez deploye: `powershell -ExecutionPolicy Bypass -File .\docs\release.ps1 -SkipDeploy`
- Když preflight selže, release runner doplní report `preflight:doctor` (`OK` / `FAIL`)
- Jen diagnostika bez release flow: `npm run release:doctor` nebo `npm run release:doctor:compact`

## 4) Storage CORS (nutné pro upload dokumentů)

1. uprav `docs/cors-storage-example.json` na reálné originy app
2. aplikuj (z kořene repa, po instalaci Cloud SDK / `gsutil`):
   - `npm run storage:cors:apply`
   - nebo ručně: `gsutil cors set docs/cors-storage-example.json gs://<your-storage-bucket>`
   - bucket výchozí = `<project-id>.appspot.com` z `.firebaserc`; jiný tvar bucketu: `powershell -ExecutionPolicy Bypass -File .\docs\apply-storage-cors.ps1 -Bucket "projekt.firebasestorage.app"`
3. ověř:
   - `npm run storage:cors:verify`
   - nebo: `gsutil cors get gs://<your-storage-bucket>`

## 5) Stripe webhook

1. ve Stripe nastav endpoint:
   - `https://europe-west1-<project-id>.cloudfunctions.net/stripeWebhook`
2. zapni relevantní události:
   - checkout/session completed
   - invoice paid / failed
   - subscription deleted/updated
3. ověř podpis webhooku proti `STRIPE_WEBHOOK_SECRET`

## 6) Deploy

V kořeni projektu:

- `npm run deploy`

Pokud CLI vyzve k nasazení Firestore indexů, potvrď.

## 7) Post-deploy smoke test (cca 15 min)

1. health endpoint:
   - `GET https://europe-west1-<project-id>.cloudfunctions.net/healthz`
   - očekávej `{ ok: true, ... }`
2. veřejný lead:
   - odešli testovací formulář ze `stavion.cz`
   - ověř záznam v `public_leads`
   - ověř notifikační e-mail
3. auth + app:
   - přihlášení Google
   - vytvoření leadu / projektu / faktury
4. dokumenty:
   - upload přes signed URL
   - download přes signed URL
5. scheduler:
   - ověř logy `cleanupOperationalCollections`
6. Stripe:
   - ověř, že testovací webhook dorazí a nezdvojí se (idempotence)
7. automatizovaný smoke:
   - npm alias: `npm run smoke:go-live`
   - `powershell -ExecutionPolicy Bypass -File .\docs\go-live-smoke.ps1` (vezme `projects.default` z `.firebaserc`)
   - skript se pokusí vzít `VITE_FUNCTIONS_BASE_URL` z `public/.env.production` a health URL složí jako `<functions-base>/healthz`
   - nebo explicitně: `powershell -ExecutionPolicy Bypass -File .\docs\go-live-smoke.ps1 -ProjectId <project-id> -Region <region>`
   - nebo explicitně přes functions base URL: `powershell -ExecutionPolicy Bypass -File .\docs\go-live-smoke.ps1 -FunctionsBaseUrl https://<region>-<project-id>.cloudfunctions.net`
   - nebo vlastní health URL: `powershell -ExecutionPolicy Bypass -File .\docs\go-live-smoke.ps1 -ProjectId <project-id> -HealthUrl https://<region>-<project-id>.cloudfunctions.net/healthz`
   - volitelné přepsání URL: `-PublicUrl https://stavion.cz -AppUrl https://app.stavion.cz`
   - volitelný **UTM smoke** (SPA: kontrola, že vstupní JS bundle obsahuje kampaně z `utmCampaignWelcome`): přidej `-UtmCampaignSmoke` nebo **`npm run smoke:go-live:utm`**
   - při failu skript vypíše cílené hinty zvlášť pro `healthz`, `public-web` a `app-web` (DNS/Hosting/TLS)
8. rychlá kontrola domén a DNS:
   - npm alias: `npm run hosting:domains:check`
   - skript vypíše DNS (A/AAAA/CNAME), HTTPS status a .firebaserc targety `app/public`
   - volitelně vlastní domény: `powershell -ExecutionPolicy Bypass -File .\docs\check-hosting-domains.ps1 -PublicDomain <public-domain> -AppDomain <app-domain>`

### Veřejný web — UTM uvítací pruh (Meta reklamy)

Po nasazení `public/` zkontroluj vstupy z reklam (horní pruh nad hlavičkou, jen čeština):

- Podporované hodnoty **`utm_campaign`**: `cz_firmy_2026`, `cz_zakaznici_2026`, `cz_firmy_rm_2026`, `cz_zakaznici_rm_2026` — texty v `public/src/utmCampaignWelcome.ts` (`UTM_CAMPAIGN_WELCOME`; seznam klíčů export **`SUPPORTED_UTM_CAMPAIGN_IDS`**).
- Příklad: `https://stavion.cz/?utm_campaign=cz_firmy_2026` — zobrazí se uvítání; **Zavřít** pruh skryje do konce relace prohlížeče (`sessionStorage`).
- Kombinace s kotvou: `?utm_source=facebook&utm_medium=paid&utm_campaign=cz_zakaznici_2026#firmy` (kotvy `#funkce`, `#firmy`, `#kontakt`, …).

## 8) Co dělat, když něco hoří

- vypnout rizikovou organizaci: nastav `billingState = suspended` přes admin endpoint
- vrátit předchozí Hosting release ve Firebase Console
- znovu nasadit předchozí verzi Functions z předchozího tagu / commitu

## 9) Definice „spuštěno dnes“

Launch je považovaný za hotový, když platí všechno níže:

- web běží na `stavion.cz`
- app běží na `app.stavion.cz`
- health endpoint vrací `ok: true`
- funguje veřejný lead formulář + e-mailové notifikace
- funguje login + vytvoření leadu / projektu / faktury
- funguje upload / download dokumentů
- Stripe webhook přijímá události bez duplicitního side-effectu

## 10) Volitelně: první placená reklama (Meta)

Po splnění bodů v sekci 9: checklist spojující web + první den kampaně je v repu v
[`marketing/facebook/dil-10-den-spusteni-web-meta.txt`](../marketing/facebook/dil-10-den-spusteni-web-meta.txt)
(součást balíčku `marketing/facebook/README-marketing-facebook.txt`).

Konkrétní **`utm_campaign`** pro uvítací pruh na webu viz podsekce u sekce **7)** výše (`public/src/utmCampaignWelcome.ts`).

## 11) Po pilotovi: směr úplně ostré verze

Sekce **9** ukončuje **pilot** (placený provoz na produkčních doménách se základními toky). **Úplně ostrá verze** je širší cíl — není jedním dnem navíc, ale **roadmapou** nad rámec go-live.

1. **Orientace:** tabulka *pilot × ostrá* v [`docs/PREHLED-CS.md`](PREHLED-CS.md) (podsekce **Dvě trajektorie**).
2. **Konkrétní backlog:** totéž [`docs/PREHLED-CS.md`](PREHLED-CS.md), sekce **2. Co je potřeba dodělat** (např. parita s `legacy/`, monitoring a alerty, emulátorové testy kritických toků, a11y, volitelně App Check a skeny uploadů).
3. **Emulátory + plán integračních testů (M4):** [`docs/EMULATOR-TESTING-CS.md`](EMULATOR-TESTING-CS.md). Lokální sekvence **rules testů + `healthz` Functions:** **`npm run test:emulators-local`** (= **`test:rules`** + smoke; vyžaduje JDK a **`functions/.env`** u kroku Functions). Bez Javy jen smoke Functions: **`npm run test:emulators-health`** (alias **`emulators:exec:health`**).
4. **Milníky v repu:** v [`README.md`](../README.md) M4 Reliability a rozšíření produktu nad rámec M3 — mapují se na „ostrou“ vrstvu, ne na samotný pilot.
