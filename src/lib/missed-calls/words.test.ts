import { describe, expect, it } from "vitest";
import { awayEmail, ENGLISH_CALLS_EMAIL, founderEmail, MISSED_CALLS_WORDS, pauseBox, pauseEmail, type CallsEmailSaid } from "./words";
import { CALLS_PAUSE_REFUSALS, CALLS_PAUSE_WORDS, PAUSE_ENGLISH, takingAgainSaid, type PauseSaid } from "./pause-words";
import type { Part } from "@/lib/booking/book-words";
import { EMAIL_FRAME, emailFrameIn } from "@/lib/email-frame-words";
import { APP_NAME } from "@/lib/home/app-name";
import type { Language } from "@/lib/home/languages";
import { LIST_WORDS } from "@/lib/home/list-words";
import { translated } from "@/lib/home/translated";
import { SAFETY_EMAIL_TERMS } from "@/lib/safety/email-words";
import { Refusal } from "@/lib/home/refusal";
import { AREAS, type Area } from "@/words/areas";
import { refusalSaid } from "@/words/said";

const dan = { name: "Dan", startsAt: new Date("2027-03-05T15:00:00Z") };
const cory = { name: "Cory", startsAt: new Date("2027-03-08T10:00:00Z") };
const SUPPORT = "help@connect.example";
// A paragraph as it is read: its words in a row, each moment written as "<…>" where the device writes the time.
// (Since plans/171, part 3, piece 3r a paragraph is cut from whole sentences, so only its moments are parts of their own.)
const read = (parts: Part[]): string => parts.map((part) => (typeof part === "string" ? part : "time" in part ? `<${part.time}>` : part.bold)).join("");

describe("the box of a host who is not taking calls (plans/99)", () => {
  it("the first pause: the calls she missed, what follows a next miss, and the button", () => {
    const box = pauseBox({ lift: "host", missed: [dan, cory], supportEmail: SUPPORT });
    expect(box.title).toBe("You are not taking calls at the moment.");
    expect(box.button).toBe("Take calls again");
    expect(read(box.paragraphs[0])).toBe(
      [
        "You were not there for two booked calls in a row: ",
        "with Dan on ",
        "<2027-03-05T15:00:00.000Z>",
        ", and ",
        "with Cory on ",
        "<2027-03-08T10:00:00.000Z>",
        ". ",
        "So nobody can book you, the calls you had coming were cancelled, and your members cannot use their time.",
      ].join(""),
    );
    // The two moments are parts of their own, for the device to write.
    expect(box.paragraphs[0].filter((part) => typeof part !== "string")).toEqual([{ time: "2027-03-05T15:00:00.000Z" }, { time: "2027-03-08T10:00:00.000Z" }]);
    expect(box.paragraphs[1]).toEqual([`You can start again now. If you are then not there for your next booked call, your hosting is paused again, and only ${APP_NAME} can start it again.`]);
  });

  it("the second pause: the one call, no button, and where to write", () => {
    const box = pauseBox({ lift: "admin", missed: [cory], supportEmail: SUPPORT });
    expect(box.button).toBeNull();
    expect(read(box.paragraphs[0])).toBe(["After you started taking calls again, you were not there for your next booked call: ", "with Cory on ", "<2027-03-08T10:00:00.000Z>", ". ", "So nobody can book you, the calls you had coming were cancelled, and your members cannot use their time."].join(""));
    expect(box.paragraphs[0][1]).toEqual({ time: "2027-03-08T10:00:00.000Z" });
    expect(box.paragraphs[1]).toEqual([`Only ${APP_NAME} can start your hosting again. Write to help@connect.example.`]);
  });

  it("with no call to name, the sentence stands without a list", () => {
    expect(read(pauseBox({ lift: "host", missed: [], supportEmail: SUPPORT }).paragraphs[0])).toBe("You were not there for two booked calls in a row. " + "So nobody can book you, the calls you had coming were cancelled, and your members cannot use their time.");
    // One call still known of the two: that one is named.
    expect(read(pauseBox({ lift: "host", missed: [dan], supportEmail: SUPPORT }).paragraphs[0])).toBe("You were not there for two booked calls in a row: with Dan on <2027-03-05T15:00:00.000Z>. So nobody can book you, the calls you had coming were cancelled, and your members cannot use their time.");
    // In the phone apps while memberships are switched off for them: nothing about members.
    for (const lift of ["host", "admin"] as const) {
      expect(JSON.stringify(pauseBox({ lift, missed: [cory], supportEmail: SUPPORT }).paragraphs)).toContain("your members cannot use their time");
      const quiet = JSON.stringify(pauseBox({ lift, missed: [cory], supportEmail: SUPPORT, membersNamed: false }).paragraphs);
      expect(quiet).not.toContain("member");
      expect(quiet).toContain("So nobody can book you, and the calls you had coming were cancelled.");
    }
    expect(read(pauseBox({ lift: "admin", missed: [], supportEmail: SUPPORT }).paragraphs[0])).toBe("After you started taking calls again, you were not there for your next booked call. " + "So nobody can book you, the calls you had coming were cancelled, and your members cannot use their time.");
  });
});

