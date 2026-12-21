// push-dispatch — Lot 2 (Notifications) + PREF/PUSH preference center
//
// Invoked by a Postgres trigger (pg_net) on every INSERT into public.notifications.
// Reads the recipient's device push tokens + push preference and forwards the
// notification to the Expo Push service (which delivers to APNs / FCM).
//
// Auth: custom. The DB trigger sends a shared secret (stored in Supabase Vault)
// in the `x-signature` header; this function reads the same secret via the
// `current_push_dispatch_secret` RPC and rejects mismatches. Hence verify_jwt=false.
//
// V2 requires the reviewed nv2_claim and nv2_finish RPCs before deployment.

import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { receiptStatus, sendBatches } from "./expo.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

type NotificationRecord = {
    id?: string;
    user_id: string;
    type?: string;
    title: string;
    body: string | null;
    data: Record<string, unknown> | null;
};

function json(body: unknown, status: number): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { "Content-Type": "application/json" },
    });
}

Deno.serve(async (req: Request) => {
    if (req.method !== "POST") {
        return json({ error: "method_not_allowed" }, 405);
    }

    const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
        auth: { persistSession: false },
    });

    const provided = req.headers.get("x-signature") ?? "";
    const { data: expected, error: secretErr } = await admin.rpc(
        "current_push_dispatch_secret",
    );
    if (secretErr) {
        console.error("secret rpc error", secretErr);
        return json({ error: "secret_unavailable" }, 500);
    }
    if (!expected || provided !== expected) {
        return json({ error: "unauthorized" }, 401);
    }

    const payload = await req.json().catch(() => null);
    if (payload?.action === "receipts") {
        const { data: rows, error } = await admin.rpc("nv2_pending_receipts");
        if (error) return json({ error: "receipts_unavailable" }, 503);
        const pending = rows as { notification_id: string; tickets: string[] }[];
        const ids = pending.flatMap((row) => row.tickets);
        if (!ids.length) return json({ checked: 0 }, 200);
        const receipts = {};
        for (let i = 0; i < ids.length; i += 1000) {
            const result = await fetch("https://exp.host/--/api/v2/push/getReceipts", {
                method: "POST", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ ids: ids.slice(i, i + 1000) }), signal: AbortSignal.timeout(15000),
            });
            if (!result.ok) return json({ error: "receipts_failed" }, 502);
            Object.assign(receipts, (await result.json()).data);
        }
        const updates = pending.map((row) => ({
            id: row.notification_id, status: receiptStatus(row.tickets, receipts),
        })).filter((row) => row.status !== null);
        const { error: writeError } = await admin.rpc("nv2_receipts", { p_rows: updates });
        return writeError ? json({ error: "receipts_update_failed" }, 503) : json({ checked: updates.length }, 200);
    }
    const id = payload?.record?.id ?? payload?.id;
    if (typeof id !== "string") return json({ error: "missing_id" }, 400);

    const { data: claim, error: claimError } = await admin.rpc("nv2_claim", { p_id: id });
    if (claimError || !claim) return json({ error: "claim_failed" }, 503);
    if (claim.status !== "sending") return json({ skipped: claim.status }, 200);
    const record = claim.record as NotificationRecord;
    const type = record.type ?? "";
    async function finish(reason: string | null, tickets: string[] = []) {
        const { error } = await admin.rpc("nv2_finish", {
            p_id: id, p_tickets: tickets, p_reason: reason,
        });
        if (error) return json({ error: "delivery_log_failed" }, 503);
        return json({ accepted: tickets.length, reason }, 200);
    }

    const discoveryTypes = new Set([
        "discovery_right_now",
        "discovery_break_loop",
        "discovery_new_area",
        "discovery_personal_match",
        "discovery_life_insight",
    ]);
    if (record.type && discoveryTypes.has(record.type)) {
        const { data: prefs } = await admin.from("user_preferences")
            .select("discovery_push_enabled,right_now_push_enabled,break_loop_push_enabled,life_insight_push_enabled")
            .eq("user_id", record.user_id).maybeSingle();
        if (!prefs || prefs.discovery_push_enabled !== true) {
            return finish("discovery_push_disabled");
        }

        // Éclaireur entitlement required for all Discovery pushes.
        const { data: entitlementRows, error: entErr } = await admin
            .from("user_subscriptions")
            .select("status, expires_at")
            .eq("user_id", record.user_id)
            .eq("entitlement", "moments_locaux_plus")
            .in("status", ["active", "grace_period", "trialing"])
            .order("updated_at", { ascending: false })
            .limit(5);
        if (entErr) {
            console.error("eclaireur entitlement lookup error", entErr);
            return finish("entitlement_lookup_failed");
        }
        const now = Date.now();
        const hasEclaireur = (entitlementRows ?? []).some((row) => {
            if (!row.expires_at) return true;
            return new Date(row.expires_at).getTime() > now;
        });
        if (!hasEclaireur) {
            return finish("eclaireur_required");
        }

        if (
            record.type === "discovery_right_now" &&
            prefs?.right_now_push_enabled !== true
        ) {
            return finish("right_now_push_disabled");
        }
        if (
            record.type === "discovery_break_loop" &&
            prefs?.break_loop_push_enabled !== true
        ) {
            return finish("break_loop_push_disabled");
        }
        if (
            record.type === "discovery_life_insight" &&
            prefs?.life_insight_push_enabled !== true
        ) {
            return finish("life_insight_push_disabled");
        }
        // discovery_personal_match / discovery_new_area: master discovery + éclaireur gate
    }

    const { data: tokens, error: tokErr } = await admin
        .from("device_push_tokens")
        .select("token")
        .eq("disabled", false)
        .eq("user_id", record.user_id);
    if (tokErr) {
        console.error("token query error", tokErr);
        return finish("token_query_failed");
    }
    if (!tokens || tokens.length === 0) {
        return finish("no_tokens");
    }

    const { count: unreadCount, error: unreadErr } = await admin
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", record.user_id)
        .eq("read", false);
    if (unreadErr) {
        console.error("unread badge count error", unreadErr);
    }
    const badge = typeof unreadCount === "number" && unreadCount > 0
        ? unreadCount
        : 1;

    const pushData: Record<string, unknown> = {
        ...(record.data ?? {}),
        notificationId: id,
        notificationType: record.type ?? null,
    };

    const conversationId = typeof pushData.conversationId === "string"
        ? pushData.conversationId
        : null;
    // Group by conversation. No custom Android channel: a missing channel
    // would drop the banner on builds that only created "default".
    const directMessagePush = type === "direct_message" && conversationId
        ? { priority: "high" as const, threadId: conversationId, tag: conversationId }
        : {};

    const messages = tokens.map((t: { token: string }) => ({
        to: t.token,
        title: record.title,
        body: record.body ?? "",
        data: pushData,
        sound: "default",
        badge,
        ...directMessagePush,
    }));

    const { accepted, reason, stale } = await sendBatches(messages);
    if (stale.length) {
        await admin.from("device_push_tokens").update({ disabled: true })
            .eq("user_id", record.user_id).in("token", stale);
    }
    return finish(reason, accepted);
});
