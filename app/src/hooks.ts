import type { User } from "firebase/auth";
import { onAuthStateChanged } from "firebase/auth";
import { useEffect, useRef, useState } from "react";
import {
  collection,
  collectionGroup,
  doc,
  documentId,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  where
} from "firebase/firestore";
import { auth, db } from "./firebase";

export type OrgMembershipOption = {
  orgId: string;
  name: string;
  role: string;
};

export type PlatformAdminState = {
  loading: boolean;
  isPlatformAdmin: boolean;
};

/** Platformní přístup (custom claim `stavion_admin`). */
export const usePlatformAdmin = (user: User | null): PlatformAdminState => {
  const [loading, setLoading] = useState(!!user);
  const [isPlatformAdmin, setIsPlatformAdmin] = useState(false);
  useEffect(() => {
    if (!user) {
      setLoading(false);
      setIsPlatformAdmin(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void user
      .getIdTokenResult()
      .then((r) => {
        if (!cancelled) {
          setIsPlatformAdmin(r.claims.stavion_admin === true);
        }
      })
      .catch(() => {
        if (!cancelled) setIsPlatformAdmin(false);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);
  return { loading, isPlatformAdmin };
};

export const useOrgId = () => {
  const [orgId, setOrgIdState] = useState<string>(localStorage.getItem("stavion_org_id") ?? "");
  const setOrgId = (next: string) => {
    const normalized = next.trim();
    setOrgIdState(normalized);
    if (normalized) {
      localStorage.setItem("stavion_org_id", normalized);
    } else {
      localStorage.removeItem("stavion_org_id");
    }
  };
  return { orgId, setOrgId };
};

/** Všechna členství přihlášeného uživatele (sdílený dokument ID = UID napříč org). */
export const useOrgMemberships = (
  uid: string | undefined,
  orgIdForSync: string,
  setOrgId: (next: string) => void
) => {
  const [memberships, setMemberships] = useState<OrgMembershipOption[]>([]);
  const [loading, setLoading] = useState(!!uid);
  const [error, setError] = useState<string | null>(null);
  const orgIdRef = useRef(orgIdForSync);
  orgIdRef.current = orgIdForSync;

  useEffect(() => {
    if (!uid) {
      setMemberships([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const q = query(collectionGroup(db, "memberships"), where(documentId(), "==", uid));

    const unsub = onSnapshot(
      q,
      (snap) => {
        void (async () => {
          try {
            const pairs = snap.docs
              .map((d) => {
                const parentOrg = d.ref.parent.parent;
                const oid = parentOrg?.id ?? "";
                const role = String((d.data() as { role?: string }).role ?? "");
                return { orgId: oid, role };
              })
              .filter((row) => row.orgId);

            const withNames = await Promise.all(
              pairs.map(async ({ orgId: oid, role }) => {
                const o = await getDoc(doc(db, "orgs", oid));
                const name = o.exists() ? String(o.data()?.name ?? oid) : oid;
                return { orgId: oid, name, role };
              })
            );

            withNames.sort((a, b) => a.name.localeCompare(b.name, "cs"));
            setMemberships(withNames);
            setError(null);

            const ids = withNames.map((m) => m.orgId);
            const cur = orgIdRef.current.trim();
            if (ids.length === 0) {
              if (cur) setOrgId("");
            } else if (!cur || !ids.includes(cur)) {
              setOrgId(ids[0]);
            }
          } catch (e) {
            setError(e instanceof Error ? e.message : "Nepodařilo se načíst firmy");
            setMemberships([]);
          } finally {
            setLoading(false);
          }
        })();
      },
      (err) => {
        setError(err.message);
        setMemberships([]);
        setLoading(false);
      }
    );

    return () => unsub();
  }, [uid, setOrgId]);

  return { memberships, loading, error };
};

/** Role aktuálního uživatele v org (dle `orgs/{orgId}/memberships/{uid}`). Shodné s pravidly Firestore pro citlivější kolekce. */
export const useOrgMembershipRole = (orgId: string) => {
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!db || !auth) {
      setRole(null);
      setLoading(false);
      return;
    }
    let unsubDoc: (() => void) | undefined;
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      unsubDoc?.();
      unsubDoc = undefined;
      if (!user?.uid || !orgId.trim()) {
        setRole(null);
        setLoading(false);
        return;
      }
      setLoading(true);
      const oid = orgId.trim();
      const membershipRef = doc(db, "orgs", oid, "memberships", user.uid);
      unsubDoc = onSnapshot(
        membershipRef,
        (snap) => {
          const r = snap.exists() ? String((snap.data() as { role?: string }).role ?? "") : null;
          setRole(r || null);
          setLoading(false);
        },
        () => {
          setRole(null);
          setLoading(false);
        }
      );
    });

    return () => {
      unsubAuth();
      unsubDoc?.();
    };
  }, [orgId]);

  return { role, loading };
};

/**
 * Role **owner** / **admin** — ve Firestore mj. čtení `orgs/{orgId}/invoices` a `orgs/{orgId}/invites`,
 * list dalších členů v `memberships` (worker nevylistuje celou kolekci). Sladit s `firestore.rules`.
 */
export const useOrgAdminAccess = (orgId: string) => {
  const { role, loading } = useOrgMembershipRole(orgId);
  const isOrgAdmin = role === "owner" || role === "admin";
  return { role, loading, isOrgAdmin };
};

export const useCollection = (path?: string, sortField = "createdAt") => {
  const [items, setItems] = useState<Array<Record<string, unknown>>>([]);
  useEffect(() => {
    if (!path) {
      setItems([]);
      return;
    }
    const ref = query(collection(db, path), orderBy(sortField, "desc"));
    const unsub = onSnapshot(
      ref,
      (snap) => {
        setItems(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      () => setItems([])
    );
    return () => unsub();
  }, [path, sortField]);
  return items;
};

/** Snapshot jednoho `orgs/{orgId}/memberships/{uid}` — vlastní členství si přečte každý aktivní člen. */
export const useMembershipDoc = (orgId: string, uid: string | undefined) => {
  const [membership, setMembership] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!db || !orgId.trim() || !uid?.trim()) {
      setMembership(null);
      return;
    }
    const oid = orgId.trim();
    const u = uid.trim();
    const ref = doc(db, "orgs", oid, "memberships", u);
    const unsub = onSnapshot(
      ref,
      (snap) =>
        setMembership(snap.exists() ? { id: snap.id, ...(snap.data() as Record<string, unknown>) } : null),
      () => setMembership(null)
    );
    return () => unsub();
  }, [orgId, uid]);

  return membership;
};

export const useOrgDoc = (orgId: string) => {
  const [org, setOrg] = useState<Record<string, unknown> | null>(null);
  useEffect(() => {
    if (!orgId) {
      setOrg(null);
      return;
    }
    const unsub = onSnapshot(doc(db, "orgs", orgId), (snap) => {
      setOrg(snap.exists() ? (snap.data() as Record<string, unknown>) : null);
    });
    return () => unsub();
  }, [orgId]);
  return org;
};
