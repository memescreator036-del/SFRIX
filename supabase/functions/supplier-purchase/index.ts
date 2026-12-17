import { corsHeaders, jsonResponse } from "../_shared/http.ts";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  // Fail closed until an authorised supplier contract, credentials, request
  // signing, balance checks, idempotency and callback reconciliation exist.
  return jsonResponse({ error: "Supplier delivery is not configured for live processing" }, 503);
});
