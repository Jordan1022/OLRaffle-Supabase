import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

export function getClients(req: Request) {
    // Read secrets injected by Supabase (set via `supabase secrets set ...`)
    const url = Deno.env.get("PROJECT_URL");
    const anon = Deno.env.get("ANON_KEY");
    const service = Deno.env.get("SERVICE_ROLE_KEY");
    if (!url || !anon || !service) {
        throw new Error("Missing Supabase envs (PROJECT_URL / ANON_KEY / SERVICE_ROLE_KEY)");
    }

    const authHeader = req.headers.get("Authorization") ?? "";
    const anonClient = createClient(url, anon, {
        global: { headers: { Authorization: authHeader } },
    });
    const serviceClient = createClient(url, service);
    return { anonClient, serviceClient, authHeader };
}

export async function requireAdmin(req: Request) {
    const { anonClient, serviceClient } = getClients(req);
    const { data: userRes, error: userErr } = await anonClient.auth.getUser();
    if (userErr || !userRes?.user) return { status: 401, body: { error: "Unauthorized" } } as const;
    const uid = userRes.user.id;
    const { data: admin, error } = await serviceClient
        .from("admin_user")
        .select("id, role")
        .eq("user_id", uid)
        .maybeSingle();
    if (error || !admin) return { status: 403, body: { error: "Forbidden" } } as const;
    return { status: 200, body: { uid, admin }, uid, admin, anonClient, serviceClient } as const;
}

export function json(status: number, body: unknown) {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}
