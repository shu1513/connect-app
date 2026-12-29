import { describe, expect, it } from "vitest";
import { APP_MESSAGE_KEYS, wayFor } from "./connect-message-rules";

const ID = "0b7e1d0e-6f6f-4b0e-9d2c-3a1f5c7e9a11";

describe("Connect's own messages in the apps (plans/142, rule D)", () => {
  it("lets through only the kinds that are always about a call", () => {
    const allowed = new RegExp(APP_MESSAGE_KEYS);
    for (const key of [`declined:${ID}:customer`, `ran_out:${ID}:customer`, `passed_over:${ID}:customer`, `proposal:${ID}:sent`, `proposal:${ID}:none`, `proposal:${ID}:moved:host`, `time-wait:${ID}:1797700000000`, `kept-time:${ID}:kept`, `kept-time:${ID}:removed`]) expect(allowed.test(key), key).toBe(true);
    for (const key of [`dispute:du_1:chargeback:began:host`, `takeback:${ID}:host`, `refund-failed-late:${ID}`, `could-not-send:${ID}`, `time-wait:${ID}:1797700000000:m`, `uncollected:${ID}`, `collection:${ID}`, `payout-came-back:${ID}`, `host-moved:${ID}`, `declined:${ID}:host`, `declined:${ID}:customer:again`, `x-proposal:${ID}:sent`, `accepted:${ID}:customer`]) expect(allowed.test(key), key).toBe(false);
  });

  it("gives the app the screen it has for a message's page, and no button otherwise", () => {
    expect(wayFor(`/proposals/${ID}`)).toEqual({ kind: "proposal", id: ID });
    expect(wayFor(`/calls/${ID}`)).toEqual({ kind: "call", id: ID });
    expect(wayFor(`/@maya.lopez/book?kept=${ID}`)).toEqual({ kind: "kept", handle: "maya.lopez", id: ID });
    expect(wayFor("/@maya.lopez")).toEqual({ kind: "host", handle: "maya.lopez" });
    // A message from before 28 December 2026 holds the old address of her page.
    expect(wayFor("/h/maya.lopez")).toEqual({ kind: "host", handle: "maya.lopez" });
    expect(wayFor(`/h/maya.lopez/book?kept=${ID}`)).toEqual({ kind: "kept", handle: "maya.lopez", id: ID });
    // A host told that none of her times worked: the proposal's own screen, not her list of requests.
    expect(wayFor("/host/requests", `proposal:${ID}:none`)).toEqual({ kind: "proposal", id: ID });
    expect(wayFor("/host/requests")).toBeNull();
    for (const none of [null, "", "/account", "/hosting", "/proposals/not-an-id", `/calls/${ID}/results`, `/@maya/book?kept=${ID}&x=1`, "/@maya/projects"]) expect(wayFor(none), String(none)).toBeNull();
  });
});
