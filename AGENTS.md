# STAVION Agent Governance

STAVION se vyvíjí jako jeden ekosystém navázaný na `stavion.cz`, ne jako sada oddělených nástrojů.

## Centrální pravdy

- Datový model, API kontrakty, bezpečnostní pravidla a release vrstva jsou centralizované.
- Zápisy do citlivých dat jdou jen přes backend / Functions.
- Veřejný web nesmí slibovat něco, co appka a backend neumí doručit.

## Vlastnictví modulů

1. Architekt / Integrátor
   - `shared/src/index.ts` (barrel re-export); Zod schémata v doménových souborech (`orgCommon`, `crmSchemas`, `stripeSchemas`, `teamSchemas`, `orgProfileSchemas`, `publicLeadSchemas`, …)
   - `docs/api-contracts.md`
   - `firestore.rules`
   - `storage.rules`
   - `firestore.indexes.json`
   - `firebase.json`
   - `functions/src/index.ts` (jen **registry exportů**; logika v souborech níže)
   - Doménové moduly ve `functions/src/` (logika sem, ne zpět do nafukování indexu):
     - `stripeBilling.ts` — skládání `createStripeBillingHandlers` (checkout callables + webhook)
     - `stripeCheckoutCallables.ts` — Stripe checkout + `completePaidRegistration` (callable)
     - `stripeWebhookHttp.ts` — Stripe HTTP webhook (`makeStripeWebhook`)
     - `stripeOrgQueries.ts` / `stripeConstants.ts` — lookup org přes subscription, verze Stripe API
     - `publicLeadHttp.ts` — `makeSubmitPublicLead` (CORS gate + wiring; `publicLeadHttpGates`, `publicLeadSubmitProcessing`, `publicLeadSubmitTypes`)
     - `inviteEmailCallables.ts` — e-mailové pozvánky (`inviteEmailTypes.ts` — závislosti SMTP / base URL)
     - `documentUploadCallables.ts` / `documentDownloadCallables.ts` / `documentRegisterCallables.ts` — dokumenty (`documentCallables.ts` re-export)
     - `diaryEntryCallables.ts` — deník zakázky (`diaryCallables.ts` re-export)
     - `publicCompanyListHttp.ts` / `publicCompanyDetailHttp.ts` + `publicCatalogHttpGate.ts` + `publicApiCors.ts` — HTTP katalog (`publicCompanyHttp.ts` re-export); `publicCompanyBuild.ts` — odpověď profilu (re-export `setPublicApiCors`)
     - `publicCompanyTypes.ts` / `publicCompanyEntitlements.ts` / `publicCompanyProfileHelpers.ts` — licence, `deriveOrgEntitlements`, profil (`publicCompanyUtils.ts` re-export)
     - `crmLeadCallables.ts` / `crmProjectCallables.ts` / `crmInvoiceCallables.ts` — CRM callable (`crmCallables.ts` re-export)
     - `teamInviteCallables.ts` / `teamAcceptInviteCallables.ts` — pozvánky, role, přijetí (`teamCallables.ts` re-export)
     - `adminBillingCallables.ts` — platformní billing pro org (`adminSetOrgBillingState`; `adminCallables.ts` re-export)
     - `publicLeadAdminReadCallables.ts` / `publicLeadAdminWriteCallables.ts` — admin list/metrics vs status/promote (`publicLeadAdminCallables.ts` re-export)
     - `orgProfileCoreCallables.ts` / `orgPublicProfileCallables.ts` / `orgEntitlementsCallables.ts` — interní profil, veřejný profil, oprávnění (`orgProfileCallables.ts` re-export)
     - `healthHttp.ts`, `operationalCleanup.ts` — health check, úklid kolekcí (batch mazání přes `firestoreDeleteByQuery.ts`)
     - `coreAccess.ts`, `entitlementAccess.ts`, `publicLeadUtils.ts`, … — sdílené helpery

2. Veřejný web a inbound leady
   - `public/`
   - veřejný formulář a napojení na `submitPublicLead`
   - Meta reklamy: mapování **`utm_campaign`** → uvítací text v **`public/src/utmCampaignWelcome.ts`** (jen CZ copy). Při přidání/odstranění kampaně srovnej `docs/GO-LIVE-CS.md`, marketing v `marketing/facebook/` a volitelný smoke **`npm run smoke:go-live:utm`** (`docs/go-live-smoke.ps1 -UtmCampaignSmoke`).

3. Platformní admin a triage leadů
   - admin správa veřejných leadů
   - převod veřejného leadu do interního CRM

4. CRM jádro
   - interní leady, zakázky, faktury

5. Dokumenty a stavební deník
   - dokumenty navázané na projekt
   - upload/download přes signed URL
   - deník: zápisy `orgs/{orgId}/projects/{projectId}/diary_entries` pouze serverem (`createDiaryEntry`)

6. Onboarding, billing, tým a pozvánky
   - registrace firmy, Stripe, membership, invites

7. Release / Go-live operátor
   - `docs/GO-LIVE-CS.md`
   - `docs/release.ps1`
   - `docs/preflight-*.ps1`
   - po deployi: `npm run smoke:go-live` (volitelně `smoke:go-live:utm` pro kontrolu UTM v public bundlu)
   - lokální emulátory (rules + Functions `healthz`, ne CI): `npm run test:emulators-local`; jen smoke Functions bez Javy nutné pro rule testy: `npm run test:emulators-health` — viz `docs/EMULATOR-TESTING-CS.md`

## Kdy se musí zastavit práce a eskalovat

- změna veřejného slibu vůči `stavion.cz`
- změna datového modelu nebo API kontraktu
- zásah do domén, release, plateb nebo přístupů
- změna bezpečnostních pravidel nebo RBAC

## Hotspot pravidlo

- `functions/src/index.ts` je **tenký registry** nových funkcí — větší logika patří do souborů z tabulky „Doménové moduly Functions“ výše. Paralelní úpravy stejné domény dělejte v příslušném `*Callables.ts` / helperu, ne v registry.
- U klienta: `app/src/main.tsx` má zůstat **minimální** (bootstrap). Routy aplikace po přihlášení patří spíše do `app/src/routes/` (např. `OrgRoutes.tsx`) a stránky do `app/src/pages/`. Koordinace pořád u `shared/src/index.ts` (schémata).
- Pokud změna patří do jednoho modulu, nevkládat ji do cizího modulu jen proto, že je to rychlejší.

## Integrační tok, který musí zůstat pravdivý

Veřejná poptávka -> admin triage -> interní lead -> zakázka -> dokumenty / deník -> fakturace -> tým / billing v rámci jedné organizace.
