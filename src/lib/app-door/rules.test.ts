import { describe, expect, it } from "vitest";
import { APP_HEADER, comesTheAppsWay, isStricter, isTooOld, knowsMoneys, knowsTextPosts, mayInApp, MONEYS_FROM, readAppHeader, whyNot, type MembershipStep, type Standing, type Who } from "./rules";

const headers = (values: Record<string, string>) => new Headers(values);

describe("what the app says about itself", () => {
  it("reads the kind of phone and the version", () => {
    expect(readAppHeader("android 1.0.0")).toEqual({ platform: "android", version: "1.0.0" });
    expect(readAppHeader("ios 12.4.31")).toEqual({ platform: "ios", version: "12.4.31" });
  });

  it("is nothing when the header is missing or not in the app's form", () => {
    for (const value of [null, "", "android", "android 1.0", "windows 1.0.0", "android 1.0.0 extra", "1.0.0 android", "android v1.0.0", "android 1.0.0-beta"]) {
      expect(readAppHeader(value), String(value)).toBeNull();
    }
  });
});

describe("whether a request comes the app's way", () => {
  it("does with the app's header and no mark of a browser", () => {
    expect(comesTheAppsWay(headers({ [APP_HEADER]: "android 1.0.0" }))).toEqual({ platform: "android", version: "1.0.0" });
  });

  it("does not without the header", () => {
    expect(comesTheAppsWay(headers({}))).toBeNull();
    expect(comesTheAppsWay(headers({ cookie: "a=b" }))).toBeNull();
  });

  it("does not with any mark of a browser, even with the header and even from our own pages", () => {
    for (const mark of ["sec-fetch-site", "sec-fetch-mode", "sec-fetch-dest"]) {
      for (const value of ["same-origin", "cross-site", "none", ""]) {
        expect(comesTheAppsWay(headers({ [APP_HEADER]: "android 1.0.0", [mark]: value })), `${mark}: ${value}`).toBeNull();
      }
    }
  });
});

describe("whether a copy of the app is too old", () => {
  it("compares the three numbers as numbers", () => {
    expect(isTooOld("1.0.0", "1.0.1")).toBe(true);
    expect(isTooOld("1.9.0", "1.10.0")).toBe(true);
    expect(isTooOld("1.10.0", "1.9.0")).toBe(false);
    expect(isTooOld("2.0.0", "1.99.99")).toBe(false);
    expect(isTooOld("1.2.3", "1.2.3")).toBe(false);
  });

  it("is never too old when no oldest version is set, or it is not a version", () => {
    for (const oldest of ["", "soon", "1.0", "v2.0.0", " 2.0.0"]) expect(isTooOld("1.0.0", oldest), oldest).toBe(false);
  });
});

describe("which copy of the app is sent a host's text posts (plans/144, part 4)", () => {
  it("is the copy that names version 1.1.0 or a later one", () => {
    for (const version of ["1.1.0", "1.1.1", "1.10.0", "2.0.0"]) expect(knowsTextPosts({ platform: "ios", version }), version).toBe(true);
    for (const version of ["1.0.0", "1.0.9", "0.9.9"]) expect(knowsTextPosts({ platform: "android", version }), version).toBe(false);
  });
  it("is not a copy whose version cannot be read: its reader may be an old one", () => {
    for (const version of ["", "1.1", "v1.1.0", "latest", "1.1.0-beta"]) expect(knowsTextPosts({ platform: "ios", version }), version).toBe(false);
  });
});

describe("which copy of the app knows a host's own money (plans/182, part 14)", () => {
  it("is the copy that names version 1.2.0 or a later one", () => {
    expect(MONEYS_FROM).toBe("1.2.0");
    for (const version of ["1.2.0", "1.2.1", "1.10.0", "2.0.0"]) expect(knowsMoneys({ platform: "ios", version }), version).toBe(true);
    for (const version of ["1.1.0", "1.1.9", "1.0.0", "0.9.9"]) expect(knowsMoneys({ platform: "android", version }), version).toBe(false);
  });
  it("is not a copy whose version cannot be read: it may be an old one", () => {
    for (const version of ["", "1.2", "v1.2.0", "latest", "1.2.0-beta"]) expect(knowsMoneys({ platform: "ios", version }), version).toBe(false);
  });
});

