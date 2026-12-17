import { corsHeaders, jsonResponse } from "../_shared/http.ts";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  // Fail closed until verified payment initiation, user auth, plan validation,
  // idempotency, and server-side order creation are implemented and tested.
  return jsonResponse({
    error: "Order creation is not enabled yet. Payment integration and server-side validation are required.",
    code: "ORDER_SERVICE_NOT_READY",
  }, 503);
});
