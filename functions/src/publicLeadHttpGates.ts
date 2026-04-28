type GateRequest = {
  method?: string;
  headers: { origin?: string; [name: string]: string | string[] | undefined };
  rawBody?: Buffer;
};

type GateResponse = {
  set(name: string, value: string): void;
  status(code: number): {
    json(body: unknown): void;
    send(body?: string): void;
  };
};

/**
 * Nastaví CORS hlavičky a ověří metodu, Content-Type, velikost těla a Origin.
 * @returns `true`, pokud už byla odeslána odpověď a handler má skončit.
 */
export const gatePublicLeadRequest = (
  request: GateRequest,
  response: GateResponse,
  allowedOrigins: string[]
): boolean => {
  const origin = request.headers.origin;
  const originStr = typeof origin === "string" ? origin : undefined;
  const isAllowedOrigin = !!originStr && allowedOrigins.includes(originStr);
  if (isAllowedOrigin && originStr) {
    response.set("Access-Control-Allow-Origin", originStr);
  }
  response.set("Vary", "Origin");
  response.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  response.set("Access-Control-Allow-Headers", "Content-Type");

  if (request.method === "OPTIONS") {
    if (originStr && !isAllowedOrigin) {
      response.status(403).json({ error: "origin_not_allowed" });
      return true;
    }
    response.status(204).send("");
    return true;
  }

  if (request.method !== "POST") {
    response.status(405).json({ error: "method_not_allowed" });
    return true;
  }

  const contentType = String(request.headers["content-type"] ?? "").toLowerCase();
  if (!contentType.includes("application/json")) {
    response.status(415).json({ error: "unsupported_media_type" });
    return true;
  }

  const rawSize = request.rawBody?.length ?? 0;
  if (rawSize > 20 * 1024) {
    response.status(413).json({ error: "payload_too_large" });
    return true;
  }

  if (originStr && !isAllowedOrigin) {
    response.status(403).json({ error: "origin_not_allowed" });
    return true;
  }

  return false;
};
