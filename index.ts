import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { json, options } from "../_shared/http.ts";

Deno.serve(async (req) => {
  const preflight = options(req);
  if (preflight) return preflight;
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
  );

  const { data, error } = await supabase
    .from("data_plans")
    .select("id,name,data_mb,validity,selling_price_kobo,networks(code,name)")
    .eq("active", true)
    .order("selling_price_kobo", { ascending: true });

  if (error) return json({ error: "Unable to load plans" }, 500);
  return json({ plans: data ?? [] });
});
