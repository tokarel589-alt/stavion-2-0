# STAVION 2.0

Production-first and security-first monorepo for STAVION.

**Podrobný „lidský“ přehled** (co je hotové, co zbývá, jak to funguje + **průběžný žurnál**): [`docs/PREHLED-CS.md`](docs/PREHLED-CS.md)

**Go-live runbook (spustit dnes):** [`docs/GO-LIVE-CS.md`](docs/GO-LIVE-CS.md)
**PowerShell smoke helper:** [`docs/go-live-smoke.ps1`](docs/go-live-smoke.ps1)
**NPM smoke alias:** `npm run smoke:go-live` · s UTM kontrolou bundlu: **`npm run smoke:go-live:utm`** (stejné jako `go-live-smoke.ps1 -UtmCampaignSmoke`)
**Hosting domain check:** `npm run hosting:domains:check`

**CORS pro nahrávání souborů (Storage):** šablona v [`docs/cors-storage-example.json`](docs/cors-storage-example.json) — uprav `origin` na doménu app; pak z kořene repa (vyžaduje [Google Cloud SDK](https://cloud.google.com/sdk/docs/install) + `gsutil`): `npm run storage:cors:apply` — odvod bucketu z `.firebaserc` (`<project>.appspot.com`), případně `-Bucket "projekt.firebasestorage.app"`. Ověření: `npm run storage:cors:verify`. Simulace bez `gsutil`: `npm run storage:cors:dry-run`.

**Veřejné poptávky z webu:** endpoint `submitPublicLead` (HTTP) ukládá leady do `public_leads`; CORS whitelist nastavíš parametrem `PUBLIC_LEAD_ALLOWED_ORIGINS` (CSV, např. `https://stavion.cz,http://localhost:5173`) a notifikační e-mail parametrem `PUBLIC_LEAD_NOTIFY_TO`. Neznámé originy endpoint aktivně odmítá (`403`), duplicitní submit (`email + message`) v krátkém okně potlačí a blocklist (`PUBLIC_LEAD_BLOCKLIST`) umí blokovat známé spam zdroje.

**Admin správa leadů:** callables `adminListPublicLeads`, `adminUpdatePublicLeadStatus`, `adminGetPublicLeadMetrics` a `adminPromotePublicLeadToOrgLead` (vyžadují claim `stavion_admin`) pokrývají filtrování, stavy, metriky i převod veřejné poptávky na interní firemní lead.

## Veřejný web (stavion.cz)

- Kód: `public/` (po `npm run build` výstup `public/dist`)
- Tlačítko „Otevřít aplikaci“: nastav v `public/.env` proměnnou `VITE_APP_BASE_URL` (např. `https://app.stavion.cz` nebo URL druhého Hosting targetu)
- Produkční šablona env: `public/.env.production.example` (obsahuje i `VITE_FUNCTIONS_BASE_URL` pro endpoint `submitPublicLead`)
- **Reklamy (Meta):** při vybraných hodnotách `utm_campaign` zobrazí landing krátké **uvítání** (`public/src/utmCampaignWelcome.ts`); ověření po deployi v [`docs/GO-LIVE-CS.md`](docs/GO-LIVE-CS.md) (sekce post-deploy u bodu 7).
- Nasazení: v projektu Firebase `stavion` musí být nakonfigurované hosting site ID pro targety `app` a `public` (viz `firebase target:apply hosting app …`)

## 1) Milestone plan

- M1 Foundation: monorepo bootstrap, Firebase setup, strict rules, shared schemas.
- M2 Security Core: RBAC in functions + rules, Stripe signature verification, webhook idempotence, audit logs, rate limiting.
- M3 Product Core: org onboarding, leads/projects/invoices/team endpoints, app IA and navigation.
- M4 Reliability: unit + integration + emulator tests, CI pipeline, observability and alerts.
- M5 Go-live: release checklist, rollback playbook, post-deploy verification.

**Dvě trajektorie najednou — pilot × úplně ostrá verze:** co je který cíl, jak souvisí s procenty v přehledu a co zbývá k „tvrdé“ produkci (včetně `legacy/`), je rozvedené v [`docs/PREHLED-CS.md`](docs/PREHLED-CS.md) (sekce **Dvě trajektorie** a níže **2. Co je potřeba dodělat**). Po splnění go-live viz [`docs/GO-LIVE-CS.md`](docs/GO-LIVE-CS.md) sekce **11)**.

## 2) Final directory structure

- `app/` internal product app
- `public/` public/marketing site
- `functions/` Cloud Functions v2 API and domain logic
- `shared/` shared types/schemas/helpers
- `docs/` contracts, operational and security docs
- `marketing/facebook/` Meta / Facebook ad pack (copy, díly 3–19, šablony). Hlavní soubor [`marketing/facebook/reklama-stavion-facebook.txt`](marketing/facebook/reklama-stavion-facebook.txt) má nahoře blok **„(Obsah / navigace)“**; přehled složky v [`marketing/facebook/README-marketing-facebook.txt`](marketing/facebook/README-marketing-facebook.txt).
- root Firebase config/rules/indexes/CI

## 3) Data model + indexes + rules

Implemented model:
- `orgs/{orgId}`
- `orgs/{orgId}/memberships/{uid}`
- `orgs/{orgId}/leads/{leadId}`
- `orgs/{orgId}/projects/{projectId}`
- `orgs/{orgId}/invoices/{invoiceId}`
- `orgs/{orgId}/invites/{inviteId}`
- `orgs/{orgId}/audit_logs/{logId}`
- `orgs/{orgId}/documents/{documentId}`
- `orgs/{orgId}/projects/{projectId}/diary_entries/{entryId}` (zápisy stavebního deníku jen přes callable `createDiaryEntry`)
- `stripe_pending_registrations/{sessionId}`
- `stripe_events/{eventId}`

Indexes are in `firestore.indexes.json`.
Rules are in `firestore.rules` and `storage.rules` with default deny.

**Administrační kolekce:** ve `firestore.rules` čtou `orgs/{orgId}/invoices` a `orgs/{orgId}/invites` jen **owner** / **admin**; celý výpis `memberships` z UI dává smysl také jen jim (worker nevylistuje celou kolekci). Každý člen si ale může přečíst **vlastní** dokument `memberships/{uid}` — na stránce Tým ho pracovník vidí. Interní app (`useOrgAdminAccess` + `useMembershipDoc`) to sjednocuje v navigaci, na dashboardu a na stránce Tým / Faktury.

## 4) API contracts

See `docs/api-contracts.md`.

## 5) Production code included

- Firebase Functions endpoints in `functions/src/index.ts`.
- Shared strict zod schemas in `shared/src/index.ts`.
- Security rules and infra config in root firebase files.
- Frontend app and public web bootstrap in `app/` and `public/`.

## 6) Test plan + automation

Automated now:
- Cloud Functions (Vitest, `functions/test/`): `shared-schemas`, `utils`, `orgAccessUtils`, `publicCompanyUtils`, `publicLeadUtils`, `publicProfileReadiness`, **`httpGates`**, **`coreAccessPath`** (prefix Storage cesty k org), **`coreAccessAuth`** (`assertAuth` / `assertPlatformAdmin`), **`publicApiCors`** (hlavičky veřejného katalogu), **`stripeOrgQueries`**, **`firestoreDeleteByQuery`**, **`repoFirebaseConfig`** (kořenové `firestore.rules` / `storage.rules` / indexy / `firebase.json` / `.firebaserc` bez emulátoru)
- public site URL normalization: `public/src/urlHelpers.test.ts` (Vitest ve workspace `public`)
- shared: `publicProfileHelpers` / `publicProfileReadinessRules`, **`barrelSmoke`** (re-export z `shared/src/index.ts`; Vitest ve workspace `shared`)
- CI: lint + test + build in `.github/workflows/ci.yml` — lokálně stejné kroky: `npm run ci` (po `npm install`)
- **Firestore rules (emulator, opt-in):** [`functions/test/firestore.rules.test.ts`](functions/test/firestore.rules.test.ts) — bez běžícího Firestore emulatoru je sada přeskočena, CI proto zůstává bez Javy/emulátoru. Spustit: **`npm run test:firestore-rules`**
- **Storage rules (emulator, opt-in):** [`functions/test/storage.rules.test.ts`](functions/test/storage.rules.test.ts) — bez `FIREBASE_STORAGE_EMULATOR_HOST` přeskočeno; spustit: **`npm run test:storage-rules`**
- **Firestore + Storage rules za sebou:** **`npm run test:rules`** (Firestore pak Storage emulátor; vyžaduje Javu — viz [`docs/EMULATOR-TESTING-CS.md`](docs/EMULATOR-TESTING-CS.md))

Planned next tests (critical flows):

Návod k emulátorům (`npm run emulators`), portům, kombinaci rule testů (**`npm run test:rules`**), **`npm run test:emulators-local`** (= **`test:rules`** + **`emulators:exec:health`**), samostatný **`npm run test:emulators-health`** (Functions `healthz` bez Java pro Firestore/Storage emulator) a strategii dalších integračních testů (**zatím mimo CI**): [`docs/EMULATOR-TESTING-CS.md`](docs/EMULATOR-TESTING-CS.md).

- emulator test: paid registration transaction and owner membership creation
- emulator **callable** RBAC (Functions): zamítnutí citlivých mutací pro špatnou roli (Firestore **read** pravidla částečně pokrývá `firestore.rules.test.ts`)
- webhook idempotence test using duplicate Stripe event ids
- rate limit saturation test

## 7) Security checklist

- [x] Firestore default deny
- [x] Storage default deny
- [x] Server-side RBAC checks in all mutating endpoints
- [x] Rules-side RBAC for reads
- [x] Platform admin via custom claim (`stavion_admin`)
- [x] No secrets in frontend; functions use Secret Manager params
- [x] Stripe webhook signature verification
- [x] Webhook idempotence (`stripe_events/{eventId}`)
- [x] Rate limiting for sensitive endpoints
- [x] Scheduled cleanup of operational collections (`_rate_limits`, `_idempotency`) every 6 hours
- [x] Audit logs for billing/role/project/invoice/invite mutations
- [x] Basic input sanitization for rendered strings

## 8) UX checklist + critical flows

- [x] App IA: Dashboard, Zakazky, Dokumenty, Faktury, Tym, Nastaveni
- [x] Mobile-first simple layout scaffold
- [x] Empty states on all core app sections
- [x] Clean onboarding backend flow: registration -> payment -> completion
- [x] Firemní profil v nastavení ukládaný přes server (`updateOrgProfile`)
- [x] Dokumenty: upload přes signed URL + metadata přes server
- [ ] End-to-end accessibility audit (keyboard + contrast + aria)
- [x] Přijetí pozvánky (`acceptInvite` + `/pozvanka`) pro uživatele s Auth e‑mailem = e‑mailu v pozvánce

Critical flows:
- company onboarding with paid activation
- owner creates lead/project/invoice
- owner/admin invites member
- owner updates membership role
- platform admin updates billing state

## 9) Deployment guide

1. Create Firebase project and set `.firebaserc` project id.
2. Configure Hosting targets (`app`, `public`).
3. Enable Auth, Firestore, Storage, Functions v2.
4. Create Stripe secret keys and webhook endpoint.
5. Set secrets:
   - `firebase functions:secrets:set STRIPE_API_KEY`
   - nebo z promenné v aktualni session (hodnota se do repa neuklada): `$env:STRIPE_API_KEY = 'sk_...'; npm run secrets:set:stripe-api-key`
   - nebo interaktivne (skryty input): `npm run secrets:set:stripe-api-key:prompt`
   - `firebase functions:secrets:set STRIPE_WEBHOOK_SECRET`
   - pro e-mail pozvánek: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
6. (Volitelné) Nastav parametr **`STAVION_APP_BASE`** (URL interní app, pro odkazy v e-mailu pozvánka; výchozí `https://app.stavion.cz`) — u Functions v2 s `defineString` podle [Firebase parametry / .env u functions](https://firebase.google.com/docs/functions/config-env).
7. Install dependencies: `npm install`
7.1 Prepare production env files:
   - rychla inicializace: `npm run env:init:production`
   - volitelne predvyplneni odvoditelnych hodnot: `npm run env:autofill:production`
   - skript doplni jen prazdne hodnoty (`projectId`, `authDomain`, `storageBucket`, `functions base URL`) a neprepise uz vyplnene
   - volitelne doptani Firebase web configu pres CLI: `npm run env:pull:firebase:web` (doplni `API_KEY`, `MESSAGING_SENDER_ID`, `APP_ID`, pokud jsou prazdne)
   - pak vypln hodnoty v `app/.env.production` a `public/.env.production`
7.2 Run preflight env validation:
   - `npm run preflight:env`
   - guard kontroluje existenci hodnot + URL formát (`https://`) pro `VITE_APP_BASE_URL` a `VITE_FUNCTIONS_BASE_URL`
   - navíc hlídá, že URL nekončí `/` a že `VITE_FUNCTIONS_BASE_URL` míří na `cloudfunctions.net`
   - u Firebase app config hlídá konzistenci: `VITE_FIREBASE_AUTH_DOMAIN = <projectId>.firebaseapp.com`, `VITE_FIREBASE_STORAGE_BUCKET = <projectId>.appspot.com` nebo `<projectId>.firebasestorage.app`
   - a kontroluje i základní formát `VITE_FIREBASE_API_KEY` a `VITE_FIREBASE_APP_ID`
   - a ověřuje, že `VITE_FIREBASE_PROJECT_ID` odpovídá default projektu v `.firebaserc`
   - při chybě vypíše i konkrétní fix hint podle typu problému
7.2.1 Quick diagnostic summary:
   - `npm run preflight:doctor` (vypíše `OK/FAIL` pro env + firebase + cloud secrets guard; secrets kontroluje Firebase CLI / Secret Manager metadata)
   - bez cloud secrets (CI/offline): `npm run preflight:doctor:compact:skip-secrets` nebo `STAVION_SKIP_SECRETS_PREFLIGHT=1` (Unix) / v PowerShell `$env:STAVION_SKIP_SECRETS_PREFLIGHT='1'`
   - při failu vypíše i doporučené `Next commands`
   - krátký režim: `npm run preflight:doctor:compact` (summary + failed guards + missing-key count + top 3 next commands)
   - compact výpis obsahuje i `Ready progress` (`X/Y checks passed`)
   - compact výpis obsahuje i krátkou ETA k READY (`vyplnit N env klicu`)
   - compact výpis obsahuje i přesný seznam chybějících env klíčů
   - compact výpis obsahuje i rozhodnutí `Go/No-Go` a při READY doporučený další příkaz
   - compact výpis obsahuje i `Copy/paste next: ...` vždy jako spustitelný příkaz
   - `Copy/paste next` se volí podle blockeru (`preflight:env` / `preflight:firebase` / oba)
   - při NO-GO přidá i řádek `After fix run: npm run release:status`
   - při GO přepne `After fix run` na `npm run release:run:compact`
   - compact výpis obsahuje i mini checklist (`env`, `firebase`: `HOTOVO/CHYBI`)
   - compact výpis obsahuje i textový progress bar (`[#####-----]`)
7.3 Run Firebase config/target validation:
   - `npm run preflight:firebase`
7.4 One-command release check:
   - `npm run preflight:all` (env + firebase + lint + test + build; bez cloud secret checks, aby to bezpecne bezelo i v CI)
7.4.1 Cloud Functions secrets preflight (pred deployem):
   - `npm run preflight:secrets`
   - kontroluje existenci metadat pro: `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`
   - pouziva `firebase functions:secrets:describe --json` (netiskne hodnoty tajemstvi)
7.4.2 Full release preflight (lokalni / pred deployem):
   - `npm run preflight:release` (= `preflight:all` + `preflight:secrets`)
7.5 Optional one-command release runner:
   - `docs/release.ps1` nejdriv spusti `preflight:secrets`, pak `preflight:all` a az potom `npm run deploy` (rychly fail pri chybejicich Secret Manager hodnotach)
   - all-in-one interaktivni varianta (vyzada STRIPE_API_KEY a pak pusti release): `npm run release:run:prompt`
   - compact interaktivni varianta: `npm run release:run:prompt:compact`
   - nejkratsi go-live prikaz: `npm run release:go`
   - rychly stav bez deploye: `npm run release:status`
   - compact status nyní ukazuje i `Owner` (`env` / `firebase` / `both` / `none`)
   - compact status nyní ukazuje i `Reason code` (napr. `ENV_MISSING_KEYS`, `FIREBASE_TARGETS_MISSING`, `READY`)
   - compact status nyní ukazuje i `Reason details` (stručný lidský popis problému)
   - plny stav bez deploye: `npm run release:status:full`
   - `npm run release:run`
   - compact fallback výpis: `npm run release:run:compact`
   - dry-run bez deploye: `npm run release:dry-run`
   - compact dry-run: `npm run release:dry-run:compact`
   - jen diagnostika (plný výpis): `npm run release:doctor`
   - jen diagnostika: `powershell -ExecutionPolicy Bypass -File .\docs\release.ps1 -DoctorOnly`
   - compact diagnostika: `powershell -ExecutionPolicy Bypass -File .\docs\release.ps1 -DoctorOnly -Compact`
   - npm zkratka pro compact diagnostiku: `npm run release:doctor:compact`
   - runner na konci vypíše status banner `RELEASE STATUS: READY/NOT READY`
8. Run quality gates: `npm run ci` (nebo explicitně `npm run lint && npm run test && npm run build`)
9. Dry-run in emulators: `npm run emulators`
10. Deploy: `npm run deploy`
   - (if prompted) deploy Firestore indexes from `firestore.indexes.json`, needed for lead admin filters
   - apply Storage CORS (signed upload flow): `npm run storage:cors:apply` (nebo ruční `gsutil cors set docs/cors-storage-example.json gs://<bucket>`)
11. Post-release checks:
   - health endpoint: `GET https://europe-west1-<project-id>.cloudfunctions.net/healthz` should return `{ ok: true, ... }`
   - verify scheduler logs for `cleanupOperationalCollections` (cleans `_rate_limits` and `_idempotency`)
   - verify Storage CORS: `npm run storage:cors:verify` (nebo `gsutil cors get gs://<bucket>`)
   - webhook health
   - failed function invocations
   - auth/signup conversion

Rollback:
- rollback Functions by redeploying previous version tag
- rollback Hosting to prior release in Firebase Hosting history
- set org `billingState` to `suspended` for abuse containment if needed

## 10) Legacy carry-over vs redesign

This repository is a clean restart baseline. No code was directly copied from previous STAVION in this workspace.

Redesigned from first principles:
- schema-driven contracts via shared zod package
- strict write-through-functions policy
- explicit Stripe idempotence storage
- audited RBAC mutations
- split app/public surfaces for cleaner product boundaries
