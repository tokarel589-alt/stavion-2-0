# STAVION — lidský přehled (co je hotové, co zbývá, jak to běží)

Tento dokument je **praktický orientační výřez** pro člověka, ne technická specifikace řádek po řádku. Popisuje monorepo **STAVION 2.0** v kořeni projektu.

---

## Stav dokončení: co je „100 %“ a kolik je hotovo (orientační %)

**Definice 100 % (v této tabulce):** stav **ostrého placeného pilotu** — app + veřejný web **nasazené** na produkční domény, **Stripe webhook** ostrý, **Secrets** u Functions nastavené, **Storage CORS** pro URL produkční app, základní **smoke** po deployi (např. `healthz`, dostupnost webů). Firma typicky zvládne: platba → dokončení registrace → práci v CRM bez blokujícího dead-endu v onboardingu.

**Záměrně mimo „100 %“** (samostatná roadmapa): přenos rozhraní z `legacy/`, serverový PDF export, App Check, antivir uploadů, plný **a11y** audit, volitelně **emulátorové testy** jako podmínka (dnes v backlogu).

| Oblast | Váha | Hotovo (%) | Poznámka |
|--------|-----:|----------:|----------|
| Produktové jádro (app + callables: leady, zakázky, faktury, dokumenty, deník, tým, nastavení) | 30 % | **87** | Funkčně použitelné; hloubku `legacy/` nepočítáme do 100 %. |
| Bezpečnost (rules, RBAC, audit, Stripe podpis, rate limit) | 15 % | **92** | — |
| Onboarding + billing (Checkout, webhook, dokončení org, billing stavy) | 15 % | **79** | Stále spíše „technický“ UX; peníze a stav řeší backend. |
| Veřejný web + akvizice (landing, katalog, odeslání leadu, Meta UTM pruh) | 15 % | **87** | +1 pp: UTM uvítání z reklam (`UTM_CAMPAIGN_WELCOME`). |
| Kvalita (CI `lint/test/build`, unit testy; chybí integrace na emulátorech pro kritické toky) | 15 % | **59** | Zvyšuje se s emulátory / E2E. |
| Provozní připravenost kódu (preflight, GO-LIVE skripty, `npm run ci`) — *ne* „už běží v ostrém GCP“ | 10 % | **88** | Skripty hotové; ostré nasazení je druhá metrika (níže). |

**Vážený součet k definovanému 100 %:**  
0,30×87 + 0,15×92 + 0,15×79 + 0,15×87 + 0,15×59 + 0,10×88 ≈ **82 %** (zaokrouhleno; ±3 % podle přísnosti u onboarding copy a testů).

**Druhá metrika — „ostrý provoz“:** checklist v `docs/GO-LIVE-CS.md` je buď splněný, nebo ne. Dokud chybí např. secrets, hosting targety nebo CORS na bucketu, je **nasazení v produkci** odděleně (0–100 % podle položek checklistu), i když kód je na ~82 % vůči definici výše.

### Dvě trajektorie najednou: pilot × úplně ostrá verze

Můžeš cílit **oboje** — liší se rozsahem práce v čase, ne „dvě konkurenční pravdy“ o kódu.

| | **Pilot (placený pilot v produkci)** | **Úplně ostrá verze („tvrdá“ produkce)** |
|---|--------------------------------------|------------------------------------------|
| **Účel** | Ověřit peníze, onboarding, základ CRM a veřejný web v reálně zaplaceném provozu. | Rozšíření na **celý slibovaný produkt** + provozní neprůstřelnost + dlouhodobá údržba bez ostudy. |
| **Co k tomu patří** | Splnit [`docs/GO-LIVE-CS.md`](GO-LIVE-CS.md): domény, hosting targety, secrets, Stripe webhook, Storage CORS, smoke (`healthz`, weby). Tabulku **vážených %** měř vůči tomu užšímu „100 %“ nahoře. | Vše z pilotu **plus** níže — podle priorit; není jeden den v kalendáři, je to **násobek měsíců práce**, pokud počítáš i legacy a moduly jen v licenci. |
| **Produkt** | Jádro, které už je v appce: leady, zakázky, faktury, dokumenty, deník, tým, nastavení, veřejný profil + katalog, veřejné leady (viz žurnál). | **Parita rozhraní z `legacy/`**, dokončené **protokoly / evidence práce / analytika** jako skutečné obrazovky (dnes spíše příznaky v licenci + Settings), onboarding pozvánek bez děr pro všechny realistické toky uživatelů. |
| **Kvalita a provoz** | CI zelený (`npm run ci`), základní unit testy, ruční smoke po deployi. | **Emulátorové / integrační testy** kritických toků, **`a11y` audit**, systematické UX, **Cloud Monitoring + alerty** (5xx, webhook), volitelně **App Check**, skeny uploadů, rozšířené playbooky výpadku. |

**Shrnutí:** pilot = „**můžeme začít říct zákazníkovi, že to běží a platí za to**“. Úplně ostrá verze = „**odpovídá šířce slibu a neděsí mě provoz při škálování**“. Procenta v tabulce výše jsou nastavená na **pilota**; u ostré verze počítej zvlášť (hloubka produktu + spolehlivost + bezpečnost v čase).

*Tuto sekci přepočítej po výrazné změně scope nebo po dokončení většího milníku (např. emulátorové testy, onboarding redesign).*

**Interaktivní graf (Cursor):** v postranním panelu Cursor otevři canvas `stavion-completion-metrics` (soubor `canvases/stavion-completion-metrics.canvas.tsx` v Cursor projektu tohoto workspace, ne v git repu) — sloupce, podíl hotovo/zbývá, koláč váženého příspěvku, přepínač režimu s persistencí přes `useCanvasState`. Čísla drž v souladu s tabulkou výše.

---

## Průběžný žurnál (doplňuje se při práci na projektu)

**Pravidlo pro vývojáře / agenta:** při každé větší změně sem **doplň krátký záznam** (datum, co se stalo, co zbývá). Nejnovější záznam **vždy nahoru**. Stálé sekce níže (`Co je hotové`, `Co zbývá`, `Jak to funguje`) aktualizuj, pokud se mění skutečný stav produktu.

### Co právě dělá vývoj (rychlý přehled pro tebe)

- **Naposledy upraveno:** kořen **`npm run test:emulators-health`** (alias jen pro Functions **`healthz`**, bez Java u rule emulátorů) + dokumentace; dříve **`test:rules`** / **`test:emulators-local`**.
- **Typicky dál v backlogu:** serverový export PDF až podle poptávky (stále platí tisk z prohlížeče), další úpravy CRM dle potřeby, automatická kontrola CORS v CI jen omezeně (nutný `gsutil`), `VITE_*` pro produkci, emulator testy.

