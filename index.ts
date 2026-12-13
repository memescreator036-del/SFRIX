import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { json, options } from "../_shared/http.ts";

Deno.serve(async (req) => {
  const preflight = options(req);
  if (preflight) return preflight;
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const authHeader = req.headers.get("Authorization");
  if (!authHeader) return json({ error: "Sign in required" }, 401);

  const client = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } },
  );
  const { data: { user }, error: authError } = await client.auth.getUser();
  if (authError || !user) return json({ error: "Invalid session" }, 401);

  const body = await req.json().catch(() => null);
  const planId = body?.plan_id;
  const phone = String(body?.recipient_phone ?? "").replace(/\s+/g, "");
  const idempotencyKey = req.headers.get("Idempotency-Key");

  if (!planId || !/^\+?[0-9]{10,15}$/.test(phone) || !idempotencyKey) {
    return json({ error: "plan_id, valid recipient_phone and Idempotency-Key are required" }, 400);
  }

  // Client may request an order but cannot set its price or status.
  const { data: plan, error: planError } = await client
    .from("data_plans")
    .select("id,selling_price_kobo,active")
    .eq("id", planId)
    .eq("active", true)
    .single();

  if (planError || !plan) return json({ error: "Plan unavailable" }, 404);

  // Insert will be rejected by RLS intentionally. Trusted order creation is
  // enabled only after supplier/payment design is configured server-side.
  return json({
    error: "Order processing is not activated yet.",
    reason: "Connect and configure an authorised data supplier and payment provider before accepting orders.",
    plan_id: plan.id,
  }, 503);
});