/**
 * The box in a host's language (plans/171, part 3, piece 3r): the areas "calls-pause" and "calls-pause-refusals".
 * Their English is what the box said before, to the letter (above), and a translation may put a call's person and
 * its moment in another order.
 */
describe('the areas "calls-pause" and "calls-pause-refusals"', () => {
  it("the old names say the areas' English", () => {
    expect(MISSED_CALLS_WORDS.title).toBe(CALLS_PAUSE_WORDS.title);
    expect(MISSED_CALLS_WORDS.button).toBe("Take calls again");
    expect([MISSED_CALLS_WORDS.takingAgain(false), MISSED_CALLS_WORDS.takingAgain(true)]).toEqual(["You are taking calls again.", "You are taking calls again. Your paused members have been told."]);
    expect([takingAgainSaid(CALLS_PAUSE_WORDS, false), takingAgainSaid(CALLS_PAUSE_WORDS, true)]).toEqual([MISSED_CALLS_WORDS.takingAgain(false), MISSED_CALLS_WORDS.takingAgain(true)]);
    expect(MISSED_CALLS_WORDS.onlyConnect(SUPPORT)).toBe(`Only ${APP_NAME} can start your hosting again. Write to help@connect.example.`);
    expect(MISSED_CALLS_WORDS.accountPaused).toBe("Your account is paused, so you cannot start taking calls again at the moment.");
    expect([0, 1, 2, 4].map((ranOut) => MISSED_CALLS_WORDS.awayRanOut(ranOut))).toEqual(["A request ran out while you were away.", "A request ran out while you were away.", "2 requests ran out while you were away.", "4 requests ran out while you were away."]);
  });

  it("a translation may name the moment before the person, and the second call first", () => {
    // A made-up German: the moment before the name, the later call first, what it means in front.
    const german: PauseSaid = {
      words: { ...CALLS_PAUSE_WORDS, title: "Du nimmst gerade keine Anrufe an.", means: "Niemand kann dich buchen.", missedTwo: "{means} Zwei Anrufe verpasst: am <two></two> mit {second} und am <one></one> mit {first}.", startAgain: "Nur {app} kann danach wieder starten." } as unknown as typeof CALLS_PAUSE_WORDS,
      refusals: { ...CALLS_PAUSE_REFUSALS, onlyApp: "Schreib an {supportEmail}: nur {app} kann dein Hosting wieder starten." } as unknown as typeof CALLS_PAUSE_REFUSALS,
      language: "de",
    };
    const box = pauseBox({ lift: "host", missed: [dan, cory], supportEmail: SUPPORT }, german);
    expect(box.title).toBe("Du nimmst gerade keine Anrufe an.");
    expect(read(box.paragraphs[0])).toBe("Niemand kann dich buchen. Zwei Anrufe verpasst: am <2027-03-08T10:00:00.000Z> mit Cory und am <2027-03-05T15:00:00.000Z> mit Dan.");
    expect(box.paragraphs[1]).toEqual([`Nur ${APP_NAME} kann danach wieder starten.`]);
    expect(pauseBox({ lift: "admin", missed: [cory], supportEmail: SUPPORT }, german).paragraphs[1]).toEqual([`Schreib an help@connect.example: nur ${APP_NAME} kann dein Hosting wieder starten.`]);
    // Handed no reader, the box is the English it always was.
    expect(pauseBox({ lift: "host", missed: [dan, cory], supportEmail: SUPPORT }, PAUSE_ENGLISH)).toEqual(pauseBox({ lift: "host", missed: [dan, cory], supportEmail: SUPPORT }));
  });

  it("a name is put in as the letters it is: a mark or a brace in it changes nothing", () => {
    const odd = { name: "<one></one> {means}", startsAt: dan.startsAt };
    expect(read(pauseBox({ lift: "admin", missed: [odd], supportEmail: SUPPORT }).paragraphs[0])).toContain("with <one></one> {means} on <2027-03-05T15:00:00.000Z>.");
  });

  it("a refused press knows its sentence, and is said from the refusals' area", () => {
    const only = new Refusal(CALLS_PAUSE_REFUSALS.onlyApp, { app: APP_NAME, supportEmail: SUPPORT });
    expect(only.message).toBe(MISSED_CALLS_WORDS.onlyConnect(SUPPORT));
    expect(only.sentence).toBe(CALLS_PAUSE_REFUSALS.onlyApp);
    expect(refusalSaid(only, "en")).toBe(only.message);
    expect(refusalSaid(new Refusal(CALLS_PAUSE_REFUSALS.accountPaused), "en")).toBe(MISSED_CALLS_WORDS.accountPaused);
  });

  it("both are areas of sentences only, with nothing the phone stores do not allow, and no refusal stands twice", () => {
    expect(AREAS["calls-pause"]).toBe(CALLS_PAUSE_WORDS);
    expect(AREAS["calls-pause-refusals"]).toBe(CALLS_PAUSE_REFUSALS);
    for (const [key, sentence] of Object.entries({ ...CALLS_PAUSE_WORDS, ...CALLS_PAUSE_REFUSALS })) expect(typeof sentence, key).toBe("string");
    const all = Object.values({ ...CALLS_PAUSE_WORDS, ...CALLS_PAUSE_REFUSALS }).join(" ").toLowerCase();
    for (const word of ["project", "contribut", "diary", " tip", "donat"]) expect(all).not.toContain(word);
    for (const area of (Object.keys(AREAS) as Area[]).filter((name) => name.endsWith("-refusals") && name !== "calls-pause-refusals")) {
      for (const sentence of Object.values(CALLS_PAUSE_REFUSALS)) expect(JSON.stringify(AREAS[area]), area).not.toContain(JSON.stringify(sentence));
    }
  });
});

