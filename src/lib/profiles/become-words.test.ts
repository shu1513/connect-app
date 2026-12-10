import { describe, expect, it } from "vitest";
import { BECOME, BECOME_SIGN_UP, becomeButton, becomeExample, leadsToHosting, networkNames } from "./become-words";

describe("the money example (plans/108, the founder's $100 example)", () => {
  it("is what the fee code gives for one call of $100.00", () => {
    const example = becomeExample();
    expect(example.paid).toBe("$100.00");
    expect(example.host).toBe("$94.80");
  });

  it("says what the money goes into, in the founder's words", () => {
    expect(becomeExample().fees).toBe("Connect's fee for hosting is 2%: $2.00. Stripe, the card payment company, has a payment processing fee of 2.9% plus 30 cents: $3.20.");
  });

  it("says whose example it is, and what collecting costs", () => {
    expect(becomeExample().frame).toBe("(A host in the United States, a follower paying with a card from the United States. Before your own taxes. Collecting the money to your bank costs 25 cents.)");
  });
});

describe("the button, by who is looking", () => {
  it("takes a visitor through sign-up to the Hosting page", () => {
    expect(becomeButton("visitor", true)).toEqual({ label: "Become a host", href: "/signup?next=%2Fhost" });
    expect(BECOME_SIGN_UP).toBe("/signup?next=%2Fhost");
  });

  it("takes a signed-in person straight to Hosting, with words for where she stands", () => {
    expect(becomeButton("member", true)).toEqual({ label: "Set up my host page", href: "/host" });
    expect(becomeButton("started", true)).toEqual({ label: "Continue host setup", href: "/host" });
    expect(becomeButton("live", true)).toEqual({ label: "Go to Hosting", href: "/host" });
  });

  it("promises no live page while no network can be connected", () => {
    expect(becomeButton("visitor", false)).toEqual({ label: "Start my host profile", href: "/signup?next=%2Fhost" });
    expect(becomeButton("member", false)).toEqual({ label: "Start my host profile", href: "/host" });
    expect(becomeButton("started", false).label).toBe("Continue host setup");
    expect(becomeButton("live", false).label).toBe("Go to Hosting");
    expect(BECOME.notYet).not.toMatch(/soon/i);
  });
});

describe("the networks that are named", () => {
  it("names only those that can be connected today", () => {
    expect(networkNames({ instagram: true, tiktok: true, youtube: true })).toBe("Instagram, TikTok or YouTube");
    expect(networkNames({ instagram: false, tiktok: true, youtube: true })).toBe("TikTok or YouTube");
    expect(networkNames({ instagram: false, tiktok: false, youtube: true })).toBe("YouTube");
  });

  it("names all three when none can be connected: the notice says the rest", () => {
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
    expect(BECOME.answers[5].a).toBe("Yes, from $5.00 for 15 minutes, in US dollars.");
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

  it("sends a host whose profile was declined or suspended to Hosting, without \"continue\"", () => {
    expect(becomeButton("stopped", true)).toEqual({ label: "Go to Hosting", href: "/host" });
    expect(becomeButton("stopped", false)).toEqual({ label: "Go to Hosting", href: "/host" });
  });
});
