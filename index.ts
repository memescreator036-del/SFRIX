import { jsonResponse } from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  // Fail closed: never trust an unverified webhook or credit a wallet from its payload.
  // Implement the selected provider's official signature verification, replay protection,
  // amount/currency/reference checks, and atomic idempotent ledger RPC before enabling.
  return jsonResponse({ error: "Payment webhook integration is not configured" }, 503);
});
