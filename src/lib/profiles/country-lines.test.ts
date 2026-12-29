import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { APP_NAME } from "@/lib/home/app-name";
import { COUNTRY_CHANGE_WORDS, type CountryChangeWords } from "@/lib/home/country-words";
import { GETTING_PAID_WORDS, type GettingPaidWords } from "@/lib/home/getting-paid-words";
import { HOST_PROFILE_WORDS } from "@/lib/home/host-profile-words";
import { HOSTING_FRAME_WORDS } from "@/lib/home/hosting-frame-words";
import { ID_CHECK_WORDS } from "@/lib/home/id-check-words";
import { LIST_WORDS, type ListWords } from "@/lib/home/list-words";
import { isRefusal, Refusal } from "@/lib/home/refusal";
import { say } from "@/lib/home/say";
import { sentencesOf, translated } from "@/lib/home/translated";
import { PAYOUT_REFUSALS } from "@/lib/payments/payout-refusals";
import { PAYOUT_WORDS } from "@/lib/payments/payout-words";
import { AREAS, type Area } from "@/words/areas";
import { ABROAD_SAID, countryNameIn, inSentence, SIX_HOST_COUNTRIES, SIX_NAMES_OR } from "./countries";
import { countryLines, switchedKey } from "./country-lines";
import { COUNTRY_REFUSALS } from "./country-refusals";
import { COUNTRY_TERMS } from "./country-terms";
import { HOSTING_REFUSALS } from "./hosting-refusals";
import { COUNTRY_WORDS, countryChanged, earlierAccountWords, MOVE_WORDS, moveAlready, moveSwitched, moveUnderWay } from "./hosting-words";

/**
 * Changing a country, a move to another one and "Getting paid" (plans/171, part 3, piece 3h): the sentences moved
 * into the areas "country", "country-terms", "country-refusals", "payouts" and "payout-refusals" read in English
 * to the letter as the Hosting page and the phone apps said them before (./hosting-words.test.ts and
 * src/lib/payments/payout-words.test.ts pin the texts under the names they had).
 */
const english = countryLines(COUNTRY_CHANGE_WORDS, COUNTRY_TERMS, COUNTRY_REFUSALS, GETTING_PAID_WORDS, LIST_WORDS, "en");

