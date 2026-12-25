import { describe, expect, it } from "vitest";
import { answerWithinCut, answerWithinSaid, asCustomerParts, askingNamesSaid, AVAILABLE_NOW_WORDS, cannotSaid, introSaid, namesRowSaid, notReachedSaid, requestsHeadingSaid, staleSaid, stopHidingInside, tabTitleSaid } from "./available-now-words";
import { HOST_PROFILE_WORDS } from "./host-profile-words";
import { HOST_REQUESTS_WORDS, requestLineSaid } from "./host-requests-words";
import { LIST_WORDS } from "./list-words";
import { say } from "./say";
import { sentencesOf, translated } from "./translated";

/**
 * "Available now" as a host reads it (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3q; the area
 * "available-now"). English is held to the letter, as her screens said it before the sentences were moved here;
 * then a made-up translation that puts its words in another order.
 */
const W = AVAILABLE_NOW_WORDS;

/** The parts of a line, written out as plain words. */
const plain = (parts: ReturnType<typeof asCustomerParts>) => parts.map((part) => (typeof part === "string" ? part : part.good)).join("");

describe("a host's Available now, in English", () => {
  it("the slide and what stands behind its i", () => {
    expect(W.about).toBe("What is Available now?");
    expect(introSaid(W, 2, "en")).toBe("People on your page can call you right away. You have 2 minutes to answer.");
    expect(introSaid(W, 1, "en")).toBe("People on your page can call you right away. You have 1 minute to answer.");
    expect([W.onHeading, W.offHeading]).toEqual(["You are available now", "You are not available right now"]);
    expect(W.elsewhereWebsite).toBe("You switched this on somewhere else: in another tab, or on your phone. Only that place keeps it going. You can switch it off here.");
    expect(W.elsewhereApp).toBe("You switched this on somewhere else: in a browser, or on another phone. Only that place keeps it going. This screen shows it, and you can switch it off here.");
    expect(staleSaid(W, "en")).toBe("Creator Blvd has not heard from this tab for a while. Check your internet connection: you may no longer be shown as available.");
    expect(W.lapsedWebsite).toBe("Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when the connection drops, when this tab stays hidden for a few minutes, and when you switch it off somewhere else. You can slide it on again.");
    expect(W.lapsedApp).toBe("Available now has switched off. That happens when a request is not answered in time, when a call of yours starts, when you leave the app, when the connection drops, and when you switch it off somewhere else. You can slide it on again.");
    // One sentence with the link's words marked in it: read without its marks it is what the page said in two pieces.
    expect(W.testFirst.replace(/<\/?test>/g, "")).toBe("Test my connection before you switch it on.");
  });

  it("why she cannot switch it on yet: one sentence for each reason, and for the website and the apps", () => {
    expect(cannotSaid(W, "paused", "website", "en")).toBe("You are not taking calls at the moment, so you cannot be available now.");
    expect(cannotSaid(W, "paused", "app", "en")).toBe(cannotSaid(W, "paused", "website", "en"));
    expect(cannotSaid(W, "notApproved", "app", "en")).toBe("To be available now, your profile must be approved and your calendar set up (at least one call length and some hours).");
    expect(cannotSaid(W, "hidden", "website", "en", "Stop hiding my profile")).toBe('Your page is hidden, so nobody can ask you for a call. To be available now, press "Stop hiding my profile" on the Hosting page.');
    // The button's name inside that sentence follows the sentence: English while it waits for its translation, the Hosting page's own word once it is translated.
    const theirs = { stopHiding: "Mein Profil wieder zeigen" } as unknown as typeof HOST_PROFILE_WORDS;
    expect(stopHidingInside(W, theirs, "de")).toBe("Stop hiding my profile");
    expect(stopHidingInside({ pageHidden: "Drücke auf der Hosting-Seite „{button}“: deine Seite ist verborgen." } as unknown as typeof W, theirs, "de")).toBe("Mein Profil wieder zeigen");
    expect(stopHidingInside(W, HOST_PROFILE_WORDS, "en")).toBe(HOST_PROFILE_WORDS.stopHiding);
    expect(cannotSaid(W, "noPayout", "website", "en")).toBe("Finish your payout setup on the Hosting page first.");
    expect(cannotSaid(W, "noPayout", "app", "en")).toBe("Finish your payout setup before you can be available now.");
  });

  it("the people asking: the heading, the countdown, the buttons", () => {
    expect(requestsHeadingSaid(W, 2, "en")).toBe("Asking for a call now (2)");
    expect(say(W.askingNames, { count: 2, names: "Sam, Priya" }, "en")).toBe("Asking for a call now (2): Sam, Priya");
    // The names in a row, by the comma of a list (the area "lists"), as they always read; a language that sets the rest first is followed.
    expect([namesRowSaid(LIST_WORDS.middle, [], "en"), namesRowSaid(LIST_WORDS.middle, ["Sam"], "en"), namesRowSaid(LIST_WORDS.middle, ["Sam", "Priya"], "en"), namesRowSaid(LIST_WORDS.middle, ["Sam", "Priya", "Leo {x}"], "en")]).toEqual(["", "Sam", "Sam, Priya", "Sam, Priya, Leo {x}"]);
    expect(namesRowSaid("{rest}、{first}", ["Sam", "Priya", "Leo"], "ja")).toBe("Leo、Priya、Sam");
    expect(W.nobodyYet).toBe("Nobody yet. This page updates by itself.");
    expect(answerWithinSaid(W, "1:05", "en")).toBe("Answer within 1:05.");
    expect(answerWithinSaid(W, null, "en")).toBe("Time is up; this request is ending.");
    // As the phone apps are sent it: what stands before the clock, and what stands after it.
    expect(answerWithinCut(W)).toEqual({ before: "Answer within ", after: "." });
    // ("Declined. The customer has been told." after the apps' "Decline" is the list of requests' own sentence: it stands once.)
    expect([W.accept, HOST_REQUESTS_WORDS.declined]).toEqual(["Accept and start", "Declined. The customer has been told."]);
    expect(say(W.reopen, { count: 1 }, "en")).toBe("Call request (1)");
    expect(tabTitleSaid(W, 2, "Home — Creator Blvd", "en")).toBe("(2) Call request · Home — Creator Blvd");
    expect(say(W.arrived.words, { minutes: 2 }, "en")).toBe("Someone is asking for a call right now. You have 2 minutes to answer.");
    expect(W.arrived.open).toBe("Show it");
  });

  it("one person asking: the name with the length, and the line about them as a customer", () => {
    expect(say(W.nameAndLength, { name: "Sam", minutes: 15 }, "en")).toBe("Sam — 15 minutes, free");
    // (The same line without the name, for the apps, is the list of requests' own: it stands once.)
    expect(requestLineSaid(HOST_REQUESTS_WORDS, 15, null, "en")).toBe("15 minutes, free");
    expect(W).not.toHaveProperty("lengthLine");
    expect(W).not.toHaveProperty("declined");
    expect(HOST_REQUESTS_WORDS.declined).toBe("Declined. The customer has been told.");
    expect(asCustomerParts(W, "New", false, "en")).toEqual(["As a customer: New"]);
    expect(asCustomerParts(W, "★ 4.9 from 12 ratings", true, "en")).toEqual(["As a customer: ★ 4.9 from 12 ratings", { good: " · ID confirmed" }]);
    expect(plain(asCustomerParts(W, "New", true, "en"))).toBe("As a customer: New · ID confirmed");
    // A name with a brace or a mark in it stays the letters it is.
    expect(say(W.nameAndLength, { name: "{Sam} <b>", minutes: 30 }, "en")).toBe("{Sam} <b> — 30 minutes, free");
    expect(plain(asCustomerParts(W, "<good>{rating}", false, "en"))).toBe("As a customer: <good>{rating}");
  });

  it("a press that did not go through", () => {
    expect(W.wrong).toBe("Something went wrong.");
    expect(notReachedSaid(W, "en")).toBe("Could not reach Creator Blvd. Please try again.");
  });

  it("holds sentences only, and nothing the phone apps may not show", () => {
    const all = sentencesOf(W);
    // (32 as the piece was built; two of them are the list of requests' own since the pieces were joined, and are read from there.)
    expect(all.length).toBe(30);
    for (const { english } of all) expect(english).not.toMatch(/project|contribut|diary|\btips?\b|member/i);
    // A counted thing is written with "one" and "other", never "=1".
    for (const { english } of all) expect(english).not.toMatch(/=\d/);
  });
});

