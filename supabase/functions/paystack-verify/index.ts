import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { getAuthenticatedUser } from "../_shared/supabase.ts";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);
  const user = await getAuthenticatedUser(request);
  if (!user) return jsonResponse({ error: "Authentication required" }, 401);
  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secret) return jsonResponse({ error: "Payment service not configured" }, 503);

  let body: { reference?: string };
  try { body = await request.json(); } catch { return jsonResponse({ error: "Invalid JSON" }, 400); }
  if (!body.reference || !/^sfrx_[a-f0-9]{32}$/.test(body.reference)) {
    return jsonResponse({ error: "Invalid payment reference" }, 400);
  }

  // Provider-side verification only. Do not trust client-reported amount/status.
  const response = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(body.reference)}`, {
    headers: { Authorization: `Bearer ${secret}` },
  });
  const result = await response.json();
  if (!response.ok || result.status !== true || result.data?.status !== "success" ||
      result.data?.reference !== body.reference || result.data?.currency !== "NGN") {
    return jsonResponse({ error: "Payment not verified" }, 400);
  }

  // This endpoint intentionally does not credit wallets or trigger delivery.
  // The signed webhook + idempotent server-side fulfillment workflow must do that.
  return jsonResponse({ verified: true, reference: body.reference, amount: result.data.amount, currency: "NGN", fulfillment: "pending" });
});
