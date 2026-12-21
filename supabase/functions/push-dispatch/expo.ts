type Ticket = { status?: string; id?: string; details?: { error?: string } };
type Message = { to: string };

export async function sendBatches(messages: Message[], request: typeof fetch = fetch) {
    const accepted: string[] = [];
    const stale: string[] = [];
    let failed = false;
    for (let offset = 0; offset < messages.length; offset += 100) {
        const batch = messages.slice(offset, offset + 100);
        try {
            const response = await request("https://exp.host/--/api/v2/push/send", {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify(batch),
                signal: AbortSignal.timeout(15000),
            });
            if (!response.ok) { failed = true; continue; }
            const result: { data?: Ticket[] } = await response.json();
            for (let i = 0; i < batch.length; i++) {
                const ticket = result?.data?.[i];
                if (ticket?.status === "ok" && ticket.id) accepted.push(ticket.id);
                else {
                    failed = true;
                    if (ticket?.details?.error === "DeviceNotRegistered") stale.push(batch[i].to);
                }
            }
        } catch {
            failed = true;
        }
    }
    return { accepted, stale, reason: failed ? (accepted.length ? "partial" : "expo_error") : null };
}

export function receiptStatus(ids: string[], receipts: Record<string, Ticket>) {
    if (!ids.length || ids.some((id) => !receipts[id]?.status)) return null;
    const successes = ids.filter((id) => receipts[id].status === "ok").length;
    return successes === ids.length ? "ok" : successes ? "partial" : "error";
}
