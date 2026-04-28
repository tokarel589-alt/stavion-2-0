# STAVION – bodová prezentace pro investora

## CO STAVION ŘEŠÍ

- stavební firmy často fungují přes telefon, WhatsApp, Excel, e-mail a papíry
- informace o zakázce, lidech, dokumentech a fakturaci jsou roztříštěné
- vedoucí často nevidí v reálném čase:
  - kdo je kde
  - na čem pracuje
  - co je hotové
  - co chybí doložit
- vznikají dohady:
  - odpracované hodiny
  - skutečný stav zakázky
  - odpovědnost za chyby
  - dohledatelnost dokumentů
- důsledek:
  - ztráta času
  - ztráta marže
  - provozní chaos

→ STAVION převádí řízení stavební firmy z neřízené komunikace do jednoho systému.

## JÁDRO PRODUKTU

- STAVION je interní provozní systém pro stavební firmu
- spojuje do jednoho prostředí:
  - obchodní případy / leady
  - zakázky / projekty
  - faktury
  - tým a role
  - dokumenty
  - onboarding a billing
- veřejný web a interní aplikace jsou oddělené
- systém je navržený tak, aby byl použitelný v každodenním provozu, ne jen jako evidence

→ cíl: jedna firma, jeden systém, jedna verze pravdy

## JAK TO FUNGUJE V PRAXI

- firma založí organizaci a nastaví svůj provoz v aplikaci
- owner / admin řídí tým, zakázky a ekonomické agendy
- leady, projekty a faktury vznikají přes řízené backendové operace
- členové týmu mají jasně definované role a oprávnění
- do systému lze zvát další lidi přes pozvánky
- dokumenty se ukládají přímo k organizaci a zakázkám
- práce s dokumenty je řízená bezpečně, ne přes volně sdílené přílohy

→ STAVION zavádí pořádek, dohledatelnost a odpovědnost

## DOKUMENTY A FIREMNÍ PROCESY

- dokumenty nejsou rozeseté v e-mailech a chatech
- nahrávání probíhá přes řízený serverový proces
- ke každému dokumentu existují metadata a vazba na firmu / projekt
- přístupy jsou řízené podle členství a role
- firma má dokumentaci uloženou tam, kde ji opravdu potřebuje

→ méně ztracených podkladů, méně chaosu, lepší kontrola

## TÝM, ROLE A ODPOVĚDNOST

- každá organizace má vlastní strukturu členství
- role typu owner / admin / worker určují, kdo co smí dělat
- citlivé změny nejdou přímo z klienta, ale přes backend
- důležité operace se auditují
- firma má přehled o tom:
  - kdo změnu provedl
  - kdy ji provedl
  - čeho se týkala

→ vyšší disciplína, nižší chybovost, vyšší důvěra v data

## BILLING A ONBOARDING

- STAVION už dnes počítá s placeným onboardingem firmy
- registrace je napojená na Stripe Checkout
- po zaplacení vzniká firma a vlastník účtu v systému
- webhooky jsou zabezpečené a idempotentní
- billing stav organizace lze synchronizovat a řídit centrálně

→ produkt je od začátku stavěný jako komerčně provozovatelný SaaS

## PROČ JE PRODUKT TĚŽKO NAHRADITELNÝ

- v systému se postupně hromadí:
  - provozní historie
  - zakázky
  - dokumenty
  - role a odpovědnosti
  - billing a organizační data
- čím déle firma STAVION používá, tím více se stává součástí jejího provozu
- odchod ze systému znamená návrat k roztříštěným nástrojům a ztrátu kontinuity

→ STAVION má přirozený procesní lock-in

## TECHNOLOGICKÝ ZÁKLAD

- STAVION 2.0 je postaven jako production-first a security-first monorepo
- architektura stojí na:
  - Firebase Auth
  - Firestore
  - Cloud Functions
  - Cloud Storage
  - shared validačních schématech
- backend je navržen konzervativně:
  - default deny přístup
  - RBAC řízení
  - audit logy
  - rate limiting
  - signed URL pro dokumenty
- běží CI pipeline:
  - lint
  - test
  - build

→ nízké technologické riziko dalšího rozvoje

## CO JE DNES HOTOVÉ

- funkční základ aplikace existuje
- hotové jsou zejména:
  - organizace a členství
  - role a oprávnění
  - leady
  - projekty
  - faktury
  - pozvánky do týmu
  - dokumenty
  - veřejný web
  - základ deployment a CI
- produkt není ve fázi nápadu, ale ve fázi funkčního jádra připraveného k dotažení do provozu

→ investice nejde do teorie, ale do akcelerace už postaveného základu

## CO ZBÝVÁ DODĚLAT

- dotažení produkčního nasazení
- storage CORS pro produkční provoz dokumentů
- integrační / emulator testy kritických toků
- monitoring a alerting
- a11y a UX audit
- rozšíření produktové hloubky podle priorit trhu
- postupný přenos dalších specializovaných workflow z původního STAVIONu

→ hlavní práce před námi není vymýšlení produktu, ale zrychlení exekuce

## MONETIZACE

- STAVION je vhodný pro SaaS model s opakovaným předplatným
- možné vrstvy monetizace:
  - Basic
  - Full
  - roční licence
  - onboarding / implementace pro větší firmy
- systém je vhodný pro upsell:
  - více uživatelů
  - více workflow
  - hlubší provozní integrace

→ opakovatelné výnosy, dobrá predikovatelnost, vysoký potenciál marže

## TRŽNÍ LOGIKA

- stavebnictví je segment s vysokou administrativní zátěží
- současně jde o prostředí, kde chyba v dokumentaci, odpovědnosti nebo fakturaci stojí reálné peníze
- firmy potřebují jednoduchý systém, který:
  - pomáhá v provozu
  - nezvyšuje chaos
  - je bezpečný
  - je snadno adoptovatelný
- STAVION cílí na každodenní operativu, nikoli na okrajový doplněk

→ pokud se STAVION ve firmě uchytí, stává se infrastrukturou, ne jen softwarem

## INVESTIČNÍ TEZE

- existuje jasně pojmenovaný problém
- existuje funkční produktový základ
- architektura je připravená na produkční růst
- produkt má přirozený lock-in
- monetizace je kompatibilní se SaaS modelem
- investice může urychlit:
  - dokončení produkční připravenosti
  - rozšíření klíčových modulů
  - pilotní nasazení
  - první systematickou akvizici zákazníků

→ STAVION má potenciál vyrůst v nepostradatelný provozní systém pro stavební firmy

## SHRNUTÍ

- STAVION digitalizuje klíčové procesy stavební firmy v jednom systému
- řeší zakázky, dokumenty, tým, role, fakturaci i onboarding
- stojí na bezpečném a komerčně použitelném technologickém základu
- dnes už existuje funkční jádro produktu
- další kapitál má sloužit primárně ke zrychlení go-to-market a produktového rozvoje

STAVION není jednorázový nástroj.
STAVION má ambici stát se provozní infrastrukturou stavební firmy.