describe("the emails (plans/99)", () => {
  const missed = [
    { name: "Dan", when: "Friday, March 5 at 10:00 AM" },
    { name: "Cory", when: "Monday, March 8 at 5:00 AM" },
  ];

  it("the host is told why, what it means, how she starts again, and what a next miss does", () => {
    const email = pauseEmail({ name: "Hana", lift: "host", missed, supportEmail: SUPPORT, homeUrl: "https://c.example" });
    expect(email.subject).toBe(`You are not taking calls on ${APP_NAME} at the moment`);
    expect(email.text).toContain("You were not there for two booked calls in a row: with Dan on Friday, March 5 at 10:00 AM, and with Cory on Monday, March 8 at 5:00 AM.");
    expect(email.text).toContain("Membership time a member has not used by the end of their month goes back to them.");
    expect(email.text).toContain('sign in and press "Take calls again" on your home page');
    expect(email.text).toContain(`If you are then not there for your next booked call, your hosting is paused again, and only ${APP_NAME} can start it again.`);
  });

  it("the second pause says that only Connect can start it again, and offers no button", () => {
    const email = pauseEmail({ name: "Hana", lift: "admin", missed: [missed[1]], supportEmail: SUPPORT, homeUrl: "https://c.example" });
    expect(email.subject).toBe(`Your hosting on ${APP_NAME} is paused again`);
    expect(email.text).toContain("you were not there for your next booked call: with Cory on Monday, March 8 at 5:00 AM.");
    expect(email.text).toContain(`Only ${APP_NAME} can start your hosting again. Write to help@connect.example.`);
    expect(email.text).not.toContain("Take calls again");
  });

  it("the founders are told only at the second pause, with the way to the Admin page", () => {
    const email = founderEmail({ name: "Hana", email: "hana@example.com", handle: "hana", missed: [missed[1]], adminUrl: "https://c.example/admin/people" });
    expect(email.subject).toBe("A host missed her next call after starting again");
    expect(email.text).toContain("Hana (hana@example.com, page hana)");
    expect(email.text).toContain("https://c.example/admin/people");
  });

  it("her members are named after a lift only when some were written to", () => {
    expect(MISSED_CALLS_WORDS.takingAgain(true)).toBe("You are taking calls again. Your paused members have been told.");
    expect(MISSED_CALLS_WORDS.takingAgain(false)).toBe("You are taking calls again.");
    expect(MISSED_CALLS_WORDS.adminLifted(true)).toBe("She can take calls again. Her paused members have been told. Her count of missed calls starts from zero.");
    expect(MISSED_CALLS_WORDS.adminLifted(false)).toBe("She can take calls again. Her count of missed calls starts from zero.");
  });

  it("the Admin page says which kind of pause it is", () => {
    expect(MISSED_CALLS_WORDS.adminLine("host")).toContain("She can lift this herself.");
    expect(MISSED_CALLS_WORDS.adminLine("admin")).toContain("Only an admin can lift this.");
  });
});

