import type { AppStart } from "../../../src/lib/app-door/types";
import { frontStart, isSignUpStep, isWelcome, isZoneChoices, whereFor, zoneShown, zonesMatching } from "./where-rules";

const start: AppStart = { updateNeeded: false, switches: { memberships: "on", tips: false, availableNow: true, messages: true, accountDeletion: false }, deleteAccountLabel: null, me: null, termsVersion: "2026-11-rules", supportEmail: "support@connect.example" };
const me = { id: "u1", name: "Ada", email: "ada@example.com", timeZone: null, paused: false, next: null, host: null };

describe("which part of the app a person is in", () => {
  it("is the first screens when nobody is signed in", () => {
    expect(whereFor(start)).toBe("front");
  });

  it("is '18 and terms' while that step is still to do", () => {
    expect(whereFor({ ...start, me: { ...me, next: "welcome" } })).toBe("welcome");
  });

  it("is home otherwise, for a paused person too (the home page says so)", () => {
    expect(whereFor({ ...start, me })).toBe("home");
    expect(whereFor({ ...start, me: { ...me, paused: true } })).toBe("home");
  });

  it("starts at 'check your email' when this phone remembers that step", () => {
    expect(frontStart("ada@example.com")).toBe("check-email");
    expect(frontStart(null)).toBe("first");
  });
});

describe("what the sign-up form shows above its button (plans/112)", () => {
  const agreements = [{ name: "terms-of-service", title: "Terms of Service", version: "2026-12-08", href: "/terms?version=2026-12-08" }];
  const said = { adult: "I am 18 or older.", sentence: 'By pressing "Create account" you agree to the', button: "Create account" };

  it("takes the server's answer only when it has the words and the documents", () => {
    expect(isSignUpStep({ ...said, agreements })).toBe(true);
    // Without a word, without a document, or with a document that does not say its version: the form is shown the old way.
    expect(isSignUpStep({ ...said, button: "", agreements })).toBe(false);
    expect(isSignUpStep({ ...said, adult: true, agreements })).toBe(false);
    expect(isSignUpStep({ ...said, agreements: [] })).toBe(false);
    expect(isSignUpStep({ ...said })).toBe(false);
    expect(isSignUpStep({ ...said, agreements: [{ name: "terms-of-service", title: "Terms of Service", href: "/terms" }] })).toBe(false);
    expect(isSignUpStep(null)).toBe(false);
    expect(isSignUpStep([])).toBe(false);
  });
});

describe("the '18 and terms' step, and finding a time zone", () => {
  const accepted = ["UTC", "America/New_York", "Europe/London", "Europe/Lisbon"];

  it("takes the server's answer for the step only when it has what the screen reads", () => {
    const agreements = [{ name: "terms-of-service", title: "Terms of Service", version: "2026-11-20", href: "/terms?version=2026-11-20" }];
    // The step's own words, as the server sends them (plans/91).
    const said = { title: "One last step", words: "Welcome, Ann. Your email address is confirmed.", sentence: 'By pressing "Finish sign-up" you agree to the', button: "Finish sign-up", adult: true };
    expect(isWelcome({ done: false, returning: false, ...said, agreements, coming: [], timeZone: null, timeZones: accepted })).toBe(true);
    expect(isWelcome({ done: true, returning: true, ...said, agreements: [], coming: [], timeZone: "UTC", timeZones: [] })).toBe(true);
    // The screen does not read the time zone, the list of zones or the place for announcements, so an answer without them is still a whole answer.
    expect(isWelcome({ done: false, returning: false, ...said, agreements })).toBe(true);
    // A host who is only asked for a new Host Agreement: no tick.
    expect(isWelcome({ done: false, returning: true, ...said, title: "We have updated the Host Agreement", button: "Accept the new version", adult: false, agreements: [{ name: "host-agreement", title: "Host Agreement", version: "2026-12-08", href: "/host-agreement?version=2026-12-08" }] })).toBe(true);
    // Without its words, or without saying whether the tick is asked for, the step is not shown.
    expect(isWelcome({ done: false, returning: false, agreements })).toBe(false);
    expect(isWelcome({ done: false, returning: false, ...said, button: "", agreements })).toBe(false);
    expect(isWelcome({ done: false, returning: false, ...said, adult: "yes", agreements })).toBe(false);
    // Without the documents, or with one that does not say its version, the step could not say what was agreed to.
    expect(isWelcome({ done: false, returning: false, ...said, coming: [], timeZone: null, timeZones: accepted })).toBe(false);
    expect(isWelcome({ done: false, returning: false, ...said, agreements: [{ name: "terms-of-service", title: "Terms of Service", href: "/terms" }], coming: [], timeZone: null, timeZones: accepted })).toBe(false);
    for (const bad of [{}, null, [], { done: false, returning: false, timeZone: null }, { done: false, returning: false, timeZone: 3, timeZones: accepted }, { done: "no", returning: false, timeZone: null, timeZones: accepted }, { done: false, returning: false, timeZone: null, timeZones: ["UTC", 5] }]) {
      expect(isWelcome(bad)).toBe(false);
    }
  });

  it("finds zones by part of their name", () => {
    expect(zonesMatching("lon", accepted)).toEqual(["Europe/London"]);
    expect(zonesMatching("new york", accepted)).toEqual(["America/New_York"]);
    expect(zonesMatching("europe", accepted, 1)).toEqual(["Europe/London"]);
    expect(zonesMatching("  ", accepted)).toEqual([]);
  });

  it("shows a zone by its line of the short list, and any other by its own name", () => {
    const common = [{ zone: "Europe/Vienna", name: "Central Europe (Paris, Berlin, Madrid, Rome)" }, { zone: "America/New_York", name: "Eastern Time (New York, Toronto)" }];
    expect(zoneShown("Europe/Vienna", common)).toBe("Central Europe (Paris, Berlin, Madrid, Rome)");
    expect(zoneShown("America/Los_Angeles", common)).toBe("America/Los Angeles");
    expect(zoneShown("UTC", [])).toBe("UTC");
  });

  it("reads a short list only when every line has a zone and words, and no zone is there twice", () => {
    expect(isZoneChoices([])).toBe(true);
    expect(isZoneChoices([{ zone: "UTC", name: "UTC" }])).toBe(true);
    for (const bad of [undefined, null, "UTC", [null], ["UTC"], [{ zone: "UTC" }], [{ zone: "", name: "UTC" }], [{ zone: "UTC", name: 3 }], [{ zone: "UTC", name: "UTC" }, { zone: "UTC", name: "Again" }]]) expect(isZoneChoices(bad)).toBe(false);
  });
});
