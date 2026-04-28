import React, { useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import { api } from "../api";
import { getCallableErrorParts } from "../callableErrors";
import { CallableErrorAlert } from "../components/CallableErrorAlert";

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Platba/webhook ještě nedošla — má smysl zkusit dokončení znovu. */
const isPaymentPendingError = (err: unknown) => {
  const { message, firebaseCode } = getCallableErrorParts(err);
  const m = message.toLowerCase();
  return (
    m.includes("payment is not completed") ||
    m.includes("platba ještě není dokončen") ||
    firebaseCode?.includes("failed-precondition") ||
    m.includes("not completed yet")
  );
};

export const OnboardingPage = ({ user, setOrgId }: { user: User; setOrgId: (next: string) => void }) => {
  const configuredPriceId = import.meta.env.VITE_DEFAULT_STRIPE_PRICE_ID ?? "";
  const [companyName, setCompanyName] = useState("");
  const [contactName, setContactName] = useState("");
  const [companyOrgId, setCompanyOrgId] = useState("");
  const [ico, setIco] = useState("");
  const [dic, setDic] = useState("");
  const [phone, setPhone] = useState("");
  const [website, setWebsite] = useState("");
  const [about, setAbout] = useState("");
  const [priceId, setPriceId] = useState(configuredPriceId);
  const [sessionId, setSessionId] = useState("");
  const [autoCompleting, setAutoCompleting] = useState(false);

  const initialFlowStatus = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("paid") === "1") {
      return "Platba byla dokončena. Dokončuji registraci…";
    }
    if (params.get("cancelled") === "1") {
      return "Platba byla zrušena nebo nedokončena. Můžete to zkusit znovu.";
    }
    return "";
  }, []);
  const [status, setStatus] = useState(initialFlowStatus);
  const [error, setError] = useState<unknown>(null);

  const urls = useMemo(
    () => ({
      successUrl: `${window.location.origin}/onboarding?paid=1&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: `${window.location.origin}/onboarding?cancelled=1`
    }),
    []
  );

  /** Po návratu ze Stripe: doplní session_id z URL a pokusí se dokončit registraci (retry kvůli webhooku). */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sid = params.get("session_id");
    if (params.get("paid") !== "1" || !sid) return;

    setSessionId(sid);
    setAutoCompleting(true);
    setError(null);

    let cancelled = false;

    void (async () => {
      for (let attempt = 0; attempt < 12; attempt++) {
        if (cancelled) return;
        try {
          const result = await api.completePaidRegistration({ sessionId: sid });
          setOrgId(result.orgId);
          setStatus(`Registrace dokončena: ${result.orgId}`);
          window.history.replaceState({}, "", `${window.location.pathname}`);
          setAutoCompleting(false);
          return;
        } catch (err) {
          if (isPaymentPendingError(err)) {
            await sleep(1300);
            continue;
          }
          setError(err);
          setStatus("");
          setAutoCompleting(false);
          return;
        }
      }
      setError(
        "Nepodařilo se dokončit registraci automaticky (platba možná ještě nepropadla webhookem). Zkuste znovu níže."
      );
      setStatus("");
      setAutoCompleting(false);
    })();

    return () => {
      cancelled = true;
    };
  }, [setOrgId]);

  const startCheckout = async () => {
    setError(null);
    try {
      const result = await api.createCheckoutSession({
        orgId: companyOrgId,
        companyName,
        contactName,
        companyEmail: user.email ?? "unknown@example.com",
        ownerUid: user.uid,
        priceId,
        successUrl: urls.successUrl,
        cancelUrl: urls.cancelUrl,
        registrationData: {
          company: {
            ico,
            dic,
            phone,
            website: website || undefined,
            about
          }
        }
      });
      setSessionId(result.sessionId);
      if (result.url) {
        window.location.assign(result.url);
      }
    } catch (err) {
      setError(err);
    }
  };

  const refreshStatus = async () => {
    setError(null);
    try {
      const result = await api.getCheckoutSessionStatus({ sessionId });
      setStatus(`${result.status}/${result.paymentStatus}`);
    } catch (err) {
      setError(err);
    }
  };

  const complete = async () => {
    setError(null);
    try {
      const result = await api.completePaidRegistration({ sessionId });
      setOrgId(result.orgId);
      setStatus(`Registrace dokončena: ${result.orgId}`);
      window.history.replaceState({}, "", `${window.location.pathname}`);
    } catch (err) {
      setError(err);
    }
  };

  return (
    <section className="card row">
      <h1>Onboarding firmy</h1>
      <p className="hint">
        Vyplňte údaje o firmě a spusťte platbu. Po zaplacení vás Stripe vrátí zpět — registraci často dokončíme
        automaticky; ruční kroky jsou v sekci „Pokročilé“ níže.
      </p>
      {configuredPriceId ? (
        <p className="hint">
          Výchozí Stripe Price ID je nastavené v prostředí aplikace. Případně jej upravte v pokročilém bloku pro test
          jiného tarifu.
        </p>
      ) : null}
      <div className="row-2">
        <label>
          Identifikátor organizace
          <input
            value={companyOrgId}
            onChange={(e) => setCompanyOrgId(e.target.value.toLowerCase())}
            placeholder="např. acme-stav"
            autoComplete="off"
          />
        </label>
        <label>
          Název firmy
          <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
        </label>
      </div>
      <p className="hint">Krátký identifikátor firmy v systému: malá písmena, bez mezer (bude součástí interních odkazů).</p>
      <label>
        Kontaktní osoba
        <input value={contactName} onChange={(e) => setContactName(e.target.value)} />
      </label>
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
          <input value={website} onChange={(e) => setWebsite(e.target.value)} />
        </label>
      </div>
      <label>
        O firmě
        <textarea value={about} onChange={(e) => setAbout(e.target.value)} rows={4} />
      </label>
      <button onClick={() => void startCheckout()} disabled={!companyName || !priceId || !companyOrgId || autoCompleting}>
        Spustit platbu (Stripe Checkout)
      </button>
      <p className="hint">
        Po zaplacení vás Stripe přesměruje zpět sem s platbou ověřenou v odkazu — registraci pak často dokončíme
        automaticky.
      </p>
      <details style={{ marginTop: 12 }} open={!configuredPriceId}>
        <summary style={{ cursor: "pointer", fontWeight: 600 }}>
          {configuredPriceId
            ? "Pokročilé: tarif Stripe, session a ruční dokončení"
            : "Stripe priceId a ruční dokončení (vyplňte priceId nebo nastavte VITE_DEFAULT_STRIPE_PRICE_ID)"}
        </summary>
        <div className="row-2" style={{ marginTop: 12 }}>
          <label>
            Stripe priceId
            <input value={priceId} onChange={(e) => setPriceId(e.target.value)} placeholder="price_xxx" />
          </label>
        </div>
        <label>
          Session ID (pouze pokud se nepřenesl z návratu ze Stripe)
          <input value={sessionId} onChange={(e) => setSessionId(e.target.value)} placeholder="cs_..." />
        </label>
        <div className="row-2" style={{ marginTop: 8 }}>
          <button className="secondary" type="button" onClick={() => void refreshStatus()} disabled={!sessionId || autoCompleting}>
            Ověřit stav platby
          </button>
          <button type="button" onClick={() => void complete()} disabled={!sessionId || autoCompleting}>
            Dokončit registraci
          </button>
        </div>
      </details>
      {autoCompleting && <p className="hint">Čekám na potvrzení platby…</p>}
      {status && <p className="success">{status}</p>}
      <CallableErrorAlert error={error} />
    </section>
  );
};
