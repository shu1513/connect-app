import { afterEach, describe, expect, it, vi } from "vitest";
import { expoTransport, type Outgoing } from "./expo";
import { APP_NAME } from "@/lib/home/app-name";

const message: Outgoing = { to: "ExponentPushToken[made-up]", title: APP_NAME, body: "Someone is asking for a call now.", data: { notice: "n-1" }, urgent: true, expiresAt: null, sound: null, channelId: "calls-now" };

/** The outside service answers with this, once. */
function answers(body: unknown) {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } })));
}

afterEach(() => vi.unstubAllGlobals());

describe("what the outside service's answers are taken for", () => {
  it("a ticket that was taken, a dead address and another refusal", async () => {
    answers({ data: [{ status: "ok", id: "t-1" }, { status: "error", details: { error: "DeviceNotRegistered" } }, { status: "error", details: { error: "MessageTooBig" } }] });
    expect(await expoTransport.send([message, message, message])).toEqual([{ kind: "taken", ticketId: "t-1" }, { kind: "dead" }, { kind: "refused", reason: "MessageTooBig" }]);
  });

  it("a ticket that is neither taken nor refused is not applied: the request counts as failed", async () => {
    for (const odd of [{ status: "ok" }, {}, null, { status: "queued", id: "t-2" }]) {
      answers({ data: [odd] });
      await expect(expoTransport.send([message])).rejects.toThrow(/neither taken nor refused/);
    }
  });

  it("an answer with another number of tickets than messages is not applied either", async () => {
    answers({ data: [] });
    await expect(expoTransport.send([message])).rejects.toThrow(/does not match/);
  });

  it("receipts: accepted, a dead address, slower, another refusal; an entry that says nothing is left out", async () => {
    answers({ data: { a: { status: "ok" }, b: { status: "error", details: { error: "DeviceNotRegistered" } }, c: { status: "error", details: { error: "MessageRateExceeded" } }, d: { status: "error", details: { error: "InvalidCredentials" } }, e: {}, f: null } });
    const found = await expoTransport.receipts(["a", "b", "c", "d", "e", "f", "g"]);
    expect(Object.fromEntries(found)).toEqual({ a: { kind: "accepted" }, b: { kind: "dead" }, c: { kind: "slower", reason: "MessageRateExceeded" }, d: { kind: "refused", reason: "InvalidCredentials" } });
  });
});