describe("changing a country and moving, in English as before", () => {
  it("a wrong pick, changed at once", () => {
    expect(COUNTRY_CHANGE_WORDS.change).toBe("Change my country");
    expect(COUNTRY_CHANGE_WORDS.label).toBe("The country I am based in");
    expect(COUNTRY_CHANGE_WORDS.fixed).toBe("(to change it, write to support)");
    expect(english.changeHint).toBe(`You can change this at once because you have not been paid through ${APP_NAME} yet. If you have started payout setup, it starts again from the beginning for the new country.`);
    expect(COUNTRY_TERMS.changeSure).toBe("Change your country?");
    expect(english.changed("CA", false)).toBe("Your country is now Canada.");
    expect(english.changed("GB", false)).toBe("Your country is now the United Kingdom.");
    expect(english.changed("NL", true)).toBe('Your country is now the Netherlands. Your payout setup starts again for it: press "Set up payouts" below.');
    expect(english.changed("GB", true, "app")).toBe('Your country is now the United Kingdom. Your payout setup starts again for it, under "Getting started".');
    expect(english.payoutsFirst).toBe(
      `${APP_NAME} holds earnings for you, or a payment to you is on its way. Before you can change to a country outside the United States, set up payouts for the country you are in now.`,
    );
    // The apps' own two sentences, as they were glued there.
    expect(say(COUNTRY_CHANGE_WORDS.sureCountry, { country: "Canada" }, "en")).toBe("Your new country: Canada.");
    expect(say(COUNTRY_CHANGE_WORDS.onWebsite, { app: APP_NAME }, "en")).toBe(`A wrong country can be changed on the ${APP_NAME} website, until your first request or booking.`);
  });

  it("a move to another country", () => {
    expect([COUNTRY_CHANGE_WORDS.moveOpen, COUNTRY_CHANGE_WORDS.moveLabel, COUNTRY_CHANGE_WORDS.moveButton]).toEqual(["I have moved to another country", "The country I live in now", "Start my move"]);
    expect([COUNTRY_CHANGE_WORDS.goOn, COUNTRY_CHANGE_WORDS.cancel]).toEqual(["Continue at Stripe", "Cancel the move"]);
    expect(COUNTRY_TERMS.moveHint).toBe(
      "Stripe never changes the country of a payout account. So a move means a second payout account, for your new country. We send you to Stripe's form, where Stripe checks your address, your ID and your bank there. Until Stripe has finished, nothing changes: you can be booked as before, and your earnings go to the payout account you have now.",
    );
    expect([COUNTRY_TERMS.moveSure, COUNTRY_TERMS.cancelSure]).toEqual(["Start your move?", "Cancel your move? The new payout account is closed. Nothing else changes."]);
    expect(COUNTRY_CHANGE_WORDS.cancelled).toBe("Your move was cancelled. Nothing was changed.");
    expect(COUNTRY_CHANGE_WORDS.started).toBe('Your move has started. Press "Continue at Stripe" to fill in Stripe\'s form.');
    expect(english.underWay("GB", "US")).toBe(
      "You are moving to the United States. Stripe checks your new payout account there. Until Stripe has finished, nothing changes: your page says United Kingdom, you can be booked as before, and your earnings go to the payout account you have now. That account stays open after the switch.",
    );
    expect(english.switched("GB")).toBe(
      "Your country is now the United Kingdom. From now on your earnings go to your new payout account. Your earlier payout account stays open: money you collected before is paid to its bank, and a refund after collecting is taken back from it.",
    );
    expect(english.earlier("GB")).toBe("Your earlier payout account (United Kingdom) stays open. Money you collected before your move is paid to its bank, and a refund after collecting is taken back from it.");
  });

  it("the names these had give the same English: the tests, the check scripts and the message after a move read them", () => {
    expect(COUNTRY_WORDS).toEqual({
      open: COUNTRY_CHANGE_WORDS.change,
      hint: english.changeHint,
      label: COUNTRY_CHANGE_WORDS.label,
      choose: HOST_PROFILE_WORDS.countryChoose,
      button: COUNTRY_CHANGE_WORDS.change,
      sure: COUNTRY_TERMS.changeSure,
      fixed: COUNTRY_CHANGE_WORDS.fixed,
      notInList: HOSTING_REFUSALS.country,
      same: COUNTRY_REFUSALS.same,
      tooLate: COUNTRY_REFUSALS.tooLate,
    });
    expect(MOVE_WORDS.payoutsFirstHint).toBe(english.payoutsFirst);
    expect(MOVE_WORDS.payoutsFirst).toBe(`${english.payoutsFirst} Nothing was changed.`);
    expect(MOVE_WORDS.notStarted).toBe("Stripe's form could not be opened just now. Please try again.");
    expect(MOVE_WORDS.switchedSubject).toBe(`Your country on ${APP_NAME} has changed`);
    for (const [code, name] of [["CA", "Canada"], ["GB", "United Kingdom"], ["AU", "Australia"]] as const) {
      for (const hadAccount of [true, false]) for (const where of ["website", "app"] as const) expect(countryChanged(name, hadAccount, where)).toBe(english.changed(code, hadAccount, where));
      expect(moveUnderWay("United States", name)).toBe(english.underWay("US", code));
      expect(earlierAccountWords(name)).toBe(english.earlier(code));
      expect(moveSwitched(name)).toBe(english.switched(code));
    }
    for (const fromWay of ["connect", "host"] as const) for (const toWay of ["connect", "host"] as const) {
      expect(moveSwitched("Australia", { from: "United Kingdom", fromWay, toWay })).toBe(english.switched("AU", { from: "GB", fromWay, toWay }));
    }
    expect([switchedKey(), switchedKey({ fromWay: "connect", toWay: "connect" }), switchedKey({ fromWay: "connect", toWay: "host" }), switchedKey({ fromWay: "host", toWay: "connect" }), switchedKey({ fromWay: "host", toWay: "host" })]).toEqual([
      "switched",
      "switched",
      "switchedToOwnName",
      "switchedFromOwnName",
      "switchedBetweenOwnNames",
    ]);
  });

  it("what a step is refused with: thrown from its area with what fills it, and the same English as ever", () => {
    expect(COUNTRY_REFUSALS.same).toBe("That is already the country on your profile. Nothing was changed.");
    expect(COUNTRY_REFUSALS.owes).toBe("You cannot change your country while you owe money back or a customer's bank dispute is open. Once that is settled, you can.");
    expect(COUNTRY_REFUSALS.noMove).toBe("No move is under way. Nothing was changed.");
    const already = new Refusal(COUNTRY_REFUSALS.moveAlready, { country: inSentence("United Kingdom"), to: "GB" });
    expect(already.message).toBe("You have already started a move to the United Kingdom. Finish it or cancel it first. Nothing was changed.");
    expect(already.message).toBe(moveAlready("United Kingdom"));
    expect(english.refused(already)).toBe(already.message);
    const first = new Refusal(COUNTRY_REFUSALS.payoutsFirst, { app: APP_NAME, countries: ABROAD_SAID });
    expect(first.message).toBe(MOVE_WORDS.payoutsFirst);
    expect(english.refused(first)).toBe(first.message);
    // Every other refusal is said as it is, by whoever says refusals.
    expect(english.refused(new Refusal(COUNTRY_REFUSALS.same))).toBeNull();
    expect(english.refused(new Refusal(HOSTING_REFUSALS.country))).toBeNull();
    expect(isRefusal(new Refusal(COUNTRY_REFUSALS.owes), MOVE_WORDS.owes)).toBe(true);
  });
});

