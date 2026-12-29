import { describe, expect, it } from "vitest";
import { afterWelcome, returnPath, safeNext } from "./safe-next";

describe("safeNext", () => {
  it("keeps a path on this site", () => {
    expect(safeNext("/h/hana_host/book?length=30&start=2026-11-20T15%3A00%3A00.000Z")).toBe("/h/hana_host/book?length=30&start=2026-11-20T15%3A00%3A00.000Z");
  });
  it("keeps a path that carries another path inside it (back to the identity check, and from there to a booking)", () => {
    const inner = "/h/hana_host/book?length=30&start=2026-11-20T15%3A00%3A00.000Z";
    const outer = `/identity/return?next=${encodeURIComponent(inner)}`;
    expect(safeNext(outer)).toBe(outer);
    expect(returnPath(new URL(outer, "http://x").searchParams.get("next"))).toBe(inner);
  });
  it("never sends anyone to one of the app's machine addresses, or to an address too long to be a page", () => {
    for (const bad of ["/api/auth/verify-email?token=x", "/api", "/API/unsubscribe?t=1", "/api?x=1", `/h/${"a".repeat(2000)}`]) expect(safeNext(bad)).toBe("/");
    expect(safeNext("/apiary")).toBe("/apiary");
  });
  it("judges the address a browser would really open, not the text as typed", () => {
    for (const bad of ["/x/../api/auth/sign-out", "/h/../../api/unsubscribe?t=1", "/%61pi/auth/verify-email", "/./api/x", "/x/%2e%2e/api/x", "/%2Fevil.example", "/h/%5Cevil.example", "/%E0%A4%A"]) expect(safeNext(bad)).toBe("/");
    expect(safeNext("/h/hana/../hana_host")).toBe("/h/hana_host");
    expect(safeNext("/bookings/3f1c#top")).toBe("/bookings/3f1c#top");
  });
  it("sends anything else to the home page", () => {
    for (const bad of ["https://evil.example/x", "//evil.example", "/\\evil.example", "javascript:alert(1)", "h/hana", "/a b", "", undefined, null, 5, ["/a"]]) {
      expect(safeNext(bad)).toBe("/");
    }
  });
});

describe("returnPath", () => {
  it("keeps a page worth going back to", () => {
    expect(returnPath("/h/hana_host/now?length=15")).toBe("/h/hana_host/now?length=15");
  });
  it("drops another site's address, the home page, and nothing at all", () => {
    for (const none of ["https://evil.example/x", "//evil.example", "/", "", undefined, ["/h/a", "/h/b"]]) expect(returnPath(none)).toBeNull();
  });
  it("drops a path too long to carry in an address", () => {
    expect(returnPath(`/h/${"a".repeat(496)}`)).toBe(`/h/${"a".repeat(496)}`);
    expect(returnPath(`/h/${"a".repeat(498)}`)).toBeNull();
  });
});

describe("afterWelcome", () => {
  it("leads to the welcome step and carries the page the person was heading for", () => {
    expect(afterWelcome("/")).toBe("/welcome");
    expect(afterWelcome("/start")).toBe("/welcome?next=%2Fstart");
    expect(afterWelcome("/h/maya?length=15&start=2027-01-05T15:00:00.000Z")).toBe("/welcome?next=%2Fh%2Fmaya%3Flength%3D15%26start%3D2027-01-05T15%3A00%3A00.000Z");
  });
});
