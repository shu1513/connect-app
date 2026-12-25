import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FOLLOWING_WEB_WORDS } from "@/lib/follows/following-web-words";
import { EMAILS } from "@/lib/follows/rules";
import { CONTACTS_WORDS, NAMELESS } from "@/lib/people/people-words";
import { appEmailNoteSaid, emailsAboutSaid, FOLLOWING_WORDS, hourLabels, hourNames, hoursRow, ownZoneSaid, plainSaid } from "./following-words";
import { HOST_WORDS } from "./host-words";
import { partsOf, say } from "./say";
import { sentenceParts } from "./sentence-parts";
import { translated } from "./translated";

// Made-up translations, only to show that each language orders a sentence its own way. No translation file is read.
const GERMAN = translated(FOLLOWING_WORDS, {
  nextCall: [FOLLOWING_WORDS.nextCall, "Am <when></when> ist mein nächstes Gespräch."],
  emailsAbout: [FOLLOWING_WORDS.emailsAbout, "E-Mails über {name}"],
  hours: [FOLLOWING_WORDS.hours, "nur von <from></from> bis <to></to> Uhr"],
  hourFrom: [FOLLOWING_WORDS.hourFrom, "nur von: {hour}"],
  accountOff: [FOLLOWING_WORDS.accountOff, "Es wird nichts gesendet, denn <b>E-Mails über Hosts sind für dein Konto ausgeschaltet</b>."],
  appEmailNote: [FOLLOWING_WORDS.appEmailNote, "In 24 Stunden {perDay, plural, one {höchstens # E-Mail} other {höchstens # E-Mails}}, und von einer Person {hours, plural, one {nur jede Stunde} other {nur alle # Stunden}} eine."],
  ownZone: [FOLLOWING_WORDS.ownZone, "Die Stunden gelten in deiner Zeitzone ({zone})."],
  askedOnline: [FOLLOWING_WORDS.askedOnline, "Erledigt. Höchstens {hours, plural, one {jede Stunde} other {alle # Stunden}} kommt eine E-Mail."],
});
// A language that names the second hour first, and one with no words before the first hour.
const TURNED = translated(FOLLOWING_WORDS, { hours: [FOLLOWING_WORDS.hours, "bis <to></to>, ab <from></from>"] });
const BARE = translated(FOLLOWING_WORDS, { hours: [FOLLOWING_WORDS.hours, "<from></from> から <to></to> まで"] });
const BROKEN = translated(FOLLOWING_WORDS, { hours: [FOLLOWING_WORDS.hours, "nur von <from></from> bis"] });

