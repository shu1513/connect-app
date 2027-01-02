import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONTACTS_WORDS, FOLLOWERS_WORDS, standingWord } from "@/lib/people/people-words";
import { AREAS } from "@/words/areas";
import { CUSTOMER_VIDEOS_WORDS } from "./customer-videos";
import { plainSaid } from "./following-words";
import { callsWithYouSaid, followersSaid, pageSaid, paidSaid, pastCallsSaid, PEOPLE_WORDS, rowSaid, sinceSaid, standingSaid, videosTitleSaid } from "./people-words";
import { say } from "./say";
import { sentenceParts } from "./sentence-parts";
import { markedEnglish } from "./translated";

/** A page's or a screen's source as its sentences read: line breaks and indentation gone. */
const read = (path: string) => readFileSync(path, "utf8").replace(/\s+/g, " ");

const W = PEOPLE_WORDS;

describe("a host's people in English, word for word (plans/171, part 3, piece 3t)", () => {
  it("a person's row counts as a person would say it, with where they stand", () => {
    expect([1, 2, 3, 7, 1234].map((times) => rowSaid(W, times, null, "en"))).toEqual(["Talked once", "Talked twice", "Talked 3 times", "Talked 7 times", "Talked 1,234 times"]);
    expect([rowSaid(W, 7, standingSaid(W, "member"), "en"), rowSaid(W, 1, "Member", "en")]).toEqual(["Talked 7 times · Member", "Talked once · Member"]);
    expect((["invited", "joining", "member", "paused"] as const).map((kind) => standingSaid(W, kind))).toEqual(["Invited", "Joining", "Member", "Paused member"]);
  });

  it("what he paid, his page, his calls and his videos name him as he is", () => {
    // One sentence, with the money as everywhere (plans/164, rule 23).
    expect([paidSaid(W, "Sam", 42000, "en"), paidSaid(W, "Sam Rivera", 123456, "en")]).toEqual(["Sam supported me with $420.00 in total", "Sam Rivera supported me with $1,234.56 in total"]);
    // Someone who paid her in two moneys (plans/182, rule 4; part 12): the same sentence, each money by itself, never one sum of the two.
    expect(paidSaid(W, "Sam", [{ currency: "usd", cents: 30000 }, { currency: "aud", cents: 12000 }], "en")).toBe("Sam supported me with $300.00 + A$120.00 in total");
    expect([paidSaid(W, "Sam", [{ currency: "usd", cents: 42000 }], "en"), paidSaid(W, "Sam", [{ currency: "aud", cents: 12000 }], "en")]).toEqual(["Sam supported me with $420.00 in total", "Sam supported me with A$120.00 in total"]);
    expect(pageSaid(W, "Sam", "en")).toBe("Sam's page");
    expect(pastCallsSaid(W, 3, "en")).toBe("Past calls (3)");
    expect(videosTitleSaid(W, "Sam", "en")).toBe("Sam's newest videos");
    // A name that holds a blank or a mark stays the letters it is.
    expect(paidSaid(W, "{amount}", 500, "en")).toBe("{amount} supported me with $5.00 in total");
    expect(pageSaid(W, "<page>", "en")).toBe("<page>'s page");
  });

  it("her followers are counted in one whole sentence, the number written plainly as it always was", () => {
    expect([1, 2, 128, 1280].map((followers) => followersSaid(W, followers, "en"))).toEqual(["1 follower", "2 followers", "128 followers", "1280 followers"]);
    expect(sinceSaid(W, "Dec 2, 2026", "en")).toBe("Follows me since Dec 2, 2026");
    expect([callsWithYouSaid(W, 1, "Dec 2, 2026", "en"), callsWithYouSaid(W, 2, "Dec 2, 2026", "en")]).toEqual(["1 call with you, the last on Dec 2, 2026", "2 calls with you, the last on Dec 2, 2026"]);
    expect([W.followersTitle, W.noFollowers, W.aFollower, W.thisFollower, W.askedOnly, W.older, W.newer, W.myNotes, W.closeNotes]).toEqual([
      "My followers",
      "Nobody follows you yet. People follow you from your page, and a customer follows you after a call.",
      "A follower",
      "this follower",
      "Has asked me for a call",
      "Older followers",
      "Newer followers",
      "My notes",
      "Close my notes",
    ]);
  });

  it("a mark stands where a screen draws something of its own: the moment of the last call, the name that is a link", () => {
    expect(sentenceParts(W.callsLastOn, { calls: 2 }, { when: "2026-12-02T18:00:00.000Z" }, "en")).toEqual(["2 calls, the last on ", { time: "2026-12-02T18:00:00.000Z" }]);
    expect(sentenceParts(W.callsLastOn, { calls: 1 }, { when: "2026-12-02T18:00:00.000Z" }, "en")[0]).toBe("1 call, the last on ");
    // The phone apps are sent the line whole, and draw all of it as the link.
    expect(say(plainSaid(W.alsoHost), { name: "Ben Talks" }, "en")).toBe("Also a host: Ben Talks");
  });

  it("what a screen reader hears for a row in the phone apps reads as the screen wrote it", () => {
    expect(say(W.rowHeard, { name: "Sam Lee", row: "Talked 7 times" }, "en")).toBe("Sam Lee, Talked 7 times");
    expect(say(W.theirPageHeard, { label: "View their page", name: "Ben Talks" }, "en")).toBe("View their page: Ben Talks");
  });

  it("the older names still give the same English, for the screens of other pieces and the check scripts", () => {
    expect([CONTACTS_WORDS.title, CONTACTS_WORDS.none, CONTACTS_WORDS.theirPage, CONTACTS_WORDS.backToList]).toEqual(["People I have talked to", "Nobody yet. People appear here after a call you were both in.", "View their page", "← People I have talked to"]);
    expect([CONTACTS_WORDS.pastCalls(3), CONTACTS_WORDS.calls(1), CONTACTS_WORDS.calls(11)]).toEqual(["Past calls (3)", "1 call, the last on", "11 calls, the last on"]);
    expect([CONTACTS_WORDS.joining, CONTACTS_WORDS.member, CONTACTS_WORDS.pausedMember, CONTACTS_WORDS.invitedShort]).toEqual(["Joining", "Member", "Paused member", "Invited"]);
    expect([standingWord({ kind: "member" }), standingWord({ kind: "paused" }), standingWord({ kind: "joining" }), standingWord({ kind: "invite" }), standingWord(null)]).toEqual(["Member", "Paused member", "Joining", null, null]);
    expect([FOLLOWERS_WORDS.title, FOLLOWERS_WORDS.count(1), FOLLOWERS_WORDS.count(128), FOLLOWERS_WORDS.since, FOLLOWERS_WORDS.calls(1), FOLLOWERS_WORDS.calls(2), FOLLOWERS_WORDS.alsoHost, FOLLOWERS_WORDS.toHome]).toEqual([
      "My followers",
      "1 follower",
      "128 followers",
      "Follows me since",
      "1 call with you, the last on",
      "2 calls with you, the last on",
      "Also a host:",
      "← Home",
    ]);
    expect(CUSTOMER_VIDEOS_WORDS.title("Sam")).toBe("Sam's newest videos");
  });

  it("the area is listed, holds sentences only, and nothing a phone store forbids", () => {
    expect(AREAS.people).toBe(PEOPLE_WORDS);
    expect(Object.values(PEOPLE_WORDS).every((sentence) => typeof sentence === "string")).toBe(true);
    const all = Object.values(PEOPLE_WORDS).join(" ").toLowerCase();
    // (Never the word "free" for a call either.)
    for (const word of ["project", "contribut", "diary", " tip", "donat", "free"]) expect(all, word).not.toContain(word);
    // The phone apps carry it, with her notes' own words.
    const carried = read("mobile/src/lib/words.ts");
    for (const line of ["people: PEOPLE_WORDS,", "notes: NOTES_WORDS,"]) expect(carried, line).toContain(line);
  });

  it("the pages, the door and the screens say them from the area, and write none of them themselves", () => {
    const list = read("src/app/contacts/page.tsx");
    for (const said of ['words(language, "people")', 'words(language, "app").contacts', "said.none", "said.theirPage", "rowSaid(said, contact.calls, standing, language)", "standingWord(membershipStanding("]) expect(list, said).toContain(said);
    const person = read("src/app/contacts/[id]/page.tsx");
    for (const said of ['words(language, "people")', "said.backToList", "said.theirPage", "paidSaid(said,", 'notesWithSaid(words(language, "person")']) expect(person, said).toContain(said);
    const followers = read("src/app/host/followers/page.tsx");
    for (const said of ['words(language, "people")', "said.followersTitle", "followersSaid(said,", "sinceSaid(said,", "callsWithYouSaid(said,", "said.alsoHost", "said.askedOnly", "said.noFollowers", "said.older", "said.newer"]) expect(followers, said).toContain(said);
    for (const page of [list, person, followers]) for (const gone of ["CONTACTS_WORDS.", "FOLLOWERS_WORDS.title", "FOLLOWERS_WORDS.count", "FOLLOWERS_WORDS.since", "People I have talked to</", "My followers</"]) expect(page, gone).not.toContain(gone);
    const door = read("src/lib/app-door/people.ts");
    for (const said of ['words(language, "people")', "rowSaid(list,", "pastCallsSaid(list,", "list.callsLastOn", 'paidSaid(words(language, "people")']) expect(door, said).toContain(said);
    expect(read("src/lib/app-door/followers.ts")).toContain('words(language, "people")');
    expect(read("src/lib/app-door/customer-videos.ts")).toContain('videosTitleSaid(words(language, "people")');
    // The slide stands in two places (one on the website since plans/206: "My social media accounts" on the Account page). It is "Show my YouTube videos" since plans/205-one-videos-slide.md, a
    // sentence of the area "videos": each place asks for it there, and none writes it or the older one itself.
    for (const path of ["src/components/accounts-part.tsx", "src/lib/app-door/hosting.ts"]) {
      const source = read(path);
      expect(source, path).toContain(".slide(");
      for (const gone of ['"people").videosSlide', "CUSTOMER_VIDEOS_WORDS", "hosts I book"]) expect(source, `${path}: ${gone}`).not.toContain(gone);
    }
    const screen = read("mobile/src/app/contacts.tsx");
    for (const said of ['useWords("people")', "app.contacts", "own.rowHeard", "own.theirPageHeard", 'wordsNow("hours").app.notKnown', "unreachable()"]) expect(screen, said).toContain(said);
    for (const gone of ['"People I have talked to"}', "We could not tell whether", "WE_TALKED_WORDS", "ENGLISH", "UNREACHABLE"]) expect(screen, gone).not.toContain(gone);
    const followed = read("mobile/src/app/hosting/followers.tsx");
    expect(followed).toContain("own.followersTitle");
    for (const gone of ['"My followers"}', "UNREACHABLE"]) expect(followed, gone).not.toContain(gone);
  });
});

