import React, { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { CallableErrorAlert } from "../components/CallableErrorAlert";
import { useCollection, useMembershipDoc, useOrgAdminAccess } from "../hooks";

export const TeamPage = ({ orgId, userUid }: { orgId: string; userUid: string }) => {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "worker">("worker");
  const [targetUid, setTargetUid] = useState("");
  const [targetRole, setTargetRole] = useState<"owner" | "admin" | "worker">("worker");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<unknown>(null);
  const { loading: roleLoading, isOrgAdmin } = useOrgAdminAccess(orgId);
  const memberships = useCollection(
    isOrgAdmin && orgId ? `orgs/${orgId}/memberships` : undefined,
    "createdAt"
  );
  const invites = useCollection(
    isOrgAdmin && orgId ? `orgs/${orgId}/invites` : undefined,
    "createdAt"
  );
  const myMembership = useMembershipDoc(orgId, userUid);
  const membershipRole = String(myMembership?.role ?? "");
  const isOrgOwner = membershipRole === "owner";

  const invite = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage("");
    try {
      const res = await api.inviteMember({ orgId, email, role });
      setMessage(`Pozvánka vytvořena (ID: ${res.inviteId}). Můžete odeslat e-mail níže.`);
      setEmail("");
    } catch (err) {
      setError(err);
    }
  };

  const sendInviteMail = async (inviteId: string) => {
    setError(null);
    setMessage("");
    try {
      await api.sendInviteEmail({ orgId, inviteId });
      setMessage("E-mail s pozvánkou byl odeslán.");
    } catch (err) {
      setError(err);
    }
  };

  const updateRole = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage("");
    try {
      await api.updateMembershipRole({ orgId, targetUid, role: targetRole });
      setMessage("Role byla aktualizována.");
      setTargetUid("");
    } catch (err) {
      setError(err);
    }
  };

  if (roleLoading) {
    return (
      <section className="page-grid">
        <div className="card row">
          <h1>Tým</h1>
          <p className="hint">Ověřuji roli v organizaci…</p>
        </div>
      </section>
    );
  }

  if (!isOrgAdmin) {
    return (
      <section className="page-grid">
        <div className="card">
          <h1>Tým</h1>
          <p className="hint">
            Pozvánky a kompletní přehled členů spravují <strong>vlastník</strong> a <strong>správce</strong>. Jako pracovník
            vidíte níže jen <strong>své členství</strong> (čtení vlastního dokumentu ve Firestore je pravidly povolené).
          </p>
        </div>
        <div className="card inset-card">
          <h3>Vaše členství</h3>
          {myMembership ? (
            <>
              <p>
                Role: <span className="pill">{String(myMembership.role ?? "—")}</span>
              </p>
              <p className="hint">Stav: {String(myMembership.status ?? "—")}</p>
            </>
          ) : (
            <p className="hint">Členství se nepodařilo načíst (ověřte výběr firmy a přihlášení).</p>
          )}
        </div>
        <Link className="btn-secondary-link" to="/">
          Zpět na dashboard
        </Link>
      </section>
    );
  }

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Tým</h1>
      </div>
      <form className="card row" onSubmit={(e) => void invite(e)}>
        <h3>Pozvat člena</h3>
        <div className="row-2">
          <label>
            Email
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </label>
          <label>
            Role
            <select value={role} onChange={(e) => setRole(e.target.value as "admin" | "worker")}>
              <option value="worker">Pracovník</option>
              <option value="admin">Správce</option>
            </select>
          </label>
        </div>
        <button disabled={!orgId}>Odeslat pozvánku</button>
      </form>
      {!myMembership ? (
        <div className="card inset-card">
          <p className="hint">Načítám vaše oprávnění ke změně rolí…</p>
        </div>
      ) : isOrgOwner ? (
        <form className="card row" onSubmit={(e) => void updateRole(e)}>
          <h3>Změna role člena</h3>
          <p className="hint">Podle backendu pouze vlastník organizace může měnit role členů.</p>
          <div className="row-2">
            <label>
              UID člena
              <input value={targetUid} onChange={(e) => setTargetUid(e.target.value)} required />
            </label>
            <label>
              Nová role
              <select
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value as "owner" | "admin" | "worker")}
              >
                <option value="worker">Pracovník</option>
                <option value="admin">Správce</option>
                <option value="owner">Vlastník</option>
              </select>
            </label>
          </div>
          <button disabled={!orgId}>Uložit roli</button>
        </form>
      ) : (
        <div className="card inset-card">
          <h3>Změna role člena</h3>
          <p className="hint">Změnu rolí ostatních členů může provést jen <strong>vlastník</strong> organizace (callable `updateMembershipRole`).</p>
        </div>
      )}
      <div className="card">
        <h3>Aktuální členové</h3>
        <div className="list">
          {memberships.length === 0 && <p className="hint">Zatím žádní členové.</p>}
          {memberships.map((m) => (
            <div key={String(m.id)}>
              {String(m.uid ?? m.id)} - <span className="pill">{String(m.role ?? "n/a")}</span>
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <h3>Pozvánky</h3>
        <p className="hint">U konfigurovaného SMTP odešle e-mail s odkazem (Secret: SMTP_* ve Functions).</p>
        <p className="hint">
          Pozvaný člověk použije odkaz z e-mailu. Bez něj lze stejný úmysl dokončit na stránce{" "}
          <Link to="/pozvanka">Přijmout pozvánku</Link>, pokud doplní query parametry{" "}
          <code>org</code> a <code>invite</code> podle pozvánky níže.
        </p>
        <div className="list">
          {invites.length === 0 && <p className="hint">Žádné pozvánky.</p>}
          {invites.map((inv) => (
            <div key={String(inv.id)} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <span>{String(inv.email)}</span>
              <span className="pill">{String(inv.status)}</span>
              <span className="pill">{String(inv.role)}</span>
              {String(inv.status) === "pending" && (
                <button type="button" className="secondary" onClick={() => void sendInviteMail(String(inv.id))}>
                  Poslat e-mail
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
      {message ? <p className="success">{message}</p> : null}
      <CallableErrorAlert error={error} />
    </section>
  );
};
