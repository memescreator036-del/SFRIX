import { json, options } from "../_shared/http.ts";

/*
 * FAIL-CLOSED supplier adapter.
 * Add the contracted supplier's documented endpoint, authentication,
 * request fields, response mapping, timeout/retry policy and callback
 * signature verification here. Store credentials as Supabase secrets.
 */
Deno.serve(async (req) => {
  const preflight = options(req);
  if (preflight) return preflight;
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  return json({
    error: "Supplier integration is not configured.",
    message: "No data purchase was submitted. Add an authorised supplier agreement and API credentials.",
  }, 503);
});
