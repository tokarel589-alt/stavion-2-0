import React, { FormEvent, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CallableErrorAlert } from "../components/CallableErrorAlert";
import { useCollection } from "../hooks";

export const LeadsPage = ({ orgId }: { orgId: string }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [title, setTitle] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [listQuery, setListQuery] = useState("");
  const [linkFilter, setLinkFilter] = useState<"all" | "unlinked" | "linked">("all");
  const leads = useCollection(orgId ? `orgs/${orgId}/leads` : undefined, "createdAt");
  const projects = useCollection(orgId ? `orgs/${orgId}/projects` : undefined, "updatedAt");
  const requestedLeadId = (params.get("lead") ?? "").trim();

  const projectByLeadId = new Map(
    projects
      .filter((project) => project.leadId)
      .map((project) => [String(project.leadId), project] as const)
  );

  const filteredLeads = useMemo(() => {
    const q = listQuery.trim().toLowerCase();
    const isLinked = (lead: Record<string, unknown>) =>
      lead.projectId != null || projects.some((p) => String(p.leadId) === String(lead.id));

    return leads.filter((lead) => {
      const linked = isLinked(lead);
      if (linkFilter === "unlinked" && linked) return false;
      if (linkFilter === "linked" && !linked) return false;
      if (!q) return true;
      const blob = [lead.title, lead.customerName, lead.customerEmail, lead.customerPhone, lead.notes, lead.source]
        .map((x) => (x != null ? String(x).toLowerCase() : ""))
        .join("\n");
      return blob.includes(q);
    });
  }, [leads, projects, listQuery, linkFilter]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage("");
    try {
      await api.createLead({
        orgId,
        title,
        customerName,
        customerEmail: customerEmail || undefined,
        customerPhone: customerPhone || undefined,
        notes: notes || undefined
      });
      setTitle("");
      setCustomerName("");
      setCustomerEmail("");
      setCustomerPhone("");
      setNotes("");
      setMessage("Lead byl vytvořen.");
    } catch (err) {
      setError(err);
    }
  };

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Leady</h1>
        <p className="hint">Interní pipeline firemních poptávek a obchodních příležitostí.</p>
      </div>
      <form className="card row" onSubmit={(e) => void submit(e)}>
        <h3>Nový interní lead</h3>
        <div className="row-2">
          <label>
            Název leadu
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
          <label>
            Zákazník
            <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} required />
          </label>
        </div>
        <div className="row-2">
          <label>
            E-mail
            <input type="email" value={customerEmail} onChange={(e) => setCustomerEmail(e.target.value)} />
          </label>
          <label>
            Telefon
            <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
          </label>
        </div>
        <label>
          Poznámka
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
        </label>
        <button disabled={!orgId}>Vytvořit lead</button>
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
      </form>
      <div className="card row">
        <h3>Seznam interních leadů</h3>
        <div className="row-2">
          <label>
            Hledat v textu
            <input
              value={listQuery}
              onChange={(e) => setListQuery(e.target.value)}
              placeholder="Název, zákazník, e-mail, poznámka…"
              aria-label="Filtrovat leady podle textu"
            />
          </label>
          <label>
            Napojení na zakázku
            <select
              value={linkFilter}
              onChange={(e) => setLinkFilter(e.target.value as "all" | "unlinked" | "linked")}
              aria-label="Filtrovat podle napojení na zakázku"
            >
              <option value="all">Všechny</option>
              <option value="unlinked">Jen bez zakázky (čekají na převod)</option>
              <option value="linked">Jen se zakázkou</option>
            </select>
          </label>
        </div>
        <p className="hint">
          {leads.length === 0
            ? "Žádné leady k zobrazení."
            : filteredLeads.length === leads.length
              ? `Zobrazeno všech ${leads.length} leadů.`
              : `Zobrazeno ${filteredLeads.length} z ${leads.length} leadů.`}
        </p>
        <div className="list">
          {leads.length === 0 && <p className="hint">Zatím žádné interní leady.</p>}
          {leads.length > 0 && filteredLeads.length === 0 && (
            <p className="hint">Žádný lead neodpovídá zadanému filtru.</p>
          )}
          {filteredLeads.map((lead) => {
            const linkedToProject = lead.projectId != null || projectByLeadId.has(String(lead.id));
            const projectFromLead = projectByLeadId.get(String(lead.id));
            const resolvedProjectId =
              lead.projectId != null ? String(lead.projectId) : projectFromLead ? String(projectFromLead.id) : "";
            return (
            <div
              key={String(lead.id)}
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 8,
                alignItems: "center",
                border: requestedLeadId === String(lead.id) ? "1px solid var(--accent)" : undefined,
                borderRadius: requestedLeadId === String(lead.id) ? 12 : undefined,
                padding: requestedLeadId === String(lead.id) ? 10 : undefined,
                background: requestedLeadId === String(lead.id) ? "#fff4ec" : undefined
              }}
            >
              <strong>{String(lead.title ?? "Bez názvu")}</strong>
              <div className="hint">
                {String(lead.customerName ?? "Bez zákazníka")}
                {lead.customerEmail ? ` · ${String(lead.customerEmail)}` : ""}
                {lead.customerPhone ? ` · ${String(lead.customerPhone)}` : ""}
                {lead.source ? ` · zdroj ${String(lead.source)}` : ""}
                {(lead.projectId || projectByLeadId.has(String(lead.id)))
                  ? ` · navázán na zakázku ${String(
                      lead.projectName ??
                        projectByLeadId.get(String(lead.id))?.name ??
                        lead.projectId ??
                        projectByLeadId.get(String(lead.id))?.id ??
                        ""
                    )}`
                  : ""}
              </div>
              {lead.notes ? <p style={{ margin: "6px 0 0" }}>{String(lead.notes)}</p> : null}
              <button
                type="button"
                className="secondary"
                disabled={linkedToProject}
                onClick={() => navigate(`/projects?lead=${encodeURIComponent(String(lead.id))}`)}
              >
                {linkedToProject ? "Už převeden" : "Převést na zakázku"}
              </button>
              {resolvedProjectId ? (
                <>
                  <Link className="btn-secondary-link" to={`/projects?project=${encodeURIComponent(resolvedProjectId)}`}>
                    Otevřít zakázku
                  </Link>
                  <Link className="btn-secondary-link" to={`/diary?project=${encodeURIComponent(resolvedProjectId)}`}>
                    Stavební deník
                  </Link>
                </>
              ) : null}
            </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
