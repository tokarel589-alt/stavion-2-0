# STAVION API Contracts

All sensitive writes are served by Firebase Cloud Functions v2.

## Data access model (Firestore)

- **Org-scoped reads:** `orgs/{orgId}/invoices` and `orgs/{orgId}/invites` — **owner/admin** only; listing all `orgs/{orgId}/memberships` matches the admin team UI. Every active member may read their own doc `memberships/{uid}`.
- Client apps must not read or write operational/security collections directly.
- `public_leads`, `admin_audit_logs`, `_rate_limits`, `_idempotency`, `stripe_events`, `stripe_pending_registrations` are server-managed only.
- Access to these data flows through Cloud Functions (Admin SDK), not through client Firestore SDK calls.

## Error format

```json
{
  "error": {
    "code": "permission-denied",
    "message": "Human readable message"
  }
}
```

## Licence a moduly (server)

- Po ověření role a billing stavu u vybraných callable funkcí backend dál kontroluje **efektivní entitlements** (stejná logika jako u `getOrgEntitlements`: plán, mapa Stripe price ID, explicitní pole org, billing).
- Pokud modul není k dispozici, funkce vrátí **`failed-precondition`** s textem v češtině (např. fakturace bez `Full` / bez aktivního předplatného pro workspace).

## Endpoints

### `createCheckoutSession` (callable)
- Request: `{ orgId, companyName, companyEmail, ownerUid, priceId, successUrl, cancelUrl, contactName?, registrationData? }`
- Stripe Checkout session metadata includes `priceId` (same value as request `priceId`) so `completePaidRegistration` can persist `orgs/{orgId}.stripePriceId` immediately after payment.
- Pending registration doc `stripe_pending_registrations/{sessionId}` stores `priceId` for auditing.
- Success: `{ sessionId, url }`
- Errors: `unauthenticated`, `resource-exhausted`, `invalid-argument`

### `getCheckoutSessionStatus` (callable)
- Request: `{ sessionId }`
- Success: `{ sessionId, paymentStatus, status }`
- Errors: `unauthenticated`, `not-found`, `invalid-argument`

### `completePaidRegistration` (callable)
- Request: `{ sessionId }`
- After Stripe sync, sets `stripePriceId` from Checkout metadata, expanded subscription line price, or a follow-up `subscriptions.retrieve` when needed.
- Success: `{ ok: true, orgId }`
- Errors: `unauthenticated`, `failed-precondition`, `permission-denied`, `not-found`

### `stripeWebhook` (HTTP POST)
- Header: `stripe-signature` (required)
- Success: `{ received: true }` or `{ received: true, idempotent: true }`
- Errors: `400` invalid signature, `405` invalid method

### `healthz` (HTTP GET)
- Success: `{ ok: true, service, region, timestamp }`
- Errors: `405` invalid method

### `createLead` (callable)
- Request: `{ orgId, title, customerName, customerEmail?, customerPhone?, valueEstimateCzk?, notes? }`
- Side effect: appends audit log action **`lead_created`** with `target.leadId` under `orgs/{orgId}/audit_logs`.
- Success: `{ id }`
- Errors: `unauthenticated`, `permission-denied`, `resource-exhausted`, `invalid-argument`

### `createProject` (callable)
- Request: `{ orgId, leadId?, name, status?, startsAt?, endsAt? }`
- Success: `{ id }`
- Errors: `unauthenticated`, `permission-denied`, `resource-exhausted`, `invalid-argument`

### `createInvoice` (callable)
- Request: `{ orgId, projectId, issueDate, dueDate, amountCzk, vatRate, note? }`
- Auth: org role **owner** nebo **admin** (shodné s pravidly na kolekci `invoices`).
- Success: `{ id }`
- Errors: `unauthenticated`, `permission-denied`, `resource-exhausted`, `invalid-argument`

### `createDiaryEntry` (callable)
- Request: `{ orgId, projectId, body, title?, occurredOn? }` (`occurredOn` = `YYYY-MM-DD`, volitelné)
- Success: `{ id }` (zápis v `orgs/{orgId}/projects/{projectId}/diary_entries/{id}`)
- Errors: `unauthenticated`, `permission-denied`, `resource-exhausted`, `invalid-argument`, `not-found` (neexistující zakázka), `failed-precondition` (modul `diary` není v licenci)

### `createProtocolEntry` (callable)
- Request: `{ orgId, projectId, title, body?, kind?, occurredOn? }` — `kind`: `handover` \| `inspection` \| `meeting` \| `other` (výchozí `other`)
- Success: `{ id }` → `orgs/{orgId}/projects/{projectId}/protocol_entries/{id}`
- Auth: role owner/admin/worker; entitlement **`protocols`**.