| Datum      | Co se stalo |
|------------|-------------|
| **2026-04-29 (hosting domain check script)** | Přidán `docs/check-hosting-domains.ps1` + npm alias `hosting:domains:check`. Skript ověří DNS (A/AAAA/CNAME), HTTPS dostupnost `stavion.cz` + `app.stavion.cz` a vypíše mapované hosting targety `app/public` z `.firebaserc`. |
| **2026-04-29 (npm — test:emulators-health alias)** | Root **`npm run test:emulators-health`** → alias **`emulators:exec:health`**. Dokumentace: **`EMULATOR-TESTING-CS.md`** (část Java), **`GO-LIVE-CS`** §11, **`README`** (Test plan), **`AGENTS.md`**. |
| **2026-04-29 (smoke — cílené hinty pro web fail)** | `go-live-smoke.ps1` při selhání vypisuje oddělené hinty pro `public-web` a `app-web` (DNS/Hosting/TLS), ne jen obecný text. Rychlejší první reakce při post-deploy incidentu. |
| **2026-04-29 (npm — test:rules + rozšířený test:emulators-local)** | Kořen **`npm run test:rules`** = **`test:firestore-rules`** pak **`test:storage-rules`**. **`test:emulators-local`** nově začíná **`test:rules`**, pak **`emulators:exec:health`**. Aktualizovány **`README.md`**, **`EMULATOR-TESTING-CS.md`**. |
| **2026-04-29 (functions — Storage rules test + firebase.json)** | **`functions/test/storage.rules.test.ts`**: `public/` read, zápis jen **`stavion_admin`**, **`orgs/**`** deny. **`firebase.json`**: emulators.**storage** port **9199**; **`repoFirebaseConfig`** ověřuje. Root **`npm run test:storage-rules`**. **`EMULATOR-TESTING-CS.md`**, **`README.md`**. |
| **2026-04-29 (repoFirebaseConfig — .firebaserc)** | **`functions/test/repoFirebaseConfig.test.ts`**: kontrola **`.firebaserc`** — existuje **`projects.default`**, pod **`targets[default]`** má **`hosting.app`** a **`hosting.public`** neprázdné pole site ID (sladění s CI/hosting deploy). Aktualizovány **`docs/EMULATOR-TESTING-CS.md`**, **`README.md`** (Test plan). |
| **2026-04-29 (functions — Firestore rules test worker oprava)** | `firestore.rules.test.ts`: blok „worker čte vlastní membership“ používal **`db`** místo instance **`worker`** → při zapnutém emulátoru **`ReferenceError`**. Nahrazeno `worker.doc(...)`. ESLint byl čistší; chování proti emulátoru opraveno. |
| **2026-04-29 (repoFirebaseConfig — hlubší invarianty)** | `repoFirebaseConfig.test.ts`: `firestore.rules` obsahuje `match /orgs/{orgId}`; `firebase.json` má `firestore.indexes`, Hosting targety `app`/`public`. `EMULATOR-TESTING-CS.md`: sekce Statické kontroly (`repoFirebaseConfig`). |
| **2026-04-29 (smoke — přesnější HTTP chyby web checku)** | `go-live-smoke.ps1` u kontrol `PublicUrl`/`AppUrl` vypisuje při selhání i konkrétní HTTP status z `HEAD`/`GET` fallbacku (např. 404/403), ne jen obecné „check failed“. Cíl: rychlejší diagnostika DNS/hosting/auth problémů. |
| **2026-04-29 (smoke — functions base URL z env)** | `go-live-smoke.ps1` nově umí vzít `VITE_FUNCTIONS_BASE_URL` z `public/.env.production` a odvodit `healthz` URL jako `<functions-base>/healthz` (když není předán `-HealthUrl`). Přidán i explicitní parametr `-FunctionsBaseUrl`; aktualizován `GO-LIVE-CS.md`. |
| **2026-04-29 (functions — statická kontrola Firebase config)** | Nový **`functions/test/repoFirebaseConfig.test.ts`**: ověření obsahu kořenových `firestore.rules`, `storage.rules`, JSON `firestore.indexes.json` a `firebase.json` (odkazy na rules + porty emulátorů). Běží v **`npm run ci`** bez Firestore emulatoru. |
| **2026-04-29 (functions — firestore.rules projekt + deník)** | `firestore.rules.test.ts`: seed **`projects/proj1`** + **`diary_entries/de1`**; **worker** čte obojí; anonym ne. `EMULATOR-TESTING-CS.md` rozšířeno. |
| **2026-04-29 (functions — firestore.rules + platform admin)** | `firestore.rules.test.ts`: **audit_logs** (owner / worker / `stavion_admin` + org bez čtení `orgs/{id}`), **`admin_metrics`**, zakázané **`public_leads`** / **`stripe_events`**. Claim přes `authenticatedContext(uid, { stavion_admin: true })`. |
| **2026-04-29 (functions — firestore.rules test rozšíření)** | `firestore.rules.test.ts`: +**admin** (faktura, pozvánka), **worker** čte jen vlastní `memberships` a `documents`, ne cizí membership. `EMULATOR-TESTING-CS.md` popis aktualizován. |
| **2026-04-29 (tooling — ESLint pro scripts/)** | `eslint.config.mjs`: pravidla pro `scripts/**/*.mjs` (Node, `no-console` off). Kořen **`npm run lint`** rozšířen o adresář **`scripts`** — pokrytí `emulator-health-smoke.mjs` apod. |
| **2026-04-29 (emulators:exec:health + functions/.env sample)** | Root **`npm run emulators:exec:health`**: build Functions, `firebase emulators:exec --only functions`, Node **`scripts/emulator-health-smoke.mjs`** (HTTP `healthz`, respektuje `FUNCTIONS_EMULATOR_HOST`). **`functions/emulator.env.sample`** — šablona pro neinteraktivní běh (zkopírovat na `functions/.env`). Dokumentováno v **`docs/EMULATOR-TESTING-CS.md`**, odkaz v **`README.md`** (Test plan). |
| **2026-04-29 (smoke — souhrn všech kontrol)** | `go-live-smoke.ps1` už není fail-fast jen na první chybu. Provede všechny dostupné kroky (`healthz`, public web, app web, volitelně UTM) a na konci vypíše přehled `[OK]/[FAIL]` za každou kontrolu. Rychlejší diagnostika po deployi. |
| **2026-04-29 (functions — Firestore rules test)** | **`functions/test/firestore.rules.test.ts`**: `@firebase/rules-unit-testing` + `firestore.rules` (owner×faktury, worker×lead×pozvánky, anon). Bez `FIRESTORE_EMULATOR_HOST` přeskočeno (`describe.skipIf`). Root **`npm run test:firestore-rules`** (`emulators:exec`), workspace **`test:firestore-rules`**. `EMULATOR-TESTING-CS.md`: Java, popis příkazu. README §6 rozšířeno. |
| **2026-04-29 (M4 — emulátory / integrační testy)** | Nový **`docs/EMULATOR-TESTING-CS.md`**: `npm run emulators`, porty z `firebase.json`, odůvodnění „ne v CI“, backlog scénářů (platba→org, RBAC, webhook idempotence, rate limit). Odkazy v `README.md` (sekce Test plan), `GO-LIVE-CS.md` §11 (bod 3). |
| **2026-04-29 (dokumentace — most pilot → ostrá)** | `README.md` (pod milníky): odkazy na PREHLED **Dvě trajektorie** + sekci „co dodělat“ a na `GO-LIVE-CS` §**11**. `GO-LIVE-CS.md` nově §**11** Po pilotovi — směr ostré verze (odkazy na PREHLED, README M4/M3+). |
| **2026-04-29 (PREHLED — pilot vs. ostrá verze)** | Tabulka **Dvě trajektorie**: placený pilot (GO-LIVE checklist) vs. **úplně ostrá** verze (legacy parita, moduly z licence jako produkt, emulátory, a11y, monitoring). Vysvětlení odlišení od vážených % (~82 % → pilot). |
| **2026-04-29 (GO-LIVE runbook + canvas metriky)** | `GO-LIVE-CS.md`: přepsáno do češtiny (diakritika), sekvence před deployem `ci` → `preflight:doctor` → `deploy`, odkazy na `preflight:release` / `release:run`, opravené cesty k `utmCampaignWelcome.ts`. Canvas `stavion-completion-metrics`: řádek Veřejný web **87 %** (s synchronem s tabulkou v tomto dokumentu). PREHLED: upřesnění, kde leží soubor canvasu (Cursor projekt, ne git). |
| **2026-04-29 (public — Meta UTM pruh)** | Horní uvítání při podporovaném `utm_campaign`; „Zavřít“ → sessionStorage. Mapování v **`utmCampaignWelcome.ts`** (+ Vitest), rozhraní `main.tsx` + `styles.css`. `GO-LIVE-CS.md`, README, `marketing/facebook/*.txt`, `dil-10` checklist. |
| **2026-04-29 (smoke — UTM volitelně)** | `go-live-smoke.ps1` **`-UtmCampaignSmoke`**; npm **`smoke:go-live:utm`**. GET landing + vstupní `/assets/*.js`, kontrola `cz_firmy_2026`. `GO-LIVE-CS.md`, README. |
| **2026-04-28 (smoke npm alias)** | Do root `package.json` přidán `smoke:go-live` jako npm alias na `docs/go-live-smoke.ps1`. Cíl: po deployi stačí jeden krátký příkaz bez ručního psaní PowerShell cesty. |
| **2026-04-28 (shared — Vitest + GO-LIVE ci)** | `shared/test/publicProfileHelpers.test.ts` (`sanitizePublicProfileToken`, deduplikace, limit 20 položek); workspace `shared`: `vitest run`. `docs/GO-LIVE-CS.md` §3: doporučený **`npm run ci`**. Kořenový **`lint`** rozšířen o `shared/test`. |
| **2026-04-28 (go-live smoke: auto project + region)** | `docs/go-live-smoke.ps1` už nevyžaduje povinně `-ProjectId`; když chybí, vezme default z `.firebaserc`. Přidán parametr `-Region` (default `europe-west1`) pro skládání health URL bez ruční editace; aktualizován `docs/GO-LIVE-CS.md`. |
| **2026-04-28 (Cursor canvas — graf dokončení)** | Nový canvas `stavion-completion-metrics.canvas.tsx`: přepínání (hotovo / zbývá / 100% stack / koláč váhy×%), `useCanvasState` pro výběr; data s `docs/PREHLED-CS.md`. |
| **2026-04-28 (app — onboarding méně technický default)** | `OnboardingPage`: úvodní hint, popis identifikátoru org; Stripe priceId + session + ruční tlačítka v **`<details>`** (bez `VITE_DEFAULT_STRIPE_PRICE_ID` blok otevřený). |
| **2026-04-28 (PREHLED — metrika dokončení)** | Nová sekce pod úvodem: co znamená **100 %** (ostrý placený pilot), tabulka 6 oblastí s váhami a %, vážený odhad **≈ 82 %**; poznámka k samostatné metrice „ostrý provoz“ podle GO-LIVE checklistu. |
| **2026-04-28 (public — vitest + URL helpery)** | Workspace `public`: přidán `vitest`, skript `test` spouští `vitest run`. Nový modul `src/urlHelpers.ts` (trim, trailing slash, výchozí `*.cloudfunctions.net`) + `src/urlHelpers.test.ts` (9 testů). `main.tsx` bere `appBase` / `functionsBase` přes helpery — CI teď pokrývá i tyto čisté funkce. |
| **2026-04-28 (go-live smoke: web availability checks)** | `docs/go-live-smoke.ps1` rozšířen: kromě `healthz` kontroluje i dostupnost `PublicUrl` (`stavion.cz`) a `AppUrl` (`app.stavion.cz`) přes HTTP status. Přidány volitelné parametry `-PublicUrl`, `-AppUrl`, `-TimeoutSec`; aktualizován `docs/GO-LIVE-CS.md`. |
| **2026-04-28 (tooling — npm run ci)** | V kořeni `package.json` přidaný skript `ci`: `lint && test && build` — stejné pořadí jako job `verify` v `.github/workflows/ci.yml`. README: odkaz na lokální příkaz v sekci testů a v release checklistu (krok 8). |
| **2026-04-28 (public web — čeština chyb)** | `public/src/main.tsx`: „odeslána“, „Nepodařilo se načíst seznam firem“, „Nepodařilo se načíst detail firmy“ místo ASCII/nejednoznačných formulací. |
| **2026-04-28 (release go alias)** | Přidána npm zkratka `release:go` jako alias na `release:run:prompt:compact` — jeden příkaz pro zadání `STRIPE_API_KEY` (skrytě) a následný compact release flow. |
| **2026-04-28 (runtime uplift: Node 22)** | Functions runtime posunuta z Node `20` na `22` (`functions/package.json`) a CI workflow přepnut na Node `22` (`.github/workflows/ci.yml`). Cíl: odstranit varování o blížící se deprecaci Node 20 při deployi Functions. |
| **2026-04-28 (app — čeština AuthGate + Settings)** | `AuthGate`: „Načítám…“, Přihlášení, souhlas se správou dat, Přihlásit přes Google. `SettingsPage`: placeholdery (např., lokality, obory, certifikace, reference), výchozí důvod billing override, zprávy po změně stavu, label Důvod. |
| **2026-04-28 (app — čeština Onboarding + doplnění Zakázky)** | `OnboardingPage`: Název firmy, Kontaktní osoba, IČO/DIČ, O firmě, Ověřit/Dokončit, status po ručním dokončení. `ProjectsPage`: oprava zbývajících „Vytvořit“ / „Zrušit vybraný lead“. |
| **2026-04-28 (app — čeština Zakázky / Faktury / Nastavení)** | `ProjectsPage`: Zákázky, formulář nové zakázky, stavy (Aktivní / Dokončena / Zrušena), prázdné seznamy, lead→zakázka. `InvoicesPage`: Částka, Vytvořit fakturu, úspěch a prázdný seznam. `SettingsPage`: oba nadpisy **Nastavení**. |
| **2026-04-28 (functions — audit pro createLead)** | Po vytvoření interního leadu `writeAuditLog(..., "lead_created", { leadId })`. Dříve chybělo oproti `project_created` / `invoice_created`. `api-contracts.md`: side effect u `createLead`. |
| **2026-04-28 (app + kontrakt — Team RBAC vs. backend)** | `TeamPage`: formulář změny role jen pro `memberships.role === owner`; správce inset s vysvětlením. Role v selectech česky (Pracovník / Správce / Vlastník). Společná `success` zpráva před `CallableErrorAlert`. `api-contracts.md`: auth řádky u faktur/pozvánek/rolí, Firestore read model. |
| **2026-04-28 (app — čeština Tým + boční menu)** | `TeamPage`: diakritika v nadpisech a tlačítkách, zpráva „aktualizována“, chyby přes `setError(err)` pro `CallableErrorAlert`. `Shell`: Zákázky, Deník, Tým, Nastavení; `aria-label` Hlavní navigace. |
| **2026-04-28 (app — Tým: vlastní členství pro worker)** | `hooks.ts`: **`useMembershipDoc(orgId, uid)`**. `TeamPage`: prop `userUid`; ne-admin dostane sekci „Vaše členství“ z jednoho dokumentu. `Shell`/`Dashboard`: odkaz „Tým“ zpět pro všechny s modulem team (bez `isOrgAdmin`). Čistší `OrgRoutes` u `InvoicesPage`. |
| **2026-04-28 (app — useOrgAdminAccess + Tým pro owner/admin)** | Hook **`useOrgInvoiceManagerAccess`** nahrazen **`useOrgAdminAccess`** (`isOrgAdmin`). `TeamPage` + menu/dashboard pro Tým jen owner/admin — soulad s `invites` a listem členů; worker informační karta místo prázdna. `README`: invoices + invites. |
| **2026-04-28 (release one-command prompt flow)** | Přidán `docs/release-with-prompt.ps1` + npm zkratky `release:run:prompt` a `release:run:prompt:compact`. Flow: skrytě vyžádá `STRIPE_API_KEY`, nastaví secret a hned spustí release runner. Cíl: minimum ručních kroků při go-live. |
| **2026-04-28 (app — hooks: useOrgInvoiceManagerAccess)** | `hooks.ts`: nový wrapper `useOrgInvoiceManagerAccess(orgId)` nad `useOrgMembershipRole`, exportuje `canManageOrgInvoices`. Refaktor `DashboardPage`, `InvoicesPage`, `Shell` — méně duplicit, budoucí změna pravidel na jednom místě. |
| **2026-04-28 (app — Faktury: role worker vs. vlastník/správce)** | `InvoicesPage`: po načtení `useOrgMembershipRole` buď plné UI pro owner/admin, nebo informační view pro worker. `Shell`: Faktury v menu aktivní jen při licenci `invoicing` a roli owner/admin. `README`: stručný popis čtení `invoices` z rules. |
| **2026-04-28 (stripe secret prompt helper)** | Přidán `docs/secrets-set-stripe-api-key-prompt.ps1` + npm zkratka `secrets:set:stripe-api-key:prompt`. Umožní jednorázově nastavit `STRIPE_API_KEY` přes skrytý interaktivní input bez práce s `$env` proměnnou. |
| **2026-04-28 (app — dashboard: role vs. faktury)** | `hooks.ts`: nový `useOrgMembershipRole(orgId)`. `DashboardPage`: počet faktur a odkazy „Faktury“ jen pokud role `owner`/`admin` (soulad s `firestore.rules` na `invoices`). Pracovníci: inset karta s vysvětlením; vlastník bez `invoicing` v licenci: počet + hint. `useCollection(invoices)` jen když má smysl (méně čtení u workerů). |
| **2026-04-28 (app — dashboard: proklik statistik)** | `DashboardPage`: dlaždice počtů zakázek, faktur a lead pipeline jsou odkazy (`dashboard-stat-link`) na `/projects`, `/invoices`, `/leads`; větší číslo (`dashboard-stat-number`), hover/focus styl; drobná úprava českých textů na stránce. |
| **2026-04-28 (app — Faktury: odkazy na zakázku / dokumenty / deník)** | `InvoicesPage`: krátký úvodní hint; při vybrané zakázce ve formuláři odkazy (`btn-secondary-link`) na zakázku, dokumenty a deník se stejným `project`; u každého řádku seznamu faktur stejné tři odkazy podle `projectId`. |
| **2026-04-28 (app — dashboard: rychlé odkazy)** | `DashboardPage`: sekce „Rychlé odkazy“ s `btn-secondary-link` — vždy Leady + Zakázky + Nastavení; Dokumenty, Stavební deník, Faktury, Tým jen když `entitlements` (po načtení). |
| **2026-04-28 (tooling — Storage CORS skript)** | Přidán `docs/apply-storage-cors.ps1`: aplikuje `docs/cors-storage-example.json` na GCS bucket (`gsutil cors set`), výchozí bucket `<defaultProject>.appspot.com` z `.firebaserc`, parametr `-Bucket`, `-VerifyOnly`, `-DryRun`. NPM: `storage:cors:apply`, `storage:cors:verify`, `storage:cors:dry-run`. Aktualizovány `README.md` a `GO-LIVE-CS.md`. |
| **2026-04-28 (app — Leady: filtr a hledání)** | `LeadsPage`: u seznamu interních leadů pole „Hledat v textu“ (název, zákazník, kontakt, poznámka, zdroj; částečná shoda, bez rozlišení velikosti) a výběr „Napojení na zakázku“ (všechny / jen bez zakázky / jen se zakázkou). Počítadlo „Zobrazeno X z Y“ a hláška při prázdném výsledku filtru. Bez změny backendu. |
| **2026-04-28 (app — deník: tisk přes prohlížeč)** | `DiaryPage`: tlačítko volá `window.print()`; `@media print` v `styles.css` (sidebar, `.topbar`, `.no-print`; tisková hlavička `.print-only` se zakázkou, `orgId`, časem). Vzor bez nových NPM balíčků („Uložit jako PDF“ v dialogu tiskárny). |
| **2026-04-28 (app — odkazy na deník)** | Zakázky: Lead / Dokumenty / Deník / Faktury jako `<Link className="btn-secondary-link">`. Leady u přiřazené zakázky: „Stavební deník“ vedle „Otevřít zakázku“ (`resolvedProjectId`). Dokumenty: doplněn chybějící `projectLabel`, odkazy na deník u výběru nahrání/filtru a u řádku dokumentu („Deník“). Globální styl `a.btn-secondary-link` v `styles.css`. |
| **2026-04-28 (app — deník: URL + autor)** | Stránka `DiaryPage`: výběr zakázky synchronizuje `?project=` v URL (stejný vzor jako dokumenty), hint na hlubší odkazy; v historii zobrazení `createdBy` (zkrácený UID + „vy“ u vlastního záznamu), datum události lokalizovaně, vizuální zvýraznění vlastních zápisů; předání `user` z `OrgRoutes`. |
| **2026-04-28 (app — strukturované chyby callable)** | `CallableUserError` (lidský text + volitelný Firebase kód), `api.call` ji hází místo slepeného řetězce. Stránky s chybami z API ukládají `unknown` a zobrazují `CallableErrorAlert`; technický kód jen v DEV nebo při `VITE_SHOW_ERROR_DETAILS`. Onboarding retry na „platba ještě ne“ používá `getCallableErrorParts` včetně `failed-precondition` a českého mapování. Drobné CSS pro `.call-error-alert`. |
| **2026-04-28 (release runner fail-fast secrets)** | `docs/release.ps1` nově spouští `preflight:secrets` před `preflight:all`, takže při chybějícím `STRIPE_API_KEY` release skončí během pár sekund bez čekání na lint/test/build. |
| **2026-04-28 (app — OrgRoutes + FirebaseSetupPage)** | Interní SPA: `main.tsx` jen bootstrap; veškeré `<Route>` po přihlášení jsou v `app/src/routes/OrgRoutes.tsx`, `OrgWorkspace` jen skládá Shell + entitlements + routy. Samostatná komponenta `FirebaseSetupPage.tsx` pro chybějící env. Pravidlo v `.cursor/rules/stavion-app-module-boundaries.mdc` rozšířeno o `routes/` a `OrgWorkspace`. |
| **2026-04-28 (functions — registry místo monolitu)** | `functions/src/index.ts` ztenčen na přehledný export (~řádově sto řádků): biz logika přes moduly CRM/tým/admin/org profil/Stripe/dokumenty/veřejné leady/HTTP pomocné. Názvy exportovaných funkcí beze změny pro Firebase klienty. Aktualizováno `AGENTS.md` a hotspot rule: paralelní vývoj směrovat do doménových souborů. |
| **2026-04-28 (app — firma z členství, navigace, chyby)** | Interní app: výběr firmy přes `<select>` z Firestore collection group `memberships` (snapshot), synchronizace uloženého org ID, onboarding bez ručního session ID ze Stripe návratu. Navigace: Onboarding jen bez firmy, Pozvánka mimo hlavní menu, Admin leady jen s claimem + route gate. Kontextové odkazy na `/pozvanka`. Mapování callable hlášek přes `callableErrors.ts` (viz novější záznam o strukturovaném zobrazení). |
| **2026-04-28 (preflight secrets: stripe helper hint)** | `preflight-secrets.ps1` nově při jediném chybějícím `STRIPE_API_KEY` vypisuje přesný bezpečný postup přes helper (`$env:STRIPE_API_KEY`, `npm run secrets:set:stripe-api-key`, `npm run preflight:secrets`) místo obecného hintu. Cíl: rychlejší odstranění posledního blockeru před deployem. |
| **2026-04-27 (preflight doctor skip secrets)** | `preflight-doctor` umí `-SkipSecrets` a env `STAVION_SKIP_SECRETS_PREFLIGHT=1`; npm zkratky `preflight:doctor:skip-secrets` a `preflight:doctor:compact:skip-secrets`. Umožní kontrolu env+firebase bez Firebase Secret Manager volání (CI/offline); při GO vypíše `Reason code: READY_LOCAL` a upozornění doplnit `npm run preflight:secrets` před deployem. |
| **2026-04-27 (preflight doctor + secrets)** | `preflight-doctor` nově spouští i `preflight:secrets`, takže `release:status` nehlásí falešné GO, když v projektu chybí např. `STRIPE_API_KEY`. Compact výstup má `Reason code: SECRETS_MISSING`, `Owner: secrets`, checklist `secrets=HOTOVO/CHYBI` a seznam chybějících cloud secretů. `Copy/paste next` u pouze chybějícího `STRIPE_API_KEY` nabízí `npm run secrets:set:stripe-api-key`. |
| **2026-04-27 (Stripe API key secret z env)** | Přidán `docs/secrets-set-stripe-api-key-from-env.ps1` a npm `secrets:set:stripe-api-key` — nastaví `STRIPE_API_KEY` v Secret Manageru z `$env:STRIPE_API_KEY` přes `firebase functions:secrets:set --data-file -` (bez ukládání klíče do repa). README doplněno o tento postup. |
| **2026-04-27 (centralized entitlement engine)** | Entitlement logika byla zpřesněna do centrální vrstvy. Backend nyní odděluje `licenseModules` (co licence obsahuje) od efektivní dostupnosti modulů podle billingu (`billingAllowsWorkspace`, `billingAllowsPublicListing`). `Founder` a `Pre-order` se stále mapují na stejné moduly jako `Full`, ale nově je to přiznané a testované v helperu místo roztroušeného odvozování. V appce (`Settings`) je vidět i zdroj licence, billing availability a přehled modulů v licenci. |
| **2026-04-27 (firestore rules membership exists fix)** | Opraveno `hasOrgRole`: místo nevalidního `get(...).exists()` se používá `exists(path)` + `get(path)` přes `membershipPath(orgId)` pro korektní kompilaci a bezpečné ověření membership dokumentu. |
| **2026-04-27 (public company portfolio + gallery)** | Veřejný firemní profil rozšířen o portfolio realizací a jednoduchou galerii přes URL fotek. Firma může v `Settings` vyplnit realizace formou řádků `název | lokalita | stručný popis` a přidat gallery URL. Veřejný detail firmy tyto ukázky zobrazuje jako portfolio karty a galerii realizací, takže profil začíná působit jako skutečná veřejná prezentace práce firmy, ne jen textová vizitka. |
| **2026-04-27 (public company proof layer)** | Veřejný detail firmy posílen o první důkazní vrstvu: certifikace, partner badge a krátký reference note. Tyto údaje lze vyplnit v `Settings` jako součást veřejného profilu a promítají se do sdíleného detailu firmy na webu (`?firma=<slug>`). Profil tak už není jen kontakt a headline, ale začíná fungovat jako reálná veřejná firemní vizitka. |
| **2026-04-27 (release preflight: secrets + functions import fix)** | Opraveny importy ve Functions z `@stavion/shared` (místo cesty do `src/`), aby `firebase deploy` prošel analýzou. Přidán `docs/preflight-secrets.ps1` + `npm run preflight:secrets` a `npm run preflight:release` (zkratka za `preflight:all` + `preflight:secrets`). `docs/release.ps1` nyní před deployem spouští nejdřív `preflight:all` a pak `preflight:secrets`, aby nešlo „spadnout“ až na `firebase deploy` kvůli chybějícím `defineSecret` hodnotám. Doplněna i drobná ESLint oprava v `LeadsPage.tsx` (blokovalo `preflight:all`). |
| **2026-04-27 (public company profile + first catalog slice)** | Přidána první reálná vrstva veřejné firemní viditelnosti. `shared/` nově obsahuje schémata pro veřejný profil firmy a odvozené licence/entitlements. Backend přidal `updatePublicCompanyProfile`, `getOrgEntitlements`, veřejné HTTP endpointy `listPublicCompanies` a `getPublicCompanyDetail`. V appce (`Settings`) lze nově spravovat veřejný profil firmy, stav publikace a readiness pro katalog. Veřejný web zobrazuje první sekci firem z ekosystému a detail vybrané firmy. Současně byly opraveny root workspace skripty, aby se `shared` buildil před `functions`; `lint`, `test`, `build` jsou opět zelené. |
| **2026-04-27 (firebase sdkconfig parser + storage bucket guard update)** | Opraven `env:pull:firebase:web` parser na skutečný tvar odpovědi (`result.sdkConfig`) a doplněno bezpečné chování při prázdném source poli. Současně `preflight-env` nově akceptuje oba validní tvary bucketu: `<project-id>.appspot.com` i `<project-id>.firebasestorage.app`. |
| **2026-04-27 (firebase web config pull helper)** | Přidán skript `docs/env-pull-firebase-web-config.ps1` + npm příkaz `env:pull:firebase:web`. Umí přes Firebase CLI načíst WEB sdk config a doplnit do `app/.env.production` chybějící `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID` (bez přepisu existujících hodnot). |
| **2026-04-27 (production env autofill helper)** | Přidán skript `docs/env-autofill-production.ps1` + npm příkaz `env:autofill:production`. Automaticky doplní odvoditelné hodnoty do `app/.env.production` a `public/.env.production` z `.firebaserc` (projectId, authDomain, storageBucket, functions URL), ale pouze pokud jsou prázdné (bez přepisu existujících). |
| **2026-04-27 (compact owner line)** | `preflight-doctor -Compact` nově obsahuje řádek `Owner` (`env` / `firebase` / `both` / `none`) pro okamžité určení, kde je problém. |
| **2026-04-27 (compact reason details)** | `preflight-doctor -Compact` doplněn o `Reason details` (stručný lidský důvod), např. `chybí 6 env klíčů` nebo `chybí firebase hosting targety app/public`. Cíl: rychlé pochopení bez čtení celého reportu. |
| **2026-04-27 (compact reason code)** | `preflight-doctor -Compact` nově vypisuje `Reason code` pro rychlou diagnostiku bez čtení detailů (`READY`, `ENV_FILE_MISSING`, `ENV_MISSING_KEYS`, `ENV_VALIDATION_FAILED`, `FIREBASE_TARGETS_MISSING`, `FIREBASE_PROJECT_NOT_SET`, `FIREBASE_VALIDATION_FAILED`). |
| **2026-04-27 (blocker-aware copy-paste command)** | `Copy/paste next` v compact doctor reportu je nově vybírán podle typu selhání: jen env -> `npm run preflight:env`, jen firebase -> `npm run preflight:firebase`, oba -> `npm run preflight:doctor`. Cíl: nejkratší cesta k opravě. |
| **2026-04-27 (multi-front delivery burst)** | Současně posíleny více fronty s vysokým dopadem a nízkým rizikem. Veřejný web: formulář `submitPublicLead` má lepší UX pro `403/413/415` a duplicitní submit. CRM: při vzniku zakázky se nyní skutečně předává `leadId`; faktury vybírají existující projekt místo ručního `projectId`. Dokumenty: nahrání i filtrování nově používají výběr projektu ze seznamu. Onboarding/Billing: onboarding rozlišuje návrat z placení (`paid=1` / `cancelled=1`) a backend blokuje mutace u org se stavem `billingState = suspended/cancelled`. Přidány testy `orgAccessUtils.test.ts`; `lint`, `test`, `build` zůstaly zelené. |
| **2026-04-27 (hotspot split started)** | Začalo skutečné rozdělování hotspotů. V appce byly z `app/src/main.tsx` vytaženy samostatné stránky `AdminPublicLeadsPage.tsx` a `AcceptInvitePage.tsx`. Ve Functions vznikl modul `publicLeadUtils.ts` pro parsing originů/blocklistu, pravidla přechodů stavů a risk scoring veřejných leadů; přidány cílené testy `functions/test/publicLeadUtils.test.ts`. `lint`, `test`, `build` zůstaly zelené. |
| **2026-04-27 (agent governance + ecosystem guard)** | Zavedena trvalá pravidla pro paralelní práci agentů: `AGENTS.md` + `.cursor/rules/`. Nově je výslovně určeno vlastnictví modulů (veřejný web, admin leady, CRM, dokumenty/deník, onboarding/billing/tým, release) a centrální kontrola nad `shared/`, pravidly, indexy a release vrstvou. Přidána i hotspot policy pro `app/src/main.tsx`, `functions/src/index.ts`, `shared/src/index.ts`, aby se paralelní práce nerozbíjela. |
| **2026-04-27 (compact checklist line)** | `preflight-doctor -Compact` doplněn o mini checklist `env` a `firebase` ve stavu `HOTOVO/CHYBI`. Cíl: okamžitě vidět, která část gate je splněná bez čtení detailních řádků. |
| **2026-04-27 (after-fix GO handoff)** | V compact GO větvi `preflight-doctor` nyní `After fix run` směřuje rovnou na `npm run release:run:compact`, takže finální handoff k nasazení je jednoznačný i při READY stavu. |
| **2026-04-27 (after-fix command hint)** | Compact doctor report doplněn o řádek `After fix run: npm run release:status`, takže po provedení opravy je jasný okamžitý ověřovací krok bez hledání dalšího příkazu. |
| **2026-04-27 (shell-safe copy-paste next)** | V compact doctor výstupu je `Copy/paste next` nově vždy spustitelný shell příkaz (`npm`/`powershell`), i když první doporučení v seznamu je textová instrukce. Cíl: okamžité použití bez ruční úpravy řádku. |
| **2026-04-27 (compact output dedup cleanup)** | V compact reportu odstraněna duplicita mezi `Copy/paste next` a `Do this now`; zůstává jen jednoznačný řádek `Copy/paste next` + číslovaný seznam kroků. |
| **2026-04-27 (copy-paste-next line)** | `preflight-doctor -Compact` nově vypisuje explicitní řádek `Copy/paste next: ...` (jak při NO-GO, tak při GO), aby další krok šel spustit bez přepisování příkazu. |
| **2026-04-27 (status full alias + do-this-now priority)** | Přidána npm zkratka `release:status:full` pro plný diagnostický výstup bez deploye. V compact reportu je `Do this now` nově vypsáno ještě před seznamem kroků pro lepší prioritizaci akce. |
| **2026-04-27 (do-this-now compact hint)** | `preflight-doctor -Compact` nově zobrazuje jednoznačný prioritní řádek `Do this now: ...` (první krok z `Next commands`) pro okamžitou akci bez rozhodování. |
| **2026-04-27 (compact go/no-go decision line)** | `preflight-doctor -Compact` doplněn o explicitní řádek `Go/No-Go` a při READY i doporučení `Next command: npm run release:run:compact`. Cíl: okamžité rozhodnutí bez interpretace. |
| **2026-04-27 (compact missing-key list)** | `preflight-doctor -Compact` nově vypisuje nejen počet, ale i konkrétní seznam chybějících env klíčů (`Missing env key list: ...`). Cíl: oprava bez dalšího dohledávání. |
| **2026-04-27 (compact ETA line)** | `preflight-doctor -Compact` doplněn o stručný řádek `ETA to READY: vyplnit N env klicu`, aby byl okamžitě jasný nejbližší krok k dosažení READY stavu. |
| **2026-04-27 (compact ready progress meter)** | `preflight-doctor -Compact` doplněn o metriky průběhu `Ready progress: X/Y checks passed (Z%)`. Cíl: rychlý numerický přehled, jak daleko je prostředí od „READY“. |
| **2026-04-27 (compact failed-guards line)** | `preflight-doctor -Compact` nově zobrazuje i řádek `Failed guards: ...` (např. `preflight:env`) pro okamžitou orientaci, který guard selhal. |
| **2026-04-27 (compact summary missing-key counter)** | `preflight-doctor -Compact` nově vypisuje i agregovaný počet chybějících env klíčů (`Missing env keys: N`) před NOT READY summary. Cíl: rychlejší orientace v rozsahu problému. |
| **2026-04-27 (compact doctor top-3 commands)** | V compact režimu `preflight-doctor` nyní zobrazuje jen top 3 `Next commands` místo plného seznamu. Cíl: ještě rychlejší operativní čitelnost při častém použití v CLI. |
| **2026-04-27 (context-aware next commands)** | `preflight-doctor` nyní sestavuje `Next commands` podle typu selhání (`preflight:env` vs `preflight:firebase`): přidává cílené kroky (`preflight:env`, `preflight:firebase`, kontrola `.firebaserc`/`firebase.json`) místo pouze obecného pořadí. |
| **2026-04-27 (placeholder detection in env guard)** | `preflight-env` nyní považuje za neplatné i placeholder hodnoty (např. `<project-id>`, `your-*`, `example`, `changeme`, `todo`), nejen prázdné stringy. Cíl: zabránit falešně „vyplněnému“ env souboru před release. |
| **2026-04-27 (multi-missing env reporting)** | `preflight-env` nově vrací seznam všech chybějících klíčů najednou (`Missing values in ...: key1, key2, ...`) místo postupného failu po jednom klíči. `preflight-doctor` tomu odpovídá a reportuje detail jedním řádkem. |
| **2026-04-27 (clean failure output)** | `preflight-env`, `preflight-firebase` a `release` skripty upraveny na čistší fail výstup bez dlouhých PowerShell stacktrace (čitelná chyba + fix hint + korektní exit code). Cíl: lepší operativní použitelnost v CLI. |
| **2026-04-27 (release doctor npm shortcut)** | Přidána npm zkratka `release:doctor` pro non-compact diagnostický běh (`release.ps1 -DoctorOnly`). Tím je komplet sjednocené ovládání release flow přes npm příkazy bez ručního PowerShell syntaxe. |
| **2026-04-27 (release dry-run npm shortcuts)** | Přidány npm příkazy `release:dry-run` a `release:dry-run:compact` (preflight + status banner bez deploye). Cíl: bezpečný provozní test release flow jedním příkazem bez rizika nasazení. |
| **2026-04-27 (npm shortcuts for compact release)** | Přidány npm zkratky `release:run:compact` a `release:doctor:compact` pro spuštění compact release diagnostiky bez ručního psaní PowerShell parametrů. Dopsáno do runbooku i README. |
| **2026-04-27 (release compact doctor mode)** | `docs/release.ps1` rozšířen o přepínač `-Compact`: v režimu `-DoctorOnly` i při fallbacku po selhání `preflight:all` používá compact doctor report (`preflight:doctor:compact`). Výstup je kratší pro rychlé provozní použití. |
| **2026-04-27 (doctor compact mode)** | `preflight-doctor` má nový přepínač `-Compact` a npm script `preflight:doctor:compact`. V compact režimu vypíše jen krátké `READY/NOT READY` summary + `Next commands` bez detailního listingu jednotlivých checků. |
| **2026-04-27 (doctor next-steps priority order)** | `preflight-doctor` nyní řadí `Next commands` podle priority opravy a vypisuje je číslovaně (1..N), aby první krok byl vždy nejpraktičtější (např. init env souborů nebo doplnění hodnot). |
| **2026-04-27 (doctor next-commands guidance)** | `preflight-doctor` nyní při chybě vypíše sekci `Next commands` s konkrétní další akcí (např. `env:init:production`, znovu doctor, preflight-all, release-run). Cíl: rychlejší operativní postup bez přepínání do dokumentace. |
| **2026-04-27 (doctor error detail upgrade)** | `docs/preflight-doctor.ps1` nyní při `FAIL` vypisuje konkrétní důvod (např. chybějící env klíč nebo soubor), ne pouze obecné `exit code`. Cíl: ještě rychlejší oprava bez čtení dlouhého stacktrace. |
| **2026-04-27 (release status banner)** | `docs/release.ps1` doplněn o jednoznačný závěrečný banner `RELEASE STATUS: READY/NOT READY` pro všechny větve běhu (doctor-only, skip deploy, fail preflight, fail deploy, success). Cíl: okamžité rozhodnutí bez čtení celého logu. |
| **2026-04-27 (release doctor-only mode)** | `docs/release.ps1` rozšířen o přepínač `-DoctorOnly`, který spustí pouze `preflight:doctor` a skončí bez preflight-all/deploy flow. Vhodné pro rychlou kontrolu stavu před vyplňováním env nebo před ostrým release. |
| **2026-04-27 (release -> doctor fallback)** | `docs/release.ps1` doplněn o fallback: při selhání `preflight:all` automaticky spustí `preflight:doctor` a až poté ukončí release chybou. Cíl: rychlejší diagnostika bez ručního dohledávání dalšího příkazu. |
| **2026-04-27 (doctor exit-code fix)** | Opraven `docs/preflight-doctor.ps1`: report teď správně čte návratové kódy podskriptů (`preflight:env`, `preflight:firebase`) a při chybě vrací `FAIL` + exit code 1 místo falešného `all checks passed`. |
| **2026-04-27 (preflight doctor report)** | Přidán `docs/preflight-doctor.ps1` + npm script `preflight:doctor`. Jedním příkazem vrací souhrn `OK/FAIL` pro `preflight:env` a `preflight:firebase`, aby byl stav před deployem čitelný na první pohled. |
| **2026-04-27 (preflight fix hints UX)** | `docs/preflight-env.ps1` rozšířen o mapované “Fix hint” výstupy pro nejčastější chyby (chybějící klíč, špatná URL, trailing slash, cloudfunctions host, Firebase formát, project mismatch). Cíl: rychlejší oprava bez čtení zdrojáku skriptu. |
| **2026-04-27 (project id consistency guard)** | `docs/preflight-env.ps1` nově porovnává `VITE_FIREBASE_PROJECT_ID` s `.firebaserc` default projektem. Cíl: zabránit nasazení, kdy CLI deployuje do jednoho projektu a frontend je nakonfigurován na jiný. |
| **2026-04-27 (firebase key/id format guard)** | `docs/preflight-env.ps1` rozšířen o kontrolu patternu pro `VITE_FIREBASE_API_KEY` (`AIza...`) a `VITE_FIREBASE_APP_ID` (`<number>:<region>:web:<hex>`). Cíl: odhalit zjevně špatné/překopírované hodnoty už v preflightu. |
| **2026-04-27 (firebase env consistency guard)** | `docs/preflight-env.ps1` doplněn o kontrolu vazby Firebase web config: `VITE_FIREBASE_AUTH_DOMAIN` musí odpovídat `<projectId>.firebaseapp.com` a `VITE_FIREBASE_STORAGE_BUCKET` musí odpovídat `<projectId>.appspot.com`. Cíl: zachytit překlepy v produkčním env ještě před build/deploy. |
| **2026-04-27 (env URL policy tightening)** | `docs/preflight-env.ps1` doplněn o pravidla: `VITE_APP_BASE_URL` i `VITE_FUNCTIONS_BASE_URL` nesmí končit `/`; `VITE_FUNCTIONS_BASE_URL` musí mířit na host `*.cloudfunctions.net`. Cíl: eliminovat časté chyby URL konfigurace ještě před release. |
| **2026-04-27 (env url validation hardening)** | `docs/preflight-env.ps1` rozšířen o explicitní kontrolu URL formátu (`https://`) pro `VITE_APP_BASE_URL` i `VITE_FUNCTIONS_BASE_URL`. Cíl: zachytit chybné env hodnoty před build/deploy krokem. |
| **2026-04-27 (env init helper)** | Přidán `docs/init-production-env.ps1` + npm script `env:init:production`. Skript bezpečně vytvoří `app/.env.production` a `public/.env.production` ze šablon jen pokud ještě neexistují; zrychlí start release procesu a sníží manuální chyby. |
| **2026-04-27 (release runner)** | Přidán `docs/release.ps1` + npm script `release:run`. Skript spouští `preflight:all` a při úspěchu pokračuje na `deploy`; pro bezpečný test je dostupný přepínač `-SkipDeploy`. |
| **2026-04-27 (one-command release check)** | Přidán npm script `preflight:all`, který spouští kompletní gate před deployem (`preflight:env`, `preflight:firebase`, `lint`, `test`, `build`). Runbook i README nyní mají jednotný příkaz pro rychlé rozhodnutí “můžu deployovat / nemůžu deployovat”. |
| **2026-04-27 (firebase preflight guard)** | Přidán `docs/preflight-firebase.ps1` + npm script `preflight:firebase`. Kontroluje konzistenci `.firebaserc` a `firebase.json` (default project + hosting targety `app/public`) pro rychlé odhalení infra misconfig před release. |
| **2026-04-27 (env preflight guard)** | Přidán `docs/preflight-env.ps1` + npm script `preflight:env`. Skript ověří existenci a ne-prázdné hodnoty v `app/.env.production` a `public/.env.production` (včetně validace `VITE_FUNCTIONS_BASE_URL`), aby se předešlo chybnému release s prázdnými env. |
| **2026-04-27 (production env templates)** | Přidány `app/.env.production.example` a `public/.env.production.example` + doplněn `VITE_FUNCTIONS_BASE_URL` do `public/.env.example`. V README přidán explicitní krok kopie/vyplnění `.env.production` před build/deploy. |
| **2026-04-27 (smoke helper robustness)** | `docs/go-live-smoke.ps1` rozšířen o volitelný `-HealthUrl` a lepší chybové hlášení při 404/nesprávném hostu. Důvod: v různých projektech může být jiný region nebo URL endpointu. |
| **2026-04-27 (powershell smoke helper)** | Přidán `docs/go-live-smoke.ps1` (parametr `ProjectId`) pro rychlý post-deploy health check. `docs/GO-LIVE-CS.md` doplněn o PowerShell copy-paste sekvenci a příkaz na spuštění helperu. |
| **2026-04-27 (go-live runbook)** | Přidán `docs/GO-LIVE-CS.md` s konkrétním postupem „spustit dnes“: secrets, CORS, deploy, smoke test, rollback a jasná definice hotového launch. README na něj přímo odkazuje hned nahoře. |
| **2026-04-27 (app bundle split)** | V `app/vite.config.ts` přidán `manualChunks` pro oddělení `@firebase/firebase`, `react/react-dom` a `react-router` do samostatných vendor chunků. Build už negeneruje jeden 500+ kB app chunk; hlavní `index` chunk je výrazně menší a vendor části se cacheují nezávisle. |
| **2026-04-27 (storage cors rollout step)** | Do deploy checklistu v `README.md` doplněn explicitní příkaz pro aplikaci CORS na Storage bucket (`gsutil cors set docs/cors-storage-example.json gs://...`) a ověření přes `gsutil cors get`. Cíl: aby upload přes signed URL fungoval konzistentně i v produkci bez ručního dohledávání postupu. |
| **2026-04-27 (idempotency ttl unification)** | `submitPublicLead` nyní ukládá do `_idempotency` i pole `ttlAt` (48h), nejen `lastSeenAtMs`. Cleanup tak může konzistentně mazat staré záznamy stejným mechanizmem i pro různé typy idempotency klíčů. |
| **2026-04-27 (firestore explicit deny blocks)** | Do `firestore.rules` přidány explicitní deny bloky pro `public_leads`, `admin_audit_logs`, `_rate_limits` a `_idempotency`. I když je v souboru globální default-deny, explicitní zápis snižuje riziko budoucího omylu při rozšiřování pravidel. |
| **2026-04-27 (cleanup fix)** | `cleanupOperationalCollections` doplněn o mazání `_idempotency` záznamů podle `ttlAt` (nejen `lastSeenAtMs`). Důvod: nové admin idempotency klíče používají `ttlAt`; bez toho by postupně bobtnala kolekce. |
| **2026-04-27 (request hardening)** | `submitPublicLead` má transportní guardy: vyžaduje `Content-Type: application/json` a blokuje nadměrně velké requesty (`413`). Cíl: menší riziko zneužití endpointu přes nečekané payloady. |
| **2026-04-27 (public lead blocklist)** | Endpoint `submitPublicLead` podporuje parametr `PUBLIC_LEAD_BLOCKLIST` (CSV). Lze blokovat celé e-maily, e-mail domény nebo IP adresy; blokované požadavky vrací `403 blocked_sender`. |
| **2026-04-27 (lead filter indexes)** | Do `firestore.indexes.json` přidány indexy pro `public_leads`: `riskLevel+createdAt` a `status+riskLevel+createdAt`. Důvod: admin list endpoint používá kombinované filtry a bez těchto indexů by v produkci padal na missing index. |
| **2026-04-27 (admin status idempotency)** | U `adminUpdatePublicLeadStatus` přidán volitelný `requestId`. Při opakovaném stejném requestu server vrací stejný výsledek bez duplicitního zápisu do historie/auditu (`idempotent: true`). |
| **2026-04-27 (status transition guard)** | `adminUpdatePublicLeadStatus` má pravidla přechodů stavů (`new -> contacted/qualified/lost`, `qualified -> won/lost/contacted`, atd.). Přechody mimo pravidla vrací `failed-precondition`. Uzavření leadu (`won`/`lost`) nově vyžaduje poznámku. |
| **2026-04-27 (status history)** | `adminUpdatePublicLeadStatus` ukládá auditní historii stavů přímo do leadu (`statusHistory[]`) a vrací i `previousStatus`. Každá změna má `from/to/by/at/note`; navíc zůstává centrální záznam v `admin_audit_logs`. |
| **2026-04-27 (risk filter API)** | `adminListPublicLeads` doplněn o filtr `riskLevel` a v odpovědi vrací i `riskFlags`. Platform admin tak může přímo v API rychle oddělit podezřelé leady od běžných. |
| **2026-04-27 (lead risk scoring)** | Endpoint `submitPublicLead` doplněn o automatické risk hodnocení (`low/medium/high`) a seznam signálů (`riskFlags`). Signály zahrnují např. disposable e-mail, URL ve zprávě, nízký informační obsah nebo podezřelý pattern textu. Pomáhá to bezpečnější triage příchozích poptávek. |
| **2026-04-27 (health endpoint)** | Přidán HTTP endpoint `healthz` ve Functions. Slouží jako rychlá kontrola živosti po nasazení (`ok`, `service`, `region`, `timestamp`). Dopsáno i do API kontraktu a deploy checklistu v README. |
| **2026-04-27 (lead promote bridge)** | Přidán callable endpoint `adminPromotePublicLeadToOrgLead` (jen `stavion_admin`): vezme `public_leads/{leadId}`, vytvoří interní lead v cílové organizaci a uloží reference zpět do veřejného leadu. Operace je auditovaná (`admin_audit_logs` + `orgs/{orgId}/audit_logs`) a idempotentní (při opakování vrátí existující `orgLeadId`). |
| **2026-04-27 (lead metrics)** | Přidán callable endpoint `adminGetPublicLeadMetrics` pro platform admin: vrací součet leadů, rozpad podle stavů (`new/contacted/qualified/won/lost`), počáteční datum okna a čas posledního leadu. Přidána shared validace (`days`) a API kontrakt. |
| **2026-04-27 (lead pagination)** | `adminListPublicLeads` podporuje cursor stránkování (`cursorLeadId` na vstupu, `nextCursorLeadId` na výstupu). Přidáno do shared schémat i API kontraktu. Cíl: škálovat admin přehled leadů bez tahání všech dat najednou. |
| **2026-04-27 (ops cleanup)** | Přidána scheduled funkce `cleanupOperationalCollections` (běh po 6 hodinách). Maže expirované záznamy z `_rate_limits` podle `ttlAt` a staré dedupe klíče z `_idempotency` (retence 48h). Tím drží backend dlouhodobě čistý a levnější na provoz. |
| **2026-04-27 (dedupe leads)** | Přidána idempotentní ochrana endpointu `submitPublicLead`: fingerprint (`email + message`) + 30min dedupe okno přes Firestore dokument `_idempotency/public_lead_*`. Duplicitní požadavek vrací `ok` s `duplicate: true` bez dalšího uložení leadu a bez extra notifikačního e-mailu. |
| **2026-04-27 (admin leads)** | Přidány server endpointy pro provoz leadů: `adminListPublicLeads` (filtrovatelné listování) a `adminUpdatePublicLeadStatus` (změna stavu + poznámka). Stavy: `new`, `contacted`, `qualified`, `won`, `lost`. Přístupy jsou jen pro platform admin (`stavion_admin`), změny se zapisují do `admin_audit_logs`. Doplněn Firestore index pro `public_leads(status, createdAt)`. |
| **2026-04-27 (hardening)** | **Server security:** endpoint `submitPublicLead` nově odmítá origin mimo `PUBLIC_LEAD_ALLOWED_ORIGINS` (`403`), předzpracuje klientskou IP pro rate-limit (`extractClientIp`, `sanitizeRateLimitSubject`) a má doplněné unit testy helperů. Cíl: menší prostor pro zneužití veřejného formuláře. |
| **2026-04-27** | **Monetizační základ — poptávky z webu:** přidán HTTP endpoint `submitPublicLead` ve Functions + schéma `SubmitPublicLeadRequestSchema` v `shared/`. Veřejný web (`public/src/main.tsx`) má nyní formulář „Odeslat poptávku“ s validací, stavem odeslání a fallback hláškou. Lead se uloží do `public_leads` se stavem `new`; navíc běží notifikační e-mail na adresu z `PUBLIC_LEAD_NOTIFY_TO`. CORS originy se řídí parametrem `PUBLIC_LEAD_ALLOWED_ORIGINS`. |
| **2026-04-25 (pozdní večer)** | **Backend testovatelnost:** čisté helpery přesunuty z `functions/src/index.ts` do `functions/src/utils.ts` (`sanitize`, `normalizeOrgId`, `safeStorageFileName`, Stripe invoice helpery). Přidány unit testy `functions/test/utils.test.ts` (5 nových testů). Celkem ve Functions aktuálně 11 passing testů. |
| **2026-04-25 (večer)** | **Linting:** v kořeni `eslint` + `typescript-eslint` + `@eslint/js` + `globals`. Skript `npm run lint` cílí `app/src`, `public/src`, `functions/src` + `functions/test`, `shared/src`. Workspaces `app` / `public` / `functions` / `shared` mají `lint` volající stejný běh z kořene. CI beze změny (stále `lint` → `test` → `build`). |
| **2026-04-25** | **Veřejný web stavion.cz:** navigace + sekce **#proc** (Proč STAVION), footer s odkazy (aplikace při nastavení `VITE_APP_BASE_URL`, e-mail, kotvy). **SEO/sdílení:** `og:*` a Twitter card v `public/index.html`. **Provoz:** příklad `docs/cors-storage-example.json` (nahraď `origin` reálnou doménou app + localhost pro vývoj) — aplikovat v GCS u bucketu Firebase Storage. **CI:** `workflow_dispatch`, `concurrency` s `cancel-in-progress`. |
| **2026-04-24** | Přidán **žurnál** + pravidlo doplňování. Oprava Stripe typů faktur (`getSubscriptionIdFromInvoice` / `getPriceIdFromInvoiceLine`). **Přijetí pozvánky:** `acceptInvite`, stránka `/pozvanka`, e-mail s odkazem přes `STAVION_APP_BASE`. Build OK. *Backlog:* CORS Storage, produkční secrets/domény, emulator testy, a11y. |

