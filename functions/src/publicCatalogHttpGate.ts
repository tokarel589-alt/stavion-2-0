import { setPublicApiCors } from "./publicApiCors.js";

type GateResponse = {
  /** shodné s Firebase/Express `response` pro CORS hlavičky */
  set(name: string, value: string): void;
  status(code: number): {
    json(body: unknown): void;
    send(body?: string): void;
  };
};

/**
 * Veřejný katalog: CORS + OPTIONS 204 + jen GET. Vrací `true`, pokud už byla odeslána odpověď.
 */
export const gatePublicCatalogGet = (response: GateResponse, method: string | undefined): boolean => {
  setPublicApiCors(response);
  if (method === "OPTIONS") {
    response.status(204).send("");
    return true;
  }
  if (method !== "GET") {
    response.status(405).json({ error: "method_not_allowed" });
    return true;
  }
  return false;
};
