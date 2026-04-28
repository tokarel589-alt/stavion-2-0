import type { Firestore, Query } from "firebase-admin/firestore";

/** Deletes documents matching `query` in batches (default size 200) until exhausted. Returns total deleted count. */
export const deleteDocumentsByQuery = async (db: Firestore, query: Query, batchSize = 200) => {
  let deleted = 0;
  while (true) {
    const snap = await query.limit(batchSize).get();
    if (snap.empty) break;
    const batch = db.batch();
    for (const doc of snap.docs) {
      batch.delete(doc.ref);
    }
    await batch.commit();
    deleted += snap.size;
    if (snap.size < batchSize) break;
  }
  return deleted;
};