---

## 1. Co už je hotové (funkčně smysluplný základ produktu)

### Architektura

- **Monorepo** se čtyřmi hlavními částmi:
  - **`app/`** — interní webová aplikace pro firmy (React, Vite).
  - **`public/`** — veřejné stránky ve stylu **stavion.cz** (marketing, hero, sekce o produktu, kontakt).
  - **`functions/`** — **jediná bezpečná vrstva zápisů** do databáze a citlivých operací (Firebase Cloud Functions v2, TypeScript).
  - **`shared/`** — sdílené **schémata validace** (Zod), aby klient i server mluvily stejným „jazykem“ u requestů.

- **Firebase**: Auth, Firestore, Storage, Hosting, Functions (konfigurace v kořeni: `firebase.json`, `firestore.rules`, `storage.rules`, `firestore.indexes.json`).

### Bezpečnost (záměrně konzervativní)

- **Firestore i Storage**: výchozí stav je **zákaz**; čtení Firestore je možné jen pro přihlášené členy organizace podle **role** (owner / admin / worker), zápisy přes pravidla **ne** (zapisuje jen backend).
- **Citlivé akce** (vytvoření faktury, změna role, administrace billingu, registrace dokumentu, …) probíhají v **Cloud Functions** s kontrolou přihlášení a RBAC.
- **Platformní administrátor** STAVIONu je rozpoznán přes **custom claim** `stavion_admin` v tokenu (ne přes pole v UI, které by šlo sfalšovat).
- **Stripe webhook** ověřuje **podpis**; každá událost se ukládá pod ID události kvůli **idempotenci** (opakované doručení ze Stripe nerozhodí stav).
- **Rate limiting** na vybraných operacích (hrubá ochrana proti zneužití).
- **Audit log** u důležitých změn (např. projekty, faktury, role, pozvánky, dokumenty, záznam deníku, billing).
- **Tajné klíče** patří do **Secret Manageru** u Functions (Stripe, SMTP, …), ne do frontendu ani do repozitáře.

