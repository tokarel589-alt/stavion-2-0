import type { Firestore } from "firebase-admin/firestore";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { deleteDocumentsByQuery } from "./firestoreDeleteByQuery.js";

export const makeCleanupOperationalCollections = (db: Firestore) =>
  onSchedule("every 6 hours", async () => {
    const nowMs = Date.now();
    const oldIdempotencyMs = nowMs - 1000 * 60 * 60 * 24 * 2; // 48h retention
    const expiredRateLimits = await deleteDocumentsByQuery(db, db.collection("_rate_limits").where("ttlAt", "<=", nowMs));
    const oldIdempotencyByLastSeen = await deleteDocumentsByQuery(
      db,
      db.collection("_idempotency").where("lastSeenAtMs", "<=", oldIdempotencyMs)
    );
    const oldIdempotencyByTtl = await deleteDocumentsByQuery(db, db.collection("_idempotency").where("ttlAt", "<=", nowMs));
    console.log("cleanupOperationalCollections", {
      expiredRateLimits,
      oldIdempotencyByLastSeen,
      oldIdempotencyByTtl
    });
  });
