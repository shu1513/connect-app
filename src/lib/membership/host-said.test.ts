import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";

// The money formatter lives beside code that reads the database; nothing here reads anything.
vi.mock("@/db", () => ({ db: {}, schema: {} }));

import type { Part } from "@/lib/booking/book-words";
import { HOST_MEMBERSHIP_APP_WORDS } from "@/lib/home/host-membership-app-words";
import { isRefusal } from "@/lib/home/refusal";
import { LENGTH_WORDS } from "@/lib/home/length-words";
import { sentencesOf, translated } from "@/lib/home/translated";
import { AREAS, type Area } from "@/words/areas";
import { refusalSaid } from "@/words/said";
import { hostRefusalSaid, hostSaidIn, hostSetIn, hostWhySaid } from "./host-said";
import { HOST_MEMBERSHIP_REFUSALS, HOST_MEMBERSHIP_TERMS, HOST_MEMBERSHIP_WEB_WORDS, HOST_MEMBERSHIP_WORDS } from "./host-sentences";
import { ENGLISH_HOST, HOST_APP_WORDS, HOST_WORDS, hostSaid, type HostSet } from "./host-words";
import { MEMBERSHIP_REFUSALS } from "./refusal-words";
import { lengthFor, MembershipError, offerWhy, why } from "./rules";

/** A sentence in parts as plain words: a moment as <its ISO time>, stressed words between stars. */
const plain = (parts: Part[]) => parts.map((part) => (typeof part === "string" ? part : "bold" in part ? `*${part.bold}*` : `<${part.time}>`)).join("");
const at = new Date("2026-12-31T10:00:00.000Z");
const T = "<2026-12-31T10:00:00.000Z>";
const here = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

/**
 * A made-up German of a few sentences, each with its blanks and marks in another order than the English one has.
 * Every other sentence comes out as a reader gets it while it still waits for its translation: in English.
 */
const german: HostSet = {
  ...ENGLISH_HOST,
  words: translated(HOST_MEMBERSHIP_WORDS, {
    title: [HOST_MEMBERSHIP_WORDS.title, "Mitgliedschaft"],
    room: [HOST_MEMBERSHIP_WORDS.room, "Deine Mitglieder und Einladungen brauchen {used}. Deine Wochenstunden bieten {offered} im Monat."],
    "timeLeft.renews": [HOST_MEMBERSHIP_WORDS.timeLeft.renews, "Der Monat endet am <when></when> und verlängert sich dann. Noch {time} in diesem Monat."],
    invitations: [HOST_MEMBERSHIP_WORDS.invitations, "{count, plural, one {# offene Einladung.} other {# offene Einladungen.}}"],
    invite: [HOST_MEMBERSHIP_WORDS.invite, "{name} in meine Mitgliedschaft einladen"],
    endAskTitle: [HOST_MEMBERSHIP_WORDS.endAskTitle, "Möchtest du die Mitgliedschaft von {name} wirklich beenden?"],
    invitedOpen: [HOST_MEMBERSHIP_WORDS.invitedOpen, "Bis <when></when> ist die Einladung offen. In deine Mitgliedschaft eingeladen."],
    moreChoice: [HOST_MEMBERSHIP_WORDS.moreChoice, "{amount} im Monat für {time}"],
  }),
  terms: translated(HOST_MEMBERSHIP_TERMS, {
    offerOnRegular: [HOST_MEMBERSHIP_TERMS.offerOnRegular, "Dein regulärer Preis für {time} ist {regular}. <b>Deine Mitgliedschaft ist an.</b> Mitglieder zahlen {amount} im Monat für {time} ({price} je Stunde)."],
    offInvitations: [HOST_MEMBERSHIP_TERMS.offInvitations, "{count, plural, one {# offene Einladung wird} other {# offene Einladungen werden}} zurückgenommen, und die Personen erfahren es."],
    changeLowered: [HOST_MEMBERSHIP_TERMS.changeLowered, "Nach unserer Gebühr sind das etwa {lessForHost} weniger für dich. {count, plural, one {# Mitglied zahlt} other {# Mitglieder zahlen}} jetzt {from} je Stunde, ab dem nächsten Monat {price}; zusammen {less} weniger im Monat."],
  }),
  lengths: translated(LENGTH_WORDS, { hours: [LENGTH_WORDS.hours, "{hours, plural, one {# Stunde} other {# Stunden}}"], minutes: [LENGTH_WORDS.minutes, "{minutes, plural, one {# Minute} other {# Minuten}}"] }),
  fewer: translated(ENGLISH_HOST.fewer, { aMemberFirst: [ENGLISH_HOST.fewer.aMemberFirst, "Ein Mitglied"] }),
};
const G = hostSaid(german, "de");