describe("a host's people in another language", () => {
  // A made-up translation, with its blanks in another order.
  const made = {
    ...PEOPLE_WORDS,
    talked: "{times, plural, one {Einmal gesprochen} =2 {Zweimal gesprochen} other {# Mal gesprochen}}",
    talkedStanding: "{standing} · {talked}",
    member: "Mitglied",
    paid: "Insgesamt {amount} von {name}",
    page: "Seite von {name}",
    pastCalls: "({calls}) frühere Anrufe",
    followers: "{followers, plural, one {{followers} Follower} other {{followers} Follower}}",
    since: "Seit {day} dabei",
    callsWithYou: "{calls, plural, one {Zuletzt am {day}: # Anruf mit dir} other {Zuletzt am {day}: # Anrufe mit dir}}",
    callsLastOn: "Zuletzt am <when></when>: {calls, plural, one {# Anruf} other {# Anrufe}}",
    alsoHost: "<page>{name}</page> ist auch Host",
    videosTitle: "Neueste Videos von {name}",
  } as unknown as typeof PEOPLE_WORDS;

  it("each sentence is filled in its own order, and a name stays as it is", () => {
    expect([rowSaid(made, 1, null, "de"), rowSaid(made, 2, null, "de"), rowSaid(made, 1234, standingSaid(made, "member"), "de")]).toEqual(["Einmal gesprochen", "Zweimal gesprochen", "Mitglied · 1.234 Mal gesprochen"]);
    expect(paidSaid(made, "Sam", 42000, "de")).toBe("Insgesamt $420.00 von Sam");
    expect([pageSaid(made, "Sam", "de"), pastCallsSaid(made, 3, "de"), videosTitleSaid(made, "Sam", "de")]).toEqual(["Seite von Sam", "(3) frühere Anrufe", "Neueste Videos von Sam"]);
    expect([followersSaid(made, 1, "de"), followersSaid(made, 1280, "de")]).toEqual(["1 Follower", "1280 Follower"]);
    expect([sinceSaid(made, "2. Dez. 2026", "de"), callsWithYouSaid(made, 2, "2. Dez. 2026", "de")]).toEqual(["Seit 2. Dez. 2026 dabei", "Zuletzt am 2. Dez. 2026: 2 Anrufe mit dir"]);
    expect(sentenceParts(made.callsLastOn, { calls: 2 }, { when: "2026-12-02T18:00:00.000Z" }, "de")).toEqual(["Zuletzt am ", { time: "2026-12-02T18:00:00.000Z" }, ": 2 Anrufe"]);
    expect(say(plainSaid(made.alsoHost), { name: "Ben Talks" }, "de")).toBe("Ben Talks ist auch Host");
  });

  it("while a sentence waits for its translation it counts the English way", () => {
    // The area as a reader of French gets it before the round of translating: each sentence in English, marked as such.
    const waiting = Object.fromEntries(Object.entries(PEOPLE_WORDS).map(([name, sentence]) => [name, markedEnglish(sentence)])) as unknown as typeof PEOPLE_WORDS;
    // (French says "0 minute": an English sentence must not.)
    expect([rowSaid(waiting, 1, null, "fr"), rowSaid(waiting, 2, null, "fr"), rowSaid(waiting, 7, null, "fr")]).toEqual(["Talked once", "Talked twice", "Talked 7 times"]);
    expect([followersSaid(waiting, 0, "fr"), followersSaid(waiting, 1, "fr")]).toEqual(["0 followers", "1 follower"]);
    expect(callsWithYouSaid(waiting, 0, "Dec 2, 2026", "fr")).toBe("0 calls with you, the last on Dec 2, 2026");
  });
});