describe('the list "Hosts I follow", as the website and the apps say it (plans/171, piece 2f)', () => {
  it("the sentences the website's Following page has always shown, to the letter", () => {
    expect(FOLLOWING_WORDS.title).toBe("Hosts I follow");
    expect(FOLLOWING_WORDS.none).toBe("You do not follow anyone yet.");
    expect([FOLLOWING_WORDS.findHost, FOLLOWING_WORDS.available, FOLLOWING_WORDS.callNow, FOLLOWING_WORDS.notTaking]).toEqual(["Find a host", "Available now", "Call now", "Not taking calls at the moment."]);
    expect(FOLLOWING_WORDS.goToCall).toBe("Go to the call");
    expect(say(FOLLOWING_WORDS.emailsAbout, { name: "Maya" }, "en")).toBe("Emails about Maya");
    expect(emailsAboutSaid(FOLLOWING_WORDS, "Maya", "en")).toBe("Emails about Maya");
    expect([FOLLOWING_WORDS.whenAvailable, FOLLOWING_WORDS.anyTime, FOLLOWING_WORDS.save, FOLLOWING_WORDS.unfollow]).toEqual(["When they are available now", "any time", "Save", "Unfollow"]);
    expect(FOLLOWING_WORDS.toContacts).toBe("People I have talked to");
    expect(FOLLOWING_WORDS.toContacts).toBe(CONTACTS_WORDS.title);
    // "Follow" and "Unfollow" answer with no sentence since 21 December 2026: the button that changes says it.
    expect(Object.keys(FOLLOWING_WORDS)).not.toContain("unfollowed");
    expect(FOLLOWING_WORDS.choicesSaved).toBe("Your choice of emails was saved.");
    expect(FOLLOWING_WORDS.wentWrong).toBe("Something went wrong. Nothing was changed. Please try again.");
    expect(say(FOLLOWING_WORDS.unfollowHint, { name: "Maya" }, "en")).toBe("Stop following Maya");
    // The same hint as under "Following" on her own page.
    expect(FOLLOWING_WORDS.unfollowHint).toBe(HOST_WORDS.unfollowHint);
    expect(say(FOLLOWING_WORDS.askedOnline, { hours: EMAILS.perHostHours }, "en")).toBe('Done. You get an email when they are available now, no more than one every 20 hours. You can choose hours, or switch it off, under "Hosts I follow".');
  });

  it("the next call: the words, the moment for the device to write, and the full stop", () => {
    const when = "2026-12-28T18:00:00.000Z";
    expect(sentenceParts(FOLLOWING_WORDS.nextCall, {}, { when }, "en")).toEqual(["My next call: ", { time: when }, "."]);
    expect(sentenceParts(GERMAN.nextCall, {}, { when }, "de")).toEqual(["Am ", { time: when }, " ist mein nächstes Gespräch."]);
  });

  it('the row of the two hours is one sentence, drawn as "only between [hour] and [hour]"', () => {
    expect(hoursRow(FOLLOWING_WORDS)).toEqual({ lists: [{ list: "from", words: "only between" }, { list: "to", words: "and" }], after: "" });
    // What a copy of the app from before this piece writes before each hour.
    expect(hourLabels(FOLLOWING_WORDS)).toEqual({ between: "only between", and: "and" });
    // The phone apps' own two lines, as that copy glued them.
    expect([say(FOLLOWING_WORDS.hourFrom, { hour: "9 am" }, "en"), say(FOLLOWING_WORDS.hourTo, { hour: "any time" }, "en")]).toEqual(["only between: 9 am", "and: any time"]);
    expect([FOLLOWING_WORDS.changeFrom, FOLLOWING_WORDS.changeTo, FOLLOWING_WORDS.closeList]).toEqual(["Change the first hour", "Change the second hour", "Close the list"]);
  });

  it("another language puts the two lists, and words after them, where they belong", () => {
    expect(hoursRow(GERMAN)).toEqual({ lists: [{ list: "from", words: "nur von" }, { list: "to", words: "bis" }], after: "Uhr" });
    expect(hourLabels(GERMAN)).toEqual({ between: "nur von", and: "bis" });
    expect(say(GERMAN.hourFrom, { hour: "9 Uhr" }, "de")).toBe("nur von: 9 Uhr");
    // The second hour first: drawn so. An older copy of the app, which always writes the first hour first, is handed the English labels.
    expect(hoursRow(TURNED).lists.map((one) => one.list)).toEqual(["to", "from"]);
    // A sentence that waits in English on a screen written from the right stands between two unseen signs (plans/171,
    // part 6, rule 5): a sign left over behind the last list is no words, so no empty box is drawn for it.
    expect(hoursRow(translated(FOLLOWING_WORDS, {}, false, true))).toEqual({ lists: [{ list: "from", words: "\u2066only between" }, { list: "to", words: "and" }], after: "" });
    expect(hourLabels(TURNED)).toEqual({ between: "only between", and: "and" });
    // No words before the first hour: drawn so, and the older copy never gets an empty label.
    expect(hoursRow(BARE)).toEqual({ lists: [{ list: "from", words: "" }, { list: "to", words: "から" }], after: "まで" });
    expect(hourLabels(BARE)).toEqual({ between: "only between", and: "and" });
    // A translation that lost a list could not be sent as a form: the English row is drawn.
    expect(hoursRow(BROKEN)).toEqual(hoursRow(FOLLOWING_WORDS));
  });

  it("the sentence for someone who switched these emails off, with its stressed words", () => {
    expect(partsOf(FOLLOWING_WORDS.accountOff)).toEqual([{ mark: "b", text: "Emails about hosts are switched off for your account" }, ", so none are sent whatever is ticked."]);
    expect(`${plainSaid(FOLLOWING_WORDS.accountOff)} ${FOLLOWING_WORDS.switchOn}`).toBe("Emails about hosts are switched off for your account, so none are sent whatever is ticked. Switch them on");
    expect(plainSaid(GERMAN.accountOff)).toBe("Es wird nichts gesendet, denn E-Mails über Hosts sind für dein Konto ausgeschaltet.");
  });

  it("the 24 hours by name", () => {
    const hours = hourNames("en");
    expect(hours).toHaveLength(24);
    expect(hours.map((one) => one.hour)).toEqual(Array.from({ length: 24 }, (_, hour) => hour));
    expect([hours[0].label, hours[1].label, hours[11].label, hours[12].label, hours[13].label, hours[23].label]).toEqual(["12 am", "1 am", "11 am", "12 pm", "1 pm", "11 pm"]);
    // English takes no notice of where the device is from.
    expect(hourNames("en", "en-GB")).toEqual(hours);
    // A Mexican phone that reads Spanish writes its hours with "a.m." and "p.m.", as its times to book are written.
    const mexican = new Intl.DateTimeFormat("es-MX", { hour: "numeric", timeZone: "UTC" });
    expect(hourNames("es", "es-MX")[14].label).toBe(mexican.format(Date.UTC(2026, 0, 5, 14)));
  });

  it("the app's own sentence about emails, with the website's two numbers and the person's time zone", () => {
    expect(appEmailNoteSaid(FOLLOWING_WORDS, "America/New_York", EMAILS, "en")).toBe("You can get an availability email from a host no more than once every 20 hours, and no more than 5 emails about hosts you follow in any 24 hours. The hours are in your own time zone (America/New York).");
    expect(appEmailNoteSaid(FOLLOWING_WORDS, null, EMAILS, "en")).toBe("You can get an availability email from a host no more than once every 20 hours, and no more than 5 emails about hosts you follow in any 24 hours. The hours are in your own time zone.");
    expect(ownZoneSaid(FOLLOWING_WORDS, "America/Los_Angeles", "en")).toBe("The hours are in your own time zone (America/Los Angeles).");
    // Counted things have both forms, in English too.
    expect(appEmailNoteSaid(FOLLOWING_WORDS, null, { perHostHours: 1, perDay: 1 }, "en")).toBe("You can get an availability email from a host no more than once every 1 hour, and no more than 1 email about hosts you follow in any 24 hours. The hours are in your own time zone.");
    // Another language orders the two numbers its own way.
    expect(appEmailNoteSaid(GERMAN, "Europe/Berlin", EMAILS, "de")).toBe("In 24 Stunden höchstens 5 E-Mails, und von einer Person nur alle 20 Stunden eine. Die Stunden gelten in deiner Zeitzone (Europe/Berlin).");
    expect(say(GERMAN.askedOnline, { hours: 1 }, "de")).toBe("Erledigt. Höchstens jede Stunde kommt eine E-Mail.");
  });

  it("what a host is called whose name may not be shown", () => {
    expect(FOLLOWING_WORDS.namelessHost).toBe(NAMELESS.host.name);
    expect(emailsAboutSaid(FOLLOWING_WORDS, null, "en")).toBe("Emails about this host");
    expect(emailsAboutSaid(FOLLOWING_WORDS, null, "en")).toBe(say(FOLLOWING_WORDS.emailsAbout, { name: NAMELESS.host.inWords }, "en"));
    expect(emailsAboutSaid(GERMAN, "Maya", "de")).toBe("E-Mails über Maya");
  });

  it("what a step that got no answer says in the apps", () => {
    expect(FOLLOWING_WORDS.notKnown).toBe("We could not tell whether that was done. Look at what the screen shows now before you try again.");
  });

  it("every entry is a sentence, and none says a call is free", () => {
    for (const [name, words] of Object.entries(FOLLOWING_WORDS)) {
      expect(typeof words, name).toBe("string");
      expect(words.toLowerCase(), name).not.toMatch(/\bfree\b/);
    }
  });

  it("the website's own files read these sentences in the reader's language", () => {
    const page = readFileSync("src/app/following/page.tsx", "utf8");
    expect(page).toContain('const said = words(language, "following");');
    for (const key of ["title", "none", "findHost", "available", "notTaking", "nextCall", "goToCall", "whenAvailable", "anyTime", "save", "unfollow", "unfollowHint", "accountOff", "switchOn", "toContacts"]) expect(page, key).toContain(`said.${key}`);
    for (const used of ["emailsAboutSaid(said,", "hoursRow(said)", "ownZoneSaid(said,", "hourNames(language,"]) expect(page, used).toContain(used);
    // "Available now" at the right of a row is one piece for this page and the home page: this page hands it its reader's words.
    expect(readFileSync("src/components/week-bars.tsx", "utf8")).toContain('label ?? words(language, "host-card").availableNow');
    const actions = readFileSync("src/app/following/actions.ts", "utf8");
    for (const used of ['words(language, "following").choicesSaved', 'words(language, "following-refusals").hoursWrong', 'words(language, "following").wentWrong', 'words(language, "following").askedOnline', "refusalSaid(error, language)"]) expect(actions, used).toContain(used);
    // No English is written into either file any more.
    for (const file of [page, actions]) for (const english of ["Something went wrong", "Stop following", "You can get an email", "When they write", "Done. You get"]) expect(file, english).not.toContain(english);
    // The app's address on a host's page (part 05) and the list's own two steps say the same answers, in the asker's language.
    for (const address of ["src/app/api/app/hosts/[handle]/[step]/route.ts", "src/app/api/app/following/[key]/[step]/route.ts"]) {
      const source = readFileSync(address, "utf8");
      for (const used of ['words(asked.language, "following")', "said.choicesSaved", "said.wentWrong", 'refuseWith("not_valid", error, asked.language)']) expect(source, `${address}: ${used}`).toContain(used);
    }
  });

  it("what the apps do not have is said by the website only: the diary tick, and the sentence about each kind of email", () => {
    expect(FOLLOWING_WEB_WORDS.whenDiary).toBe("When they write in their diary");
    expect(`${say(FOLLOWING_WEB_WORDS.emailNote, { hours: EMAILS.perHostHours, perDay: EMAILS.perDay }, "en")} ${ownZoneSaid(FOLLOWING_WORDS, "America/New_York", "en")}`).toBe(
      "You can get an email about a host, if you tick it below: no more than one of each kind per host every 20 hours, and 5 a day in all. The hours are in your own time zone (America/New York).",
    );
    const page = readFileSync("src/app/following/page.tsx", "utf8");
    expect(page).toContain('const web = words(language, "following-web");');
    for (const key of Object.keys(FOLLOWING_WEB_WORDS)) expect(page, key).toContain(`web.${key}`);
    // The door for the phone apps reads neither that file nor its area, and the apps do not carry it.
    for (const file of ["src/lib/app-door/people.ts", "src/app/api/app/following/route.ts", "src/app/api/app/following/[key]/[step]/route.ts", "mobile/src/lib/words.ts", "mobile/src/app/following.tsx"]) expect(readFileSync(file, "utf8"), file).not.toContain("following-web");
    // The shared list itself holds nothing of a project, a contribution, a diary or a tip.
    const all = Object.values(FOLLOWING_WORDS).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", "post", "donat"]) expect(all, word).not.toContain(word);
    expect(all).not.toMatch(/\btips?\b/);
  });
});
