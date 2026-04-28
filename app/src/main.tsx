import React from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { firebaseConfigReady } from "./firebase";
import { AuthGate } from "./components/AuthGate";
import { FirebaseSetupPage } from "./components/FirebaseSetupPage";
import { OrgWorkspace } from "./components/OrgWorkspace";
import "./styles.css";

const App = () =>
  firebaseConfigReady ? (
    <BrowserRouter>
      <AuthGate>
        {(user, org) => <OrgWorkspace user={user} orgId={org.orgId} setOrgId={org.setOrgId} />}
      </AuthGate>
    </BrowserRouter>
  ) : (
    <FirebaseSetupPage />
  );

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