### Platby a registrace firmy (onboarding)

- Uživatel v aplikaci spustí **Checkout** (Stripe), po zaplacení webhook označí registraci jako **zaplacenou**, potom uživatel dokončí **registraci organizace** — vytvoří se dokument **organizace** a **členství owner** pro jeho účet.
- Po dokončení se dá **doplnit** informace o Stripe předplatném (customer, subscription, …) synchronizací se Stripe.
- Webhook navíc umí reagovat na typické životní události předplatného (např. **zaplacená faktura**, **neplacení**, **zrušení předplatného**) a propsat je do firemního dokumentu v `orgs/{orgId}` (pole jako `billingState`, stav předplatného, reference na Stripe).

### Obchodní logika v produktu

- **Leady, zakázky (projekty), faktury** — vytváření přes callable funkce, čtení v aplikaci z Firestore (realtime).
- **Stavební deník** — zápisy k zakázce přes **`createDiaryEntry`** (entitlement **`diary`**), uložení v `orgs/{orgId}/projects/{projectId}/diary_entries`; čtení z Firestore pro členy org, zápis jen server.
- **Tým**: pozvánka (záznam ve Firestore) + volitelné **odeslání e-mailu** přes SMTP; pozvaný může pozvánku **přijmout** v app (`/pozvanka` + funkce `acceptInvite`), pokud má účet se **stejným e-mailem** jako v pozvánce.
- **Dokumenty**: soubor se **neposílá rovnou z prohlížeče do databáze**. Aplikace si od serveru vyžádá **krátkodobý podepsaný odkaz** pro nahrání do **Cloud Storage**, po nahrání zavolá registraci metadat do Firestore (`orgs/{orgId}/documents`). Stahování zase přes **podepsaný odkaz ke čtení**. Přímý přístup k souborům v bucketu zůstává uzavřený pravidly Storage (bezpečnější model).

