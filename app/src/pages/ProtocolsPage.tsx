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
  return s;
};

const shortUid = (uid: string) => (uid.length > 10 ? `${uid.slice(0, 8)}…` : uid);

const KIND_LABEL: Record<string, string> = {
  handover: "Předání / převzetí",
  inspection: "Kontrola / obhlídka",
  meeting: "Jednání",
  other: "Jiné"
};

export const ProtocolsPage = ({ orgId, user }: { orgId: string; user: User }) => {
  const [params, setParams] = useSearchParams();
  const requestedProjectId = (params.get("project") ?? "").trim();

  const [projectId, setProjectId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<"handover" | "inspection" | "meeting" | "other">("other");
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
      collection(db, `orgs/${orgId}/projects/${projectId}/protocol_entries`),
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
    if (!orgId || !projectId || !title.trim()) {
      setError("Vyberte zakázku a vyplňte název protokolu.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      await api.createProtocolEntry({
        orgId,
        projectId,
        title: title.trim(),
        body: body.trim() || undefined,
        kind,
        occurredOn: occurredOn || undefined
      });
      setMessage("Protokol byl uložen.");
      setBody("");
      setTitle("");
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  const authorLine = (createdBy: unknown) => {
    const uid = String(createdBy ?? "");
    if (!uid) return "Autor: —";
    const mine = uid === user.uid;
    return mine ? `Autor: vy (${shortUid(uid)})` : `Autor: ${shortUid(uid)}`;
  };

  const noProjects = projects.length === 0;

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Protokoly</h1>
        <p className="hint">
          Záznamy předání, kontrol a jednání u zakázky. Ukládá je server; odkaz se synchronizuje přes{" "}
          <code>?project=&lt;id&gt;</code>.
        </p>
      </div>
      <form className="card row" onSubmit={(e) => void submit(e)}>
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
            Název
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="např. Předání díla klientovi" required />
          </label>
          <label>
            Typ
            <select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)}>
              {(Object.keys(KIND_LABEL) as Array<keyof typeof KIND_LABEL>).map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="row-2">
          <label>
            Den události
            <input type="date" value={occurredOn} onChange={(e) => setOccurredOn(e.target.value)} />
          </label>
        </div>
        <label>
          Poznámka / obsah (volitelné)
          <textarea value={body} onChange={(e) => setBody(e.target.value)} rows={5} placeholder="Stručný popis, účastníci…" />
        </label>
        <button type="submit" disabled={busy || !orgId || !projectId || !title.trim()}>
          {busy ? "Ukládám…" : "Uložit protokol"}
        </button>
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
      </form>
      <div className="card row">
        <h3>Historie</h3>
        {!projectId ? (
          <p className="hint">Vyberte zakázku — nebo použijte odkaz s parametrem <code>?project=…</code>.</p>
        ) : null}
        {projectId && entries.length === 0 ? <p className="hint">Zatím žádné protokoly u této zakázky.</p> : null}
        <div className="list diary-entry-list">
          {entries.map((row) => {
            const mine = String(row.createdBy ?? "") === user.uid;
            const occurredLabel = formatOccurredOnLabel(row.occurredOn);
            const k = String(row.kind ?? "other");
            return (
              <article
                key={String(row.id)}
                className={`card diary-entry-card${mine ? " diary-entry-card--mine" : ""}`}
              >
                <header className="diary-entry-meta">
                  <strong className="diary-entry-title">{String(row.title ?? "")}</strong>
                  <span className="pill">{KIND_LABEL[k] ?? k}</span>
                  {occurredLabel ? <span className="pill">Událost: {occurredLabel}</span> : null}
                  <span className="hint">{formatFirestoreTime(row.createdAt) || "čas zápisu…"}</span>
                </header>
                <p className="hint diary-entry-author">{authorLine(row.createdBy)}</p>
                {row.body ? <div className="diary-entry-body">{String(row.body)}</div> : null}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
