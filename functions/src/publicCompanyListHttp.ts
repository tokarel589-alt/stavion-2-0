import type { Firestore } from "firebase-admin/firestore";
import { onRequest } from "firebase-functions/v2/https";
import { ListPublicCompaniesRequestSchema } from "@stavion/shared";
import { buildPublicCompanyResponse } from "./publicCompanyBuild.js";
import { gatePublicCatalogGet } from "./publicCatalogHttpGate.js";

export const makeListPublicCompanies = (db: Firestore) =>
  onRequest(async (request, response) => {
    if (gatePublicCatalogGet(response, request.method)) {
      return;
    }

    try {
      const payload = ListPublicCompaniesRequestSchema.parse({
        limit: request.query.limit,
        trade: request.query.trade,
        location: request.query.location
      });
      const tradeFilter = payload.trade?.trim().toLowerCase();
      const locationFilter = payload.location?.trim().toLowerCase();
      const snap = await db.collection("orgs").where("publicProfile.visibilityState", "==", "published").limit(60).get();
      const rows = snap.docs
        .map((doc) => buildPublicCompanyResponse(doc.id, doc.data() as Record<string, unknown>))
        .filter((company) => company.listedPublicly)
        .filter((company) => !tradeFilter || company.trades.some((trade) => trade.toLowerCase() === tradeFilter))
        .filter(
          (company) =>
            !locationFilter || company.locations.some((location) => location.toLowerCase() === locationFilter)
        )
        .slice(0, payload.limit)
        .map((company) => ({
          slug: company.slug,
          name: company.name,
          headline: company.headline,
          locations: company.locations,
          trades: company.trades,
          publicPhone: company.publicPhone,
          publicWebsite: company.publicWebsite
        }));

      response.status(200).json({ companies: rows });
    } catch (error) {
      response.status(400).json({ error: "invalid_request", message: (error as Error).message });
    }
  });