describe("a host's membership: four areas, each sentence written whole (plans/171, piece 4d)", () => {
  it("the areas are listed, in the order they were added, with what they hold", () => {
    expect(AREAS["host-membership"]).toBe(HOST_MEMBERSHIP_WORDS);
    expect(AREAS["host-membership-terms"]).toBe(HOST_MEMBERSHIP_TERMS);
    expect(AREAS["host-membership-web"]).toBe(HOST_MEMBERSHIP_WEB_WORDS);
    expect(AREAS["host-membership-refusals"]).toBe(HOST_MEMBERSHIP_REFUSALS);
    expect(AREAS["host-membership-app"]).toBe(HOST_MEMBERSHIP_APP_WORDS);
    const names = Object.keys(AREAS);
    const mine = ["host-membership", "host-membership-terms", "host-membership-web", "host-membership-refusals", "host-membership-app", "insights-members", "insights-web"];
    expect(names.slice(names.indexOf("host-membership"), names.indexOf("host-membership") + mine.length)).toEqual(mine);
    expect([HOST_MEMBERSHIP_WORDS, HOST_MEMBERSHIP_TERMS, HOST_MEMBERSHIP_WEB_WORDS, HOST_MEMBERSHIP_REFUSALS, HOST_MEMBERSHIP_APP_WORDS].map((area) => sentencesOf(area).length)).toEqual([87, 47, 2, 3, 4]);
  });

  it("holds sentences only: no function, and every plural with `one` and `other`", () => {
    for (const area of [HOST_MEMBERSHIP_WORDS, HOST_MEMBERSHIP_TERMS, HOST_MEMBERSHIP_WEB_WORDS, HOST_MEMBERSHIP_REFUSALS, HOST_MEMBERSHIP_APP_WORDS]) {
      const walk = (value: unknown): void => {
        if (typeof value === "string") {
          expect(value).not.toMatch(/=\d/);
          for (const plural of value.match(/\{\w+, plural,[^}]*\{[^}]*\}[^}]*\{[^}]*\}\}/g) ?? []) expect(plural).toMatch(/one \{.*other \{/);
          return;
        }
        expect(typeof value).toBe("object");
        Object.values(value as object).forEach(walk);
      };
      walk(area);
    }
  });

  it("the website's own lines, the app's own lines and the three refusals, to the letter", () => {
    // (The page "what this change does" is gone, with its two lines: everything is done in the row, plans/193.)
    // (`hiddenPageLine`: under "Hidden" of "My page" on the website, which says who still opens her page; the founder, 1 January 2027.)
    expect(HOST_MEMBERSHIP_WEB_WORDS).toEqual({ inviteSomeone: "Invite someone I have had a call with", hiddenPageLine: "Only my members can open my page and book me. Calls already booked still happen." });
    expect(HOST_MEMBERSHIP_APP_WORDS).toEqual({ nothingHere: "There is nothing here for this account.", noChange: "There is no change to show here.", lessTime: "Less time", moreTime: "More time" });
    expect(HOST_MEMBERSHIP_REFUSALS).toEqual({
      confirmFirst: "Nothing was ended. Press \"End membership\" and answer the question first.",
      chooseHow: "Choose whether to keep them at their time or to pause them after this month. Nothing was changed.",
      lookAtChangeAgain: "This change could not be read. Nothing was saved. Please look at it again.",
    });
  });

  it("the lines of her list of people and of the page about one person, to the letter", () => {
    expect(plain(HOST_WORDS.invitedOpen(at))).toBe(`Invited to your membership. The invitation is open until ${T}.`);
    expect(plain(HOST_WORDS.memberSinceDay(at))).toBe(`Member since ${T}`);
    expect([HOST_WORDS.takeBackInvitation, HOST_WORDS.manage, HOST_WORDS.manageClose]).toEqual(["Take the invitation back", "Manage membership", "Close"]);
    expect(HOST_WORDS.invite(() => "Sam")).toBe("Invite Sam to my membership");
    expect(HOST_WORDS.invited).toBe("Invited. They have 24 hours to join, and a place is kept for them until then. They got an email, and see the invitation on your page.");
    expect(HOST_WORDS.invitationTakenBack).toBe("The invitation was taken back. Its place is free again, and they were told.");
    expect(HOST_WORDS.otherAccount).toBe("This browser is signed in to another account now, so nothing was saved. Load this page again.");
    expect(HOST_WORDS.seeInvitations).toBe("See them, or take one back");
    expect([30, 60, 90, 150].map(HOST_WORDS.formTimeChoice)).toEqual(["30 minutes", "1 hour", "1 hour 30 minutes", "2 hours 30 minutes"]);
  });

  it("the app's question before a pause: the member's name, stressed, then whole sentences", () => {
    expect(HOST_APP_WORDS.sureAbout("Ben Carter", [HOST_WORDS.unpaid, HOST_APP_WORDS.pauseNowStands])).toEqual([
      { bold: "Ben Carter" },
      ". Their monthly payment did not go through. They have no member time until it does; it is tried again, and given up after 7 days. Pausing them cancels that payment and pauses them at once. You cannot undo this. They can resume by themselves when there is room.",
    ]);
  });

  it("the sentences that stand in another area are read from there, not written again", () => {
    expect([HOST_WORDS.aMember, HOST_WORDS.pauseAfterMonth, HOST_WORDS.pauseNow, HOST_WORDS.doNotChange]).toEqual(["A member", "Pause after this month", "Pause now", "Do not change anything"]);
    expect([HOST_WORDS.pausedMark, HOST_WORDS.endAskNo, HOST_WORDS.savedStillOff, HOST_WORDS.manageClose]).toEqual(["Paused", "Not yet", "Saved.", "Close"]);
    expect(HOST_WORDS.wrong).toBe("Something went wrong. Nothing was changed. Please try again.");
    expect(HOST_WORDS.cannotOffer.free_calls).toBe(MEMBERSHIP_REFUSALS.callsFree);
    expect(HOST_WORDS.cannotOffer.payouts).toBe(MEMBERSHIP_REFUSALS.payoutsNotReady);
    // None of the four areas says what another area that is no area of refusals already says, but for the one word
    // "Membership": the browser tab of a member's joining page says it too, in an area the door never reads.
    const mine: Area[] = ["host-membership", "host-membership-terms", "host-membership-web", "host-membership-app"];
    const elsewhere = new Map<string, string>();
    for (const area of (Object.keys(AREAS) as Area[]).filter((name) => !mine.includes(name) && !name.endsWith("-refusals"))) for (const one of sentencesOf(AREAS[area])) elsewhere.set(one.english, area);
    const twice = mine.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english)).filter((english) => elsewhere.has(english));
    // And "Manage membership": a host's button on her list of people here, a member's own link on a host's page
    // there (piece 4c): two different things, each said by its own piece.
    // And "My membership": the heading of the form of a host's first membership here (plans/199), a member's own
    // page there: the membership she offers and the one he has are two things too.
    expect(twice).toEqual(["Membership", "Manage membership", "My membership"]);
    expect(elsewhere.get("Membership")).toBe("membership-web");
    expect(elsewhere.get("Manage membership")).toBe("member-time");
    // And no sentence stands twice among the four.
    const all = mine.flatMap((area) => sentencesOf(AREAS[area]).map((one) => one.english));
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("in a reader's language", () => {
  it("a translated sentence is said in the order the translation has, with member time in that language", () => {
    expect(G.title).toBe("Mitgliedschaft");
    expect(G.room(600, 240, null)).toBe("Deine Mitglieder und Einladungen brauchen 4 Stunden. Deine Wochenstunden bieten 10 Stunden im Monat.");
    expect(plain(G.timeLeft(90, at, "renews"))).toBe(`Der Monat endet am ${T} und verlängert sich dann. Noch 1 Stunde 30 Minuten in diesem Monat.`);
    expect(plain(G.offerOn(6000, 120, 750, 8000))).toBe("Dein regulärer Preis für 2 Stunden ist $80.00. *Deine Mitgliedschaft ist an.* Mitglieder zahlen $60.00 im Monat für 2 Stunden ($30.00 je Stunde).");
    expect([G.invitations(1), G.invitations(2)]).toEqual(["1 offene Einladung.", "2 offene Einladungen."]);
    expect(G.moreChoice(150, 7500)).toBe("$75.00 im Monat für 2 Stunden 30 Minuten");
    expect(plain(G.invitedOpen(at))).toBe(`Bis ${T} ist die Einladung offen. In deine Mitgliedschaft eingeladen.`);
    expect(G.offPoints({ invitationsTakenBack: 1, renewalsStopping: 0, pausedAtOnce: 0 }).map(plain)[1]).toBe("1 offene Einladung wird zurückgenommen, und die Personen erfahren es.");
    expect(G.changePoints({ monthlyCents: 4000, minutes: 120, pricePer15Cents: 500, regularMonthCents: null, newInvitations: false, invitationsTakenBack: 0, lowered: 2, loweredFromPer15Cents: 750, lessPerMonthCents: 4000, lessForHostCents: 3200, paying: 2 }).map(plain)[1]).toBe(
      "Nach unserer Gebühr sind das etwa $32.00 weniger für dich. 2 Mitglieder zahlen jetzt $30.00 je Stunde, ab dem nächsten Monat $20.00; zusammen $40.00 weniger im Monat.",
    );
  });

  it("a sentence that still waits is English whole: member time inside it is written in English too", () => {
    // `roomPlaces`, `offered`, `ownTerms`, `memberHoursNow` and the other three endings of `timeLeft` have no German here.
    expect(G.room(600, 240, 3)).toBe("Your weekly hours offer 10 hours a month. Your members and invitations use 4 hours. Room for 3 more members.");
    expect(G.offered(90)).toBe("You offered them 1 hour 30 minutes a month instead. They have not answered yet.");
    expect(G.moreOffered(180, 120)).toBe("You offered them 3 hours a month instead of 2 hours. They have not answered yet.");
    expect(G.ownTerms(120, 750)).toBe("2 hours a month at $30.00 per hour.");
    expect(G.memberHoursNow(150)).toBe("Now: 2 hours 30 minutes a week.");
    expect(plain(G.timeLeft(90, at, "stopped"))).toBe(`1 hour 30 minutes left this month. The month ends on ${T}, and does not renew.`);
    expect(plain(G.offerOn(6000, 120, 750, null))).toBe("*Your membership is on.* Members pay $60.00 a month for 2 hours ($30.00 per hour).");
    // A time drawn alone, in the form's list, follows the reader.
    expect([60, 150].map(G.formTimeChoice)).toEqual(["1 Stunde", "2 Stunden 30 Minuten"]);
  });

  it("a stand-in for a name follows the sentence it stands in; drawn alone it follows the reader", () => {
    const asked: string[] = [];
    const name = (inside: string) => (asked.push(inside), inside === "de" ? "diese Kundin" : "this customer");
    // "Invite … to my membership" has a German here: the stand-in is asked for in German.
    expect(G.invite(name)).toBe("diese Kundin in meine Mitgliedschaft einladen");
    // With the sentence still waiting it is asked for in English, so the button is English whole.
    const waiting = hostSaid({ ...german, words: translated(HOST_MEMBERSHIP_WORDS, {}) }, "de");
    expect(waiting.invite(name)).toBe("Invite this customer to my membership");
    expect(asked).toEqual(["de", "en"]);
    // An English reader: always English.
    expect(HOST_WORDS.invite(name)).toBe("Invite this customer to my membership");
    // "A member", where the list has no name: a thing drawn alone, in the reader's language. The question that
    // would name them has a sentence of its own for nobody.
    expect(G.aMember).toBe("Ein Mitglied");
    expect(G.endAskTitle("Ben")).toBe("Möchtest du die Mitgliedschaft von Ben wirklich beenden?");
    expect(G.endAskTitle(null)).toBe("Are you sure you want to end this member's membership?");
    expect(G.app.sureAbout(G.aMember, [G.app.pauseAfterMonth])).toEqual([{ bold: "Ein Mitglied" }, ". They keep the month they paid for and are paused when it ends."]);
  });

  it("the areas' own reader gives English for a language with no file yet, and the old names say the same", () => {
    const english = hostSaidIn("en");
    expect(english.title).toBe(HOST_WORDS.title);
    expect(english.room(600, 240, 3)).toBe(HOST_WORDS.room(600, 240, 3));
    expect(plain(english.offerOn(6000, 120, 750, 8000))).toBe(plain(HOST_WORDS.offerOn(6000, 120, 750, 8000)));
    expect(english.app.pausedNow).toBe(HOST_APP_WORDS.pausedNow);
    expect(hostSetIn("en").refusals).toEqual({ callsFree: "A host whose calls are free cannot offer a membership.", payoutsNotReady: "Your payout account must be ready before you can offer a membership." });
    // Nothing is translated yet: a German reader gets every sentence in English, whole.
    const waiting = hostSaidIn("de");
    expect(waiting.room(600, 240, 3)).toBe("Your weekly hours offer 10 hours a month. Your members and invitations use 4 hours. Room for 3 more members.");
    expect(waiting.invite((inside) => (inside === "en" ? "this customer" : "diese Kundin"))).toBe("Invite this customer to my membership");
  });
});

