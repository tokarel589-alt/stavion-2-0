import type { Firestore } from "firebase-admin/firestore";
import { HttpsError, onCall } from "firebase-functions/v2/https";
import {
  AdminGetPublicLeadMetricsRequestSchema,
  AdminListPublicLeadsRequestSchema
} from "@stavion/shared";
import { assertPlatformAdmin, assertRateLimit } from "./coreAccess.js";

export const makeAdminListPublicLeads = (db: Firestore) =>
  onCall(async (req) => {
    assertPlatformAdmin(req.auth);
    const payload = AdminListPublicLeadsRequestSchema.parse(req.data ?? {});
    await assertRateLimit(db, "adminListPublicLeads", req.auth!.uid);

    let query = db.collection("public_leads").orderBy("createdAt", "desc").limit(payload.limit);
    if (payload.status) {
      query = query.where("status", "==", payload.status).orderBy("createdAt", "desc").limit(payload.limit);
    }
    if (payload.riskLevel) {
      query = query.where("riskLevel", "==", payload.riskLevel).orderBy("createdAt", "desc").limit(payload.limit);
    }
    if (payload.cursorLeadId) {
      const cursorRef = db.doc(`public_leads/${payload.cursorLeadId}`);
      const cursorSnap = await cursorRef.get();
      if (!cursorSnap.exists) {
        throw new HttpsError("not-found", "Cursor lead not found.");
      }
      query = query.startAfter(cursorSnap);
    }
    const snap = await query.get();
    const leads = snap.docs.map((doc) => {
      const data = doc.data() as Record<string, unknown>;
      return {
        id: doc.id,
        companyName: data.companyName ?? null,
        contactName: data.contactName ?? null,
        email: data.email ?? null,
        phone: data.phone ?? null,
        message: data.message ?? null,
        status: data.status ?? "new",
        riskLevel: data.riskLevel ?? "low",
        riskFlags: data.riskFlags ?? [],
        source: data.source ?? null,
        createdAt: data.createdAt ?? null,
        updatedAt: data.updatedAt ?? null
      };
    });
    const nextCursorLeadId = snap.docs.length === payload.limit ? snap.docs[snap.docs.length - 1].id : null;
    return { leads, nextCursorLeadId };
  });

export const makeAdminGetPublicLeadMetrics = (db: Firestore) =>
  onCall(async (req) => {
    assertPlatformAdmin(req.auth);
    const payload = AdminGetPublicLeadMetricsRequestSchema.parse(req.data ?? {});
    await assertRateLimit(db, "adminGetPublicLeadMetrics", req.auth!.uid);

    const now = Date.now();
    const fromMs = now - payload.days * 24 * 60 * 60 * 1000;
    const fromTs = new Date(fromMs);
    const statuses: Array<"new" | "contacted" | "qualified" | "won" | "lost"> = [
      "new",
      "contacted",
      "qualified",
      "won",
      "lost"
    ];

    const counts = await Promise.all(
      statuses.map(async (status) => {
        const agg = await db
          .collection("public_leads")
          .where("status", "==", status)
          .where("createdAt", ">=", fromTs)
          .count()
          .get();
        return [status, agg.data().count] as const;
      })
    );

    const totalAgg = await db.collection("public_leads").where("createdAt", ">=", fromTs).count().get();
    const latestSnap = await db.collection("public_leads").orderBy("createdAt", "desc").limit(1).get();
    const latestLeadAt = latestSnap.empty ? null : latestSnap.docs[0].data().createdAt ?? null;

    return {
      days: payload.days,
      from: new Date(fromMs).toISOString(),
      total: totalAgg.data().count,
      byStatus: Object.fromEntries(counts),
      latestLeadAt
    };
  });