### Veřejný web

- **`public/`** — landing pro **stavion.cz** (hero, *Proč STAVION*, funkce, bezpečnost, ceník, kontakt), responzivní menu, **Open Graph** meta pro náhledy při sdílení. Odkaz do interní app: env **`VITE_APP_BASE_URL`** (build před deployem), patička zobrazí *Aplikace* jen když je nastaveno.
- Nově i první **katalog firem** a detail firmy načítané přes Functions (`listPublicCompanies`, `getPublicCompanyDetail`), aby veřejný slib „firma bude vidět online“ nebyl jen marketingový text.

### Veřejný firemní profil a licence

- Organizace má nově oddělený **veřejný profil firmy** (`publicProfile`) se slugem, headline, lokalitami, obory a veřejnými kontakty.
- Backend vrací první odvozenou vrstvu **entitlements** (`basic/full`, `standard/founder/preorder`) přes `getOrgEntitlements`.
- Veřejné zobrazení firmy nyní závisí na kombinaci:
  - aktivní veřejné licence,
  - publikovaného profilu,
  - a minimální readiness (slug, lokalita, obor).

### Automatizace vývoje

- **ESLint** (kořen `eslint.config.mjs`): `npm run lint` — doporučeno před commitem; stejný krok běží v CI.
- **CI** (GitHub Actions): lint / test / build na `main` a PR, **ruční spuštění** (workflow_dispatch), souběžné běhy stejné větve se **ruší** (méně plýtvání minutami).
- **Unit testy** ve `functions/test/`: validace Zod schémat + čisté backend utility (sanitace/normalizace/Stripe invoice helpery).
- **Unit testy veřejného webu** v `public/src/*.test.ts`: např. `urlHelpers`, mapování Meta **`utm_campaign`** (`utmCampaignWelcome`).
- **Unit testy shared** v `shared/test/*.test.ts`: čisté helpery (`sanitizePublicProfileToken`, `normalizePublicProfileList`) odděleně od integračních testů ve `functions/test/`.

