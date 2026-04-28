import React, { FormEvent, useEffect, useState } from "react";
import type { User } from "firebase/auth";
import { Timestamp, collection, onSnapshot, orderBy, query } from "firebase/firestore";
import { useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CallableErrorAlert } from "../components/CallableErrorAlert";
import { db } from "../firebase";
import { useCollection } from "../hooks";

const formatFirestoreTime = (v: unknown) => {
  if (v instanceof Timestamp) {
    return v.toDate().toLocaleString("cs-CZ");
  }
  return "";
};

/** Backend ukládá `occurredOn` jako ISO datum nebo null. */
const formatOccurredOnLabel = (v: unknown) => {
  if (v == null || v === "") return null;
  const s = String(v).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    try {
      return new Date(`${s}T12:00:00`).toLocaleDateString("cs-CZ");
    } catch {
      return s;
    }
  }
  const t = Date.parse(s);
  if (!Number.isNaN(t)) return new Date(t).toLocaleDateString("cs-CZ");
  return s;
};

const shortUid = (uid: string) => (uid.length > 10 ? `${uid.slice(0, 8)}…` : uid);

export const DiaryPage = ({ orgId, user }: { orgId: string; user: User }) => {
  const [params, setParams] = useSearchParams();
  const requestedProjectId = (params.get("project") ?? "").trim();

  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [occurredOn, setOccurredOn] = useState(() => new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [entries, setEntries] = useState<Array<Record<string, unknown>>>([]);
  const projects = useCollection(orgId ? `orgs/${orgId}/projects` : undefined, "updatedAt");

  useEffect(() => {
    if (!requestedProjectId) return;
    setProjectId(requestedProjectId);
  }, [requestedProjectId]);

  useEffect(() => {
    if (!orgId || !projectId) {
      setEntries([]);
      return;
    }
    const q = query(
      collection(db, `orgs/${orgId}/projects/${projectId}/diary_entries`),
      orderBy("createdAt", "desc")
    );
    const unsub = onSnapshot(
      q,
      (snap) => setEntries(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
      () => setEntries([])
    );
    return () => unsub();
  }, [orgId, projectId]);

  const syncProjectToUrl = (next: string) => {
    setProjectId(next);
    const nextParams = new URLSearchParams(params);
    if (next) {
      nextParams.set("project", next);
    } else {
      nextParams.delete("project");
    }
    setParams(nextParams, { replace: true });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!orgId || !projectId || !body.trim()) {
      setError("Vyberte zakázku a zadejte text záznamu.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      await api.createDiaryEntry({
        orgId,
        projectId,
        body: body.trim(),
        title: title.trim() || undefined,
        occurredOn: occurredOn || undefined
      });
      setMessage("Záznam byl uložen.");
      setBody("");
      setTitle("");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const projectLabel = (id: string) => {
    const p = projects.find((x) => String(x.id) === id);
    return p ? String(p.name ?? id) : id;
  };

  const authorLine = (createdBy: unknown) => {
    const uid = String(createdBy ?? "");
    if (!uid) return "Autor: —";
    const mine = uid === user.uid;
    return mine ? `Autor: vy (${shortUid(uid)})` : `Autor: ${shortUid(uid)}`;
  };

  const noProjects = projects.length === 0;

  const printReport = () => {
    window.print();
  };

  const generatedAt = new Date().toLocaleString("cs-CZ");

  return (
    <section className="page-grid">
      <div className="card no-print">
        <h1>Stavební deník</h1>
        <p className="hint">
          Záznamy jsou vázané na zakázku; zapisuje je jen server. Pro odkaz ze zakázek použijte parametr{" "}
          <code>?project=&lt;id&gt;</code> v URL — výběr zakázky se synchronizuje s adresní řádek.
        </p>
      </div>
      <form className="card row no-print" onSubmit={(e) => void submit(e)}>
        <h3>Nový záznam</h3>
        <label>
          Zakázka
          <select
            value={projectId}
            onChange={(e) => syncProjectToUrl(e.target.value)}
            required
            disabled={noProjects}
          >
            <option value="">{noProjects ? "Nejdřív založte zakázku" : "Vyberte zakázku"}</option>
            {projects.map((project) => (
              <option key={String(project.id)} value={String(project.id)}>
                {String(project.name ?? project.id)}
              </option>
            ))}
          </select>
        </label>
        <div className="row-2">
          <label>
            Název (volitelné)
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="např. Obhlídka stavby" />
          </label>
          <label>
            Den události
            <input type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} />
          </label>
        </div>
        <label>
          Text záznamu
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={6} required placeholder="Popis práce, dodavatelů, překážek…" />
        </label>
        <button type="submit" disabled={busy || !orgId || !projectId || !body.trim()}>
          {busy ? "Ukládám…" : "Uložit záznam"}
        </button>
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
      </form>
      <div className="card row">
        <div className="no-print" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <h3 style={{ margin: 0, flex: "1 1 auto" }}>Historie podle zakázky</h3>
          {projectId ? (
            <button type="button" className="secondary" onClick={printReport}>
              Tisk / uložit PDF…
            </button>
          ) : null}
        </div>
        <div className="print-only diary-print-sheet">
          <h2 className="diary-print-heading">Stavební deník</h2>
          <p className="diary-print-meta">
            {projectId ? (
              <>
                <strong>Zakázka:</strong> {projectLabel(projectId)}
                {" · "}
              </>
            ) : null}
            <strong>Organizace:</strong> <code>{orgId}</code>
          </p>
          <p className="diary-print-meta hint">Vygenerováno: {generatedAt}</p>
        </div>
        {!projectId ? (
          <p className="hint no-print">Vyberte zakázku výše — nebo otevřete odkaz s <code>?project=…</code>.</p>
        ) : null}
        {projectId && entries.length === 0 ? <p className="hint no-print">Zatím žádné záznamy u této zakázky.</p> : null}
        <div className="list diary-entry-list">
          {entries.map((row) => {
            const mine = String(row.createdBy ?? "") === user.uid;
            const occurredLabel = formatOccurredOnLabel(row.occurredOn);
            return (
              <article
                key={String(row.id)}
                className={`card diary-entry-card${mine ? " diary-entry-card--mine" : ""}`}
              >
                <header className="diary-entry-meta">
                  <strong className="diary-entry-title">{String(row.title ?? "Bez názvu")}</strong>
                  <span className="pill">{projectLabel(projectId)}</span>
                  {occurredLabel ? <span className="pill">Událost: {occurredLabel}</span> : null}
                  <span className="hint">{formatFirestoreTime(row.createdAt) || "čas zápisu…"}</span>
                </header>
                <p className="hint diary-entry-author">{authorLine(row.createdBy)}</p>
                <div className="diary-entry-body">{String(row.body ?? "")}</div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
