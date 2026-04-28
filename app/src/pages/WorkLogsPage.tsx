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

const shortUid = (uid: string) => (uid.length > 10 ? `${uid.slice(0, 8)}…` : uid);

export const WorkLogsPage = ({ orgId, user }: { orgId: string; user: User }) => {
  const [params, setParams] = useSearchParams();
  const requestedProjectId = (params.get("project") ?? "").trim();

  const [projectId, setProjectId] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [workedDate, setWorkedDate] = useState(() => new Date().toISOString().slice(0, 10));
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
      collection(db, `orgs/${orgId}/projects/${projectId}/work_logs`),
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
    if (!orgId || !projectId || !description.trim()) {
      setError("Vyberte zakázku a popište odvedenou práci.");
      return;
    }
    const dm = Math.round(Number(durationMinutes));
    if (!Number.isFinite(dm) || dm < 1 || dm > 24 * 60) {
      setError("Délka musí být 1–1440 minut.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      await api.createWorkLog({
        orgId,
        projectId,
        description: description.trim(),
        durationMinutes: dm,
        workedDate
      });
      setMessage("Evidence práce byla uložena.");
      setDescription("");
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
  const totalMinutesOnPage = entries.reduce(
    (acc, row) => acc + (typeof row.durationMinutes === "number" ? row.durationMinutes : 0),
    0
  );

  return (
    <section className="page-grid">
      <div className="card">
        <h1>Evidence práce</h1>
        <p className="hint">
          Čas odvedené práce u zakázky (např. pro vyúčtování nebo kontrolu nákladů). Zápis pouze přes server.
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
            Datum práce
            <input type="date" value={workedDate} onChange={(e) => setWorkedDate(e.target.value)} required />
          </label>
          <label>
            Délka (minuty)
            <input
              type="number"
              min={1}
              max={1440}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              required
            />
          </label>
        </div>
        <label>
          Popis činnosti
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} required placeholder="Co bylo provedeno…" />
        </label>
        <button type="submit" disabled={busy || !orgId || !projectId || !description.trim()}>
          {busy ? "Ukládám…" : "Uložit záznam"}
        </button>
        {message && <p className="success">{message}</p>}
        <CallableErrorAlert error={error} />
      </form>
      <div className="card row">
        <h3>Historie</h3>
        {projectId ? (
          <p className="hint">
            Součet času na této stránce: <strong>{totalMinutesOnPage}</strong> min ({projectLabel(projectId)})
          </p>
        ) : (
          <p className="hint">
            Vyberte zakázku — nebo použijte parametr <code>?project=…</code>.
          </p>
        )}
        {projectId && entries.length === 0 ? <p className="hint">Zatím žádné záznamy.</p> : null}
        <div className="list diary-entry-list">
          {entries.map((row) => {
            const mine = String(row.createdBy ?? "") === user.uid;
            return (
              <article
                key={String(row.id)}
                className={`card diary-entry-card${mine ? " diary-entry-card--mine" : ""}`}
              >
                <header className="diary-entry-meta">
                  <strong className="diary-entry-title">{String(row.workedDate ?? "")}</strong>
                  <span className="pill">{String(row.durationMinutes ?? "?")} min</span>
                  <span className="hint">{formatFirestoreTime(row.createdAt) || ""}</span>
                </header>
                <p className="hint diary-entry-author">{authorLine(row.createdBy)}</p>
                <div className="diary-entry-body">{String(row.description ?? "")}</div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
