import React, { FormEvent, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import type { OrgContext } from "../appTypes";
import { CallableErrorAlert } from "../components/CallableErrorAlert";
import { useEntitlements } from "../context/EntitlementsContext";
import { useCollection } from "../hooks";

export const ProjectsPage = ({ orgId, user }: OrgContext) => {
  const { entitlements } = useEntitlements();
  const [params] = useSearchParams();
  const [leadTitle, setLeadTitle] = useState("");
  const [leadCustomer, setLeadCustomer] = useState("");
  const [projectName, setProjectName] = useState("");
  const [status, setStatus] = useState("draft");
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<unknown>(null);
  const leads = useCollection(orgId ? `orgs/${orgId}/leads` : undefined, "createdAt");
  const projects = useCollection(orgId ? `orgs/${orgId}/projects` : undefined, "updatedAt");
  const requestedLeadId = (params.get("lead") ?? "").trim();
  const requestedProjectId = (params.get("project") ?? "").trim();

  useEffect(() => {
    if (!requestedLeadId) return;
    const selected = leads.find((lead) => String(lead.id) === requestedLeadId);
    if (!selected) return;
    setSelectedLeadId(String(selected.id));
    setProjectName((current) => current || String(selected.title ?? ""));
    setLeadTitle(String(selected.title ?? ""));
    setLeadCustomer(String(selected.customerName ?? ""));
  }, [requestedLeadId, leads]);

  const disabled = !orgId || !projectName || (!selectedLeadId && (!leadTitle || !leadCustomer));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage("");
    try {
      let leadId = selectedLeadId;
      if (!leadId) {
        const lead = await api.createLead({
          orgId,
          title: leadTitle,
          customerName: leadCustomer
        });
        leadId = lead.id;
      }
      await api.createProject({
        orgId,
        leadId,
        name: projectName,
        status: status as "draft" | "active" | "done" | "cancelled"
      });
      setLeadTitle("");
      setLeadCustomer("");
      setProjectName("");
      setStatus("draft");
      setSelectedLeadId("");
      setMessage(selectedLeadId ? "Zakázka byla vytvořena z existujícího leadu." : "Lead i zakázka byly vytvořeny.");
    } catch (err) {
      setError(err);
    }
  };

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Zákázky</h1>
        <p className="hint">Uživatel: {user.uid}</p>
      </div>
      <form className="card row" onSubmit={(e) => void submit(e)}>
        <h3>{selectedLeadId ? "Nová zakázka z existujícího leadu" : "Nová zakázka z leadu"}</h3>
        {selectedLeadId ? (
          <div className="hint">
            Používáte vybraný interní lead <strong>{selectedLeadId}</strong>. Pokud chcete vytvořit nový lead, výběr zrušte.
          </div>
        ) : null}
        <div className="row-2">
          <label>
            Název leadu
            <input
              value={leadTitle}
              onChange={(e) => setLeadTitle(e.target.value)}
              required={!selectedLeadId}
              disabled={Boolean(selectedLeadId)}
              placeholder={selectedLeadId ? "Lead je vybrán ze seznamu níže" : ""}
            />
          </label>
          <label>
            Zákazník
            <input
              value={leadCustomer}
              onChange={(e) => setLeadCustomer(e.target.value)}
              required={!selectedLeadId}
              disabled={Boolean(selectedLeadId)}
              placeholder={selectedLeadId ? "Zákazník je dán vybraným leadem" : ""}
            />
          </label>
        </div>
        <div className="row-2">
          <label>
            Název zakázky
            <input value={projectName} onChange={(e) => setProjectName(e.target.value)} required />
          </label>
          <label>
            Stav
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="draft">Draft</option>
              <option value="active">Aktivní</option>
              <option value="done">Dokončena</option>
              <option value="cancelled">Zrušena</option>
            </select>
          </label>
        </div>
        <button disabled={disabled}>Vytvořit</button>
        {selectedLeadId ? (
          <button type="button" className="secondary" onClick={() => setSelectedLeadId("")}>
            Zrušit vybraný lead
          </button>
        ) : null}
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
      </form>
      <div className="card">
        <h3>Aktuální zakázky</h3>
        <div className="list">
          {projects.length === 0 && <p className="hint">Zatím žádná zakázka.</p>}
          {projects.map((item) => (
            <div
              key={String(item.id)}
              style={{
                border: requestedProjectId === String(item.id) ? "1px solid var(--accent)" : undefined,
                borderRadius: requestedProjectId === String(item.id) ? 12 : undefined,
                padding: requestedProjectId === String(item.id) ? 10 : undefined,
                background: requestedProjectId === String(item.id) ? "#fff4ec" : undefined
              }}
            >
              <strong>{String(item.name ?? "Bez názvu")}</strong> <span className="pill">{String(item.status ?? "n/a")}</span>
              <div className="hint">
                {String(item.customerName ?? "Bez zákazníka")}
                {item.customerEmail ? ` · ${String(item.customerEmail)}` : ""}
                {item.customerPhone ? ` · ${String(item.customerPhone)}` : ""}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 8 }}>
                {item.leadId ? (
                  <Link className="btn-secondary-link" to={`/leads?lead=${encodeURIComponent(String(item.leadId))}`}>
                    Otevřít původní lead
                  </Link>
                ) : null}
                <Link className="btn-secondary-link" to={`/documents?project=${encodeURIComponent(String(item.id))}`}>
                  Otevřít dokumenty
                </Link>
                <Link className="btn-secondary-link" to={`/diary?project=${encodeURIComponent(String(item.id))}`}>
                  Stavební deník
                </Link>
                {entitlements?.protocols ? (
                  <Link className="btn-secondary-link" to={`/protocols?project=${encodeURIComponent(String(item.id))}`}>
                    Protokoly
                  </Link>
                ) : null}
                {entitlements?.worklogs ? (
                  <Link className="btn-secondary-link" to={`/worklogs?project=${encodeURIComponent(String(item.id))}`}>
                    Evidence práce
                  </Link>
                ) : null}
                <Link className="btn-secondary-link" to={`/invoices?project=${encodeURIComponent(String(item.id))}`}>
                  Otevřít faktury
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <h3>Interní leady</h3>
        <div className="list">
          {leads.length === 0 && <p className="hint">Zatím žádné interní leady.</p>}
          {leads.map((lead) => (
            <div key={String(lead.id)} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <strong>{String(lead.title ?? "Bez názvu")}</strong>
              <div className="hint">
                {String(lead.customerName ?? "Bez zákazníka")}
                {lead.source ? ` · zdroj ${String(lead.source)}` : ""}
                {lead.sourceLeadId ? ` · sourceLeadId ${String(lead.sourceLeadId)}` : ""}
                {lead.projectId ? ` · projekt ${String(lead.projectName ?? lead.projectId)}` : ""}
              </div>
              <button
                type="button"
                className="secondary"
                disabled={Boolean(lead.projectId)}
                onClick={() => {
                  setSelectedLeadId(String(lead.id));
                  setProjectName(String(lead.title ?? ""));
                  setLeadTitle(String(lead.title ?? ""));
                  setLeadCustomer(String(lead.customerName ?? ""));
                }}
              >
                {lead.projectId ? "Už převeden" : "Použít pro zakázku"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
