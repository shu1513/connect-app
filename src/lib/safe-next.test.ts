import { describe, expect, it } from "vitest";
import { afterWelcome, returnPath, safeNext, pathBeforeCheck } from "./safe-next";

describe("safeNext", () => {
  it("keeps a path on this site", () => {
    expect(safeNext("/@hana_host/book?length=30&start=2026-11-20T15%3A00%3A00.000Z")).toBe("/@hana_host/book?length=30&start=2026-11-20T15%3A00%3A00.000Z");
  });
  it("keeps a path that carries another path inside it (back to the identity check, and from there to a booking)", () => {
    const inner = "/@hana_host/book?length=30&start=2026-11-20T15%3A00%3A00.000Z";
    const outer = `/identity/return?next=${encodeURIComponent(inner)}`;
    expect(safeNext(outer)).toBe(outer);
    expect(returnPath(new URL(outer, "http://x").searchParams.get("next"))).toBe(inner);
  });
  it("never sends anyone to one of the app's machine addresses, or to an address too long to be a page", () => {
    for (const bad of ["/api/auth/verify-email?token=x", "/api", "/API/unsubscribe?t=1", "/api?x=1", `/@${"a".repeat(2000)}`]) expect(safeNext(bad)).toBe("/");
    expect(safeNext("/apiary")).toBe("/apiary");
  });
  it("judges the address a browser would really open, not the text as typed", () => {
    for (const bad of ["/x/../api/auth/sign-out", "/h/../../api/unsubscribe?t=1", "/%61pi/auth/verify-email", "/./api/x", "/x/%2e%2e/api/x", "/%2Fevil.example", "/h/%5Cevil.example", "/%E0%A4%A"]) expect(safeNext(bad)).toBe("/");
    expect(safeNext("/x/../@hana_host")).toBe("/@hana_host");
    expect(safeNext("/bookings/3f1c#top")).toBe("/bookings/3f1c#top");
  });
  it("an address written like a host's page (/@name) cannot lead to another site or to the app's machine addresses", () => {
    for (const bad of ["//@evil.example", "/\\@evil.example", "https://evil.example/@hana_host", "https://creatorblvd.com@evil.example/", "//creatorblvd.com@evil.example", "/@/../..//evil.example", "/@hana_host/..//evil.example", "/@hana_host/../../api/auth/sign-out", "/@hana_host/%2e%2e/%2e%2e/api/x", "/@hana_host\r\nSet-Cookie: x=1", " /@hana_host", "javascript:alert(1)//@hana_host"]) expect(safeNext(bad), bad).toBe("/");
    // These stay on this site, where they are simply pages that do not exist.
    for (const here of ["/@evil.example", "/@%2F%2Fevil.example", "/@../api/auth/sign-out"]) expect(safeNext(here)).toBe(here);
  });
  it("sends anything else to the home page", () => {
    for (const bad of ["https://evil.example/x", "//evil.example", "/\\evil.example", "javascript:alert(1)", "h/hana", "/a b", "", undefined, null, 5, ["/a"]]) {
      expect(safeNext(bad)).toBe("/");
    }
  });
});

describe("returnPath", () => {
  it("keeps a page worth going back to", () => {
    expect(returnPath("/@hana_host/now?length=15")).toBe("/@hana_host/now?length=15");
  });
  it("drops another site's address, the home page, and nothing at all", () => {
    for (const none of ["https://evil.example/x", "//evil.example", "/", "", undefined, ["/@a", "/@b"]]) expect(returnPath(none)).toBeNull();
  });
  it("drops a path too long to carry in an address", () => {
    expect(returnPath(`/@${"a".repeat(497)}`)).toBe(`/@${"a".repeat(497)}`);
    expect(returnPath(`/@${"a".repeat(499)}`)).toBeNull();
  });
});

describe("pathBeforeCheck: the page to go back to after the identity check (plans/200, rule 6)", () => {
  it("keeps a host's page, with the chosen time and the place on it", () => {
    expect(pathBeforeCheck("/@maya?length=30&start=2027-01-02T10%3A00%3A00.000Z#request")).toBe("/@maya?length=30&start=2027-01-02T10%3A00%3A00.000Z#request");
  });
  it("is never one of the check's own pages, however the address is written", () => {
    for (const own of ["/identity", "/identity?next=/@maya", "/identity/wait", "/identity/return?next=%2F%40maya", "/Identity/wait", "/x/../identity", "/%69dentity"]) expect(pathBeforeCheck(own)).toBeNull();
    // (A page whose name only begins the same is not one of them.)
    expect(pathBeforeCheck("/identity-notice")).toBe("/identity-notice");
  });
  it("drops what returnPath drops", () => {
    for (const none of ["https://evil.example/x", "/", undefined]) expect(pathBeforeCheck(none)).toBeNull();
  });
  it("reads an address that Stripe's \"Go back\" link encoded once or twice more, and judges what comes out", () => {
    const page = "/@maya?length=30&start=2027-01-07T19%3A00%3A00.000Z#request";
    expect(pathBeforeCheck(encodeURIComponent(page))).toBe(page);
    expect(pathBeforeCheck(encodeURIComponent(encodeURIComponent(page)))).toBe(page);
    for (const bad of ["//evil.example", "/identity/wait", "/api/x", "/"]) expect(pathBeforeCheck(encodeURIComponent(encodeURIComponent(bad)))).toBeNull();
    expect(pathBeforeCheck("%2F%E0%A4%A")).toBeNull();
  });
});

describe("afterWelcome", () => {
  it("leads to the welcome step and carries the page the person was heading for", () => {
    expect(afterWelcome("/")).toBe("/welcome");
    expect(afterWelcome("/start")).toBe("/welcome?next=%2Fstart");
    expect(afterWelcome("/h/maya?length=15&start=2027-01-05T15:00:00.000Z")).toBe("/welcome?next=%2Fh%2Fmaya%3Flength%3D15%26start%3D2027-01-05T15%3A00%3A00.000Z");
  });
});