### Legacy (původní STAVION)

- Ve složce **`legacy/`** je starší statický web a původní JS Functions — slouží jako **reference** pro obsah a chování; nový kód je znovu navržen bezpečněji a modulárněji.

---

## 2. Co je potřeba dodělat / doporučené další kroky (priorita podle provozu)

### Provoz a nasazení (bez toho to v produkci „nežije“)

1. **Firebase projekt** — vytvořit / napojit, vyplnit konfiguraci v `app` (proměnné `VITE_FIREBASE_*` podle `app/.env.example`).
2. **Hosting** — dva site targety (např. veřejný web na `stavion.cz`, app na `app.stavion.cz`), nasadit buildy `public/dist` a `app/dist`.
3. **Secrets u Functions** — minimálně `STRIPE_API_KEY`, `STRIPE_WEBHOOK_SECRET`; pro e-mailové pozvánky `SMTP_*`; volitelně parametr **`STAVION_APP_BASE`** (URL app pro odkaz „přijmout pozvánku“, výchozí `https://app.stavion.cz`).
4. **Stripe** — v dashboardu nastavit **webhook URL** na nasazenou funkci `stripeWebhook` a vybrat relevantní typy událostí.
5. **Storage CORS** — u bucketu v **Google Cloud Console** (nebo `gsutil cors set ...`) nasadit pravidlo podle `docs/cors-storage-example.json` — do pole `origin` doplň **přesnou URL produkční app** a případně `http://localhost:5173` pro lokální Vite. Bez toho **PUT** z prohlížeče na signed URL obvykle spadne (CORS).

