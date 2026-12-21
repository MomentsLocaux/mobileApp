import { receiptStatus, sendBatches } from "./expo.ts";

function check(ok: boolean) {
    if (!ok) throw new Error("Unexpected Expo result");
}

Deno.test("101 devices split into two requests, one logical notification", async () => {
    const sizes: number[] = [];
    const result = await sendBatches(Array.from({ length: 101 }, (_, i) => ({ to: String(i) })), async (_, init) => {
        const messages = JSON.parse(String(init?.body)) as { to: string }[];
        sizes.push(messages.length);
        return Response.json({ data: messages.map(({ to }) => ({ status: "ok", id: to })) });
    });
    check(sizes.join(",") === "100,1" && result.accepted.length === 101 && result.reason === null);
});
Deno.test("partial success counts only valid tickets and flags stale devices", async () => {
    const result = await sendBatches([{ to: "a" }, { to: "b" }], async () => Response.json({
        data: [{ status: "ok", id: "ticket" }, { status: "error", details: { error: "DeviceNotRegistered" } }],
    }));
    check(result.reason === "partial" && result.stale.join() === "b" && result.accepted.join() === "ticket");
});
Deno.test("network, server and malformed responses consume no quota", async () => {
    for (const request of [async () => { throw new Error(); }, async () => new Response(null, {status:503}), async () => Response.json({})]) {
        const result = await sendBatches([{ to: "a" }], request);
        check(result.reason === "expo_error" && result.accepted.length === 0);
    }
});
Deno.test("receipts distinguish late, partial and complete handoff", () => {
    check(receiptStatus(["a"], {}) === null);
    check(receiptStatus(["a","b"], { a: {status:"ok"}, b: {status:"error"} }) === "partial");
    check(receiptStatus(["a"], {a: {status:"ok"}}) === "ok");
    check(receiptStatus(["a"], {a: {status:"error"}}) === "error");
});
