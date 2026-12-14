import { describe, expect, it } from "vitest";
import { BECOME, BECOME_SIGN_UP, becomeButton, countriesLine, leadsToHosting, networkNames } from "./become-words";
import { hostCountries } from "./countries";

describe("the button, by who is looking", () => {
  it("takes a visitor through sign-up to the Hosting page", () => {
    expect(becomeButton("visitor")).toEqual({ label: "Become a host", href: "/signup?next=%2Fhost" });
    expect(BECOME_SIGN_UP).toBe("/signup?next=%2Fhost");
  });

  it("takes a signed-in person straight to Hosting, with words for where she stands", () => {
    expect(becomeButton("member")).toEqual({ label: "Become a host", href: "/host" });
    expect(becomeButton("started")).toEqual({ label: "Continue host setup", href: "/host" });
    expect(becomeButton("live")).toEqual({ label: "Go to Hosting", href: "/host" });
  });
});

describe("the networks that are named", () => {
  it("names only those that can be connected today", () => {
    expect(networkNames({ instagram: true, tiktok: true, youtube: true })).toBe("Instagram, TikTok or YouTube");
    expect(networkNames({ instagram: false, tiktok: true, youtube: true })).toBe("TikTok or YouTube");
    expect(networkNames({ instagram: false, tiktok: false, youtube: true })).toBe("YouTube");
  });

  it("names all three when none can be connected", () => {
    expect(networkNames({ instagram: false, tiktok: false, youtube: false })).toBe("Instagram, TikTok or YouTube");
  });
});

describe("the words", () => {
  it("say nothing of tips, projects, contributions or the diary, so the phone apps may open the page", () => {
    expect(JSON.stringify(BECOME)).not.toMatch(/\btips?\b|project|contribution|diary/i);
  });

  it("take the rates from the terms the code charges by", () => {
    expect(BECOME.answers[0].a).toContain("4.9% plus 30 cents in all");
    expect(BECOME.answers[0].a).toContain("costs 25 cents each time");
    expect(BECOME.answers[5].a).toBe("Yes, from $1.00 for 15 minutes, in US dollars.");
  });

  it("know the one page after which sign-up says what comes next", () => {
    expect(leadsToHosting("/host")).toBe(true);
    expect(leadsToHosting("/")).toBe(false);
    expect(leadsToHosting("/h/maya/book")).toBe(false);
  });

  it("says \"an Instagram account\" but \"a YouTube account\"", () => {
    expect(BECOME.whoCreator("Instagram, TikTok or YouTube")).toBe("You are a creator with an Instagram, TikTok or YouTube account, and you want to talk with your followers.");
    expect(BECOME.whoCreator("TikTok or YouTube")).toBe("You are a creator with a TikTok or YouTube account, and you want to talk with your followers.");
    expect(BECOME.whoCreator("YouTube")).toBe("You are a creator with a YouTube account, and you want to talk with your followers.");
  });

  it("lists the countries in plain view, the United States first and the others by name", () => {
    expect(BECOME.whoCountry).toBe("You live in one of these countries.");
    const line = countriesLine(hostCountries(true));
    expect(line.startsWith("United States, Australia, Austria, Belgium, ")).toBe(true);
    expect(line.endsWith(", Switzerland, United Kingdom.")).toBe(true);
    expect(line.match(/United States/g)).toHaveLength(1);
    expect(line.split(", ")).toHaveLength(hostCountries(true).length);
    // With the six closed, they are not named.
    expect(countriesLine(hostCountries(false))).not.toMatch(/Australia|Japan|Singapore/);
    expect(countriesLine(hostCountries(false)).startsWith("United States, Austria, ")).toBe(true);
  });

  it("sends a host whose profile was declined or suspended to Hosting, without \"continue\"", () => {
    expect(becomeButton("stopped")).toEqual({ label: "Go to Hosting", href: "/host" });
  });

  it("keeps the founder's shorter page: four steps, and nothing of the example, regulars or members", () => {
    expect(BECOME.steps.map((step) => step.title)).toEqual(["Set your available hours and rate.", "Followers request a call with you.", "Talk with your follower.", "Get paid."]);
    // The founder's sentences of 13 December 2026.
    expect(BECOME.steps.map((step) => step.text)).toEqual([
      "You choose the hours you want to take a call and how much it costs to talk to you.",
      "Your follower can request a chat with you. You can choose to accept it or decline it.",
      "A private video call with your computer's browser or your phone.",
      "You can collect the money for the call 24 hours after the call ends.",
    ]);
    expect(JSON.stringify(BECOME)).not.toMatch(/member|Regulars|\$100/);
  });
});