### `createWorkLog` (callable)
- Request: `{ orgId, projectId, description, durationMinutes (1…1440), workedDate (YYYY-MM-DD) }`
- Success: `{ id }` → `orgs/{orgId}/projects/{projectId}/work_logs/{id}`
- Auth: role owner/admin/worker; entitlement **`worklogs`**.

### `inviteMember` (callable)
- Request: `{ orgId, email, role }`
- Auth: org role **owner** nebo **admin**; efektivní entitlement **`team`**.
- Success: `{ inviteId }`
- Errors: `unauthenticated`, `permission-denied`, `resource-exhausted`, `invalid-argument`

### `updateMembershipRole` (callable)
- Request: `{ orgId, targetUid, role }`
- Auth: org role jen **owner** (správce nemění role ostatních); entitlement **`team`**.
- Success: `{ ok: true }`
- Errors: `unauthenticated`, `permission-denied`, `resource-exhausted`, `invalid-argument`

### `adminSetOrgBillingState` (callable)
- Request: `{ orgId, state, reason }`
- Success: `{ ok: true }`
- Errors: `unauthenticated`, `permission-denied`, `invalid-argument`

### `adminListPublicLeads` (callable)
- Request: `{ limit?: 1..100, status?: "new" | "contacted" | "qualified" | "won" | "lost", riskLevel?: "low" | "medium" | "high", cursorLeadId?: string }`
- Success: `{ leads: [{ id, companyName, contactName, email, phone, message, status, riskLevel, riskFlags, source, createdAt, updatedAt }], nextCursorLeadId }`
- Errors: `unauthenticated`, `permission-denied`, `resource-exhausted`, `invalid-argument`, `not-found` (invalid cursor)
- Auth: vyžaduje custom claim `stavion_admin`

### `adminUpdatePublicLeadStatus` (callable)
- Request: `{ leadId, status, note?, requestId? }`
- Success: `{ ok: true, previousStatus, status, idempotent }`
- Errors: `unauthenticated`, `permission-denied`, `not-found`, `resource-exhausted`, `invalid-argument`, `failed-precondition`
- Auth: vyžaduje custom claim `stavion_admin`; změna se zapisuje i do `admin_audit_logs`
- Notes:
  - do leadu se ukládá `statusHistory[]` (from/to/by/at/note) pro detailní audit trail
  - server hlídá platné přechody stavů (state machine)
  - při uzavření leadu jako `won` nebo `lost` je povinná `note`
  - `requestId` umožní idempotentní opakování požadavku (např. retry / dvojklik)

### `adminGetPublicLeadMetrics` (callable)
- Request: `{ days?: 1..365 }`
- Success: `{ days, from, total, byStatus, latestLeadAt }`
- Errors: `unauthenticated`, `permission-denied`, `resource-exhausted`, `invalid-argument`
- Auth: vyžaduje custom claim `stavion_admin`

### `adminPromotePublicLeadToOrgLead` (callable)
- Request: `{ leadId, orgId, title?, notes? }`
- Success: `{ ok: true, orgLeadId, alreadyPromoted }`
- Errors: `unauthenticated`, `permission-denied`, `resource-exhausted`, `invalid-argument`, `not-found`
- Auth: vyžaduje custom claim `stavion_admin`
- Notes:
  - vytvoří interní lead v `orgs/{orgId}/leads` ze záznamu `public_leads/{leadId}`
  - do `public_leads` zapíše reference na vytvořený org lead
  - změna je auditovaná v `admin_audit_logs` i `orgs/{orgId}/audit_logs`

### `updateOrgProfile` (callable)
- Request: `{ orgId, name, contactName?, ico?, dic?, phone?, website?, about? }`
- Success: `{ ok: true }`
- Role: owner or admin

### `updatePublicCompanyProfile` (callable)
- Request: `{ orgId, slug, headline?, aboutShort?, locations[], trades[], certifications[], partnerBadges[], referenceNote?, portfolioProjects[], galleryImageUrls[], publicEmail?, publicPhone?, publicWebsite?, visibilityState }`
- Success: `{ ok: true, publicReady, readinessErrors[], listedPublicly }`
- Role: owner or admin
- Notes:
  - ukládá veřejný profil firmy pod organizaci a dopočítává, zda je firma připravená pro veřejné zobrazení
  - veřejné zobrazení vyžaduje publikovaný profil, vyplněné obory a lokality a aktivní veřejnou licenci

