import React, { FormEvent, useEffect, useMemo, useState } from "react";
import {
  getPublicProfileReadinessErrors,
  normalizePublicProfileListFromCommaField
} from "@stavion/shared";
import { api, type OrgEntitlements } from "../api";
import { CallableErrorAlert } from "../components/CallableErrorAlert";
import { useEntitlements } from "../context/EntitlementsContext";
import { useOrgDoc } from "../hooks";

const licenseSourceLabel = (source: OrgEntitlements["source"]) => {
  switch (source) {
    case "explicit":
      return "ruční pole na organizaci (licensePlan / licenseOffer)";
    case "price_map":
      return "mapa Stripe price ID (STAVION_STRIPE_PRICE_LICENSE_MAP)";
    case "price_id":
      return "heuristika z textu price ID";
    default:
      return "výchozí (Basic)";
  }
};

const parseCsv = (value: string) =>
  value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const parsePortfolioLines = (value: string) =>
  value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [title, location, summary] = line.split("|").map((item) => item.trim());
      return {
        title,
        location: location || undefined,
        summary: summary || undefined
      };
    })
    .filter((item) => item.title);

export const SettingsPage = ({ orgId }: { orgId: string }) => {
  const { entitlements, refresh, hasOrgId } = useEntitlements();
  const org = useOrgDoc(orgId);
  const [name, setName] = useState("");
  const [contactName, setContactName] = useState("");
  const [ico, setIco] = useState("");
  const [dic, setDic] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [about, setAbout] = useState("");
  const [slug, setSlug] = useState("");
  const [headline, setHeadline] = useState("");
  const [aboutShort, setAboutShort] = useState("");
  const [locations, setLocations] = useState("");
  const [trades, setTrades] = useState("");
  const [certifications, setCertifications] = useState("");
  const [partnerBadges, setPartnerBadges] = useState("");
  const [referenceNote, setReferenceNote] = useState("");
  const [portfolioProjects, setPortfolioProjects] = useState("");
  const [galleryImageUrls, setGalleryImageUrls] = useState("");
  const [publicEmail, setPublicEmail] = useState("");
  const [publicPhone, setPublicPhone] = useState("");
  const [publicWebsite, setPublicWebsite] = useState("");
  const [visibilityState, setVisibilityState] = useState<"draft" | "published">("draft");
  const [publicMessage, setPublicMessage] = useState("");
  const [publicError, setPublicError] = useState<unknown>(null);
  const [savingPublicProfile, setSavingPublicProfile] = useState(false);
  const [billingReason, setBillingReason] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  const includedModules = entitlements
    ? [
        ["Veřejný listing", entitlements.licenseModules.publicListing],
        ["CRM a zakázky", entitlements.licenseModules.crmCore],
        ["Tým", entitlements.licenseModules.team],
        ["Dokumenty", entitlements.licenseModules.documents],
        ["Fakturace", entitlements.licenseModules.invoicing],
        ["Deník", entitlements.licenseModules.diary],
        ["Protokoly", entitlements.licenseModules.protocols],
        ["Evidence práce", entitlements.licenseModules.worklogs],
        ["Analytika", entitlements.licenseModules.analytics]
      ]
    : [];

  useEffect(() => {
    if (!org) return;
    setName(String(org.name ?? ""));
    setContactName(String(org.contactName ?? ""));
    setIco(String(org.ico ?? ""));
    setDic(String(org.dic ?? ""));
    setPhone(String(org.phone ?? ""));
    setWebsite(String(org.website ?? ""));
    setAbout(String(org.about ?? ""));
    const publicProfile = (org.publicProfile as Record<string, unknown> | undefined) ?? {};
    setSlug(String(publicProfile.slug ?? ""));
    setHeadline(String(publicProfile.headline ?? ""));
    setAboutShort(String(publicProfile.aboutShort ?? ""));
    setLocations(Array.isArray(publicProfile.locations) ? (publicProfile.locations as string[]).join(", ") : "");
    setTrades(Array.isArray(publicProfile.trades) ? (publicProfile.trades as string[]).join(", ") : "");
    setCertifications(Array.isArray(publicProfile.certifications) ? (publicProfile.certifications as string[]).join(", ") : "");
    setPartnerBadges(Array.isArray(publicProfile.partnerBadges) ? (publicProfile.partnerBadges as string[]).join(", ") : "");
    setReferenceNote(String(publicProfile.referenceNote ?? ""));
    setPortfolioProjects(
      Array.isArray(publicProfile.portfolioProjects)
        ? (publicProfile.portfolioProjects as Array<Record<string, unknown>>)
            .map((item) => [String(item.title ?? ""), String(item.location ?? ""), String(item.summary ?? "")].filter(Boolean).join(" | "))
            .join("\n")
        : ""
    );
    setGalleryImageUrls(Array.isArray(publicProfile.galleryImageUrls) ? (publicProfile.galleryImageUrls as string[]).join("\n") : "");
    setPublicEmail(String(publicProfile.publicEmail ?? ""));
    setPublicPhone(String(publicProfile.publicPhone ?? ""));
    setPublicWebsite(String(publicProfile.publicWebsite ?? ""));
    setVisibilityState(String(publicProfile.visibilityState ?? "draft") === "published" ? "published" : "draft");
  }, [orgId, org]);

  /** Jedna pravda jako Cloud Functions (`@stavion/shared`) — živě podle polí + stejné normalizace řetězců jako po uložení. */
  const liveReadinessErrors = useMemo(
    () =>
      getPublicProfileReadinessErrors(
        { name },
        {
          slug,
          locations: normalizePublicProfileListFromCommaField(locations),
          trades: normalizePublicProfileListFromCommaField(trades),
          visibilityState
        },
        entitlements
      ),
    [entitlements, name, slug, locations, trades, visibilityState]
  );

  const livePublicReady = liveReadinessErrors.length === 0;

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    setSaving(true);
    setError(null);
    setMessage("");
    try {
      await api.updateOrgProfile({
        orgId,
        name,
        contactName: contactName || undefined,
        ico: ico || undefined,
        dic: dic || undefined,
        phone: phone || undefined,
        website: website || undefined,
        about: about || undefined
      });
      setMessage("Profil byl uložen do cloudu.");
      await refresh();
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const savePublicProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId) return;
    setSavingPublicProfile(true);
    setPublicError(null);
    setPublicMessage("");
    try {
      const result = await api.updatePublicCompanyProfile({
        orgId,
        slug,
        headline: headline || undefined,
        aboutShort: aboutShort || undefined,
        locations: locations
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        trades: trades
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        certifications: certifications
          ? parseCsv(certifications)
          : [],
        partnerBadges: partnerBadges
          ? parseCsv(partnerBadges)
          : [],
        referenceNote: referenceNote || undefined,
        portfolioProjects: parsePortfolioLines(portfolioProjects),
        galleryImageUrls: galleryImageUrls
          .split("\n")
          .map((item) => item.trim())
          .filter(Boolean),
        publicEmail: publicEmail || undefined,
        publicPhone: publicPhone || undefined,
        publicWebsite: publicWebsite || undefined,
        visibilityState
      });
      setPublicMessage(
        result.listedPublicly
          ? "Veřejný profil je publikovaný a firma je připravená pro veřejné zobrazení."
          : "Veřejný profil byl uložen."
      );
      await refresh();
    } catch (err) {
      setPublicError(err);
    } finally {
      setSavingPublicProfile(false);
    }
  };

  const suspendOrg = async () => {
    setError(null);
    setMessage("");
    try {
      await api.adminSetOrgBillingState({
        orgId,
        state: "suspended",
        reason: billingReason || "Manuální admin zásah"
      });
      setMessage("Billing stav byl změněn.");
      await refresh();
    } catch (err) {
      setError(err);
    }
  };

  if (!hasOrgId) {
    return (
      <section className="page-grid">
        <div className="card row">
          <h1>Nastavení</h1>
          <p className="hint">Vyberte firmu v horním výběru nebo dokončete onboarding.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Nastavení</h1>
        <p className="hint">
          {org?.billingState != null && (
            <>
              Stav předplatného: <strong>{String(org.billingState)}</strong>
              {org.subscriptionStatus != null ? ` · ${String(org.subscriptionStatus)}` : ""}
            </>
          )}
        </p>
        {entitlements ? (
          <div className="list">
            <p className="hint">
              Licence: <strong>{entitlements.plan}</strong> · nabídka <strong>{entitlements.offer}</strong>
            </p>
            <p className="hint">
              Zdroj licence: <strong>{licenseSourceLabel(entitlements.source)}</strong>
            </p>
            <p className="hint">
              Veřejná viditelnost:{" "}
              <strong>
                {visibilityState === "published" && livePublicReady && entitlements.publicListing
                  ? "aktivní"
                  : entitlements.publicListing
                    ? "připravená"
                    : "neaktivní"}
              </strong>
            </p>
            <p className="hint">
              Stav veřejného profilu:{" "}
              <strong>{visibilityState === "published" ? "publikovaný" : "rozpracovaný"}</strong>
            </p>
            <p className="hint">
              Workspace podle billingu: <strong>{entitlements.billingAllowsWorkspace ? "aktivní" : "blokovaný"}</strong>
            </p>
            {slug.trim() ? (
              <p className="hint">
                Veřejný slug: <strong>{slug.trim()}</strong>
              </p>
            ) : null}
            <div className="card inset-card">
              <strong>Moduly v licenci</strong>
              <div className="module-grid">
                {includedModules.map(([label, enabled]) => (
                  <span key={label} className={`module-pill ${enabled ? "enabled" : "disabled"}`}>
                    {label}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </div>
      <form className="card row" onSubmit={(e) => void saveProfile(e)}>
        <h3>Firemní profil (server)</h3>
        <div className="row-2">
          <label>
            Název firmy
            <input value={name} onChange={(e) => setName(e.target.value)} required />
          </label>
          <label>
            Kontaktní osoba
            <input value={contactName} onChange={(e) => setContactName(e.target.value)} />
          </label>
        </div>
        <div className="row-2">
          <label>
            IČO
            <input value={ico} onChange={(e) => setIco(e.target.value)} />
          </label>
          <label>
            DIČ
            <input value={dic} onChange={(e) => setDic(e.target.value)} />
          </label>
        </div>
        <div className="row-2">
          <label>
            Telefon
            <input value={phone} onChange={(e) => setPhone(e.target.value)} />
          </label>
          <label>
            Web
            <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" />
          </label>
        </div>
        <label>
          O firmě
          <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={3} />
        </label>
        <button type="submit" disabled={!orgId || saving}>
          {saving ? "Ukládám…" : "Uložit profil"}
        </button>
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
      </form>
      <form className="card row" onSubmit={(e) => void savePublicProfile(e)}>
        <h3>Veřejný profil firmy</h3>
        <p className="hint">
          Tato část řídí, jak bude firma jednou vidět ve veřejném katalogu STAVIONu. Lokality a obory oddělujte čárkou.
        </p>
        <div className="row-2">
          <label>
            Veřejná URL firmy
            <input value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="např. stavitel-praha" required />
          </label>
          <label>
            Stav profilu
            <select value={visibilityState} onChange={(e) => setVisibilityState(e.target.value === "published" ? "published" : "draft")}>
              <option value="draft">Draft</option>
              <option value="published">Published</option>
            </select>
          </label>
        </div>
        <label>
          Krátký headline
          <input
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="např. Rekonstrukce, TZB a realizace pro Prahu a okolí"
          />
        </label>
        <label>
          Stručný popis firmy
          <textarea value={aboutShort} onChange={(e) => setAboutShort(e.target.value)} rows={3} />
        </label>
        <div className="row-2">
          <label>
            Lokality
            <input value={locations} onChange={(e) => setLocations(e.target.value)} placeholder="Praha, Střední Čechy" />
          </label>
          <label>
            Obory
            <input value={trades} onChange={(e) => setTrades(e.target.value)} placeholder="Rekonstrukce, Voda, Topení" />
          </label>
        </div>
        <div className="row-2">
          <label>
            Certifikace / oprávnění
            <input value={certifications} onChange={(e) => setCertifications(e.target.value)} placeholder="Čechem ověřeno, Revize, ISO" />
          </label>
          <label>
            Partner badge
            <input value={partnerBadges} onChange={(e) => setPartnerBadges(e.target.value)} placeholder="Hlavní partner, Ověřený dodavatel" />
          </label>
        </div>
        <label>
          Krátká reference / důkaz důvěry
          <input
            value={referenceNote}
            onChange={(e) => setReferenceNote(e.target.value)}
            placeholder="např. 120+ realizací, tým 8 lidí, specializace na rekonstrukce"
          />
        </label>
        <label>
          Portfolio realizací
          <textarea
            value={portfolioProjects}
            onChange={(e) => setPortfolioProjects(e.target.value)}
            rows={4}
            placeholder={"Každý řádek: Název | Lokalita | Stručný popis\nNapř. Rekonstrukce bytu | Praha 6 | Kompletní realizace na klíč"}
          />
        </label>
        <label>
          Galerie realizací
          <textarea
            value={galleryImageUrls}
            onChange={(e) => setGalleryImageUrls(e.target.value)}
            rows={3}
            placeholder={"Každý řádek jedna URL fotky\nhttps://..."}
          />
        </label>
        <div className="row-2">
          <label>
            Veřejný e-mail
            <input value={publicEmail} onChange={(e) => setPublicEmail(e.target.value)} />
          </label>
          <label>
            Veřejný telefon
            <input value={publicPhone} onChange={(e) => setPublicPhone(e.target.value)} />
          </label>
        </div>
        <label>
          Veřejný web
          <input value={publicWebsite} onChange={(e) => setPublicWebsite(e.target.value)} placeholder="https://" />
        </label>
        {livePublicReady ? (
          <p className="success">
            Profil je připravený pro katalog. Pokud je licence aktivní a profil je publikovaný, firma se může zobrazit veřejně.
          </p>
        ) : null}
        {liveReadinessErrors.length > 0 ? (
          <div className="card inset-card">
            <strong>Co ještě brání veřejnému zobrazení</strong>
            <p className="hint" style={{ marginTop: 6 }}>
              Podle aktuálních polí ve formuláři — po uložení se stav znovu ověří na serveru.
            </p>
            <ul className="simple-list">
              {liveReadinessErrors.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        ) : null}
        <div className="card inset-card">
          <strong>Náhled veřejné vizitky</strong>
          <div className="list" style={{ marginTop: 8 }}>
            <div>
              <strong>{name || "Název firmy"}</strong>
              <p className="hint">{headline || aboutShort || "Sem se promítne headline nebo stručný popis firmy."}</p>
            </div>
            <p className="hint">
              Lokality: <strong>{locations || "zatím nevyplněno"}</strong>
            </p>
            <p className="hint">
              Obory: <strong>{trades || "zatím nevyplněno"}</strong>
            </p>
            <p className="hint">
              Certifikace: <strong>{certifications || "zatím nevyplněno"}</strong>
            </p>
            <p className="hint">
              Partner badge: <strong>{partnerBadges || "zatím nevyplněno"}</strong>
            </p>
            <p className="hint">
              Reference note: <strong>{referenceNote || "zatím nevyplněno"}</strong>
            </p>
            <p className="hint">
              Portfolio: <strong>{parsePortfolioLines(portfolioProjects).length || 0} položek</strong>
            </p>
            <p className="hint">
              Galerie: <strong>{galleryImageUrls.split("\n").map((item) => item.trim()).filter(Boolean).length || 0} fotek</strong>
            </p>
            <p className="hint">
              Kontakt: <strong>{publicPhone || publicEmail || publicWebsite || "zatím nevyplněno"}</strong>
            </p>
            {slug ? (
              <p className="hint">
                Sdílitelný detail firmy poběží pod parametrem <strong>?firma={slug}</strong>
              </p>
            ) : null}
          </div>
        </div>
        <button type="submit" disabled={!orgId || savingPublicProfile}>
          {savingPublicProfile ? "Ukládám veřejný profil…" : "Uložit veřejný profil"}
        </button>
        {publicMessage && <p className="success">{publicMessage}</p>}
        <CallableErrorAlert error={publicError} />
      </form>
      <div className="card row">
        <h3>Admin billing override</h3>
        <p className="hint">Vyžaduje custom claim stavion_admin u účtu.</p>
        <label>
          Důvod
          <input value={billingReason} onChange={(e) => setBillingReason(e.target.value)} />
        </label>
        <button type="button" onClick={() => void suspendOrg()} disabled={!orgId}>
          Nastavit billing = suspended
        </button>
      </div>
    </section>
  );
};
