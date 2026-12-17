import { corsHeaders, jsonResponse } from "../_shared/http.ts";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  // Never credit a wallet until provider signature verification, transaction
  // verification, amount/currency/order matching, and idempotency are implemented.
  return jsonResponse({ error: "Payment webhook is not configured for live processing" }, 503);
});
