import React, { useState } from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import { normalizeOptionalBaseUrl, resolveFunctionsBaseUrl } from "./urlHelpers";
import { getUtmCampaignWelcomeMessage, UTM_BANNER_DISMISS_KEY } from "./utmCampaignWelcome";

const appBase = normalizeOptionalBaseUrl(import.meta.env.VITE_APP_BASE_URL);
const functionsBase = resolveFunctionsBaseUrl(import.meta.env.VITE_FUNCTIONS_BASE_URL);

type PublicCompanyListItem = {
  slug: string;
  name: string;
  headline: string;
  locations: string[];
  trades: string[];
  publicPhone: string | null;
  publicWebsite: string | null;
};

type PublicCompanyDetail = {
  slug: string;
  name: string;
  contactName: string | null;
  ico: string | null;
  headline: string;
  aboutShort: string;
  locations: string[];
  trades: string[];
  certifications: string[];
  partnerBadges: string[];
  referenceNote: string;
  portfolioProjects: Array<{
    title: string;
    location?: string;
    summary?: string;
  }>;
  galleryImageUrls: string[];
  publicEmail: string | null;
  publicPhone: string | null;
  publicWebsite: string | null;
};

const App = () => {
  const [navOpen, setNavOpen] = useState(false);
  const [isSubmittingLead, setIsSubmittingLead] = useState(false);
  const [leadStatus, setLeadStatus] = useState<"idle" | "success" | "error">("idle");
  const [leadError, setLeadError] = useState("");
  const [companies, setCompanies] = useState<PublicCompanyListItem[]>([]);
  const [companiesLoaded, setCompaniesLoaded] = useState(false);
  const [companiesError, setCompaniesError] = useState("");
  const [companyTradeFilter, setCompanyTradeFilter] = useState("");
  const [companyLocationFilter, setCompanyLocationFilter] = useState("");
  const [companySearch, setCompanySearch] = useState("");
  const [selectedCompany, setSelectedCompany] = useState<PublicCompanyDetail | null>(null);
  const [selectedCompanyLoading, setSelectedCompanyLoading] = useState(false);
  const [utmWelcome, setUtmWelcome] = useState<string | null>(null);

  React.useEffect(() => {
    const slug = new URLSearchParams(window.location.search).get("firma");
    if (slug) {
      void openCompanyDetail(slug, false);
    }
  }, []);

  React.useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const message = getUtmCampaignWelcomeMessage(params.get("utm_campaign"));
    if (!message) {
      return;
    }
    const campaign = params.get("utm_campaign")?.trim() ?? "";
    try {
      if (sessionStorage.getItem(UTM_BANNER_DISMISS_KEY) === campaign) {
        return;
      }
    } catch {
      /* sessionStorage nedostupné */
    }
    setUtmWelcome(message);
  }, []);

  const dismissUtmBanner = () => {
    const params = new URLSearchParams(window.location.search);
    const campaign = params.get("utm_campaign")?.trim() ?? "";
    try {
      sessionStorage.setItem(UTM_BANNER_DISMISS_KEY, campaign);
    } catch {
      /* ignore */
    }
    setUtmWelcome(null);
  };

  const handleLeadSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setIsSubmittingLead(true);
    setLeadStatus("idle");
    setLeadError("");
    try {
      const payload = {
        companyName: String(form.get("companyName") ?? ""),
        contactName: String(form.get("contactName") ?? ""),
        email: String(form.get("email") ?? ""),
        phone: String(form.get("phone") ?? ""),
        message: String(form.get("message") ?? ""),
        consent: form.get("consent") === "on",
        website: String(form.get("website") ?? "")
      };
      const response = await fetch(`${functionsBase}/submitPublicLead`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      const body = response.headers.get("content-type")?.includes("application/json") ? ((await response.json()) as { error?: string; duplicate?: boolean }) : null;
      if (!response.ok) {
        if (response.status === 403) {
          throw new Error("Formulář teď nepřijímá odeslání z této domény.");
        }
        if (response.status === 413) {
          throw new Error("Zpráva je příliš dlouhá. Zkraťte ji a zkuste to znovu.");
        }
        if (response.status === 415) {
          throw new Error("Odeslání selhalo kvůli neplatnému formátu požadavku.");
        }
        throw new Error(body?.error ? `Nepodařilo se odeslat poptávku (${body.error}).` : "Nepodařilo se odeslat poptávku.");
      }
      event.currentTarget.reset();
      setLeadStatus("success");
      if (body?.duplicate) {
        setLeadError("Podobná poptávka už byla nedávno odeslána. Pokud potřebujete něco doplnit, napište na info@stavion.cz.");
      }
    } catch (error) {
      setLeadStatus("error");
      setLeadError((error as Error).message || "Odeslání se nepovedlo. Zkuste to znovu nebo napište na info@stavion.cz.");
    } finally {
      setIsSubmittingLead(false);
    }
  };

  React.useEffect(() => {
    let ignore = false;
    const run = async () => {
      try {
        const response = await fetch(`${functionsBase}/listPublicCompanies?limit=24`);
        if (!response.ok) {
          throw new Error("Nepodařilo se načíst seznam firem.");
        }
        const body = (await response.json()) as { companies?: PublicCompanyListItem[] };
        if (!ignore) {
          setCompanies(body.companies ?? []);
          setCompaniesLoaded(true);
        }
      } catch (error) {
        if (!ignore) {
          setCompanies([]);
          setCompaniesLoaded(true);
          setCompaniesError((error as Error).message);
        }
      }
    };
    void run();
    return () => {
      ignore = true;
    };
  }, []);

  const availableTrades = React.useMemo(
    () => Array.from(new Set(companies.flatMap((company) => company.trades))).sort((a, b) => a.localeCompare(b, "cs")),
    [companies]
  );

  const availableLocations = React.useMemo(
    () => Array.from(new Set(companies.flatMap((company) => company.locations))).sort((a, b) => a.localeCompare(b, "cs")),
    [companies]
  );

  const filteredCompanies = React.useMemo(() => {
    const normalizedSearch = companySearch.trim().toLowerCase();
    return companies.filter((company) => {
      if (companyTradeFilter && !company.trades.includes(companyTradeFilter)) {
        return false;
      }
      if (companyLocationFilter && !company.locations.includes(companyLocationFilter)) {
        return false;
      }
      if (!normalizedSearch) {
        return true;
      }
      const haystack = [company.name, company.headline, company.locations.join(" "), company.trades.join(" ")].join(" ").toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [companies, companyLocationFilter, companySearch, companyTradeFilter]);

  const openCompanyDetail = async (slug: string, pushHistory = true) => {
    setSelectedCompanyLoading(true);
    setSelectedCompany(null);
    try {
      const response = await fetch(`${functionsBase}/getPublicCompanyDetail?slug=${encodeURIComponent(slug)}`);
      if (!response.ok) {
        throw new Error("Nepodařilo se načíst detail firmy.");
      }
      const body = (await response.json()) as { company?: PublicCompanyDetail };
      setSelectedCompany(body.company ?? null);
      if (pushHistory) {
        const url = new URL(window.location.href);
        url.searchParams.set("firma", slug);
        window.history.replaceState({}, "", url);
      }
      document.getElementById("firma-detail")?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      setLeadStatus("error");
      setLeadError((error as Error).message);
    } finally {
      setSelectedCompanyLoading(false);
    }
  };

  const closeCompanyDetail = () => {
    setSelectedCompany(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("firma");
    window.history.replaceState({}, "", url);
  };

  return (
    <>
      <a className="sr-only" href="#main">
        Přeskočit na obsah
      </a>
      {utmWelcome ? (
        <div className="utm-banner" role="status" aria-live="polite">
          <div className="utm-banner-inner">
            <p>{utmWelcome}</p>
            <button type="button" className="utm-banner-dismiss" onClick={dismissUtmBanner}>
              Zavřít
            </button>
          </div>
        </div>
      ) : null}
      <header className="site-header">
        <div className="container nav-row">
          <a className="brand" href="#">
            STAVION<span style={{ color: "var(--orange)" }}>.cz</span>
            <small>Ekosystém pro stavební firmy</small>
          </a>
          <button
            type="button"
            className="hamburger"
            aria-expanded={navOpen}
            aria-controls="main-nav"
            onClick={() => setNavOpen((o) => !o)}
          >
            <span />
            <span />
            <span />
            <span className="sr-only">Otevřít menu</span>
          </button>
          <nav id="main-nav" className={`nav-links${navOpen ? " open" : ""}`} aria-label="Hlavní menu">
            <a href="#funkce" onClick={() => setNavOpen(false)}>
              Funkce
            </a>
            <a href="#bezpecnost" onClick={() => setNavOpen(false)}>
              Bezpečnost
            </a>
            <a href="#cenik" onClick={() => setNavOpen(false)}>
              Ceník
            </a>
            <a href="#proc" onClick={() => setNavOpen(false)}>
              Proč STAVION
            </a>
            <a href="#firmy" onClick={() => setNavOpen(false)}>
              Firmy
            </a>
            {appBase ? (
              <a className="btn" href={appBase}>
                Přihlášení do aplikace
              </a>
            ) : (
              <a className="btn" href="#kontakt">
                Domluvit demo
              </a>
            )}
          </nav>
        </div>
      </header>

      <main id="main">
        <section className="hero" aria-labelledby="hero-title">
          <div className="container hero-grid">
            <div>
              <div className="badge">
                <span className="dot" aria-hidden="true" />
                Zakázky · dokumenty · tým — na jednom místě
              </div>
              <h1 id="hero-title">
                Řiďte firmu v <b>terénu</b> i v kanceláři, bez ztracených e-mailů a tabulek
              </h1>
              <p className="lead">
                STAVION.cz spojuje přehled zakázek, práci s dokumenty, fakturaci a týmové role v jednom ekosystému
                s auditní stopou a moderní bezpečností.
              </p>
              <div className="chips" aria-label="Hlavní oblasti">
                <span className="chip">Zakázky a projekty</span>
                <span className="chip">Dokumenty a protokoly</span>
                <span className="chip">Faktury a ekonomika</span>
                <span className="chip">Role a tým</span>
              </div>
              <div className="hero-actions">
                {appBase ? (
                  <a className="btn" href={appBase}>
                    Otevřít aplikaci
                  </a>
                ) : (
                  <a className="btn" href="#kontakt">
                    Chci vědět víc
                  </a>
                )}
                <a className="btn ghost" href="#funkce">
                  Co umíme
                </a>
              </div>
            </div>
            <div className="hero-card" aria-labelledby="teaser-title">
              <h3 id="teaser-title">Jeden systém, celá stavba</h3>
              <p>Od poptávky po fakturu — data zůstávají u vás, přístup řídíte rolemi a pravidly.</p>
              <ul className="hero-list">
                <li>Cloud Firebase — škálovatelné, zálohované</li>
                <li>RBAC a audit u citlivých akcí</li>
                <li>Předplatné a onboarding přes Stripe</li>
                <li>Responzivní rozhraní pro mobil i desktop</li>
              </ul>
            </div>
          </div>
        </section>

        <section id="proc" className="section" style={{ background: "#fff", borderBlock: "1px solid var(--border)" }}>
          <div className="container">
            <h2>Proč právě STAVION.cz</h2>
            <p className="section-lead">
              Stavíme na zkušenosti z provozu stavebních firem: méně chaosu v e-mailech, víc jistoty v datech a účtech.
            </p>
            <div className="grid-3">
              <div className="card">
                <h3>Data pod kontrolou</h3>
                <p>Pravidla Firestore a Storage ve výchozím stavu zamítnutá, zápisy citlivých věcí přes zabezpečené API.</p>
              </div>
              <div className="card">
                <h3>Od první poptávky po fakturu</h3>
                <p>Jedna organizace, jeden tým, jedna stopa v auditu — bez duplicitních tabulek.</p>
              </div>
              <div className="card">
                <h3>Připraveno na růst</h3>
                <p>Modulární jádro: můžete postupně zapínat hloubku (protokoly, Gantt, další) podle potřeby.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="funkce" className="section">
          <div className="container">
            <h2>Funkce pro každodenní provoz</h2>
            <p className="section-lead">
              Moduly, které dávají smysl řemeslníkům i stavebním firmám — přehledně, bez zbytečné byrokracie.
            </p>
            <div className="grid-3">
              <div className="card">
                <h3>Zakázky a projekty</h3>
                <p>Stav, termíny, souvislosti s leady. Přehled toho, co běží a co čeká.</p>
              </div>
              <div className="card">
                <h3>Dokumenty a protokoly</h3>
                <p>Smlouvy, předávací protokoly, stavební deník — centralizovaně u zakázky.</p>
              </div>
              <div className="card">
                <h3>Fakturace a finance</h3>
                <p>Vydané a přijaté doklady, propojení s projekty, připraveno na rozšíření.</p>
              </div>
              <div className="card">
                <h3>Tým a role</h3>
                <p>Owner, admin, worker. Pozvánky a změna oprávnění pod kontrolou.</p>
              </div>
              <div className="card">
                <h3>Veřejná prezentace</h3>
                <p>Certifikace a profil firmy pro důvěru zákazníků.</p>
              </div>
              <div className="card">
                <h3>Platforma a statistiky</h3>
                <p>Admin přehled, audit, veřejné statistiky — v souladu s GDPR.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="bezpecnost" className="section" style={{ background: "#fff", borderBlock: "1px solid var(--border)" }}>
          <div className="container">
            <h2>Bezpečnost na prvním místě</h2>
            <p className="section-lead">
              Citlivé zápisy probíhají pouze přes zabezpečené servery, pravidla Firestore a Storage jsou ve výchozím stavu
              zamítnutá, webhooky se ověřují podpisem, audit zaznamenává důležité změny.
            </p>
            <div className="grid-3">
              <div className="card">
                <h3>RBAC a audit</h3>
                <p>Role uvnitř firmy a záznam administrativních a billingových mutací.</p>
              </div>
              <div className="card">
                <h3>Žádná tajemství v prohlížeči</h3>
                <p>Klíče a integrace běží v Secret Manageru, ne v repu ani na klientu.</p>
              </div>
              <div className="card">
                <h3>Stripe a idempotence</h3>
                <p>Platby a události se zpracovávají spolehlivě včetně ochrany před duplicitami.</p>
              </div>
            </div>
          </div>
        </section>

        <section id="cenik" className="section">
          <div className="container">
            <h2>Plán a ceny</h2>
            <p className="section-lead">
              Přesné tarify a aktuální akce vám rádi upřesníme — vycházíme z plánů Basic / Full a speciálních founder
              nabídek, stejně jako u původního STAVION.cz.
            </p>
            <div className="card" style={{ maxWidth: 560 }}>
              <h3>Co dál</h3>
              <p>
                Při nasazení na produkci propojíme tuto stránku s vašim Stripe ceníkem a přihlášením. Do té doby
                kontaktujte nás a nasadíme vám testovací org.
              </p>
            </div>
          </div>
        </section>

        <section id="firmy" className="section" style={{ background: "#fff", borderBlock: "1px solid var(--border)" }}>
          <div className="container">
            <h2>První firmy v ekosystému</h2>
            <p className="section-lead">
              Tohle je první krok k tomu, aby STAVION nebyl jen slib, ale skutečný veřejný prostor pro firmy, které chtějí být vidět a získávat zakázky.
            </p>
            {companies.length > 0 ? (
              <div className="catalog-filter-bar">
                <label>
                  Hledat firmu
                  <input
                    value={companySearch}
                    onChange={(e) => setCompanySearch(e.target.value)}
                    placeholder="napr. rekonstrukce Praha"
                  />
                </label>
                <label>
                  Obor
                  <select value={companyTradeFilter} onChange={(e) => setCompanyTradeFilter(e.target.value)}>
                    <option value="">Všechny obory</option>
                    {availableTrades.map((item) => (
                      <option key={`trade-${item}`} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Lokalita
                  <select value={companyLocationFilter} onChange={(e) => setCompanyLocationFilter(e.target.value)}>
                    <option value="">Všechny lokality</option>
                    {availableLocations.map((item) => (
                      <option key={`location-${item}`} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : null}
            {companiesError ? <p className="form-error">{companiesError}</p> : null}
            {!companiesLoaded ? <p className="section-lead">Načítám firmy…</p> : null}
            {companiesLoaded && companies.length === 0 ? (
              <div className="card">
                <h3>Katalog se právě plní</h3>
                <p>Firmy budou vidět, jakmile dokončí veřejný profil a aktivní publikaci v aplikaci.</p>
              </div>
            ) : null}
            {companies.length > 0 && filteredCompanies.length === 0 ? (
              <div className="card">
                <h3>Žádná firma neodpovídá filtru</h3>
                <p>Zkuste jiný obor, lokalitu nebo širší hledání.</p>
              </div>
            ) : null}
            {filteredCompanies.length > 0 ? (
              <div className="grid-3">
                {filteredCompanies.map((company) => (
                  <div className="card company-card" key={company.slug}>
                    <h3>{company.name}</h3>
                    <p>{company.headline || "Firma je aktivní v ekosystému STAVION."}</p>
                    <div className="chips" aria-label="Lokality a obory">
                      {company.trades.slice(0, 2).map((item) => (
                        <span className="chip" key={`${company.slug}-trade-${item}`}>
                          {item}
                        </span>
                      ))}
                      {company.locations.slice(0, 2).map((item) => (
                        <span className="chip" key={`${company.slug}-location-${item}`}>
                          {item}
                        </span>
                      ))}
                    </div>
                    <div className="hero-actions">
                      <button type="button" className="btn ghost" onClick={() => void openCompanyDetail(company.slug)}>
                        Zobrazit detail
                      </button>
                      {company.publicWebsite ? (
                        <a className="btn secondary" href={company.publicWebsite} target="_blank" rel="noreferrer">
                          Web firmy
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            ) : null}
            {selectedCompanyLoading ? <p className="section-lead">Načítám detail firmy…</p> : null}
            {selectedCompany ? (
              <div className="card company-detail" id="firma-detail">
                <div className="company-detail-topbar">
                  <div>
                    <h3>{selectedCompany.name}</h3>
                    <p>{selectedCompany.headline || selectedCompany.aboutShort || "Firma je součástí ekosystému STAVION."}</p>
                  </div>
                  <button type="button" className="btn ghost" onClick={closeCompanyDetail}>
                    Zavřít detail
                  </button>
                </div>
                {selectedCompany.aboutShort ? <p className="company-detail-copy">{selectedCompany.aboutShort}</p> : null}
                {selectedCompany.referenceNote ? (
                  <div className="card company-proof-card">
                    <h4>Proč firmě věřit</h4>
                    <p>{selectedCompany.referenceNote}</p>
                  </div>
                ) : null}
                <div className="company-meta-grid">
                  <div className="card company-meta-card">
                    <h4>Základní přehled</h4>
                    <ul className="detail-list">
                      {selectedCompany.contactName ? <li>Kontaktní osoba: {selectedCompany.contactName}</li> : null}
                      {selectedCompany.ico ? <li>IČO: {selectedCompany.ico}</li> : null}
                      <li>Obory: {selectedCompany.trades.join(", ") || "neuvedeno"}</li>
                      <li>Lokality: {selectedCompany.locations.join(", ") || "neuvedeno"}</li>
                    </ul>
                  </div>
                  <div className="card company-meta-card">
                    <h4>Jak firmu oslovit</h4>
                    <ul className="detail-list">
                      {selectedCompany.publicPhone ? <li>Telefon: {selectedCompany.publicPhone}</li> : null}
                      {selectedCompany.publicEmail ? <li>E-mail: {selectedCompany.publicEmail}</li> : null}
                      {selectedCompany.publicWebsite ? <li>Web: {selectedCompany.publicWebsite}</li> : <li>Web zatím není vyplněný.</li>}
                    </ul>
                  </div>
                </div>
                {(selectedCompany.certifications.length > 0 || selectedCompany.partnerBadges.length > 0) ? (
                  <div className="company-meta-grid">
                    <div className="card company-meta-card">
                      <h4>Certifikace a oprávnění</h4>
                      {selectedCompany.certifications.length > 0 ? (
                        <div className="chips">
                          {selectedCompany.certifications.map((item) => (
                            <span className="chip" key={`cert-${item}`}>
                              {item}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p>Firma zatím certifikace veřejně nevyplnila.</p>
                      )}
                    </div>
                    <div className="card company-meta-card">
                      <h4>Partner badge</h4>
                      {selectedCompany.partnerBadges.length > 0 ? (
                        <div className="chips">
                          {selectedCompany.partnerBadges.map((item) => (
                            <span className="chip" key={`partner-${item}`}>
                              {item}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p>Firma zatím partner badge veřejně nevyplnila.</p>
                      )}
                    </div>
                  </div>
                ) : null}
                {selectedCompany.portfolioProjects.length > 0 ? (
                  <div className="company-portfolio-grid">
                    {selectedCompany.portfolioProjects.map((item) => (
                      <div className="card company-meta-card" key={`${item.title}-${item.location ?? ""}`}>
                        <h4>{item.title}</h4>
                        {item.location ? <p className="company-portfolio-location">{item.location}</p> : null}
                        {item.summary ? <p>{item.summary}</p> : null}
                      </div>
                    ))}
                  </div>
                ) : null}
                {selectedCompany.galleryImageUrls.length > 0 ? (
                  <div className="company-gallery-grid">
                    {selectedCompany.galleryImageUrls.map((item) => (
                      <a className="company-gallery-tile" key={item} href={item} target="_blank" rel="noreferrer">
                        <img src={item} alt={`Ukázka realizace firmy ${selectedCompany.name}`} loading="lazy" />
                      </a>
                    ))}
                  </div>
                ) : null}
                <div className="chips">
                  {selectedCompany.locations.map((item) => (
                    <span className="chip" key={`detail-location-${item}`}>
                      {item}
                    </span>
                  ))}
                  {selectedCompany.trades.map((item) => (
                    <span className="chip" key={`detail-trade-${item}`}>
                      {item}
                    </span>
                  ))}
                </div>
                <div className="company-contact-grid">
                  {selectedCompany.publicPhone ? (
                    <a className="btn ghost" href={`tel:${selectedCompany.publicPhone}`}>
                      Zavolat firmě
                    </a>
                  ) : null}
                  {selectedCompany.publicEmail ? (
                    <a className="btn ghost" href={`mailto:${selectedCompany.publicEmail}`}>
                      Napsat e-mail
                    </a>
                  ) : null}
                  {selectedCompany.publicWebsite ? (
                    <a className="btn secondary" href={selectedCompany.publicWebsite} target="_blank" rel="noreferrer">
                      Otevřít web firmy
                    </a>
                  ) : null}
                  <a className="btn" href="#kontakt">
                    Poslat poptávku přes STAVION
                  </a>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <section className="cta" id="kontakt" aria-labelledby="cta-title">
          <div className="container">
            <div className="card cta-card">
              <h2 id="cta-title" style={{ marginTop: 0 }}>
                Pusťte STAVION do provozu
              </h2>
              <p className="section-lead" style={{ marginBottom: "1rem" }}>
                Aplikace běží na vlastním Firebase projektu. Pomůžeme s nasazením, doménami a školením týmu.
              </p>
              <form className="lead-form" onSubmit={handleLeadSubmit}>
                <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hp-field" />
                <label>
                  Název firmy
                  <input type="text" name="companyName" required minLength={2} maxLength={140} />
                </label>
                <label>
                  Jméno a příjmení
                  <input type="text" name="contactName" required minLength={2} maxLength={140} />
                </label>
                <label>
                  E-mail
                  <input type="email" name="email" required />
                </label>
                <label>
                  Telefon (volitelné)
                  <input type="tel" name="phone" maxLength={40} />
                </label>
                <label>
                  Co potřebujete
                  <textarea name="message" required minLength={10} maxLength={4000} rows={4} />
                </label>
                <label className="consent">
                  <input type="checkbox" name="consent" required />
                  Souhlasím se zpracováním údajů pro účely odpovědi na poptávku.
                </label>
                <button type="submit" className="btn" disabled={isSubmittingLead}>
                  {isSubmittingLead ? "Odesílám..." : "Odeslat poptávku"}
                </button>
                {leadStatus === "success" ? (
                  <p className="form-ok">{leadError || "Děkujeme, ozveme se vám co nejdříve."}</p>
                ) : null}
                {leadStatus === "error" ? <p className="form-error">{leadError}</p> : null}
              </form>
              <div className="hero-actions">
                {appBase ? (
                  <a className="btn" href={appBase}>
                    Přihlásit se
                  </a>
                ) : null}
                <a className="btn secondary" href="mailto:info@stavion.cz">
                  Napsat na info@stavion.cz
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="footer" role="contentinfo">
        <div className="container footer-grid">
          <div>
            <strong style={{ color: "var(--text)" }}>STAVION.cz</strong> — ekosystém pro stavební firmy a řemeslníky
            <div style={{ marginTop: 8, fontSize: "0.9rem" }}>
              {appBase ? (
                <a href={appBase} style={{ fontWeight: 700 }}>
                  Aplikace
                </a>
              ) : null}
              {appBase ? " · " : null}
              <a href="mailto:info@stavion.cz">info@stavion.cz</a>
            </div>
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
            <a href="#funkce">Funkce</a>
            <a href="#proc">Proč STAVION</a>
            <a href="#firmy">Firmy</a>
            <a href="#kontakt">Kontakt</a>
            <a href="#main">Nahoru</a>
          </div>
        </div>
      </footer>
    </>
  );
};

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
