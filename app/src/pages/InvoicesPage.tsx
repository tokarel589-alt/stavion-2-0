import React, { FormEvent, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CallableErrorAlert } from "../components/CallableErrorAlert";
import { useCollection, useOrgAdminAccess } from "../hooks";

export const InvoicesPage = ({ orgId }: { orgId: string }) => {
  const [params] = useSearchParams();
  const [projectId, setProjectId] = useState("");
  const [amount, setAmount] = useState("0");
  const [dueDate, setDueDate] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<unknown>(null);
  const { loading: roleLoading, isOrgAdmin } = useOrgAdminAccess(orgId);
  const invoices = useCollection(
    isOrgAdmin && orgId ? `orgs/${orgId}/invoices` : undefined,
    "issuedAt"
  );
  const projects = useCollection(orgId ? `orgs/${orgId}/projects` : undefined, "updatedAt");
  const projectById = new Map(projects.map((project) => [String(project.id), project] as const));
  const requestedProjectId = (params.get("project") ?? "").trim();

  React.useEffect(() => {
    if (!requestedProjectId) return;
    setProjectId(requestedProjectId);
  }, [requestedProjectId]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage("");
    try {
      const issueDate = new Date().toISOString().slice(0, 10);
      await api.createInvoice({
        orgId,
        projectId,
        issueDate,
        dueDate,
        amountCzk: Number(amount),
        vatRate: 21
      });
      setMessage("Faktura byla vytvořena.");
      setProjectId("");
      setAmount("0");
      setDueDate("");
    } catch (err) {
      setError(err);
    }
  };

  if (roleLoading) {
    return (
      <section className="page-grid">
        <div className="card row">
          <h1>Faktury</h1>
          <p className="hint">Ověřuji roli v organizaci…</p>
        </div>
      </section>
    );
  }

  if (!isOrgAdmin) {
    return (
      <section className="page-grid">
        <div className="card module-locked">
          <h1>Faktury</h1>
          <p className="hint">
            Výpis faktur v databázi a jejich tvorba jsou v STAVIONu vyhrazeny rolím <strong>vlastník</strong> a <strong>správce</strong>.
            Jako pracovník máte přístup např. k zakázkám a deníku podle licence.
          </p>
          <Link className="link-button-primary" to="/projects">
            Přejít na zakázky
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Faktury</h1>
        <p className="hint">
          Faktury jsou vázané na zakázku; číst a vytvářet je mohou jen vlastník a správce (soulad s pravidly databáze).
        </p>
        <p className="hint">Pod řádkem faktury jsou odkazy na detail zakázky, dokumenty a deník.</p>
      </div>
      <form className="card row" onSubmit={(e) => void submit(e)}>
        <div className="row-2">
          <label>
            Zakázka
            <select value={projectId} onChange={(e) => setProjectId(e.target.value)} required>
              <option value="">Vyberte zakázku</option>
              {projects.map((project) => (
                <option key={String(project.id)} value={String(project.id)}>
                  {String(project.name ?? project.id)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Částka CZK
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} required />
          </label>
        </div>
        {projectId ? (
          <p className="hint">
            <Link className="btn-secondary-link" to={`/projects?project=${encodeURIComponent(projectId)}`}>
              Otevřít zakázku
            </Link>{" "}
            ·{" "}
            <Link className="btn-secondary-link" to={`/documents?project=${encodeURIComponent(projectId)}`}>
              Dokumenty
            </Link>{" "}
            ·{" "}
            <Link className="btn-secondary-link" to={`/diary?project=${encodeURIComponent(projectId)}`}>
              Stavební deník
            </Link>
          </p>
        ) : null}
        <label>
          Datum splatnosti
          <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} required />
        </label>
        <button disabled={!orgId}>Vytvořit fakturu</button>
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
      </form>
      <div className="card">
        <h3>Seznam faktur</h3>
        <div className="list">
          {invoices.length === 0 && <p className="hint">Zatím nebyla vytvořena žádná faktura.</p>}
          {invoices.map((inv) => {
            const pid = String(inv.projectId ?? "");
            return (
              <div key={String(inv.id)} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
                <div style={{ flex: "1 1 200px" }}>
                  <strong>{String(projectById.get(pid)?.name ?? inv.projectId ?? "-")}</strong> – {String(inv.amountCzk ?? "0")} CZK
                  <div className="hint">
                    {projectById.get(pid)?.customerName
                      ? `Zákazník: ${String(projectById.get(pid)?.customerName)}`
                      : `Projekt ID: ${pid || "—"}`}
                  </div>
                </div>
                {pid ? (
                  <>
                    <Link className="btn-secondary-link" to={`/projects?project=${encodeURIComponent(pid)}`}>
                      Zakázka
                    </Link>
                    <Link className="btn-secondary-link" to={`/documents?project=${encodeURIComponent(pid)}`}>
                      Dokumenty
                    </Link>
                    <Link className="btn-secondary-link" to={`/diary?project=${encodeURIComponent(pid)}`}>
                      Deník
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
