import type { Firestore } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/v2/https";
import { GetPublicCompanyDetailRequestSchema } from "@stavion/shared";
import { buildPublicCompanyResponse } from "./publicCompanyBuild.js";
import { gatePublicCatalogGet } from "./publicCatalogHttpGate.js";

export const makeGetPublicCompanyDetail = (db: Firestore) =>
  onRequest(async (request, response) => {
    if (gatePublicCatalogGet(response, request.method)) {
      return;
    }

    try {
      const payload = GetPublicCompanyDetailRequestSchema.parse({ slug: request.query.slug });
      const snap = await db.collection("orgs").where("publicProfile.slug", "==", payload.slug).limit(1).get();
      if (snap.empty) {
        response.status(404).json({ error: "not_found" });
        return;
      }
      const company = buildPublicCompanyResponse(snap.docs[0].id, snap.docs[0].data() as Record<string, unknown>);
      if (!company.listedPublicly) {
        response.status(404).json({ error: "not_found" });
        return;
      }
      response.status(200).json({
        company: {
          slug: company.slug,
          name: company.name,
          contactName: company.contactName,
          ico: company.ico,
          headline: company.headline,
          aboutShort: company.aboutShort,
          locations: company.locations,
          trades: company.trades,
          certifications: company.certifications,
          partnerBadges: company.partnerBadges,
          referenceNote: company.referenceNote,
          portfolioProjects: company.portfolioProjects,
          galleryImageUrls: company.galleryImageUrls,
          publicEmail: company.publicEmail,
          publicPhone: company.publicPhone,
          publicWebsite: company.publicWebsite
        }
      });
    } catch (error) {
      response.status(400).json({ error: "invalid_request", message: (error as Error).message });
    }
  });
