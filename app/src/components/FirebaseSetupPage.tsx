import React from "react";
import { firebaseMissingKeys } from "../firebase";

export const FirebaseSetupPage = () => (
  <div className="app-shell">
    <main className="main">
      <div className="content">
        <section className="page-grid">
          <div className="card row">
            <h1>Klientská zóna ještě nemá Firebase nastavení</h1>
            <p className="hint">
              Aplikace je připravená, ale pro přihlášení, Firestore a Functions ještě chybí vyplnit env hodnoty v
              `app/.env.production` nebo v lokálním `.env`.
            </p>
            <div>
              <strong>Chybějící klíče:</strong>
              <div className="list" style={{ marginTop: 8 }}>
                {firebaseMissingKeys.map((key) => (
                  <div key={key} className="pill">
                    {key}
                  </div>
                ))}
              </div>
            </div>
            <p className="hint">
              Pro rychlý start zkopírujte hodnoty z Firebase Web App configu do `app/.env.production` podle
              `app/.env.example`.
            </p>
          </div>
        </section>
      </div>
    </main>
  </div>
);