describe("who may ask an address", () => {
  const full: Standing = { emailVerified: true, welcomed: true, closed: false, paused: false };
  const cases: { name: string; person: Standing | null; expected: Record<Who, string | null> }[] = [
    { name: "nobody", person: null, expected: { anyone: null, confirmed: "not_signed_in", member: "not_signed_in", active: "not_signed_in" } },
    {
      name: "an account whose email is not confirmed",
      person: { ...full, emailVerified: false, welcomed: false },
      expected: { anyone: null, confirmed: "confirm_email", member: "confirm_email", active: "confirm_email" },
    },
    {
      name: "a confirmed account before 18-and-terms",
      person: { ...full, welcomed: false },
      expected: { anyone: null, confirmed: null, member: "welcome_needed", active: "welcome_needed" },
    },
    { name: "a full account", person: full, expected: { anyone: null, confirmed: null, member: null, active: null } },
    { name: "a paused account", person: { ...full, paused: true }, expected: { anyone: null, confirmed: null, member: null, active: "paused" } },
    {
      name: "a closed account (answered exactly like nobody)",
      person: { ...full, closed: true },
      expected: { anyone: null, confirmed: "not_signed_in", member: "not_signed_in", active: "not_signed_in" },
    },
    {
      name: "a paused account before 18-and-terms (the earlier step is named first)",
      person: { ...full, welcomed: false, paused: true },
      expected: { anyone: null, confirmed: null, member: "welcome_needed", active: "welcome_needed" },
    },
  ];
  for (const { name, person, expected } of cases) {
    it(name, () => {
      for (const who of ["anyone", "confirmed", "member", "active"] as const) expect(whyNot(who, person), who).toBe(expected[who]);
    });
  }
});

describe("what an app may do with a membership, in each position of the apps' switch", () => {
  const every: MembershipStep[] = ["see", "cancel", "book_paid", "decline_offer", "book_held", "invitation", "join", "resume", "pay", "keep", "accept_offer", "host_see", "host_stop", "host_sell"];
  const allowed = (position: "on" | "use_only" | "off") => every.filter((step) => mayInApp(position, step));

  it("on: everything", () => {
    expect(allowed("on")).toEqual(every);
  });

  it("on, but nothing is bought: seeing, cancelling, booking from paid time and 'No thanks', and nothing that leads to a payment", () => {
    expect(allowed("use_only")).toEqual(["see", "cancel", "book_paid", "decline_offer", "host_see", "host_stop"]);
  });

  it("off: seeing one's own membership and cancelling it, a host seeing her members and stopping their payments, and nothing else", () => {
    expect(allowed("off")).toEqual(["see", "cancel", "host_see", "host_stop"]);
  });

  it("a member can see and cancel in every position, also one this code does not know", () => {
    for (const position of ["on", "use_only", "off", "a_later_kind"]) {
      expect(mayInApp(position as never, "see"), position).toBe(true);
      expect(mayInApp(position as never, "cancel"), position).toBe(true);
    }
    expect(every.filter((step) => mayInApp("a_later_kind" as never, step))).toEqual(["see", "cancel", "host_see", "host_stop"]);
  });

  it("a host can see her members, and pause or end each of them, in every position, also one this code does not know", () => {
    for (const position of ["on", "use_only", "off", "a_later_kind"]) {
      expect(mayInApp(position as never, "host_see"), position).toBe(true);
      expect(mayInApp(position as never, "host_stop"), position).toBe(true);
    }
  });

  it("what sets or brings back what members pay (a change to her offer, \"Undo\", taking an offer back) is a host's only in 'on'", () => {
    expect(mayInApp("on", "host_sell")).toBe(true);
    for (const position of ["use_only", "off", "a_later_kind"]) expect(mayInApp(position as never, "host_sell"), position).toBe(false);
  });

  it("no step that takes, starts or brings back a monthly payment is open outside 'on'", () => {
    for (const step of ["book_held", "invitation", "join", "resume", "pay", "keep", "accept_offer", "host_sell"] as const) {
      expect(mayInApp("use_only", step), step).toBe(false);
      expect(mayInApp("off", step), step).toBe(false);
    }
  });

  it("knows a turn to a stricter position from any other turn", () => {
    expect(isStricter("on", "use_only")).toBe(true);
    expect(isStricter("on", "off")).toBe(true);
    expect(isStricter("use_only", "off")).toBe(true);
    expect(isStricter("off", "on")).toBe(false);
    expect(isStricter("use_only", "on")).toBe(false);
    expect(isStricter("off", "use_only")).toBe(false);
    for (const same of ["on", "use_only", "off"] as const) expect(isStricter(same, same)).toBe(false);
  });
});
