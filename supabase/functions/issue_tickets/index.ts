import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { requireAdmin, json } from "../_shared.ts";

serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  const adminCheck = await requireAdmin(req);
  if (adminCheck.status !== 200) return json(adminCheck.status, adminCheck.body);
  const { serviceClient, admin } = adminCheck as any;

  const { attendee_id, delta, reason } = await req.json().catch(() => ({}));
  if (!attendee_id || typeof delta !== "number" || !reason) {
    return json(400, { error: "attendee_id, delta, and reason are required" });
  }

  const { data, error } = await serviceClient
    .from("ticket_ledger")
    .insert({ attendee_id, delta, reason, admin_id: admin.id })
    .select()
    .maybeSingle();
  if (error) return json(500, { error: error.message });

  await serviceClient.from("audit_log").insert({
    actor_type: "admin",
    actor_id: admin.id,
    action: "ISSUE_TICKETS",
    target_type: "attendee",
    target_id: attendee_id,
    meta: { delta, reason },
  });

  return json(200, { ticket_ledger: data });
});