describe("\"Getting paid\", in English as before", () => {
  it("the sentences of the payout account, under the names they had", () => {
    expect(PAYOUT_WORDS).toEqual({
      title: "Getting paid",
      off: GETTING_PAID_WORDS.off,
      ready: GETTING_PAID_WORDS.ready,
      readyOnReturn: GETTING_PAID_WORDS.readyOnReturn,
      notReady: GETTING_PAID_WORDS.notReady,
      notStarted: GETTING_PAID_WORDS.notStarted,
      lastKnown: GETTING_PAID_WORDS.lastKnown,
      notCheckedOnReturn: GETTING_PAID_WORDS.notCheckedOnReturn,
      setUp: GETTING_PAID_WORDS.setUp,
      goOn: GETTING_PAID_WORDS.goOn,
      update: GETTING_PAID_WORDS.update,
      notStartedNow: GETTING_PAID_WORDS.notStartedNow,
      needsProfile: "To host paid calls you set up a payout account at Stripe. First send your host profile: the account is opened for the country you are based in.",
      paused: "Your account is paused, so the payout setup cannot be opened at the moment.",
      backTitle: "Thank you",
      back: `Return to the ${APP_NAME} app to see where your payout account stands. You can close this page.`,
      backButton: `Return to the ${APP_NAME} app`,
    });
    expect(english.back).toBe(PAYOUT_WORDS.back);
    expect(GETTING_PAID_WORDS.notCheckedOnReturn).toBe("We could not check your payout account with Stripe just now. Please try again in a minute.");
    expect(GETTING_PAID_WORDS.notStartedNow).toBe("Payout setup could not be started. Please try again.");
    // What the page wrote by hand.
    expect(GETTING_PAID_WORDS.needsProfile).toBe("To host paid calls you set up a payout account at Stripe. First send your host profile above: the account is opened for the country you are based in.");
    expect([GETTING_PAID_WORDS.feesFold, GETTING_PAID_WORDS.feeFold, GETTING_PAID_WORDS.statement, GETTING_PAID_WORDS.earlierButton]).toEqual(["Fees and how I am paid", "How the fee is worked out", "My yearly statement", "Update its bank details at Stripe"]);
    expect(GETTING_PAID_WORDS.noPage).toBe("Stripe's page could not be opened on this phone. Please try again.");
  });

  it("what payout setup is refused with", () => {
    expect(PAYOUT_REFUSALS).toEqual({
      noProfile: "Send your host profile first. Your payout account is opened for the country you say you are based in.",
      countryJustChanged: 'Your country was changed a moment ago. Please press "Set up payouts" again.',
      wrongCountry: "We could not confirm that your payout account at Stripe is in the country on your host profile, so payout setup cannot go on. Please write to support.",
      notStarted: "Stripe's form could not be opened just now. Please try again.",
    });
  });
});

/** A made-up translation: other words, the blanks in another order. */
const SAID = {
  ...COUNTRY_CHANGE_WORDS,
  changed: "{country} ist jetzt dein Land.",
  changedSetUpApp: 'Unter „Erste Schritte" beginnt die Einrichtung neu, für {country}.',
  payoutsFirst: "Richte zuerst die Auszahlung ein, bevor du nach {countries} wechselst: {app} hält Einnahmen für dich.",
  orLast: "{first} oder {last}",
  underWay: "Auf deiner Seite steht weiter {from}; du ziehst nach {to}.",
  switchedToOwnName: "({from}) bleibt offen; {country} ist jetzt dein Land.",
  switchedFromOwnName: "{app} hält ab jetzt deine Einnahmen. ({from}) bleibt offen; {country} ist jetzt dein Land.",
} as unknown as CountryChangeWords;
const TERMS = { ...COUNTRY_TERMS, changeHint: "Bei {app} wurdest du noch nicht bezahlt, deshalb geht das sofort." } as unknown as typeof COUNTRY_TERMS;
const REFUSED = { ...COUNTRY_REFUSALS, moveAlready: "Der Umzug nach {country} läuft schon.", payoutsFirst: "Nichts wurde geändert: erst die Auszahlung, dann {countries}. ({app})" } as unknown as typeof COUNTRY_REFUSALS;
const PAID = { ...GETTING_PAID_WORDS, earlier: "Offen bleibt dein früheres Konto ({country}).", back: "Diese Seite kannst du schließen. Zurück zur App {app}." } as unknown as GettingPaidWords;
const LISTS = { ...LIST_WORDS, two: "{first} und {second}", end: "{first} und {last}" } as unknown as ListWords;