### `getOrgEntitlements` (callable)
- Request: `{ orgId }`
- Success: `{ plan, offer, source, billingAllowsWorkspace, billingAllowsPublicListing, licenseModules, publicListing, crmCore, team, documents, invoicing, diary, protocols, worklogs, analytics, publicProfile }`
- Role: owner, admin, worker
- Notes:
  - vrací odvozený entitlement set organizace
  - `licenseModules` říká, co licence obsahuje produktově; top-level booleany (`publicListing`, `crmCore`, ...) navíc zohledňují aktuální billing stav
  - `Founder` a `Pre-order` se mapují na stejné funkce jako `Full`; jde o obchodní varianty nabídky, ne jiný produktový strom
  - pole `source` může být `explicit` (Firestore `licensePlan` / `licenseOffer`), `price_map` (shoda `orgs.stripePriceId` s klíčem v JSON parametru Functions `STAVION_STRIPE_PRICE_LICENSE_MAP`), `price_id` (fallback heuristika z textu price id), nebo `default`
  - `STAVION_STRIPE_PRICE_LICENSE_MAP` je volitelný řetězec JSON, např. `{"price_abc":{"plan":"full","offer":"standard"}}` — klíče se normalizují na malá písmena

### `listPublicCompanies` (HTTP GET)
- Query: `?limit=1..24&trade?&location?`
- Success: `{ companies: [{ slug, name, headline, locations, trades, publicPhone, publicWebsite }] }`
- Errors: `400` invalid query, `405` invalid method
- Notes:
  - vrací pouze veřejně publikované a aktivně listované firmy
  - první iterace běží přes Functions endpoint, ne přes přímé veřejné čtení z Firestore

### `getPublicCompanyDetail` (HTTP GET)
- Query: `?slug=...`
- Success: `{ company: { slug, name, contactName?, ico?, headline, aboutShort, locations, trades, certifications[], partnerBadges[], referenceNote, portfolioProjects[], galleryImageUrls[], publicEmail, publicPhone, publicWebsite } }`
- Errors: `400` invalid query, `404` company not found, `405` invalid method
- Notes:
  - vrací detail jedné veřejně listované firmy
  - detail lze bezpečně sdílet i přes veřejný parametr `?firma=<slug>` na webu

### `getSignedUploadUrl` (callable)
- Request: `{ orgId, projectId, fileName, contentType, sizeBytes }`
- Success: `{ uploadUrl, objectPath, expiresAt }`
- Role: owner, admin, or worker

### `registerDocument` (callable)
- Request: `{ orgId, projectId, storageObjectPath, title, sizeBytes, contentType }`
- Success: `{ id }`
- Role: owner, admin, or worker

### `getSignedDownloadUrl` (callable)
- Request: `{ orgId, documentId }`
- Success: `{ url, expiresAt }`
- Role: owner, admin, or worker

### `sendInviteEmail` (callable)
- Request: `{ orgId, inviteId }`
- Success: `{ ok: true }`
- Role: owner or admin; requires SMTP secrets (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`)
- Odkaz v e-mailu vede na aplikaci: parametr `STAVION_APP_BASE` (výchozí `https://app.stavion.cz`) → cesta `/pozvanka?org=&invite=`

### `acceptInvite` (callable)
- Request: `{ orgId, inviteId }`
- Success: `{ ok, orgId, alreadyMember }` — `alreadyMember: true` pokud už účet v org je
- E-mail v pozvánce se musí shodovat s `request.auth.token.email` (doporučeno Google přihlášení)

### `submitPublicLead` (HTTP POST)
- Request: `{ companyName, contactName, email, phone?, message, consent: true, website?: "" }`
- Success: `{ ok: true }` (duplicitní submit v krátkém okně vrací `{ ok: true, duplicate: true }`)
- Errors: `400` invalid payload or throttling, `403` origin not allowed or blocked sender, `405` invalid method, `413` payload too large, `415` unsupported media type
- Notes:
  - CORS whitelist přes parametr Functions `PUBLIC_LEAD_ALLOWED_ORIGINS` (CSV seznam originů)
  - Blocklist přes parametr `PUBLIC_LEAD_BLOCKLIST` (CSV: celé e-maily, domény, nebo IP)
  - Akceptuje pouze `application/json` a payload do cca 20 KB
  - `website` je honeypot pole (má zůstat prázdné)
  - Notifikační e-mail na nové poptávky: parametr `PUBLIC_LEAD_NOTIFY_TO` (výchozí `info@stavion.cz`), SMTP přes `SMTP_*`
  - Origin mimo whitelist je odmítnut ještě před zpracováním payloadu
  - Deduplikace: stejný `email + message` se v okně cca 30 min uloží jen jednou
  - Risk scoring: server ukládá `riskLevel` (`low|medium|high`) a `riskFlags[]` pro rychlejší triage podezřelých leadů