describe("a host who was away (plans/155)", () => {
  it("the box: one sentence and the button, whoever would lift the other pause", () => {
    const box = pauseBox({ lift: "host", missed: [], supportEmail: SUPPORT, away: { ranOut: 4 } });
    expect(box).toEqual({ title: "You are not taking calls at the moment.", paragraphs: [["4 requests ran out while you were away."]], button: "Take calls again" });
    expect(pauseBox({ lift: "host", missed: [], supportEmail: SUPPORT, away: { ranOut: 0 } }).paragraphs).toEqual([["A request ran out while you were away."]]);
    // Nothing about cancelled calls: her booked calls stay booked.
    expect(JSON.stringify(box)).not.toContain("cancelled");
  });

  it("her one email says what stops, that her booked calls stay, and that she starts again herself", () => {
    const email = awayEmail({ name: "Hanna", ranOut: 3, homeUrl: "https://connect.example/" });
    expect(email.subject).toBe(`You are not taking calls on ${APP_NAME} at the moment`);
    expect(email.text).toContain(`You have not opened ${APP_NAME} for 14 days, and 3 requests for a call ran out without an answer.`);
    expect(email.text).toContain("The calls you have booked stay booked");
    expect(email.text).toContain('You can start again yourself at any time: sign in and press "Take calls again" on your home page.');
    expect(email.text).not.toContain("were cancelled");
  });

  it("the Admin page names the reason, and an admin's lift says nothing about a count it did not touch", () => {
    expect(MISSED_CALLS_WORDS.adminLine("host", "away")).toBe("Not taking calls: away for 14 days while requests ran out. She can lift this herself.");
    expect(MISSED_CALLS_WORDS.adminLine("host", null)).toContain("missed two booked calls in a row");
    expect(MISSED_CALLS_WORDS.adminLifted(true, true)).toBe("She can take calls again. Her paused members have been told.");
    expect(MISSED_CALLS_WORDS.adminLifted(false, true)).toBe("She can take calls again.");
  });
});