describe("in a reader's language", () => {
  const german = countryLines(SAID, TERMS, REFUSED, PAID, LISTS, "de");
  // The six by their German names, as the server's own knowledge of country names writes them.
  const six = SIX_HOST_COUNTRIES.map((country) => countryNameIn(country.code, "de"));
  const sixInARow = `${six.slice(0, -1).join(", ")} oder ${six[5]}`;

  it("a translated sentence: its own word order, and the country's name as that language writes it", () => {
    expect(german.changeHint).toBe(`Bei ${APP_NAME} wurdest du noch nicht bezahlt, deshalb geht das sofort.`);
    expect(german.changed("GB", false)).toBe("Vereinigtes Königreich ist jetzt dein Land.");
    expect(german.changed("DE", true, "app")).toBe('Unter „Erste Schritte" beginnt die Einrichtung neu, für Deutschland.');
    // Since plans/188 the sentence about payouts first names every country abroad, in words that exist in English only: said whole in English.
    expect(german.payoutsFirst).toBe(english.payoutsFirst);
    // The six in a row, for a sentence that still names them: the last two by this area's "or", the ones before as every list joins them. Never the list's "and".
    expect(sixInARow.startsWith("Australien, Gibraltar, ")).toBe(true);
    expect(sixInARow.endsWith(", Japan, Neuseeland oder Singapur")).toBe(true);
    expect(german.underWay("GB", "US")).toBe("Auf deiner Seite steht weiter Vereinigtes Königreich; du ziehst nach Vereinigte Staaten.");
    expect(german.switched("AU", { from: "GB", fromWay: "connect", toWay: "host" })).toBe("(Vereinigtes Königreich) bleibt offen; Australien ist jetzt dein Land.");
    expect(german.switched("DE", { from: "JP", fromWay: "host", toWay: "connect" })).toBe(`${APP_NAME} hält ab jetzt deine Einnahmen. (Japan) bleibt offen; Deutschland ist jetzt dein Land.`);
    expect(german.earlier("GB")).toBe("Offen bleibt dein früheres Konto (Vereinigtes Königreich).");
    expect(german.back).toBe(`Diese Seite kannst du schließen. Zurück zur App ${APP_NAME}.`);
  });

  it("a refusal that names a country is said again with the country in that language", () => {
    expect(german.refused(new Refusal(COUNTRY_REFUSALS.moveAlready, { country: "the United Kingdom", to: "GB" }))).toBe("Der Umzug nach Vereinigtes Königreich läuft schon.");
    expect(german.refused(new Refusal(COUNTRY_REFUSALS.payoutsFirst, { app: APP_NAME, countries: ABROAD_SAID }))).toBe(MOVE_WORDS.payoutsFirst);
    expect(german.refused(new Refusal(COUNTRY_REFUSALS.owes))).toBeNull();
  });

  it("a sentence that still waits for its translation stays English through and through, the country too", () => {
    const waiting = countryLines(translated(COUNTRY_CHANGE_WORDS, {}), translated(COUNTRY_TERMS, {}), translated(COUNTRY_REFUSALS, {}), translated(GETTING_PAID_WORDS, {}), LISTS, "de");
    expect(waiting.changed("GB", true)).toBe(english.changed("GB", true));
    expect(waiting.payoutsFirst).toBe(english.payoutsFirst);
    expect(waiting.underWay("GB", "US")).toBe(english.underWay("GB", "US"));
    expect(waiting.switched("AU", { from: "GB", fromWay: "host", toWay: "host" })).toBe(english.switched("AU", { from: "GB", fromWay: "host", toWay: "host" }));
    expect(waiting.earlier("NL")).toBe(english.earlier("NL"));
    expect(waiting.refused(new Refusal(COUNTRY_REFUSALS.moveAlready, { country: "the United Kingdom", to: "GB" }))).toBe(moveAlready("United Kingdom"));
    // On a test server each such sentence stands between its marks, whole.
    expect(countryLines(translated(COUNTRY_CHANGE_WORDS, {}, true), COUNTRY_TERMS, COUNTRY_REFUSALS, GETTING_PAID_WORDS, LISTS, "de").changed("GB", false)).toBe("‹Your country is now the United Kingdom.›");
  });
});

