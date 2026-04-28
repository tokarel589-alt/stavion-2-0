import React, { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CallableErrorAlert } from "../components/CallableErrorAlert";

export const AcceptInvitePage = ({
  setOrgId
}: {
  setOrgId: (next: string) => void;
}) => {
  const [params] = useSearchParams();
  const orgQ = (params.get("org") ?? "").trim();
  const inviteQ = (params.get("invite") ?? "").trim();
  const [message, setMessage] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  const run = async () => {
    if (!orgQ || !inviteQ) {
      setError("V odkazu chybí org nebo invite.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      const res = await api.acceptInvite({ orgId: orgQ, inviteId: inviteQ });
      setOrgId(res.orgId);
      setMessage(res.alreadyMember ? "Už jste členem této organizace. Org ID nastaveno." : "Jste v týmu. Org ID bylo nastaveno.");
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="page-grid">
      <div className="card row">
        <h1>Pozvánka do firmy</h1>
        <p className="hint">
          Org: {orgQ || "—"} · Invite: {inviteQ || "—"} · Přihlášený e-mail se musí shodovat s pozvánkou.
        </p>
        {(!orgQ || !inviteQ) && (
          <p className="hint">
            Chybí parametry v URL — použijte odkaz z pozvánkového e-mailu (obsahuje <code>?org=…&invite=…</code>). Bez něj
            pozvánku nepřijmete.{" "}
            <Link to="/">Zpět na přehled</Link>.
          </p>
        )}
        <button type="button" onClick={() => void run()} disabled={busy || !orgQ || !inviteQ}>
          {busy ? "Zpracovávám…" : "Přijmout pozvánku"}
        </button>
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
      </div>
    </section>
  );
};
