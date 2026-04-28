import React, { FormEvent, useEffect, useState } from "react";
import { api, type AdminPublicLead, type PublicLeadRiskLevel, type PublicLeadStatus } from "../api";
import { CallableErrorAlert } from "../components/CallableErrorAlert";

const formatTimestamp = (value: unknown) => {
  if (!value) return "—";
  if (typeof value === "string") return value;
  if (typeof value === "object" && value !== null && "seconds" in value) {
    const seconds = Number((value as { seconds?: unknown }).seconds);
    if (!Number.isNaN(seconds)) {
      return new Date(seconds * 1000).toLocaleString("cs-CZ");
    }
  }
  return String(value);
};

export const AdminPublicLeadsPage = ({ orgId }: { orgId: string }) => {
  const [statusFilter, setStatusFilter] = useState<"" | PublicLeadStatus>("");
  const [riskFilter, setRiskFilter] = useState<"" | PublicLeadRiskLevel>("");
  const [cursorLeadId, setCursorLeadId] = useState("");
  const [leads, setLeads] = useState<AdminPublicLead[]>([]);
  const [nextCursorLeadId, setNextCursorLeadId] = useState<string | null>(null);
  const [selectedLeadId, setSelectedLeadId] = useState("");
  const [nextStatus, setNextStatus] = useState<PublicLeadStatus>("contacted");
  const [statusNote, setStatusNote] = useState("");
  const [promoteLeadId, setPromoteLeadId] = useState("");
  const [promoteTitle, setPromoteTitle] = useState("");
  const [promoteNotes, setPromoteNotes] = useState("");
  const [metrics, setMetrics] = useState<{ total: number; latestLeadAt: unknown; byStatus: Record<string, number> } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [message, setMessage] = useState("");

  const load = async (overrideCursor?: string) => {
    setBusy(true);
    setError(null);
    try {
      const [list, summary] = await Promise.all([
        api.adminListPublicLeads({
          limit: 20,
          status: statusFilter || undefined,
          riskLevel: riskFilter || undefined,
          cursorLeadId: overrideCursor || cursorLeadId || undefined
        }),
        api.adminGetPublicLeadMetrics({ days: 30 })
      ]);
      setLeads(list.leads);
      setNextCursorLeadId(list.nextCursorLeadId);
      setMetrics(summary);
      if (!selectedLeadId && list.leads[0]?.id) {
        setSelectedLeadId(list.leads[0].id);
        setPromoteLeadId(list.leads[0].id);
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const updateStatus = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedLeadId) {
      setError("Vyberte lead.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      const result = await api.adminUpdatePublicLeadStatus({
        leadId: selectedLeadId,
        status: nextStatus,
        note: statusNote || undefined,
        requestId: `${selectedLeadId}-${nextStatus}-${Date.now()}`
      });
      setMessage(`Lead byl přepnut na ${result.status}.`);
      setStatusNote("");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const promoteLead = async (e: FormEvent) => {
    e.preventDefault();
    if (!promoteLeadId || !orgId) {
      setError("Vyplňte Org ID nahoře a vyberte lead k převodu.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      const result = await api.adminPromotePublicLeadToOrgLead({
        leadId: promoteLeadId,
        orgId,
        title: promoteTitle || undefined,
        notes: promoteNotes || undefined
      });
      setMessage(
        result.alreadyPromoted
          ? `Lead už byl dříve převeden do org leadu ${result.orgLeadId}.`
          : `Lead byl převeden do organizace ${orgId} jako ${result.orgLeadId}.`
      );
      setPromoteTitle("");
      setPromoteNotes("");
      await load();
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Admin leady z webu</h1>
        <p className="hint">
          Tohle je most mezi veřejným formulářem a interním CRM. Vyžaduje účet s claimem <strong>stavion_admin</strong>.
        </p>
      </div>
      <div className="row-2">
        <div className="card">
          <h3>Rychlý přehled (30 dní)</h3>
          <p><strong>Celkem:</strong> {metrics?.total ?? "—"}</p>
          <p><strong>Poslední lead:</strong> {formatTimestamp(metrics?.latestLeadAt)}</p>
          <p className="hint">
            New: {metrics?.byStatus?.new ?? 0} · Contacted: {metrics?.byStatus?.contacted ?? 0} · Qualified: {metrics?.byStatus?.qualified ?? 0}
          </p>
          <p className="hint">
            Won: {metrics?.byStatus?.won ?? 0} · Lost: {metrics?.byStatus?.lost ?? 0}
          </p>
        </div>
        <form className="card row" onSubmit={(e) => void updateStatus(e)}>
          <h3>Změna stavu leadu</h3>
          <label>
            Lead ID
            <input value={selectedLeadId} onChange={(e) => setSelectedLeadId(e.target.value)} placeholder="Vyberte ze seznamu nebo vložte ID" />
          </label>
          <div className="row-2">
            <label>
              Nový stav
              <select value={nextStatus} onChange={(e) => setNextStatus(e.target.value as PublicLeadStatus)}>
                <option value="contacted">Contacted</option>
                <option value="qualified">Qualified</option>
                <option value="won">Won</option>
                <option value="lost">Lost</option>
                <option value="new">New</option>
              </select>
            </label>
            <label>
              Poznámka
              <input value={statusNote} onChange={(e) => setStatusNote(e.target.value)} placeholder="u won/lost povinné" />
            </label>
          </div>
          <button type="submit" disabled={busy || !selectedLeadId}>Uložit stav</button>
        </form>
      </div>
      <div className="row-2">
        <form
          className="card row"
          onSubmit={(e) => {
            e.preventDefault();
            void load();
          }}
        >
          <h3>Filtry a načtení</h3>
          <div className="row-2">
            <label>
              Stav
              <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "" | PublicLeadStatus)}>
                <option value="">Všechny</option>
                <option value="new">New</option>
                <option value="contacted">Contacted</option>
                <option value="qualified">Qualified</option>
                <option value="won">Won</option>
                <option value="lost">Lost</option>
              </select>
            </label>
            <label>
              Riziko
              <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value as "" | PublicLeadRiskLevel)}>
                <option value="">Všechna</option>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>
          </div>
          <label>
            Cursor lead ID (volitelné)
            <input value={cursorLeadId} onChange={(e) => setCursorLeadId(e.target.value)} placeholder="Pro ruční stránkování" />
          </label>
          <div className="row-2">
            <button type="submit" disabled={busy}>{busy ? "Načítám…" : "Načíst leady"}</button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setCursorLeadId(nextCursorLeadId ?? "");
                if (nextCursorLeadId) {
                  void load(nextCursorLeadId);
                }
              }}
              disabled={busy || !nextCursorLeadId}
            >
              Další stránka
            </button>
          </div>
          {nextCursorLeadId && <p className="hint">Next cursor: {nextCursorLeadId}</p>}
        </form>
        <form className="card row" onSubmit={(e) => void promoteLead(e)}>
          <h3>Převod do interního leadu</h3>
          <p className="hint">Použije aktuální Org ID z horní lišty. To je cílová organizace.</p>
          <label>
            Lead ID
            <input value={promoteLeadId} onChange={(e) => setPromoteLeadId(e.target.value)} placeholder="Lead z veřejného formuláře" />
          </label>
          <label>
            Název interního leadu
            <input value={promoteTitle} onChange={(e) => setPromoteTitle(e.target.value)} placeholder="Volitelné, jinak se doplní automaticky" />
          </label>
          <label>
            Poznámka navíc
            <textarea value={promoteNotes} onChange={(e) => setPromoteNotes(e.target.value)} rows={3} />
          </label>
          <button type="submit" disabled={busy || !promoteLeadId || !orgId}>Převést do org leadu</button>
        </form>
      </div>
      <div className="card">
        <h3>Seznam veřejných leadů</h3>
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
        <div className="list">
          {leads.length === 0 && <p className="hint">Zatím nic nenačteno nebo účet nemá admin claim.</p>}
          {leads.map((lead) => (
            <div
              key={lead.id}
              style={{
                border: "1px solid var(--border)",
                borderRadius: 12,
                padding: 12,
                background: selectedLeadId === lead.id ? "#fff4ec" : "transparent"
              }}
            >
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 6 }}>
                <strong>{lead.companyName || lead.contactName || "Bez názvu"}</strong>
                <span className="pill">{lead.status}</span>
                <span className="pill">risk {lead.riskLevel}</span>
                <span className="pill">{lead.id}</span>
              </div>
              <div className="hint">
                {lead.contactName || "—"} · {lead.email || "bez e-mailu"} · {lead.phone || "bez telefonu"}
              </div>
              <p style={{ margin: "8px 0" }}>{lead.message || "Bez zprávy."}</p>
              <div className="hint">Vytvořeno: {formatTimestamp(lead.createdAt)}</div>
              {lead.riskFlags.length > 0 && <div className="hint">Signály: {lead.riskFlags.join(", ")}</div>}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginTop: 10 }}>
                <button
                  type="button"
                  className="secondary"
                  onClick={() => {
                    setSelectedLeadId(lead.id);
                    setPromoteLeadId(lead.id);
                    setNextStatus(lead.status === "new" ? "contacted" : lead.status);
                  }}
                >
                  Vybrat
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
