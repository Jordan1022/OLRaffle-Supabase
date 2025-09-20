import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { requireAdmin, json } from "../_shared.ts";

serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  const adminCheck = await requireAdmin(req);
  if (adminCheck.status !== 200) return json(adminCheck.status, adminCheck.body);
  const { serviceClient, admin } = adminCheck as any;

  const { prizeId, lock } = await req.json().catch(() => ({}));
  if (!prizeId) return json(400, { error: "Missing prizeId" });
  const is_locked = lock !== false; // default lock = true

  const { data, error } = await serviceClient
    .from("prize")
    .update({ is_locked })
    .eq("id", prizeId)
    .select()
    .maybeSingle();
  if (error || !data) return json(500, { error: error?.message ?? "Update failed" });

  await serviceClient.from("audit_log").insert({
    actor_type: "admin",
    actor_id: admin.id,
    action: is_locked ? "LOCK_PRIZE" : "UNLOCK_PRIZE",
    target_type: "prize",
    target_id: prizeId,
  });

  return json(200, { prize: data });
});
