import { describe, expect, it } from "vitest";
import { microsoftCalendarLoginUrl, microsoftEventBody, microsoftTransactionId } from "./microsoft";

const settings = { clientId: "app-number", clientSecret: "app-secret", returnUrl: "https://creatorblvd.com/api/calendar/microsoft/return", at: { login: "https://login.microsoftonline.com/common/oauth2/v2.0", graph: "https://graph.microsoft.com/v1.0" } };

describe("Connect Outlook: what Microsoft is sent (plans/145, part 4)", () => {
  it("sends a person to Microsoft's own screen with the one permission, and never the secret", () => {
    const url = new URL(microsoftCalendarLoginUrl({ settings, state: "a-value" }));
    expect(`${url.origin}${url.pathname}`).toBe("https://login.microsoftonline.com/common/oauth2/v2.0/authorize");
    expect(Object.fromEntries(url.searchParams)).toEqual({ client_id: "app-number", redirect_uri: settings.returnUrl, response_type: "code", response_mode: "query", scope: "offline_access Calendars.ReadWrite", prompt: "select_account", state: "a-value" });
    expect(url.toString()).not.toContain("app-secret");
  });

  it("writes an event with no guest, no address of anybody and nothing about money, in world time", () => {
    const body = microsoftEventBody({ transactionId: "t", title: "Call with Maya Lopez (Creator Blvd)", sentence: "To move or cancel this call, open it on Creator Blvd.", startsAt: new Date("2026-12-23T22:00:00Z"), endsAt: new Date("2026-12-23T22:30:00Z"), page: "https://creatorblvd.com/calls/abc" });
    expect(body.subject).toBe("Call with Maya Lopez (Creator Blvd)");
    expect(body.start).toEqual({ dateTime: "2026-12-23T22:00:00", timeZone: "UTC" });
    expect(body.end).toEqual({ dateTime: "2026-12-23T22:30:00", timeZone: "UTC" });
    expect(body.location).toEqual({ displayName: "https://creatorblvd.com/calls/abc" });
    expect(body.body.contentType).toBe("text");
    expect(body.body.content).toBe("To move or cancel this call, open it on Creator Blvd.\nhttps://creatorblvd.com/calls/abc");
    expect(Object.keys(body).sort()).toEqual(["body", "end", "location", "start", "subject", "transactionId"]);
    expect(JSON.stringify(body)).not.toMatch(/@|\$|attendee/i);
  });

  it("gives one call, person and connection one number, and another connection another", () => {
    const first = new Date("2026-12-17T10:00:00Z");
    expect(microsoftTransactionId("call", "tom", first)).toBe(microsoftTransactionId("call", "tom", first));
    expect(microsoftTransactionId("call", "tom", first)).not.toBe(microsoftTransactionId("call", "tom", new Date("2026-12-18T10:00:00Z")));
    expect(microsoftTransactionId("call", "tom", first)).not.toBe(microsoftTransactionId("call", "maya", first));
    expect(microsoftTransactionId("call", "tom", first)).toMatch(/^[0-9a-f]{64}$/);
  });
});
