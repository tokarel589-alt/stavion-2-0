import React, { useEffect, useState } from "react";
import { onAuthStateChanged, signInWithPopup, type User } from "firebase/auth";
import { auth, googleProvider } from "../firebase";
import { useOrgId } from "../hooks";

export const AuthGate = ({ children }: { children: (user: User, org: { orgId: string; setOrgId: (next: string) => void }) => React.ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const org = useOrgId();

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (current) => {
      setUser(current);
      setReady(true);
    });
    return () => unsub();
  }, []);

  if (!ready) {
    return <div className="app-shell">Načítám…</div>;
  }

  if (!user) {
    return (
      <div className="app-shell">
        <div className="card row">
          <h1>Přihlášení do STAVION</h1>
          <p className="hint">
            Pokračováním potvrzujete firemní odpovědnost za správu dat a audit.
          </p>
          <button onClick={() => void signInWithPopup(auth, googleProvider)}>Přihlásit přes Google</button>
        </div>
      </div>
    );
  }

  return <>{children(user, org)}</>;
};