describe("what a host's step is refused with", () => {
  it("each refusal stands once: a host's own three in their area, the money functions' in theirs", () => {
    const refusalAreas = (Object.keys(AREAS) as Area[]).filter((name) => name.endsWith("-refusals") && name !== "host-membership-refusals");
    for (const sentence of Object.values(HOST_MEMBERSHIP_REFUSALS)) for (const area of refusalAreas) expect(sentencesOf(AREAS[area]).map((one) => one.english), area).not.toContain(sentence);
    // The copy of "This member's month has moved on…" that stood with a host's words is the money functions' own entry now.
    expect(HOST_APP_WORDS.movedOn).toBe(MEMBERSHIP_REFUSALS.movedOn);
    expect(HOST_APP_WORDS.movedOn).toBe("This member's month has moved on since you looked. Nothing was changed. Please look again.");
    expect(HOST_APP_WORDS.chooseHow).toBe(HOST_MEMBERSHIP_REFUSALS.chooseHow);
    expect(HOST_APP_WORDS.lookAtChangeAgain).toBe(HOST_MEMBERSHIP_REFUSALS.lookAtChangeAgain);
    expect(HOST_WORDS.confirmFirst).toBe(HOST_MEMBERSHIP_REFUSALS.confirmFirst);
    const words = here("./host-sentences.ts");
    expect(words).not.toContain("moved on since you looked");
    expect(here("../people/people-words.ts")).not.toContain('"This invitation was already accepted');
  });

  it("is thrown as its entry, and said from the sentence it carries", () => {
    expect(here("./host-steps.ts")).toContain("throw new MembershipError(HOST_MEMBERSHIP_REFUSALS.confirmFirst)");
    const refused = new MembershipError(HOST_MEMBERSHIP_REFUSALS.confirmFirst);
    expect(isRefusal(refused, HOST_MEMBERSHIP_REFUSALS.confirmFirst)).toBe(true);
    expect(refusalSaid(refused, "en")).toBe("Nothing was ended. Press \"End membership\" and answer the question first.");
    expect(hostRefusalSaid(refused, "de")).toBe("Nothing was ended. Press \"End membership\" and answer the question first.");
    // A reason a calculation handed back without throwing it: why a change cannot be saved.
    const tooFew = why(MEMBERSHIP_REFUSALS.hoursTooFew, { ...lengthFor("offered", 60), ...lengthFor("member", 150) });
    expect(hostWhySaid(tooFew, "en")).toBe("Your weekly hours offer 1 hour a month. That is less than the 2 hours 30 minutes one member would get. Add weekly hours, or choose less time.");
    // The sentence waits for its translation: a German reader gets it in English, its lengths too.
    expect(hostWhySaid(tooFew, "de")).toBe("Your weekly hours offer 1 hour a month. That is less than the 2 hours 30 minutes one member would get. Add weekly hours, or choose less time.");
    const free = offerWhy({ pricePer15Cents: 500, includedMinutes: 120, regularPricePer15Cents: 0, shortestCallMinutes: null });
    expect(free && hostWhySaid(free, "en")).toBe("A host whose calls are free cannot offer a membership.");
  });

  it("every place that catches a host's membership step writes a length the reader's way before saying the refusal", () => {
    // The website: the actions of Hosting, of her list of people, and of the page after a call.
    expect(here("../../app/host/membership-actions.ts")).toContain("if (error instanceof MembershipError) return hostRefusalSaid(error, language);");
    expect(here("../../app/contacts/actions.ts")).toContain("if (error instanceof MembershipError) return hostRefusalSaid(error, language);");
    expect(here("../../app/calls/[id]/actions.ts")).toContain("error instanceof MembershipError ? hostRefusalSaid(error, language) : said.wrong");
    expect(here("./host-said.ts")).toContain("refusalSaid(membershipRefusedFor(error, language), language)");
    // The door: its three addresses, and the two that invite.
    for (const file of ["../../app/api/app/host/membership/change/route.ts", "../../app/api/app/host/membership/members/[id]/[step]/route.ts"]) {
      expect(here(file), file).toContain('if (error instanceof MembershipError) return refuseWith("not_valid", membershipRefusedFor(error, language), language);');
    }
    for (const file of ["../../app/api/app/contacts/[key]/[step]/route.ts", "../../app/api/app/calls/[id]/[step]/route.ts"]) {
      expect(here(file), file).toContain('if (error instanceof MembershipError) return refuseWith("not_valid", membershipRefusedFor(error, asked.language), asked.language);');
    }
    // Nowhere is a refusal's English message handed on as it is.
    for (const file of ["../../app/host/membership-actions.ts", "../../app/contacts/actions.ts", "../../app/api/app/host/membership/change/route.ts", "../../app/api/app/host/membership/members/[id]/[step]/route.ts", "../../app/api/app/contacts/[key]/[step]/route.ts"]) {
      expect(here(file), file).not.toMatch(/MembershipError\)? (return|\?) [^;]*error\.message/);
    }
    // The marks that waited for this are gone.
    for (const file of ["../../app/api/app/contacts/[key]/[step]/route.ts", "../../app/contacts/[id]/page.tsx", "../../app/contacts/page.tsx", "../booking/calendar.ts", "../people/people-words.ts", "../../app/host/page.tsx", "../../components/month-total.tsx", "../visits/rules.ts", "../posts/words.ts", "../posts/results.ts", "../app-door/people.ts", "../safety/identity-words.ts"]) {
      expect(here(file), file).not.toMatch(/plans\/171, part 4\.|plans\/171, part 4 \(piece 4d\)[.:]/);
    }
  });
});

