import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { requireAdmin, json } from "../_shared.ts";

function csprngIntInclusive(T: number) {
  if (T <= 0) throw new Error("T must be > 0");
  const max = 0xffffffff;
  const limit = Math.floor(max / T) * T;
  let x = 0;
  do {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    x = buf[0];
  } while (x >= limit);
  return (x % T) + 1;
}

serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  const adminCheck = await requireAdmin(req);
  if (adminCheck.status !== 200) return json(adminCheck.status, adminCheck.body);
  const { serviceClient, admin } = adminCheck as any;

  const { prizeId } = await req.json().catch(() => ({}));
  if (!prizeId) return json(400, { error: "Missing prizeId" });

  const { data: prize, error: pErr } = await serviceClient
    .from("prize")
    .select("id, is_locked")
    .eq("id", prizeId)
    .maybeSingle();
  if (pErr || !prize) return json(404, { error: "Prize not found" });
  if (!prize.is_locked) return json(400, { error: "Prize must be locked before drawing" });

  const { data: rows, error: tErr } = await serviceClient
    .from("allocation")
    .select("attendee_id, qty")
    .eq("prize_id", prizeId);
  if (tErr) return json(500, { error: tErr.message });

  const byAttendee = new Map<string, number>();
  for (const r of rows ?? []) {
    if (r.qty > 0) byAttendee.set(r.attendee_id, (byAttendee.get(r.attendee_id) ?? 0) + r.qty);
  }
  const pairs = Array.from(byAttendee.entries()).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const T = pairs.reduce((s, [, n]) => s + n, 0);
  if (T <= 0) return json(400, { error: "No tickets allocated" });

  const k = csprngIntInclusive(T);
  let cum = 0;
  let winnerId = pairs[0][0];
  for (const [aid, n] of pairs) { cum += n; if (k <= cum) { winnerId = aid; break; } }

  const { data: drawRow, error: dErr } = await serviceClient
    .from("draw")
    .insert({ prize_id: prizeId, winner_attendee_id: winnerId, total_tickets: T, k })
    .select()
    .maybeSingle();
  if (dErr) return json(500, { error: dErr.message });

  await serviceClient.from("audit_log").insert({
    actor_type: "admin",
    actor_id: admin.id,
    action: "DRAW",
    target_type: "prize",
    target_id: prizeId,
    meta: { winner_attendee_id: winnerId, total_tickets: T, k },
  });

  return json(200, { draw: drawRow });
});
