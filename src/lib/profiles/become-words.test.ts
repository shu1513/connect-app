import { describe, expect, it } from "vitest";
import { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { AREAS } from "@/words/areas";
import { afterSaid, BECOME, BECOME_CARD, BECOME_SIGN_UP, BECOME_STORY, becomeAnswers, becomeButton, countriesLine, leadsToHosting, networkNames, whoCreator, type NetworksOn } from "./become-words";
import { hostCountries } from "./countries";
import { FRONT_WORDS } from "./front-words";

/** "Become a host" on the button is the front page's word (the area "front"). */
const button = (viewer: Parameters<typeof becomeButton>[0]) => becomeButton(viewer, BECOME, FRONT_WORDS.becomeHost);
const ALL: NetworksOn = { instagram: true, tiktok: true, youtube: true };
const NONE: NetworksOn = { instagram: false, tiktok: false, youtube: false };

describe("the button, by who is looking", () => {
  it("takes a visitor through sign-up to the Hosting page", () => {
    expect(button("visitor")).toEqual({ label: "Become a host", href: "/signup?next=%2Fhost" });
    expect(BECOME_SIGN_UP).toBe("/signup?next=%2Fhost");
  });

  it("takes a signed-in person straight to Hosting, with words for where she stands", () => {
    expect(button("member")).toEqual({ label: "Become a host", href: "/host" });
    expect(button("started")).toEqual({ label: "Continue host setup", href: "/host" });
    expect(button("live")).toEqual({ label: "Go to Hosting", href: "/host" });
  });
});

describe("the networks that are named", () => {
  it("names only those that can be connected today", () => {
    expect(networkNames(BECOME, ALL, "en")).toBe("Instagram, TikTok or YouTube");
    expect(networkNames(BECOME, { instagram: false, tiktok: true, youtube: true }, "en")).toBe("TikTok or YouTube");
    expect(networkNames(BECOME, { instagram: false, tiktok: false, youtube: true }, "en")).toBe("YouTube");
    expect(networkNames(BECOME, { instagram: true, tiktok: false, youtube: true }, "en")).toBe("Instagram or YouTube");
  });

  it("names all three when none can be connected", () => {
    expect(networkNames(BECOME, NONE, "en")).toBe("Instagram, TikTok or YouTube");
  });
});

describe("the words", () => {
  it("say nothing of tips, projects, contributions or the diary, so the phone apps may open the page", () => {
    expect(JSON.stringify(BECOME)).not.toMatch(/\btips?\b|project|contribution|diary/i);
  });

  it("take the rates from the terms the code charges by", () => {
    const answers = becomeAnswers(BECOME, "en");
    expect(answers[0].a).toContain("4.9% plus 30 cents in all");
    expect(answers[0].a).toContain("costs 25 cents each time");
    expect(answers[5].a).toBe("Yes, from $1.00 for 15 minutes, in US dollars.");
  });

  it("know the one page after which sign-up says what comes next", () => {
    expect(leadsToHosting("/host")).toBe(true);
    expect(leadsToHosting("/")).toBe(false);
    expect(leadsToHosting("/h/maya/book")).toBe(false);
  });

  it("says \"an Instagram account\" but \"a YouTube account\"", () => {
    expect(whoCreator(BECOME, ALL, "en")).toBe("You are a creator with an Instagram, TikTok or YouTube account, and you want to talk with your followers.");
    expect(whoCreator(BECOME, { instagram: false, tiktok: true, youtube: true }, "en")).toBe("You are a creator with a TikTok or YouTube account, and you want to talk with your followers.");
    expect(whoCreator(BECOME, { instagram: false, tiktok: false, youtube: true }, "en")).toBe("You are a creator with a YouTube account, and you want to talk with your followers.");
  });

  it("lists the countries in plain view, the United States first and the others by name", () => {
    expect(BECOME.whoCountry).toBe("You live in one of these countries.");
    const line = countriesLine(BECOME, HOST_CARD_WORDS.list, hostCountries(true), "en");
    expect(line.startsWith("United States, Australia, Austria, Belgium, ")).toBe(true);
    expect(line.endsWith(", Switzerland, United Kingdom.")).toBe(true);
    expect(line.match(/United States/g)).toHaveLength(1);
    expect(line.split(", ")).toHaveLength(hostCountries(true).length);
    // With the six closed, they are not named.
    expect(countriesLine(BECOME, HOST_CARD_WORDS.list, hostCountries(false), "en")).not.toMatch(/Australia|Japan|Singapore/);
    expect(countriesLine(BECOME, HOST_CARD_WORDS.list, hostCountries(false), "en").startsWith("United States, Austria, ")).toBe(true);
  });

  it("sends a host whose profile was declined or suspended to Hosting, without \"continue\"", () => {
    expect(button("stopped")).toEqual({ label: "Go to Hosting", href: "/host" });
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

describe('the page in a reader\'s language (the area "become", plans/171, piece 3b)', () => {
  // Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
  const GERMAN = translated(BECOME, {
    goToHosting: [BECOME.goToHosting, "Zu Hosting"],
    intro: [BECOME.intro, "Deine Follower möchten mit dir sprechen. Bei {app} buchen sie ein privates Videogespräch mit dir."],
    whoCreatorAn: [BECOME.whoCreatorAn, "Du hast ein Konto bei {networks} und möchtest mit deinen Followern sprechen."],
    whoCreatorA: [BECOME.whoCreatorA, "Du hast ein Konto bei {networks} und möchtest mit deinen Followern sprechen."],
    networksTwo: [BECOME.networksTwo, "{first} oder {second}"],
    networksThree: [BECOME.networksThree, "{first}, {second} oder {third}"],
    countries: [BECOME.countries, "Länder: {countries}."],
    after: [BECOME.after, "Verbinde dann dein Konto bei {networks}, nachdem du ein Konto bei {app} erstellt hast."],
    callPicture: [BECOME.callPicture, "{follower} und {host} in einem Videogespräch."],
    "answers.0.a": [BECOME.answers[0].a, "{payoutCents, plural, one {# Cent} other {# Cent}} je Auszahlung. Insgesamt {percent} % plus {cents, plural, one {# Cent} other {# Cent}}, davon {hostingPercent} % für {app}."],
    "answers.5.a": [BECOME.answers[5].a, "Ja, in US-Dollar: ab {price} für 15 Minuten."],
  });

  it("is an area of its own, of sentences only, each one sound; the link preview's words are not among them", () => {
    expect(AREAS.become).toBe(BECOME);
    const sentences = sentencesOf(BECOME);
    expect(sentences.flatMap((one) => faultsOfEnglish(one.english).map((fault) => `${one.name}: ${fault}`))).toEqual([]);
    // Nothing in the object but text: no function that still builds its sentence in the code.
    const leaves = (value: unknown): unknown[] => (value !== null && typeof value === "object" ? Object.values(value).flatMap(leaves) : [value]);
    expect(leaves(BECOME).filter((leaf) => typeof leaf !== "string")).toEqual([]);
    const english = sentences.map((one) => one.english);
    for (const kept of Object.values(BECOME_CARD)) expect(english).not.toContain(kept);
    // "Become a host" and "Sign in" stand once, in the areas "front" and "sign-in": this page reads them from there.
    expect(english).not.toContain("Become a host");
    expect(english).not.toContain("Sign in");
  });

  it("a row of networks inside a sentence that still waits for its translation stays English", () => {
    // Only the row is translated: the sentence around it is not, so the row is English too.
    const HALF = translated(BECOME, { networksTwo: [BECOME.networksTwo, "{first} oder {second}"], networksThree: [BECOME.networksThree, "{first}, {second} oder {third}"] });
    const two = { instagram: true, tiktok: false, youtube: true };
    const three = { instagram: true, tiktok: true, youtube: true };
    expect(whoCreator(HALF, two, "de")).toBe(whoCreator(BECOME, two, "en"));
    expect(afterSaid(HALF, "visitor", three, "de")).toBe(afterSaid(BECOME, "visitor", three, "en"));
    expect(afterSaid(HALF, "member", two, "de")).toBe(afterSaid(BECOME, "member", two, "en"));
    // With the sentence translated, the row is the reader's.
    expect(whoCreator(GERMAN, two, "de")).toBe("Du hast ein Konto bei Instagram oder YouTube und möchtest mit deinen Followern sprechen.");
  });

  it("the link preview reads in English as it always did", () => {
    expect(BECOME_CARD).toEqual({ title: "Become a host on Creator Blvd", line: "Offer private video calls to your followers. Set your price and choose your hours.", picture: "Get paid to talk with your followers" });
  });

  it("the sentences with a blank read in English as the page wrote them before", () => {
    expect(say(BECOME.intro, { app: "Creator Blvd" }, "en")).toBe("Your followers want to talk to you. On Creator Blvd they book a private video call with you. You set the price and choose when you are free.");
    expect(say(BECOME.callPicture, { host: BECOME_STORY.host, follower: BECOME_STORY.follower }, "en")).toBe(
      "A video call between Maya and Sam: one of them fills the screen, smiling, and the other waves from a small box in the corner. Under them are the call's four round buttons, the last one red.",
    );
    expect(becomeAnswers(BECOME, "en")).toEqual([
      {
        q: "What does it cost?",
        a: "Joining is free and there is no monthly fee. Of each payment a follower makes, Creator Blvd's fee for hosting is 2%, and the card payment company, Stripe, has its own payment processing fee. For a host in the United States, with a card from the United States, that is 4.9% plus 30 cents in all. Collecting your money costs 25 cents each time. You see the exact rates for your country on the sign-up form, before you apply.",
      },
      {
        q: "When do I get the money?",
        a: "The money for a call is ready 24 hours after the call ends at the earliest: later if the follower has not paid yet, asks for a refund, or his bank disputes the payment. In some countries Stripe itself makes new money available only after some days. You can collect once every 24 hours. Then Stripe pays your bank on its own schedule; for a host in the United States a first payout typically takes 7 to 14 days.",
      },
      {
        q: "Who can book me?",
        a: "Anyone who is 18 or older and has a Creator Blvd account can ask, unless you have blocked them. You decide on every request: accept, decline or propose another time. You can also choose to take requests only from people who have confirmed their ID.",
      },
      { q: "Do followers get my phone number?", a: "No. Calls happen inside Creator Blvd, and Creator Blvd never asks you for a phone number." },
      { q: "What if a call goes badly?", a: 'Press the red button, then "End call now, for both". The call ends for both of you. Then you can block the person or report them.' },
      { q: "Can I choose my own price?", a: "Yes, from $1.00 for 15 minutes, in US dollars." },
    ]);
  });

  it("what happens after the button: only for someone with no host profile yet, and only while a network can be connected", () => {
    expect(afterSaid(BECOME, "visitor", ALL, "en")).toBe("You create a Creator Blvd account and fill in your host profile. Then you connect your Instagram, TikTok or YouTube account, so followers know the page is really yours.");
    expect(afterSaid(BECOME, "member", { instagram: false, tiktok: true, youtube: false }, "en")).toBe("You fill in your host profile. Then you connect your TikTok account, so followers know the page is really yours.");
    for (const viewer of ["started", "live", "stopped"] as const) expect(afterSaid(BECOME, viewer, ALL, "en")).toBeNull();
    for (const viewer of ["visitor", "member"] as const) expect(afterSaid(BECOME, viewer, NONE, "en")).toBeNull();
  });

  it("another language puts the names, the rates and the price where they belong, and writes a number its own way", () => {
    expect(button("live")).toEqual({ label: "Go to Hosting", href: "/host" });
    expect(becomeButton("live", GERMAN, "Gastgeberin werden")).toEqual({ label: "Zu Hosting", href: "/host" });
    expect(becomeButton("member", GERMAN, "Gastgeberin werden")).toEqual({ label: "Gastgeberin werden", href: "/host" });
    expect(networkNames(GERMAN, ALL, "de")).toBe("Instagram, TikTok oder YouTube");
    expect(whoCreator(GERMAN, ALL, "de")).toBe("Du hast ein Konto bei Instagram, TikTok oder YouTube und möchtest mit deinen Followern sprechen.");
    expect(whoCreator(GERMAN, { instagram: false, tiktok: true, youtube: true }, "de")).toBe("Du hast ein Konto bei TikTok oder YouTube und möchtest mit deinen Followern sprechen.");
    expect(afterSaid(GERMAN, "visitor", { instagram: true, tiktok: false, youtube: false }, "de")).toBe("Verbinde dann dein Konto bei Instagram, nachdem du ein Konto bei Creator Blvd erstellt hast.");
    expect(say(GERMAN.callPicture, { host: "Maya", follower: "Sam" }, "de")).toBe("Sam und Maya in einem Videogespräch.");
    const answers = becomeAnswers(GERMAN, "de");
    expect(answers[0].a).toBe("25 Cent je Auszahlung. Insgesamt 4,9 % plus 30 Cent, davon 2 % für Creator Blvd.");
    expect(answers[5].a).toBe("Ja, in US-Dollar: ab $1.00 für 15 Minuten.");
    // A sentence with no translation yet stays the English one.
    expect(answers[1].a).toBe(BECOME.answers[1].a);
  });

  it("the countries read by their names in the reader's language, the United States first and the others in the order of those names", () => {
    const list = translated(HOST_CARD_WORDS, { list: [HOST_CARD_WORDS.list, "{before}; {next}"] }).list;
    const three = [
      { code: "AT", name: "Austria" },
      { code: "HR", name: "Croatia" },
      { code: "US", name: "United States" },
    ];
    expect(countriesLine(BECOME, HOST_CARD_WORDS.list, three, "en")).toBe("United States, Austria, Croatia.");
    // "Kroatien" stands before "Österreich" in German, though Austria stands before Croatia in English.
    expect(countriesLine(GERMAN, list, three, "de")).toBe("Länder: Vereinigte Staaten; Kroatien; Österreich.");
  });
});