describe("what the phone apps may be sent, and what they carry", () => {
  it("no sentence of a host's membership is about a project, a contribution, a diary or a tip; and none adds \"free\" beside a call", () => {
    const said = [HOST_MEMBERSHIP_WORDS, HOST_MEMBERSHIP_TERMS, HOST_MEMBERSHIP_WEB_WORDS, HOST_MEMBERSHIP_REFUSALS, HOST_MEMBERSHIP_APP_WORDS].flatMap((area) => sentencesOf(area).map((one) => one.english));
    expect(said.length).toBe(143);
    for (const sentence of said) expect(sentence).not.toMatch(/project|contribut|diary|\btips?\b|gift|donat/i);
    // "free" stands only where a place is free again: never for a call.
    expect(said.filter((sentence) => /\bfree\b/i.test(sentence))).toEqual(["The invitation was taken back. Its place is free again, and they were told."]);
  });

  it("the door never reads the areas that are the website's alone, and answers in the asker's language", () => {
    const door = ["../app-door/host-membership.ts", "../app-door/people.ts", "../app-door/results.ts", "../app-door/insights.ts", "./host-said.ts", "./host-words.ts", "./host-steps.ts", "../../app/api/app/host/membership/route.ts", "../../app/api/app/host/membership/change/route.ts", "../../app/api/app/host/membership/members/[id]/[step]/route.ts"];
    for (const file of door) {
      const text = here(file);
      for (const name of ["HOST_MEMBERSHIP_WEB_WORDS", "INSIGHTS_WEB_WORDS"]) expect(text, `${file}: ${name}`).not.toContain(name);
      expect(text, file).not.toMatch(/words\([^)]*"(host-membership-web|insights-web)"\)/);
    }
    expect(here("../../app/api/app/host/membership/route.ts")).toContain("hostMembershipFor(asked.person!, position, new Date(), null, asked.language)");
    expect(here("../../app/api/app/host/membership/change/route.ts")).toContain("const { language } = asked;");
    expect(here("../../app/api/app/host/membership/members/[id]/[step]/route.ts")).toContain("const { language } = asked;");
    expect(here("../app-door/host-membership.ts")).not.toMatch(/HOST_WORDS|HOST_APP_WORDS|MEMBER_WORDS|CONTACTS_WORDS|timeWords\(/);
  });

  it("the apps carry one small area of a host's membership, and nothing else of it", () => {
    const apps = here("../../../mobile/src/lib/words.ts");
    expect(apps).toContain('"host-membership-app": HOST_MEMBERSHIP_APP_WORDS,');
    for (const name of ["host-membership/host-sentences", "HOST_MEMBERSHIP_WORDS", "HOST_MEMBERSHIP_TERMS", "HOST_MEMBERSHIP_REFUSALS", "insights-members", "insights-web", "membership-total"]) expect(apps, name).not.toContain(name);
    // The file the apps read imports nothing.
    expect(here("../home/host-membership-app-words.ts")).not.toMatch(/^import /m);
    expect(here("./host-sentences.ts")).not.toMatch(/^import /m);
  });

  it("the website's pages say everything from the areas", () => {
    const part = here("../../app/host/membership.tsx");
    expect(part).toContain("const said = hostSaidIn(language);");
    // (Her price, the time and the line about a month are a piece of their own, shared with the page after a call: plans/199.)
    expect(here("../../app/host/membership-fields.tsx")).toContain('said={{ words: words(language, "membership-total"), language }}');
    expect(part).toContain('<HostIdNeeded stand={page.idNeeded} line="toUse" next="/host#membership" />');
    expect(part).toContain('{words(language, "host-membership-web").inviteSomeone}');
    expect(part).not.toMatch(/HOST_WORDS|CONTACTS_WORDS|HOST_ID_WORDS|timeWords\(/);
    // What a change would do is said in the row itself (plans/193): there is no second page.
    expect(part).toContain("asked.why ? hostWhySaid(asked.why, language) : (asked.problem ?? said.enterPriceAndTime)");
    expect(existsSync(new URL("../../app/host/membership/page.tsx", import.meta.url))).toBe(false);
    // (The Hosting page's row of links to its parts, where this area's title stood too, is gone: the founder, 25 December 2026.)
    expect(here("../../app/host/page.tsx")).not.toContain('words(language, "host-membership").title');
  });
});
