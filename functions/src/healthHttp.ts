import { onRequest } from "firebase-functions/v2/https";

export const healthz = onRequest(async (request, response) => {
  if (request.method !== "GET") {
    response.status(405).json({ error: "method_not_allowed" });
    return;
  }
  response.status(200).json({
    ok: true,
    service: "stavion-functions",
    region: "europe-west1",
    timestamp: new Date().toISOString()
  });
});
