/** Veřejné HTTP endpointy katalogu: permissivní CORS pro čtení. */
export const setPublicApiCors = (response: { set: (name: string, value: string) => void }) => {
  response.set("Access-Control-Allow-Origin", "*");
  response.set("Access-Control-Allow-Methods", "GET, OPTIONS");
  response.set("Access-Control-Allow-Headers", "Content-Type");
};