// plans/171, part 5, piece 5j: her emails are written in HER language. English is to the letter what it was; German
// is a made-up translation (no language has one yet), with sentences and blanks moved.
describe("the emails of a host who is not taking calls, for the host who receives them", () => {
  const T = SAFETY_EMAIL_TERMS;
  const URL = "https://c.example/";
  const follows = `So your hosting on ${APP_NAME} is paused: nobody can book you or ask you for a call, the calls you had coming were cancelled at no charge, and your members cannot use their time. Membership time a member has not used by the end of their month goes back to them. Everything else about your account is as before.`;
  const dan = { name: "Dan", when: "Friday, March 5 at 10:00 AM EST" };
  const cory = { name: "Cory", when: "Monday, March 8 at 5:00 AM EST" };
  const lea = { name: "Lea", when: "Tuesday, March 9 at 5:00 PM EST" };

  const GERMAN: CallsEmailSaid = {
    ...ENGLISH_CALLS_EMAIL,
    terms: translated(SAFETY_EMAIL_TERMS, {
      callsSubject: [T.callsSubject, "Im Moment nimmst du bei {app} keine Anrufe an"],
      missedTwo: [T.missedTwo, "{calls}: bei diesen zwei gebuchten Anrufen warst du nicht da."],
      missedCall: [T.missedCall, "am {when} mit {name}"],
      "missedList.two": [T.missedList.two, "{second} und davor {first}"],
      "missedList.end": [T.missedList.end, "{first} sowie {last}"],
      callsStartAgain: [T.callsStartAgain, "Melde dich an und drücke auf deiner Startseite „{button}“: so fängst du selbst wieder an."],
      awayRanOut: [T.awayRanOut, "{count, plural, one {Eine Anfrage ist} other {# Anfragen sind}} abgelaufen, und du hast {app} {days, plural, one {# Tag} other {# Tage}} lang nicht geöffnet."],
      awayStartAgain: [T.awayStartAgain, "Auf deiner Startseite steht „{button}“."],
    }),
    frame: emailFrameIn(translated(EMAIL_FRAME, { hi: [EMAIL_FRAME.hi, "Hallo {name},"] }), "de"),
    language: "de",
    button: { said: "Wieder Anrufe annehmen", english: "Take calls again" },
    onlyApp: "Schreib an {supportEmail}: nur {app} kann dein Hosting wieder starten." as CallsEmailSaid["onlyApp"],
    lists: translated(LIST_WORDS, { start: [LIST_WORDS.start, "{first}; {rest}"], middle: [LIST_WORDS.middle, "{first}; {rest}"] }),
  };

  it("English, to the letter: the first pause, with no call named, one, two and three", () => {
    const text = (missed: Array<{ name: string; when: string }>) => pauseEmail({ name: "Hana", lift: "host", missed, supportEmail: SUPPORT, homeUrl: URL }).text;
    const rest = `${follows}\n\nYou can start again yourself: sign in and press "Take calls again" on your home page.\n\nIf you are then not there for your next booked call, your hosting is paused again, and only ${APP_NAME} can start it again.\n\n${URL}\n`;
    expect(text([])).toBe(`Hi Hana,\n\nYou were not there for two booked calls in a row.\n\n${rest}`);
    expect(text([dan])).toBe(`Hi Hana,\n\nYou were not there for two booked calls in a row: with Dan on Friday, March 5 at 10:00 AM EST.\n\n${rest}`);
    expect(text([dan, cory])).toBe(`Hi Hana,\n\nYou were not there for two booked calls in a row: with Dan on Friday, March 5 at 10:00 AM EST, and with Cory on Monday, March 8 at 5:00 AM EST.\n\n${rest}`);
    expect(text([dan, cory, lea])).toBe(`Hi Hana,\n\nYou were not there for two booked calls in a row: with Dan on Friday, March 5 at 10:00 AM EST, with Cory on Monday, March 8 at 5:00 AM EST, and with Lea on Tuesday, March 9 at 5:00 PM EST.\n\n${rest}`);
  });

  it("English, to the letter: paused again, and away", () => {
    expect(pauseEmail({ name: "Hana", lift: "admin", missed: [cory], supportEmail: SUPPORT, homeUrl: URL })).toEqual({
      subject: `Your hosting on ${APP_NAME} is paused again`,
      text: `Hi Hana,\n\nAfter you started taking calls again, you were not there for your next booked call: with Cory on Monday, March 8 at 5:00 AM EST.\n\n${follows}\n\nOnly ${APP_NAME} can start your hosting again. Write to ${SUPPORT}.\n`,
    });
    expect(pauseEmail({ name: "Hana", lift: "admin", missed: [], supportEmail: SUPPORT, homeUrl: URL }).text).toContain("\n\nAfter you started taking calls again, you were not there for your next booked call.\n\n");
    const away = (ranOut: number) => awayEmail({ name: "Hana", ranOut, homeUrl: URL });
    const awayRest = `So your hosting is paused: nobody can ask you for a call or book you, and your members cannot book new calls. Membership time a member has not used by the end of their month goes back to them. The calls you have booked stay booked, and everything else about your account is as before.\n\nYou can start again yourself at any time: sign in and press "Take calls again" on your home page.\n\n${URL}\n`;
    expect(away(3)).toEqual({ subject: `You are not taking calls on ${APP_NAME} at the moment`, text: `Hi Hana,\n\nYou have not opened ${APP_NAME} for 14 days, and 3 requests for a call ran out without an answer.\n\n${awayRest}` });
    for (const one of [0, 1]) expect(away(one).text).toBe(`Hi Hana,\n\nYou have not opened ${APP_NAME} for 14 days, and a request for a call ran out without an answer.\n\n${awayRest}`);
    // A count of a thousand and more is written as it always was, with no comma (found by Astra's read).
    expect(away(1000).text).toContain("for 14 days, and 1000 requests for a call ran out without an answer.");
  });

  it("a German host: her words, each call and its moment written in the language of the sentence they stand in", () => {
    // Each moment is written by a function that is told the language: as the step writes it, in her time zone.
    const asked: Language[] = [];
    const when = (english: string, german: string) => (written: Language) => {
      asked.push(written);
      return written === "de" ? german : english;
    };
    const missed = [
      { name: "Dan", when: when(dan.when, "Freitag, 5. März um 16:00 MEZ") },
      { name: "Cory", when: when(cory.when, "Montag, 8. März um 11:00 MEZ") },
    ];
    const email = pauseEmail({ name: "Hana", lift: "host", missed, supportEmail: SUPPORT, homeUrl: URL }, GERMAN);
    expect(email.subject).toBe(`Im Moment nimmst du bei ${APP_NAME} keine Anrufe an`);
    const paragraphs = email.text.split("\n\n");
    expect(paragraphs[0]).toBe("Hallo Hana,");
    expect(paragraphs[1]).toBe("am Montag, 8. März um 11:00 MEZ mit Cory und davor am Freitag, 5. März um 16:00 MEZ mit Dan: bei diesen zwei gebuchten Anrufen warst du nicht da.");
    expect(asked).toEqual(["de", "de"]);
    // What waits for its translation is English, between German paragraphs.
    expect(paragraphs[2]).toBe(follows);
    expect(paragraphs[3]).toBe("Melde dich an und drücke auf deiner Startseite „Wieder Anrufe annehmen“: so fängst du selbst wieder an.");
    // Three calls: the first ones joined as the area "lists" joins them in German, the last two by this email's own sentence.
    const three = pauseEmail({ name: "Hana", lift: "host", missed: [...missed, { name: "Lea", when: "Dienstag, 9. März" }], supportEmail: SUPPORT, homeUrl: URL }, GERMAN).text.split("\n\n")[1];
    expect(three).toBe("am Freitag, 5. März um 16:00 MEZ mit Dan; am Montag, 8. März um 11:00 MEZ mit Cory sowie am Dienstag, 9. März mit Lea: bei diesen zwei gebuchten Anrufen warst du nicht da.");

    // Paused again: that sentence waits, so it is English whole, with its calls and their moments in English too.
    asked.length = 0;
    const again = pauseEmail({ name: "Hana", lift: "admin", missed: [missed[1]], supportEmail: SUPPORT, homeUrl: URL }, GERMAN).text.split("\n\n");
    expect(again[1]).toBe("After you started taking calls again, you were not there for your next booked call: with Cory on Monday, March 8 at 5:00 AM EST.");
    expect(asked).toEqual(["en"]);
    expect(again[3]).toBe(`Schreib an ${SUPPORT}: nur ${APP_NAME} kann dein Hosting wieder starten.\n`);
  });

  it("the sentence is translated and the \"with Ben on …\" inside it is not: the whole paragraph is English, with English moments (no English phrase around a German day)", () => {
    const asked: Language[] = [];
    const when = (written: Language) => {
      asked.push(written);
      return written === "de" ? "Montag, 8. März um 11:00 MEZ" : cory.when;
    };
    const half: CallsEmailSaid = { ...GERMAN, terms: { ...GERMAN.terms, missedCall: T.missedCall } };
    const told = pauseEmail({ name: "Hana", lift: "host", missed: [{ name: "Cory", when }], supportEmail: SUPPORT, homeUrl: URL }, half).text.split("\n\n");
    expect(told[1]).toBe("You were not there for two booked calls in a row: with Cory on Monday, March 8 at 5:00 AM EST.");
    expect(asked).toEqual(["en"]);
  });

  it("a German host who was away: the count and the days in the German forms, the button's name in her words", () => {
    const away = (ranOut: number) => awayEmail({ name: "Hana", ranOut, homeUrl: URL }, GERMAN).text.split("\n\n");
    expect(away(3)[1]).toBe(`3 Anfragen sind abgelaufen, und du hast ${APP_NAME} 14 Tage lang nicht geöffnet.`);
    expect(away(1)[1]).toBe(`Eine Anfrage ist abgelaufen, und du hast ${APP_NAME} 14 Tage lang nicht geöffnet.`);
    expect(away(3)[3]).toBe("Auf deiner Startseite steht „Wieder Anrufe annehmen“.");
    // A sentence that waits names the button in English, as the sentence is.
    const waits: CallsEmailSaid = { ...GERMAN, terms: { ...GERMAN.terms, awayStartAgain: T.awayStartAgain } };
    expect(awayEmail({ name: "Hana", ranOut: 3, homeUrl: URL }, waits).text).toContain('\n\nYou can start again yourself at any time: sign in and press "Take calls again" on your home page.\n\n');
  });

  it("the founder's email stays English, with the calls as they always were written", () => {
    const email = founderEmail({ name: "Hana", email: "hana@example.test", handle: "https://c.example/h/hana", missed: [dan, cory], adminUrl: "https://c.example/admin/people" });
    expect(email.text).toContain("with Dan on Friday, March 5 at 10:00 AM EST, and with Cory on Monday, March 8 at 5:00 AM EST");
  });
});
