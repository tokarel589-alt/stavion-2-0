import React, { FormEvent, useEffect, useState } from "react";
import { collection, onSnapshot, orderBy, query, where } from "firebase/firestore";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CallableErrorAlert } from "../components/CallableErrorAlert";
import { db } from "../firebase";
import { useCollection } from "../hooks";

export const DocumentsPage = ({ orgId }: { orgId: string }) => {
  const [params] = useSearchParams();
  const [uploadProjectId, setUploadProjectId] = useState("");
  const [filterProjectId, setFilterProjectId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [docs, setDocs] = useState<Array<Record<string, unknown>>>([]);
  const projects = useCollection(orgId ? `orgs/${orgId}/projects` : undefined, "updatedAt");
  const requestedProjectId = (params.get("project") ?? "").trim();

  useEffect(() => {
    if (!requestedProjectId) return;
    setUploadProjectId(requestedProjectId);
    setFilterProjectId(requestedProjectId);
  }, [requestedProjectId]);

  useEffect(() => {
    if (!orgId) {
      setDocs([]);
      return;
    }
    const q = filterProjectId
      ? query(collection(db, `orgs/${orgId}/documents`), where("projectId", "==", filterProjectId), orderBy("createdAt", "desc"))
      : query(collection(db, `orgs/${orgId}/documents`), orderBy("createdAt", "desc"));
    const unsub = onSnapshot(
      q,
      (snap) => setDocs(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setDocs([])
    );
    return () => unsub();
  }, [orgId, filterProjectId]);

  const upload = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId || !uploadProjectId || !file) {
      setError("Vyberte zakázku a soubor.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      const contentType = file.type || "application/octet-stream";
      const signed = await api.getSignedUploadUrl({
        orgId,
        projectId: uploadProjectId,
        fileName: file.name,
        contentType,
        sizeBytes: file.size
      });
      const put = await fetch(signed.uploadUrl, {
        method: "PUT",
        headers: { "Content-Type": contentType },
        body: file
      });
      if (!put.ok) {
        throw new Error("Upload do úložiště selhal. Zkontrolujte CORS na bucketu (viz README).");
      }
      await api.registerDocument({
        orgId,
        projectId: uploadProjectId,
        storageObjectPath: signed.objectPath,
        title: title || file.name,
        sizeBytes: file.size,
        contentType
      });
      setMessage("Soubor byl nahrán a zaregistrován.");
      setFile(null);
      setTitle("");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const download = async (documentId: string) => {
    setError(null);
    try {
      const { url } = await api.getSignedDownloadUrl({ orgId, documentId });
      window.open(url, "_blank", "noopener,noreferrer");
    } catch (err) {
      setError(err);
    }
  };

  const projectLabel = (id: string) => {
    const p = projects.find((x) => String(x.id) === id);
    return p ? String(p.name ?? id) : id || "—";
  };

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Dokumenty</h1>
        <p className="hint">Nahrání probíhá přes časově omezený podepsaný odkaz; metadata zapisuje pouze server.</p>
      </div>
      <form className="card row" onSubmit={(e) => void upload(e)}>
        <h3>Nahrát soubor k zakázce</h3>
        <label>
          Zakázka
          <select value={uploadProjectId} onChange={(e) => setUploadProjectId(e.target.value)} required>
            <option value="">Vyberte zakázku</option>
            {projects.map((project) => (
              <option key={String(project.id)} value={String(project.id)}>
                {String(project.name ?? project.id)}
              </option>
            ))}
          </select>
        </label>
        {uploadProjectId ? (
          <p className="hint" style={{ marginTop: 2 }}>
            <Link className="btn-secondary-link" to={`/diary?project=${encodeURIComponent(uploadProjectId)}`}>
              Stavební deník u této zakázky
            </Link>
          </p>
        ) : null}
        <label>
          Název v seznamu (volitelné)
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="např. Protokol předání" />
        </label>
        <label>
          Soubor
          <input type="file" onChange={(e) => setFile(e.target.files?.[0] ?? null)} disabled={busy} />
        </label>
        <button type="submit" disabled={busy || !orgId || !uploadProjectId || !file}>
          {busy ? "Nahrávám…" : "Nahrát"}
        </button>
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
      </form>
      <div className="card row">
        <h3>Filtrovat podle zakázky</h3>
        <label>
          Zakázka (prázdné = všechny)
          <select value={filterProjectId} onChange={(e) => setFilterProjectId(e.target.value)}>
            <option value="">Všechny zakázky</option>
            {projects.map((project) => (
              <option key={String(project.id)} value={String(project.id)}>
                {String(project.name ?? project.id)}
              </option>
            ))}
          </select>
        </label>
        {filterProjectId ? (
          <p className="hint" style={{ marginTop: 8 }}>
            <Link className="btn-secondary-link" to={`/diary?project=${encodeURIComponent(filterProjectId)}`}>
              Stavební deník u filtrované zakázky
            </Link>
          </p>
        ) : null}
      </div>
      <div className="card">
        <h3>Seznam dokumentů</h3>
        <div className="list">
          {docs.length === 0 && <p className="hint">Zatím žádné dokumenty.</p>}
          {docs.map((d) => (
            <div key={String(d.id)} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <strong>{String(d.title ?? d.id)}</strong>
              <span className="pill">zakázka: {projectLabel(String(d.projectId ?? ""))}</span>
              {d.projectId ? (
                <>
                  <Link className="btn-secondary-link" to={`/projects?project=${encodeURIComponent(String(d.projectId))}`}>
                    Otevřít zakázku
                  </Link>
                  <Link className="btn-secondary-link" to={`/diary?project=${encodeURIComponent(String(d.projectId))}`}>
                    Deník
                  </Link>
                </>
              ) : null}
              <button type="button" className="secondary" onClick={() => void download(String(d.id))}>
                Stáhnout
              </button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