describe("a host's Available now, in a made-up translation that orders its words another way", () => {
  const MADE_UP = translated(W, {
    intro: [W.intro, "Du hast {minutes, plural, one {# Minute} other {# Minuten}} für die Antwort. Leute auf deiner Seite können dich sofort anrufen."],
    pageHidden: [W.pageHidden, "Drücke auf der Hosting-Seite „{button}“: deine Seite ist verborgen."],
    requestsHeading: [W.requestsHeading, "({count}) fragen jetzt nach einem Anruf"],
    answerWithin: [W.answerWithin, "Noch {clock} zum Antworten."],
    asCustomerId: [W.asCustomerId, "<good>Ausweis bestätigt · </good>{rating} als Kunde"],
    tabTitle: [W.tabTitle, "{title} · Anfrage ({count})"],
    nameAndLength: [W.nameAndLength, "{minutes, plural, one {# Minute} other {# Minuten}}, kostenlos: {name}"],
    notReached: [W.notReached, "{app} ist nicht erreichbar. Bitte noch einmal versuchen."],
  });

  it("each blank stands where the translation puts it", () => {
    expect(introSaid(MADE_UP, 1, "de")).toBe("Du hast 1 Minute für die Antwort. Leute auf deiner Seite können dich sofort anrufen.");
    expect(introSaid(MADE_UP, 2, "de")).toBe("Du hast 2 Minuten für die Antwort. Leute auf deiner Seite können dich sofort anrufen.");
    expect(cannotSaid(MADE_UP, "hidden", "website", "de", "Mein Profil wieder zeigen")).toBe("Drücke auf der Hosting-Seite „Mein Profil wieder zeigen“: deine Seite ist verborgen.");
    expect(requestsHeadingSaid(MADE_UP, 3, "de")).toBe("(3) fragen jetzt nach einem Anruf");
    expect(answerWithinSaid(MADE_UP, "0:42", "de")).toBe("Noch 0:42 zum Antworten.");
    expect(tabTitleSaid(MADE_UP, 1, "Start", "de")).toBe("Start · Anfrage (1)");
    expect(say(MADE_UP.nameAndLength, { name: "Sam", minutes: 15 }, "de")).toBe("15 Minuten, kostenlos: Sam");
    expect(notReachedSaid(MADE_UP, "de")).toBe("Creator Blvd ist nicht erreichbar. Bitte noch einmal versuchen.");
  });

  it("the countdown is cut where its own clock stands, for the phone apps", () => {
    expect(answerWithinCut(MADE_UP)).toEqual({ before: "Noch ", after: " zum Antworten." });
    // A sentence that lost its clock is sent whole, before the clock.
    expect(answerWithinCut({ answerWithin: "Antworte bald." as never })).toEqual({ before: "Antworte bald.", after: "" });
  });

  it("the green words stand first where the translation puts them first", () => {
    expect(asCustomerParts(MADE_UP, "★ 4,9 aus 12 Bewertungen", true, "de")).toEqual([{ good: "Ausweis bestätigt · " }, "★ 4,9 aus 12 Bewertungen als Kunde"]);
    // Without the ID, the other sentence: still English here, because only one of the two was translated.
    expect(asCustomerParts(MADE_UP, "Neu", false, "de")).toEqual(["As a customer: Neu"]);
  });

  it("a sentence without a translation is English", () => {
    expect(MADE_UP.accept).toBe("Accept and start");
    expect(answerWithinSaid(MADE_UP, null, "de")).toBe("Time is up; this request is ending.");
  });
});

describe("what stands inside a sentence of the ringing box (plans/171, piece 3q, Astra's read)", () => {
  it("a translation may begin with the clock, or write its blank with spaces: the apps still get a text before it", () => {
    expect(answerWithinCut({ answerWithin: "{clock} zum Antworten." as never })).toEqual({ before: " ", after: " zum Antworten." });
    expect(answerWithinCut({ answerWithin: "Noch { clock } zum Antworten." as never })).toEqual({ before: "Noch ", after: " zum Antworten." });
  });

  it("names inside a sentence that still waits are joined the English way; a translated sentence joins them its own way", () => {
    expect(askingNamesSaid(AVAILABLE_NOW_WORDS, "{rest}、{first}", ["Sam", "Priya"], "ja")).toBe("Asking for a call now (2): Sam, Priya");
    expect(askingNamesSaid({ askingNames: "今すぐ通話の依頼（{count}）：{names}" as never }, "{rest}、{first}", ["Sam", "Priya"], "ja")).toBe("今すぐ通話の依頼（2）：Priya、Sam");
  });
});
