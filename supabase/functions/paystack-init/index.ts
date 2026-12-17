import { corsHeaders, jsonResponse } from "../_shared/http.ts";
import { adminRest, getAuthenticatedUser } from "../_shared/supabase.ts";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed" }, 405);

  const user = await getAuthenticatedUser(request);
  if (!user) return jsonResponse({ error: "Authentication required" }, 401);

  const secret = Deno.env.get("PAYSTACK_SECRET_KEY");
  if (!secret) return jsonResponse({ error: "Payment service not configured" }, 503);

  let input: { plan_id?: string; recipient_phone?: string; email?: string };
  try { input = await request.json(); } catch { return jsonResponse({ error: "Invalid JSON" }, 400); }
  if (!input.plan_id || !input.recipient_phone || !/^\+?[0-9]{10,15}$/.test(input.recipient_phone)) {
    return jsonResponse({ error: "Valid plan_id and recipient_phone are required" }, 400);
  }

  const planResponse = await adminRest(
    `data_plans?id=eq.${encodeURIComponent(input.plan_id)}&active=eq.true&select=id,name,price_kobo`,
  );
  if (!planResponse.ok) return jsonResponse({ error: "Unable to validate plan" }, 502);
  const plans = await planResponse.json();
  if (!plans.length) return jsonResponse({ error: "Plan unavailable" }, 404);
  const plan = plans[0];
  if (!Number.isSafeInteger(plan.price_kobo) || plan.price_kobo <= 0) {
    return jsonResponse({ error: "Invalid plan price" }, 500);
  }

  const reference = `sfrx_${crypto.randomUUID().replaceAll("-", "")}`;
  const orderResponse = await adminRest("orders", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify([{
      user_id: user.id, plan_id: plan.id, recipient_phone: input.recipient_phone,
      amount_kobo: plan.price_kobo, status: "pending_payment", payment_reference: reference,
    }]),
  });
  if (!orderResponse.ok) return jsonResponse({ error: "Could not create order" }, 502);

  const email = input.email ?? user.email;
  if (!email) return jsonResponse({ error: "Account email is required for Paystack checkout" }, 400);
  const paystack = await fetch("https://api.paystack.co/transaction/initialize", {
    method: "POST",
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email, amount: plan.price_kobo, currency: "NGN", reference,
      metadata: { order_reference: reference, user_id: user.id, plan_id: plan.id },
    }),
  });
  const result = await paystack.json();
  if (!paystack.ok || result.status !== true || !result.data?.authorization_url) {
    await adminRest(`orders?payment_reference=eq.${encodeURIComponent(reference)}`, {
      method: "PATCH", body: JSON.stringify({ status: "failed", failure_reason: "Payment initialization failed" }),
    });
    return jsonResponse({ error: "Payment initialization failed" }, 502);
  }
  return jsonResponse({ authorization_url: result.data.authorization_url, reference });
});
