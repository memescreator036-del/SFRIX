import { json, options } from "../_shared/http.ts";

/*
 * FAIL-CLOSED webhook placeholder.
 * Do not credit wallets until a provider-specific signature verification,
 * event validation, amount/currency check, reference lookup and idempotent
 * ledger transaction have been implemented and tested.
 */
Deno.serve(async (req) => {
  const preflight = options(req);
  if (preflight) return preflight;
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  return json({
    error: "Payment webhook is not configured.",
    message: "No wallet has been credited. Configure the chosen provider's signature verification first.",
  }, 503);
});