### Produktová hloubka (parita s původním velkým STAVIONem)

- **Port dalších stránek z `legacy/`** — původní web má desítky specializovaných stránek (Gantt, konkrétní protokoly, editory). Ty je potřeba **postupně přenést** do `app/` (nebo je dočasně servírovat jako statiku) podle obchodní priority.
- **E-mail a účet z pozvánky** — flow `acceptInvite` + `/pozvanka` je hotový pro uživatele, kteří už mají **Firebase Auth účet se stejným e-mailem** (typicky Google). Kdo ještě účet nemá, potřebuje nejdřív registraci (e-mail/heslo nebo Google) a pak přijmout pozvánku; čisté „pouze e-mail a heslo bez OAuth“ lze doplnit později podle produktu.
- **Monitoring a alerty** — napojení na Cloud Monitoring / log-based metriky (5xx, chyby webhooku, skoky rate limitu). V kódu je připravená logika, ale **alerting pravidla** je třeba nastavit v GCP.
- **Testy** — doplnit **integrační testy** na emulátorech (Auth + Firestore + Functions) pro kritické scénáře: dokončení platby, odepření přístupu špatné roli, duplicitní Stripe event. Návaznost a porty: [`docs/EMULATOR-TESTING-CS.md`](EMULATOR-TESTING-CS.md).
- **Přístupnost a UX** — základ je; chybí systematický **a11y audit** (klávesnice, ARIA, kontrast) a jemnější UX (validace formulářů, lepší copy v češtině všude).

