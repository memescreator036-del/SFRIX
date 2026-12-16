export const corsHeaders = {
  // Public endpoints should set a strict production allow-list before browser use.
  // Native/mobile clients are not protected by CORS; enforce auth and rate limits server-side.
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, idempotency-key",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
};

export function jsonResponse(body: unknown, status = 200, extra: HeadersInit = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...corsHeaders, ...extra },
  });
}

export function optionsResponse() {
  return new Response("ok", { headers: corsHeaders });
}

export function isValidNigerianPhone(phone: unknown): phone is string {
  return typeof phone === "string" && /^(?:\+234|0)[789][01]\d{8}$/.test(phone);
}