describe("where these sentences stand", () => {
  const source = (path: string) => readFileSync(path, "utf8");
  const mine: Area[] = ["payouts", "payout-refusals", "country", "country-terms", "country-refusals", "fee-terms"];

  it("the areas are these objects; the apps carry the two they say from, and none of what only the server says", () => {
    expect([AREAS.payouts, AREAS["payout-refusals"], AREAS.country, AREAS["country-terms"], AREAS["country-refusals"]]).toEqual([GETTING_PAID_WORDS, PAYOUT_REFUSALS, COUNTRY_CHANGE_WORDS, COUNTRY_TERMS, COUNTRY_REFUSALS]);
    const list = source("mobile/src/lib/words.ts");
    const carried = list.slice(list.indexOf("export const APP_AREAS = {"), list.indexOf("} as const;", list.indexOf("export const APP_AREAS = {")));
    expect(carried).toContain("payouts: GETTING_PAID_WORDS,");
    expect(carried).toContain("country: COUNTRY_CHANGE_WORDS,");
    expect(list).not.toMatch(/COUNTRY_TERMS|COUNTRY_REFUSALS|PAYOUT_REFUSALS/);
  });

  it("each sentence stands once: none of this piece's is said by another area", () => {
    const others = (Object.keys(AREAS) as Area[]).filter((area) => !mine.includes(area) && !area.endsWith("-refusals"));
    const elsewhere = new Set(others.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)));
    const twice = mine.filter((area) => !area.endsWith("-refusals")).flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)).filter((english) => elsewhere.has(english));
    expect(twice).toEqual([]);
    // And none stands twice among this piece's own: Stripe's form that could not be opened is a refusal, and where
    // nothing was thrown the same sentence is read from the refusal's own area.
    const all = mine.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english));
    expect(all.filter((english, place) => all.indexOf(english) !== place)).toEqual([]);
    // What stands elsewhere already is read there: the heading, and the page after Stripe's form.
    expect(PAYOUT_WORDS.title).toBe(HOSTING_FRAME_WORDS.jump.paid);
    expect(PAYOUT_WORDS.backTitle).toBe(ID_CHECK_WORDS.done.title);
    expect(COUNTRY_WORDS.notInList).toBe(HOSTING_REFUSALS.country);
  });

  it("nothing here is about a project, a contribution, a diary or a tip, and a call is never called free", () => {
    const all = mine.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "free"]) expect(all, word).not.toContain(word);
  });

  it("the page, its steps and the door ask for the reader's language, and no longer for the English", () => {
    for (const file of ["src/app/host/page.tsx", "src/app/host/move-return/page.tsx", "src/app/host/payouts-return/page.tsx", "src/app/host/payouts-done/page.tsx", "src/lib/app-door/hosting.ts", "src/lib/app-door/payouts.ts", "src/app/api/app/hosting/[step]/route.ts", "src/app/api/app/hosting/payouts/start/route.ts"]) {
      expect(source(file), file).not.toMatch(/\b(COUNTRY_WORDS|MOVE_WORDS|PAYOUT_WORDS)\b|moveUnderWay|moveSwitched|earlierAccountWords|countryChanged\(/);
    }
    const steps = source("src/app/host/actions.ts");
    for (const step of ["startPayoutSetup", "changeCountry", "continueMove", "cancelMoveAction", "openEarlierAccount"]) {
      const from = steps.indexOf(`export async function ${step}(`);
      const body = steps.slice(from, steps.indexOf("\nexport async function ", from + 1));
      expect(body, step).not.toMatch(/error\.message|MOVE_WORDS|PAYOUT_WORDS|problem\(error\)/);
    }
    // The apps' two screens write no sentence of this piece by hand.
    for (const file of ["mobile/src/app/hosting/payouts.tsx", "mobile/src/app/hosting/profile.tsx"]) expect(source(file), file).not.toMatch(/"Getting paid"|could not be opened on this phone|"Not yet"|"Choose"|"Close the list"|Your new country:|A wrong country can be changed/);
  });
});