### Přijetí pozvánky (doplněno)

- Pozvaný se přihlásí **stejným e-mailem** jako v pozvánce, otevře odkaz do aplikace (nebo ručně `/pozvanka` s parametry) a stiskne **Přijmout pozvánku** — vznikne **členství** s rolí z pozvánky a pozvánka se označí jako přijatá. Bez nového hesla, pokud už má OAuth účet.

### Volitelné vylepšení

- **App Check** proti botům na veřejných voláních.
- **Antivir / sken** nahrávaných souborů (po nahrání triggerem).
- **Obsah veřejných statistik** pro platformní admin (agregace v `admin_metrics` / scheduled function).

---

## 3. Jak to funguje (toky, které už dává smysl si představit)

### Přihlášení uživatele

1. Uživatel se v **`app`** přihlásí (např. Google přes Firebase Auth).
2. Aplikace zná **UID**; org vybírá zadáním **Org ID** (identifikátor firmy v systému), které se ukládá lokálně kvůli pohodlí.

### Organizace a role

- Firma = dokument `orgs/{orgId}`.
- Členství = `orgs/{orgId}/memberships/{firebaseUid}` s poli **role** a **status**.
- **Owner** může měnit role (včetně kritických akcí); **admin** typicky spravuje zakázky a faktury; **worker** má užší práva podle toho, co endpointy dovolí.

### Zakázky a ekonomika

- **Lead** i **projekt** se zakládají přes funkce; v UI se seznam doplňuje **v reálném čase** z Firestore.
- **Faktura** je vázaná na projekt, vytváří ji owner/admin přes funkci.

### Dokumenty

1. Uživatel zvolí **ID projektu** a soubor.
2. Aplikace zavolá **`getSignedUploadUrl`** — server ověří členství a existenci projektu a vrátí **dočasný odkaz** a cestu objektu v bucketu.
3. Prohlížeč **nahraje soubor** přímo do Storage (PUT).
4. Aplikace zavolá **`registerDocument`** — server zapíše metadata do Firestore a zaloguje audit.
5. **Stažení** — **`getSignedDownloadUrl`** vytvoří krátkodobý odkaz ke čtení (bez otevření pravidel Storage pro běžné čtení celého bucketu).

### Platby a Stripe

- Klasický scénář: Checkout session → **webhook** potvrdí úspěch → uživatel v aplikaci zavolá **dokončení registrace** → vznikne org a owner.
- Další **faktury za předplatné** a změny stavu řeší webhooky (`invoice.paid`, `payment_failed`, `customer.subscription.deleted`); organizace se hledá podle uloženého **ID předplatného** ve Stripe, pokud u ní máme toto ID zapsané (typicky po dokončení registrace / sync).

### Pozvánky a e-mail

- **Pozvánka** se uloží do Firestore.
- Tlačítko **Poslat e-mail** zavolá funkci, která přes **nodemailer** a údaje **SMTP** odešle mail s odkazem. Bez nastavení SMTP tato část nefunguje — je to očekávané; nechceme tajné údaje do repa.

### Platformní admin

- Uživatel s claimem **`stavion_admin`** může např. nastavit **billing stav** organizace (funkce pro administrátory). Ostatní uživatelé dostanou odmítnutí.

---

## 4. Kde hledat technické detaily

- **API popis (request/response)**: `docs/api-contracts.md` — měl by být udržován v souladu s `shared/` a `functions/src/index.ts` (při rozšiřování API aktualizovat).
- **Kořenový `README.md`**: zkrácený přehled a deploy checklist.
- **Kód**:
  - `functions/src/index.ts` — všechny backendové endpointy.
  - `shared/src/index.ts` — validační schémata.
  - `app/src/main.tsx` — hlavní obrazovky aplikace.
  - `public/src/main.tsx` — veřejný web.

---

## 5. Stručné shrnutí jednou větou

**STAVION 2.0 je nyní bezpečně navržený jádrový produkt (organizace, tým, zakázky, faktury, dokumenty přes signed URL, platby Stripe, veřejný web), připravený k nasazení a doprogramování „hloubky“ původního STAVIONu z `legacy/` podle vašich obchodních priorit.**

Pokud budete chtít, můžeme tento přehled v další iteraci rozdělit na **milestone plán s termíny** nebo **tabulku funkcí: hotovo / rozpracováno / v backlogu** podle vašeho provozu.
