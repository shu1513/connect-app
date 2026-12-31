import { describe, expect, it } from "vitest";
import { APP_NAME } from "@/lib/home/app-name";
import { cardRow, HOST_CARD_WORDS } from "@/lib/home/host-card-words";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { Refusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { sentencesOf } from "@/lib/home/translated";
import { hostPriceProblem, MIN_PRICE_PER_15_CENTS, PRICE_CURRENCIES } from "@/lib/payments/pricing";
import { FREE_CANCEL_CHOICES_MINUTES } from "@/lib/payments/rules";
import { countryChoicesIn, countryNameIn, countryNamesIn, hostCountries } from "./countries";
import { handleProblem, HANDLE_MAX, HANDLE_MIN } from "./handles";
import { hostProfileLines, lowestPriceSaid } from "./host-profile-lines";
import { HOST_PROFILE_REFUSALS } from "./host-profile-refusals";
import { HOSTING_REFUSALS } from "./hosting-refusals";
import { HOST_PROFILE_TERMS } from "./host-profile-terms";
import { COUNTRY_WORDS } from "./hosting-words";
import { chosenLanguages, MAX_LANGUAGES } from "./languages";

/**
 * "My host profile", the cancelling rule and "Who can ask me for a call" (plans/171, part 3, piece 3d): the
 * sentences moved into the areas "host-profile", "host-profile-terms" and "host-profile-refusals" read in English
 * to the letter as the Hosting page and the phone apps said them before.
 */
const english = hostProfileLines(HOST_PROFILE_WORDS, HOST_PROFILE_TERMS, "en");

describe("the words of a host's profile, in English as before", () => {
  it("where her page stands", () => {
    // plans/62-stand-in-hosts.md, decisions 24, 26 and 27: no person approves a page, and an edit sends nothing for another look.
    // plans/82-id-check-before-the-first-call.md: the page waits for the proven account only; the identity check comes before the first call.
    expect(HOST_PROFILE_WORDS.pending).toBe("Your page is not public yet.");
    expect(HOST_PROFILE_WORDS.declined).toBe("Your profile was not approved and is not public. Contact support if you think this is a mistake.");
    expect(HOST_PROFILE_WORDS.suspended).toBe("Your profile has been suspended and is not public. Contact support if you think this is a mistake.");
    expect(HOST_PROFILE_WORDS.approvedHidden).toBe("Your page is ready, but hidden by you. Nobody can find it.");
    expect(HOST_PROFILE_WORDS.approvedPublic).toBe("Your page is public:");
    expect(HOST_PROFILE_WORDS.pending).not.toMatch(/social media account| X\b/);
    for (const words of [HOST_PROFILE_WORDS.pending, HOST_PROFILE_WORDS.declined]) expect(words).not.toMatch(/for approval|look(ed)? at (it )?again|we (can )?approve|waiting for approval/i);
    expect(english.stands({ status: "pending", hidden: false })).toBe(HOST_PROFILE_WORDS.pending);
    expect(english.stands({ status: "declined", hidden: true })).toBe(HOST_PROFILE_WORDS.declined);
    expect(english.stands({ status: "suspended", hidden: false })).toBe(HOST_PROFILE_WORDS.suspended);
    expect(english.stands({ status: "approved", hidden: true })).toBe(HOST_PROFILE_WORDS.approvedHidden);
    expect(english.stands({ status: "approved", hidden: false })).toBe(HOST_PROFILE_WORDS.approvedPublic);
    // The third way her page can stand (plans/188-unlisted-page.md): "unlisted" is the founder's word.
    expect(english.stands({ status: "approved", hidden: false, unlisted: true })).toBe("Your page is unlisted:");
    expect(english.stands({ status: "approved", hidden: true, unlisted: true })).toBe(HOST_PROFILE_WORDS.approvedHidden);
    expect(english.stands({ status: "pending", hidden: false, unlisted: true })).toBe(HOST_PROFILE_WORDS.pending);
    expect(english.visibilityChoices.map((one) => `${one.value}: ${one.label}`)).toEqual(["public: Public", "unlisted: Unlisted", "hidden: Hidden"]);
    // One line says how her page stands, with a small "Change" that opens the three, each with what it does, and "Save" (the founder, 28 December 2026).
    expect([english.visibilityStands("public"), english.visibilityStands("unlisted"), english.visibilityStands("hidden")]).toEqual(["My page: Public", "My page: Unlisted", "My page: Hidden"]);
    expect(english.visibilityChoices.map((one) => one.line)).toEqual(["Anyone can find me in search.", "Only people with my link can find me. A search for my handle does not find me.", "Nobody can find my page. Calls already booked still happen."]);
    expect([HOST_PROFILE_WORDS.visChange, HOST_PROFILE_WORDS.visSave]).toEqual(["Change", "Save"]);
    expect([english.visibilityNow("public"), english.visibilityNow("unlisted"), english.visibilityNow("hidden")]).toEqual(["Your page is now public.", "Your page is now unlisted. It opens with its link and is not in the search.", HOST_PROFILE_WORDS.nowHidden]);
    expect(english.reason("The page shows someone else's videos.")).toBe("The reason: The page shows someone else's videos.");
    expect(HOST_PROFILE_WORDS.reasonElsewhere).toBe("The reason is in the email we sent you, and on the website.");
  });

  it("her handle as an address, never as a bare \"@handle\", and where she is based", () => {
    expect(english.address("mia_cooks")).toBe(`My ${APP_NAME} address: /@mia_cooks`);
    expect(english.address("mia_cooks")).not.toMatch(/(^|[^\/])@/);
    expect(say(HOST_PROFILE_WORDS.addressFixed, { app: APP_NAME, handle: "mia_cooks" }, "en")).toBe(`My ${APP_NAME} address: /@mia_cooks. It cannot be changed.`);
    // Inside the field of her page's address, while she types: one word each, never a sentence.
    expect([HOST_PROFILE_WORDS.addressFree, HOST_PROFILE_WORDS.addressTaken]).toEqual(["Free", "Taken"]);
    // The one line of the apps' Hosting screen, as it was glued there.
    expect(say(HOST_PROFILE_WORDS.summary, { name: "Mia", app: APP_NAME, handle: "mia_cooks", country: "United States" }, "en")).toBe(`Mia${` · My ${APP_NAME} address: /@`}mia_cooks · United States`);
    expect(english.basedIn("US", false)).toBe("Based in: United States");
    expect(english.basedIn("GB", false)).toBe("Based in: United Kingdom");
    // Two whole sentences where the page glued three pieces; the second piece is still said alone by the phone apps' door.
    expect(english.basedIn("US", true)).toBe(`Based in: United States ${COUNTRY_WORDS.fixed}`);
    expect(english.basedIn("US", true)).toBe("Based in: United States (to change it, write to support)");
  });

  it("the form", () => {
    expect(HOST_PROFILE_WORDS.title).toBe("My host profile");
    expect(HOST_PROFILE_WORDS.nameApply).toBe("Display name (what people see)");
    expect(HOST_PROFILE_WORDS.name).toBe("Display name");
    expect(HOST_PROFILE_WORDS.handle).toBe("Handle (the address of my page: /@my_handle)");
    expect(HOST_PROFILE_WORDS.handleHint).toBe("3 to 30 letters, numbers and underscores. Choose carefully: only support can change it later.");
    // The hint's two numbers are the rule's own.
    expect([HANDLE_MIN, HANDLE_MAX]).toEqual([3, 30]);
    expect(english.about(300)).toBe("About me (up to 300 characters)");
    // "Languages I speak": the founder's words (26 December 2026).
    expect(HOST_PROFILE_WORDS.languages).toBe("Languages I speak");
    expect(MAX_LANGUAGES).toBe(5);
    expect(english.languagesChoose).toBe("Languages I speak (choose 1 to 5)");
    expect(say(HOST_PROFILE_WORDS.languagesOpen, { most: 5 }, "en")).toBe("Choose (up to 5)");
    expect(HOST_PROFILE_WORDS.languagesNone).toBe("You have not chosen your languages yet. Tick the ones you can hold a call in, so people know they can talk with you.");
    expect(HOST_PROFILE_WORDS.countryAsk).toBe("Which country are you in?");
    expect(HOST_PROFILE_WORDS.countryChoose).toBe("Choose my country");
    // The lists of a change of country still say it from their own words, until their piece (3h).
    expect(HOST_PROFILE_WORDS.countryChoose).toBe(COUNTRY_WORDS.choose);
    expect(HOST_PROFILE_WORDS.countryGuessed).toBe("We guessed your country from your device's time zone or your network. Please check that the country shown is the one you live in.");
    expect(HOST_PROFILE_WORDS.countryHint).toBe(
      "For now, hosts can only be paid in these countries. Choose carefully: your payout account is opened for this country. Until your first request or booking you can change it at once; after that a change needs a new payout account at Stripe. Outside the United States: your price and your earnings are in US dollars, and Stripe pays you in your own money at its exchange rate of that moment.",
    );
    expect(HOST_PROFILE_WORDS.create).toBe("Create my host profile");
    expect(HOST_PROFILE_WORDS.save).toBe("Save profile");
    expect(HOST_PROFILE_WORDS.hide).toBe("Hide my profile (calls already booked still happen)");
    expect(HOST_PROFILE_WORDS.stopHiding).toBe("Stop hiding my profile");
    // What only the phone apps say.
    expect([HOST_PROFILE_WORDS.createAsk, HOST_PROFILE_WORDS.notYet, HOST_PROFILE_WORDS.choose, HOST_PROFILE_WORDS.change, HOST_PROFILE_WORDS.backToHosting]).toEqual(["Create your host profile?", "Not yet", "Choose", "Change my profile", "Back to Hosting"]);
    expect(HOST_PROFILE_WORDS.handleForGood).toBe("Your handle cannot be changed later. Your country can be changed at once only until your first request or booking; after that a change needs a new payout account at Stripe.");
  });

  // plans/83-a-host-changes-her-country.md, part 1: no sentence says any more that the country can never be changed.
  it("says that a host can change her country herself until her first request or booking", () => {
    for (const words of [HOST_PROFILE_WORDS.countryHint, HOST_PROFILE_WORDS.handleForGood]) {
      expect(words).toContain("ntil your first request or booking");
      expect(words).toContain("after that a change needs a new payout account at Stripe");
    }
  });

  it("her price, with its lowest and its top", () => {
    expect(MIN_PRICE_PER_15_CENTS).toBe(100);
    // She types her price per hour, and the label names no lowest price (plans/194, part 2; the founder, 30 December 2026).
    expect(lowestPriceSaid()).toBe("$4");
    expect(english.priceLabel).toBe("Price per hour, in US dollars");
    // The label by the money of her price (plans/182, part 4): US dollars to the letter as before.
    expect(english.priceLabels.usd).toBe("Price per hour, in US dollars");
    expect(english.priceLabels.aud).toBe("Price per hour, in Australian dollars");
    // Every other money of a host country by its name (plans/189).
    expect(english.priceLabels.eur).toBe("Price per hour, in euros");
    expect(english.priceLabels.gbp).toBe("Price per hour, in British pounds");
    expect(english.priceLabels.sek).toBe("Price per hour, in Swedish kronor");
    expect(english.priceLabels.czk).toBe("Price per hour, in Czech koruna");
    for (const label of Object.values(english.priceLabels)) expect(label).not.toMatch(/at least|\d/);
    expect(Object.keys(english.priceLabels)).toEqual([...PRICE_CURRENCIES]);
    expect(english.priceLabelIn("usd")).toBe(english.priceLabel);
    expect(english.topPrice("$160.00")).toBe("Your price can be up to $160.00 per hour.");
    // The four sentences under the field, each with its blank, for her device to fill in as she types (home/price-box.ts).
    expect(english.priceBox).toEqual({ perMinute: "{amount} per minute", takenAs: "Taken as {amount} per hour.", atLeast: "Your price must be at least {amount} per hour.", upTo: "Your price can be up to {amount} per hour." });
    expect(english.freeNoMore).toBe("You can no longer set a price of zero. Saving this form sets your price for new requests to at least $4 per hour. Requests and calls already made keep their price.");
  });

  it("what each step answers with", () => {
    expect(HOST_PROFILE_WORDS.saved).toBe("Your host profile was saved.");
    expect(HOST_PROFILE_WORDS.nowHidden).toBe("Your profile is now hidden. Calls already booked still happen.");
    expect(HOST_PROFILE_WORDS.nowShown).toBe("Your profile is no longer hidden.");
    expect(HOST_PROFILE_WORDS.cancelRuleSaved).toBe("Your cancelling rule was saved. It applies to calls created from now on.");
    expect(HOST_PROFILE_WORDS.verifiedOn).toBe("Saved. From now on, only people who have confirmed their ID can ask you for a call.");
    expect(HOST_PROFILE_WORDS.verifiedOff).toBe("Saved. Anyone can ask you for a call again.");
  });

  it("the cancelling rule: its heading, the sentence under it and its four choices", () => {
    expect(HOST_PROFILE_TERMS.cancelTitle).toBe("Customers can cancel for free");
    expect(HOST_PROFILE_TERMS.cancelIntro).toBe("After that they pay the full booked price. You can refund them.");
    expect(HOST_PROFILE_WORDS.cancelSave).toBe("Save rule");
    expect(Object.fromEntries(FREE_CANCEL_CHOICES_MINUTES.map((minutes) => [minutes, english.cancelChoice(minutes)]))).toEqual({
      0: "Any time before the start (our default)",
      60: "Until 1 hour before the start",
      720: "Until 12 hours before the start",
      1440: "Until 24 hours before the start",
    });
    // The one sentence counts hours: a choice that is not a whole number of hours needs a sentence of its own first.
    for (const minutes of FREE_CANCEL_CHOICES_MINUTES) expect(minutes % 60).toBe(0);
  });

  it("who can ask her, with the two readings of the line under the tick", () => {
    expect(HOST_PROFILE_WORDS.verifiedTitle).toBe("Who can ask me for a call");
    expect(HOST_PROFILE_WORDS.verifiedLabel).toBe("Only people who have confirmed their ID can ask me for a call.");
    expect(english.verifiedHint(false)).toBe("Stripe checks a photo ID and a selfie. You see only the result. Requests already waiting stay.");
    // As it was glued for a host whose price is zero.
    expect(english.verifiedHint(true)).toBe(`${HOST_PROFILE_WORDS.verifiedHint}${" Your calls are free, so everyone who asks already has to confirm their ID."}`);
  });

  it("the phone apps carry \"host-profile\": it says nothing about a project, a contribution, a diary, a tip or a membership", () => {
    const all = sentencesOf(HOST_PROFILE_WORDS).map((one) => one.english).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat", "member"]) expect(all).not.toContain(word);
  });

  it("the row of her languages on the apps' form is joined as a host's card joins it", () => {
    expect(cardRow(HOST_CARD_WORDS, ["English", "German", "Spanish"], "en")).toBe(["English", "German", "Spanish"].join(", "));
    expect(cardRow(HOST_CARD_WORDS, ["English"], "en")).toBe("English");
    expect(cardRow(HOST_CARD_WORDS, [], "en")).toBe("");
  });
});

describe("the same in a made-up language that orders its words another way", () => {
  const SAID = {
    ...HOST_PROFILE_WORDS,
    basedIn: "{country} ist mein Land",
    basedInFixed: "{country} ist mein Land (Änderung: an den Support schreiben)",
    about: "{max, plural, one {Höchstens # Zeichen} other {Höchstens # Zeichen}} über mich",
    address: "/@{handle} ist meine Adresse bei {app}",
    reason: "„{reason}“ ist der Grund",
    languagesChoose: "1 bis {most} Sprachen wählen, in denen ich ein Gespräch führen kann",
    priceLabel: "In US-Dollar: Preis pro Stunde",
    topPrice: "Bis zu {amount} pro Stunde kann dein Preis betragen.",
    pending: "Noch nicht öffentlich.",
  } as unknown as typeof HOST_PROFILE_WORDS;
  const TERMS = {
    ...HOST_PROFILE_TERMS,
    cancelAnyTime: "Jederzeit vor dem Beginn (unsere Voreinstellung)",
    cancelUntil: "{hours, plural, one {Bis # Stunde} other {Bis # Stunden}} vor dem Beginn",
    freeNoMore: "{lowest} pro Stunde ist ab jetzt der niedrigste Preis.",
  } as unknown as typeof HOST_PROFILE_TERMS;
  const german = hostProfileLines(SAID, TERMS, "de");

  it("fills every blank where that language puts it, and names the country in that language", () => {
    expect(german.basedIn("US", false)).toBe("Vereinigte Staaten ist mein Land");
    expect(german.basedIn("AT", true)).toBe("Österreich ist mein Land (Änderung: an den Support schreiben)");
    expect(german.basedCountry("US")).toBe("Vereinigte Staaten");
    // While "Based in" still waits for its translation, the country inside it stays English too (also with a test server's marks).
    const waiting = hostProfileLines(HOST_PROFILE_WORDS, HOST_PROFILE_TERMS, "de");
    expect([waiting.basedIn("US", false), waiting.basedIn("US", true), waiting.basedCountry("US")]).toEqual(["Based in: United States", "Based in: United States (to change it, write to support)", "United States"]);
    // The apps' one line: its country follows THAT line, whatever "Based in" is.
    expect(waiting.summary({ name: "Lena", handle: "lena", country: "DE" })).toBe(`Lena · My ${APP_NAME} address: /@lena · Germany`);
    expect(hostProfileLines({ ...HOST_PROFILE_WORDS, basedIn: "{country} ist mein Land" } as unknown as typeof HOST_PROFILE_WORDS, HOST_PROFILE_TERMS, "de").summary({ name: "Lena", handle: "lena", country: "DE" })).toBe(`Lena · My ${APP_NAME} address: /@lena · Germany`);
    expect(hostProfileLines({ ...HOST_PROFILE_WORDS, summary: "{country} · {name} · /@{handle} bei {app}" } as unknown as typeof HOST_PROFILE_WORDS, HOST_PROFILE_TERMS, "de").summary({ name: "Lena", handle: "lena", country: "DE" })).toBe(`Deutschland · Lena · /@lena bei ${APP_NAME}`);
    const marked = hostProfileLines({ ...HOST_PROFILE_WORDS, basedIn: `‹${HOST_PROFILE_WORDS.basedIn}›` } as unknown as typeof HOST_PROFILE_WORDS, HOST_PROFILE_TERMS, "de");
    expect(marked.basedIn("US", false)).toBe("‹Based in: United States›");
    expect(german.about(300)).toBe("Höchstens 300 Zeichen über mich");
    expect(german.address("mia_cooks")).toBe(`/@mia_cooks ist meine Adresse bei ${APP_NAME}`);
    expect(german.reason("Zu laut.")).toBe("„Zu laut.“ ist der Grund");
    expect(german.languagesChoose).toBe("1 bis 5 Sprachen wählen, in denen ich ein Gespräch führen kann");
    // Money is written alike in every language.
    expect(german.priceLabel).toBe("In US-Dollar: Preis pro Stunde");
    expect(german.topPrice("$160.00")).toBe("Bis zu $160.00 pro Stunde kann dein Preis betragen.");
    expect(german.freeNoMore).toBe("$4 pro Stunde ist ab jetzt der niedrigste Preis.");
    expect(FREE_CANCEL_CHOICES_MINUTES.map((minutes) => german.cancelChoice(minutes))).toEqual(["Jederzeit vor dem Beginn (unsere Voreinstellung)", "Bis 1 Stunde vor dem Beginn", "Bis 12 Stunden vor dem Beginn", "Bis 24 Stunden vor dem Beginn"]);
    expect(german.stands({ status: "pending", hidden: false })).toBe("Noch nicht öffentlich.");
    // A sentence nobody translated is the English one.
    expect(german.verifiedHint(true)).toBe(HOST_PROFILE_WORDS.verifiedHintFree);
  });
});

describe("what a host's profile is refused with (the area \"host-profile-refusals\")", () => {
  it("her name and her \"about\" text, in English as before", () => {
    expect(new Refusal(HOST_PROFILE_REFUSALS.nameLength, { min: 2, max: 50 }).message).toBe("Your display name must be 2 to 50 characters long.");
    expect(HOST_PROFILE_REFUSALS.nameNoAt).toBe('Your display name cannot contain "@". Your social media accounts are shown with it once you connect them.');
    expect(new Refusal(HOST_PROFILE_REFUSALS.aboutLength, { max: 300 }).message).toBe('The "about" text can be up to 300 characters.');
  });

  it("her price: a refusal that knows its sentence and its amount", () => {
    const low = hostPriceProblem(99);
    expect(low?.message).toBe("Your price must be at least $4.00 per hour.");
    expect(low?.sentence).toBe(HOST_PROFILE_REFUSALS.priceAtLeast);
    expect(low?.values).toEqual({ amount: "$4.00" });
    const high = hostPriceProblem(200_001, 200_000);
    expect(high?.message).toBe("Your price can be up to $8,000.00 per hour.");
    expect(high?.sentence).toBe(HOST_PROFILE_REFUSALS.priceUpTo);
    expect(hostPriceProblem(12.5)?.message).toBe("The price must be a whole number of cents.");
    expect(new Refusal(HOST_PROFILE_REFUSALS.priceUnderMembers, { amount: "$5.00" }).message).toBe(
      "Your regular price cannot be lower than your member price ($5.00 per 15 minutes). Lower the member price first. Your regular price can follow when the months at the old price have ended.",
    );
  });

  it("her handle: each rule has a sentence of its own", () => {
    expect(handleProblem("ab")?.message).toBe("A handle must be 3 to 30 characters long.");
    expect(handleProblem("x".repeat(31))?.sentence).toBe(HOST_PROFILE_REFUSALS.handleLength);
    expect(handleProblem("jane.doe")?.message).toBe("A handle can only use the letters a to z, numbers, and single underscores between them.");
    expect(handleProblem("a_b")?.message).toBe("A handle needs at least 3 letters or numbers.");
    expect(handleProblem("admin")?.message).toBe("That handle is not available.");
    expect(handleProblem("admin")?.sentence).toBe(HOST_PROFILE_REFUSALS.handleTaken);
    expect(handleProblem("jane_doe")).toBeNull();
    expect(HOST_PROFILE_REFUSALS.handleAsTyped).toBe("A handle is 3 to 30 letters, numbers and underscores.");
  });

  it("her languages", () => {
    const problem = (sent: readonly unknown[]) => {
      const chosen = chosenLanguages(sent);
      return "problem" in chosen ? chosen.problem : null;
    };
    expect(problem([])?.message).toBe("Choose at least one language you can hold a call in.");
    expect(problem(["en", "es", "fr", "de", "it", "pt"])?.message).toBe("Choose up to 5 languages.");
    expect(problem(["en", "es", "fr", "de", "it", "pt"])?.values).toEqual({ most: 5 });
    expect(problem(["klingon"])?.message).toBe("Choose your languages from the list.");
    expect(problem(["en"])).toBeNull();
  });

  it("saving at all, and the two rules", () => {
    // (These two are shared by every step of the Hosting page and stand once, in the area "hosting-refusals".)
    expect(HOSTING_REFUSALS.noProfile).toBe("You do not have a host profile yet.");
    expect(HOSTING_REFUSALS.accountCannot).toBe("Your account cannot do this at the moment.");
    expect(HOST_PROFILE_REFUSALS.somethingMissing).toBe("Something was missing. Nothing was changed. Please try again.");
    expect(HOST_PROFILE_REFUSALS.cancelRuleChoose).toBe("Choose one of the listed cancelling rules.");
  });

  it("a made-up language that orders its words another way gets the same values", () => {
    const GERMAN = { priceAtLeast: "Mindestens {amount} für 15 Minuten muss dein Preis betragen.", handleLength: "{max, plural, one {Höchstens # Zeichen} other {Höchstens # Zeichen}} und mindestens {min} hat ein Handle.", languagesTooMany: "{most, plural, one {Höchstens # Sprache} other {Höchstens # Sprachen}} wählen." };
    const low = hostPriceProblem(1)!;
    expect(say(GERMAN.priceAtLeast, low.values as { amount: string }, "de")).toBe("Mindestens $4.00 für 15 Minuten muss dein Preis betragen.");
    const short = handleProblem("ab")!;
    expect(say(GERMAN.handleLength, short.values as { min: number; max: number }, "de")).toBe("Höchstens 30 Zeichen und mindestens 3 hat ein Handle.");
    const many = chosenLanguages(["en", "es", "fr", "de", "it", "pt"]);
    expect("problem" in many && say(GERMAN.languagesTooMany, many.problem.values as { most: number }, "de")).toBe("Höchstens 5 Sprachen wählen.");
  });
});

describe("a country's name for a reader (the one writer, src/lib/home/country-names.ts)", () => {
  it("English reads as the list has always written it", () => {
    expect(countryNameIn("US", "en")).toBe("United States");
    expect(countryNameIn("CZ", "en")).toBe("Czechia");
    expect(countryNamesIn(hostCountries(true), "en")).toEqual([...hostCountries(true)]);
    expect(countryChoicesIn(hostCountries(true), "en")).toEqual([...hostCountries(true)]);
    expect(countryChoicesIn(hostCountries(false), "en")).toEqual([...hostCountries(false)]);
  });

  it("another language is asked of the server's own names, and a list is put in the order of its names there", () => {
    expect(countryNameIn("US", "de")).toBe("Vereinigte Staaten");
    expect(countryNameIn("AT", "de")).toBe("Österreich");
    expect(countryNameIn("JP", "ja")).toBe("日本");
    const three = [
      { code: "AT", name: "Austria" },
      { code: "HR", name: "Croatia" },
      { code: "US", name: "United States" },
    ];
    expect(countryNamesIn(three, "de").map((country) => country.name)).toEqual(["Österreich", "Kroatien", "Vereinigte Staaten"]);
    expect(countryChoicesIn(three, "de")).toEqual([
      { code: "HR", name: "Kroatien" },
      { code: "AT", name: "Österreich" },
      { code: "US", name: "Vereinigte Staaten" },
    ]);
    // Every country of the list keeps its code, whatever the order.
    expect(countryChoicesIn(hostCountries(true), "de").map((country) => country.code).sort()).toEqual(hostCountries(true).map((country) => country.code).sort());
  });

  it("what is no country's code is shown as the English list would show it", () => {
    expect(countryNameIn("", "de")).toBe("");
    expect(countryNameIn("zz", "de")).toBe("zz");
    expect(countryNameIn("Atlantis", "de")).toBe("Atlantis");
  });
});
