import { describe, expect, it } from "vitest";
import { HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { AREAS } from "@/words/areas";
import { afterSaid, BECOME, BECOME_CARD, BECOME_SIGN_UP, BECOME_STORY, becomeAnswers, becomeAnswersByCountry, becomeButton, becomeCountryAnswers, countriesLine, networkNames, whoCreator, type NetworksOn } from "./become-words";
import { feeWordsViewFor, ownCurrencyOf } from "@/lib/payments/pay-way";
import { hostCountries } from "./countries";

const button = (viewer: Parameters<typeof becomeButton>[0]) => becomeButton(viewer, BECOME);
const ALL: NetworksOn = { instagram: true, tiktok: true, youtube: true };
const NONE: NetworksOn = { instagram: false, tiktok: false, youtube: false };

describe("the button, by who is looking", () => {
  it("takes a visitor through sign-up to the Hosting page", () => {
    // "Start", the founder's word of 26 December 2026. Before, the button read "Become a host".
    expect(button("visitor")).toEqual({ label: "Start", href: "/signup?next=%2Fstart" });
    expect(BECOME_SIGN_UP).toBe("/signup?next=%2Fstart");
  });

  it("takes a signed-in person straight to Hosting, with words for where she stands", () => {
    // Whoever has not finished is led to the small screens of `/start` (plans/181); a host who has, to her Hosting page.
    expect(button("member")).toEqual({ label: "Start", href: "/start" });
    expect(button("started")).toEqual({ label: "Continue setup", href: "/start" });
    expect(button("live")).toEqual({ label: "Go to Hosting", href: "/host" });
  });
});

describe("the networks that are named", () => {
  it("names only those that can be connected today", () => {
    expect(networkNames(BECOME, ALL, "en")).toBe("Instagram, YouTube or TikTok");
    expect(networkNames(BECOME, { instagram: false, tiktok: true, youtube: true }, "en")).toBe("YouTube or TikTok");
    expect(networkNames(BECOME, { instagram: false, tiktok: false, youtube: true }, "en")).toBe("YouTube");
    expect(networkNames(BECOME, { instagram: true, tiktok: false, youtube: true }, "en")).toBe("Instagram or YouTube");
  });

  it("names all three when none can be connected", () => {
    expect(networkNames(BECOME, NONE, "en")).toBe("Instagram, YouTube or TikTok");
  });
});

describe("the words", () => {
  it("say nothing of tips, projects, contributions or the diary, so the phone apps may open the page", () => {
    expect(JSON.stringify(BECOME)).not.toMatch(/\btips?\b|project|contribution|diary/i);
  });

  it("take the rates from the terms the code charges by", () => {
    const answers = becomeAnswers(BECOME, "en");
    expect(answers[0].a).toContain("fee for hosting is 2% of each payment");
    expect(answers[0].a).toContain("a payment processing fee of 2.9% plus 30 cents");
    expect(answers[0].a).toContain("In addition, a 25¢ payout fee is taken each time you collect, to cover Stripe's transfer to your bank.");
    // No total (the founder, 26 December 2026): the two fees say it.
    expect(answers[0].a).not.toContain("4.9%");
    expect(answers[4].a).toBe("Yes, from $4.00 per hour, in US dollars.");
  });

  it("says \"an Instagram account\" but \"a YouTube account\"", () => {
    expect(whoCreator(BECOME, ALL, "en")).toBe("You are a creator with an Instagram, YouTube or TikTok account, and you want to talk with your followers.");
    expect(whoCreator(BECOME, { instagram: false, tiktok: true, youtube: true }, "en")).toBe("You are a creator with a YouTube or TikTok account, and you want to talk with your followers.");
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
    // The founder's sentences of 26 December 2026.
    expect(BECOME.steps.map((step) => step.text)).toEqual([
      "You choose the hours you want to take a call and how much you charge.",
      "You can choose to accept it or decline it.",
      "A private one-on-one call between you two.",
      "You can collect the money for the call 24 hours after the call.",
    ]);
    expect(JSON.stringify(BECOME)).not.toMatch(/member|Regulars|\$100/);
  });
});

describe("the answers that follow the reader's country (plans/187)", () => {
  const there = (country?: string) => becomeCountryAnswers(BECOME, "en", country);

  it("the United States, and a country that is not said, read as the page always did", () => {
    const answers = becomeAnswers(BECOME, "en");
    expect(there("US")).toEqual({ cost: answers[0].a, money: answers[1].a });
    expect(there()).toEqual(there("US"));
    expect(answers[0].a).toContain("a payment processing fee of 2.9% plus 30 cents for a host and a card in the United States.");
    expect(answers[1].a).toBe(BECOME.answers[1].a);
    expect(answers.map((one) => one.by)).toEqual(["cost", "money", undefined, undefined, undefined]);
  });

  it("a country abroad reads its own fee in its own money (plans/189): for a host and a card in Germany, 1.5% plus €0.25", () => {
    expect(there("DE").cost).toBe(
      "Joining is free and there is no monthly fee. Creator Blvd's fee for hosting is 2% of each payment. Stripe, the payment company, has a payment processing fee of 1.5% plus €0.25 for a host and a card in Germany. In addition, a payout fee of 0.25% plus €0.10 is taken each time you collect, to cover Stripe's transfer to your bank. Other countries have other rates; you see yours on the sign-up form, before you apply.",
    );
    expect(there("GB").cost).toContain("1.5% plus £0.20 for a host and a card in the United Kingdom. In addition, a payout fee of 0.25% plus £0.10 is taken");
    expect(there("NL").cost).toContain("for a host and a card in the Netherlands.");
    expect(there("SE").cost).toContain("1.5% plus SEK 1.80 for a host and a card in Sweden. In addition, a payout fee of 0.25% plus SEK 5.00 is taken");
    expect(there("CH").cost).toContain("2.9% plus CHF 0.30 for a host and a card in Switzerland.");
    expect(there("AU").cost).toContain("1.65% plus A$0.30 for a host and a card in Australia. In addition, a payout fee of 0.25% plus A$0.25 is taken");
    // The rate the page names is the one a payment there is written with, less our own 2%.
    for (const country of hostCountries(true).filter((one) => one.code !== "US" && one.code !== "JP" && one.code !== "HU")) {
      const view = feeWordsViewFor(country.code, ownCurrencyOf(country.code)!)!;
      expect(there(country.code).cost, country.code).toContain(`a payment processing fee of ${(view.terms.percentBps - 200) / 100}% plus `);
    }
    // She is paid in her own name: Stripe makes new money wait some days, and pays her bank in her own money.
    expect(there("DE").money).toContain("For a host in Germany, Stripe itself makes new money available only after some days.");
    expect(there("DE").money).toContain("Stripe then pays your bank in your own money, typically in 1 to 4 business days; your very first payment typically takes 7 to 14 days.");
  });

  it("with the founder's switch for own money closed, and in Japan: the country's rate for a price in US dollars, with the exchange in it", () => {
    const usd = (country: string) => becomeCountryAnswers(BECOME, "en", country, false);
    expect(usd("AU").cost).toContain("a payment processing fee of 3.65% plus 20 cents for a host and a card in Australia.");
    expect(usd("GI").cost).toContain("a payment processing fee of 3.5% plus 26 cents for a host and a card in Gibraltar.");
    expect(usd("DE").cost).toContain("a payment processing fee of 3.5% plus 27 cents for a host and a card in Germany.");
    // Japan's rate has no fixed amount, so none is named; the yen is not built yet, so Japan reads this with the switch open too.
    expect(there("JP").cost).toContain("a payment processing fee of 5.6% for a host and a card in Japan.");
    expect(there("JP").cost).not.toMatch(/plus \d+ cents?/);
    expect(usd("AU").money).toBe(there("AU").money);
    // Hungary is still paid through the site's own account, in US dollars (plans/189, "What is not built"): every
    // card from outside the United States costs the extra 1.5%, and Stripe exchanges her earnings.
    expect(there("HU").cost).toContain("a payment processing fee of 4.4% plus 30 cents for a host and a card in Hungary.");
    expect(there("HU").money).toContain("For a host in Hungary, Stripe then turns your earnings from US dollars into your own money and pays your bank, typically in 1 to 4 business days; your very first payment typically takes 7 to 14 days.");
  });

  it("every country says the same of our own fee and of the payout fee, and never a total", () => {
    for (const country of hostCountries(true)) {
      const { cost, money } = there(country.code);
      expect(cost).toContain("Creator Blvd's fee for hosting is 2% of each payment.");
      expect(cost).toMatch(/In addition, a (25¢ payout fee|payout fee of 0\.25% plus \S+( \S+)?) is taken each time you collect, to cover Stripe's transfer to your bank\./);
      expect(cost).not.toMatch(/\{|\}|undefined|NaN/);
      expect(money).not.toMatch(/\{|\}|undefined/);
      expect(money.startsWith("The money for a call is ready 24 hours after the call ends at the earliest")).toBe(true);
      if (country.code !== "US") expect(money).not.toContain("the United States");
    }
  });

  it("the browser is handed the two answers of each country it is given, by the country's two letters", () => {
    const by = becomeAnswersByCountry(BECOME, "en", [{ code: "DE", name: "Germany" }, { code: "AU", name: "Australia" }]);
    expect(Object.keys(by.cost)).toEqual(["DE", "AU"]);
    expect(by.cost.DE).toBe(there("DE").cost);
    expect(by.money.AU).toBe(there("AU").money);
    expect(becomeAnswersByCountry(BECOME, "en", [])).toEqual({ cost: {}, money: {} });
  });

  it("the reader's own country stands first among the countries, before the United States", () => {
    const line = (first?: string) => countriesLine(BECOME, HOST_CARD_WORDS.list, hostCountries(true), "en", first);
    expect(line("DE").startsWith("Germany, United States, Australia, Austria, ")).toBe(true);
    expect(line("DE").match(/Germany/g)).toHaveLength(1);
    expect(line("DE").split(", ")).toHaveLength(line().split(", ").length);
    // The United States, a country that is not on the list, and no country: the row as it always was.
    expect(line("US")).toBe(line());
    expect(line("BR")).toBe(line());
    // A country of the six while they are closed is not on the list, so it is not put in front either.
    expect(countriesLine(BECOME, HOST_CARD_WORDS.list, hostCountries(false), "en", "AU")).toBe(countriesLine(BECOME, HOST_CARD_WORDS.list, hostCountries(false), "en"));
  });

  it("a translated sentence names the country in its own language, an untranslated one in English", () => {
    const german = translated(BECOME, { "answers.0.a": [BECOME.answers[0].a, "Stripe nimmt {stripePercent} % plus {cents, plural, one {# Cent} other {# Cent}} in {country}; {app} {hostingPercent} %; {payoutCents} ¢."] });
    // (For a price in US dollars: the sentence with cents. Germany's own rate since plans/189, 3.5% plus 27 cents.)
    expect(becomeCountryAnswers(german, "de", "DE", false).cost).toBe("Stripe nimmt 3,5 % plus 27 Cent in Deutschland; Creator Blvd 2 %; 25 ¢.");
    // The money answer still waits for its translation: English, with the country as English names it.
    expect(becomeCountryAnswers(german, "de", "NL").money).toContain("For a host in the Netherlands, Stripe itself makes new money available only after some days.");
  });
});

describe('the page in a reader\'s language (the area "become", plans/171, piece 3b)', () => {
  // Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
  const GERMAN = translated(BECOME, {
    start: [BECOME.start, "Los geht's"],
    goToHosting: [BECOME.goToHosting, "Zu Hosting"],
    intro: [BECOME.intro, "Deine Follower möchten mit dir sprechen. Bei {app} buchen sie ein privates Videogespräch mit dir."],
    whoCreatorAn: [BECOME.whoCreatorAn, "Du hast ein Konto bei {networks} und möchtest mit deinen Followern sprechen."],
    whoCreatorA: [BECOME.whoCreatorA, "Du hast ein Konto bei {networks} und möchtest mit deinen Followern sprechen."],
    networksTwo: [BECOME.networksTwo, "{first} oder {second}"],
    networksThree: [BECOME.networksThree, "{first}, {second} oder {third}"],
    countries: [BECOME.countries, "Länder: {countries}."],
    after: [BECOME.after, "Verbinde dann dein Konto bei {networks}, nachdem du ein Konto bei {app} erstellt hast."],
    callPicture: [BECOME.callPicture, "{follower} und {host} in einem Videogespräch."],
    "answers.0.a": [BECOME.answers[0].a, "{payoutCents} Cent je Auszahlung. {stripePercent} % plus {cents, plural, one {# Cent} other {# Cent}} für Stripe, {hostingPercent} % für {app}."],
    "answers.4.a": [BECOME.answers[4].a, "Ja, in US-Dollar: ab {price} pro Stunde."],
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
    // "Become a host" and "Sign in" stand once, in the areas "front" and "sign-in": this page reads them from there (the first for the browser's tab only).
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
        by: "cost",
        q: "What does it cost?",
        a: "Joining is free and there is no monthly fee. Creator Blvd's fee for hosting is 2% of each payment. Stripe, the payment company, has a payment processing fee of 2.9% plus 30 cents for a host and a card in the United States. In addition, a 25¢ payout fee is taken each time you collect, to cover Stripe's transfer to your bank. Other countries have other rates; you see yours on the sign-up form, before you apply.",
      },
      {
        by: "money",
        q: "When do I get the money?",
        a: "The money for a call is ready 24 hours after the call ends at the earliest: later if the follower has not paid yet or his bank disputes the payment, or until you have answered a refund request. In some countries Stripe itself makes new money available only after some days. You can collect whenever money is ready. Stripe then pays your bank, typically in 1 to 4 business days; your very first payment typically takes 7 to 14 days.",
      },
      {
        q: "Who can book me?",
        a: "Anyone who is 18 or older and has a Creator Blvd account can ask, unless you have blocked them. You decide on every request: accept, decline or propose another time. You can also choose to take requests only from people who have confirmed their ID.",
      },
      { q: "What if a call goes badly?", a: 'Press the red button, then "End call now, for both". The call ends for both of you. Then you can block the person or report them.' },
      { q: "Can I choose my own price?", a: "Yes, from $4.00 per hour, in US dollars." },
    ]);
  });

  it("what happens after the button: only for someone with no host profile yet, and only while a network can be connected", () => {
    expect(afterSaid(BECOME, "visitor", ALL, "en")).toBe("You create a Creator Blvd account and fill in your host profile. Then you connect your Instagram, YouTube or TikTok account, so followers know the page is really yours.");
    expect(afterSaid(BECOME, "member", { instagram: false, tiktok: true, youtube: false }, "en")).toBe("You fill in your host profile. Then you connect your TikTok account, so followers know the page is really yours.");
    for (const viewer of ["started", "live", "stopped"] as const) expect(afterSaid(BECOME, viewer, ALL, "en")).toBeNull();
    for (const viewer of ["visitor", "member"] as const) expect(afterSaid(BECOME, viewer, NONE, "en")).toBeNull();
  });

  it("another language puts the names, the rates and the price where they belong, and writes a number its own way", () => {
    expect(button("live")).toEqual({ label: "Go to Hosting", href: "/host" });
    expect(becomeButton("live", GERMAN)).toEqual({ label: "Zu Hosting", href: "/host" });
    expect(becomeButton("member", GERMAN)).toEqual({ label: "Los geht's", href: "/start" });
    expect(networkNames(GERMAN, ALL, "de")).toBe("Instagram, YouTube oder TikTok");
    expect(whoCreator(GERMAN, ALL, "de")).toBe("Du hast ein Konto bei Instagram, YouTube oder TikTok und möchtest mit deinen Followern sprechen.");
    expect(whoCreator(GERMAN, { instagram: false, tiktok: true, youtube: true }, "de")).toBe("Du hast ein Konto bei YouTube oder TikTok und möchtest mit deinen Followern sprechen.");
    expect(afterSaid(GERMAN, "visitor", { instagram: true, tiktok: false, youtube: false }, "de")).toBe("Verbinde dann dein Konto bei Instagram, nachdem du ein Konto bei Creator Blvd erstellt hast.");
    expect(say(GERMAN.callPicture, { host: "Maya", follower: "Sam" }, "de")).toBe("Sam und Maya in einem Videogespräch.");
    const answers = becomeAnswers(GERMAN, "de");
    expect(answers[0].a).toBe("25 Cent je Auszahlung. 2,9 % plus 30 Cent für Stripe, 2 % für Creator Blvd.");
    expect(answers[4].a).toBe("Ja, in US-Dollar: ab $4.00 pro Stunde.");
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
