import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { getClients, json } from "../_shared.ts";

serve(async (req) => {
  if (req.method !== "POST" && req.method !== "GET") return json(405, { error: "Method not allowed" });
  const { anonClient, serviceClient } = getClients(req);
  const { data: userRes, error: uErr } = await anonClient.auth.getUser();
  if (uErr || !userRes?.user) return json(401, { error: "Unauthorized" });
  const uid = userRes.user.id;

  const payload = await req.json().catch(() => ({}));
  const patch = {
    first_name: payload.first_name ?? null,
    last_name: payload.last_name ?? null,
    display_name: payload.display_name ?? null,
    phone: payload.phone ?? null,
    group_name: payload.group_name ?? null,
  };

  const { data: existing } = await serviceClient
    .from("attendee")
    .select("id")
    .eq("user_id", uid)
    .maybeSingle();

  if (!existing) {
    const { data, error } = await serviceClient
      .from("attendee")
      .insert({
        user_id: uid,
        first_name: patch.first_name ?? "First",
        last_name: patch.last_name ?? "Last",
        display_name: patch.display_name ?? "Guest",
        phone: patch.phone,
        group_name: patch.group_name,
      })
      .select()
      .maybeSingle();
    if (error) return json(500, { error: error.message });
    return json(200, { attendee: data });
  } else {
    const update = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== null));
    const { data, error } = await serviceClient
      .from("attendee")
      .update(update)
      .eq("user_id", uid)
      .select()
      .maybeSingle();
    if (error) return json(500, { error: error.message });
    return json(200, { attendee: data });
  }
});
