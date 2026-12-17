import { corsHeaders, jsonResponse } from "../_shared/http.ts";

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const url = Deno.env.get("SUPABASE_URL");
  const key = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !key) {
    return jsonResponse({ error: "Catalogue service is not configured" }, 503);
  }

  try {
    const response = await fetch(
      `${url}/rest/v1/data_plans?active=eq.true&select=id,name,data_amount_mb,validity_days,price_kobo,network_id,networks(name,code)&order=price_kobo.asc`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` } },
    );
    if (!response.ok) {
      return jsonResponse({ error: "Unable to load catalogue" }, 502);
    }
    return jsonResponse({ plans: await response.json() });
  } catch {
    return jsonResponse({ error: "Catalogue temporarily unavailable" }, 503);
  }
});
