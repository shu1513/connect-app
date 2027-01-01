/**
 * The three emails that are switched off while there is no postal address (plans/171-the-app-in-your-language/
 * 05-emails-and-notices.md, piece 5k): to a follower ("available now", "wrote in their diary"), to someone who
 * pressed "Notify me" ("Maya has a time open", a message from the app with its email), and to a host who has gone
 * quiet. Each is written by its real round here, against a database that is stood in for:
 *
 *   - for an English receiver, to the letter what it was before there were languages;
 *   - for a German receiver, in German (made-up translations, with sentences and blanks in another order), in the
 *     receiver's own time zone, whatever the language of the host it is about;
 *   - the line with the postal address the same in every language, so the look before sending still finds it.
 */
import { getTableName } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

/** The database: a read gives the rows kept under its table's name, a write is kept in `written`. */
const fake = vi.hoisted(() => {
  const rows: Record<string, unknown[]> = {};
  const written: Array<{ op: string; table: string; values: Record<string, unknown> }> = [];
  const names = { of: (_table: unknown): string => "?" };
  const chain = (op: string, table = "?") => {
    const state = { table };
    const proxy: unknown = new Proxy(() => undefined, {
      get(_target, step) {
        if (step === "then") return (resolve: (value: unknown) => void) => resolve(op === "select" ? (rows[state.table] ?? []) : op === "insert" ? [{ id: "made" }] : (rows[`${op}:${state.table}`] ?? []));
        return (...given: unknown[]) => {
          if (step === "from") state.table = names.of(given[0]);
          if (step === "values" || step === "set") written.push({ op, table: state.table, values: given[0] as Record<string, unknown> });
          return proxy;
        };
      },
    });
    return proxy;
  };
  const db: Record<string, unknown> = {
    select: () => chain("select"),
    selectDistinct: () => chain("select"),
    insert: (table: unknown) => chain("insert", names.of(table)),
    update: (table: unknown) => chain("update", names.of(table)),
    delete: (table: unknown) => chain("delete", names.of(table)),
    execute: async () => [],
  };
  db.transaction = async (step: (tx: unknown) => unknown) => step(db);
  /** The founder's list of open languages, how often it was read, and the times a host has open. */
  return { rows, written, names, db, open: { languages: [] as string[], read: 0 }, starts: [] as number[] };
});

vi.mock("@/db", async () => ({ db: fake.db, schema: await vi.importActual("@/db/schema") }));
// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
vi.mock("@/lib/safety/switches", () => ({
  switches: async () => {
    fake.open.read++;
    return { openLanguages: fake.open.languages, timeWaitsOff: false, requestsOff: false, appAvailableNow: true };
  },
  projectsOnFor: async () => true,
}));
const OFFER = { canTakePaid: true, takesRequests: true, verifiedOnly: false, lengths: [30], timeZone: "America/New_York", horizonWeeks: 4 };
vi.mock("@/lib/booking/bookings", () => ({ instantOffer: async () => ({ period: "p1", offer: OFFER, payAfter: true }), offerOf: async () => OFFER, takenAsHost: async () => [], busyOf: async () => [], slotInput: () => ({}), askNowRefusal: async () => null }));
vi.mock("@/lib/booking/slots", async (actual) => ({ ...(await actual<typeof import("@/lib/booking/slots")>()), openStarts: () => fake.starts.map((start) => new Date(start)) }));
vi.mock("@/lib/membership/book", () => ({ memberBookingView: async () => null, memberOpenTimes: async () => [] }));
vi.mock("@/lib/membership/access", () => ({ hostForMemberByHandle: async () => null }));
vi.mock("@/lib/profiles/profiles", () => ({ publicProfile: async () => null }));
vi.mock("@/lib/safety/identity", () => ({ identityState: async () => ({ passed: true }) }));
vi.mock("@/lib/safety/may-act", () => ({ mayStillAct: async () => true }));
vi.mock("@/lib/payments/owing", () => ({ whyOwes: async () => null }));
vi.mock("@/lib/disputes/paying", () => ({ whyNoNewPayment: async () => null }));
vi.mock("@/lib/payments/collect", () => ({ hasShareAtConnect: async () => false }));
vi.mock("@/lib/notifications/phone-notices", () => ({ queueConnectWrote: async () => undefined, queueNotice: async () => undefined }));

/**
 * A German receiver's words, made up (no language has a translation of these areas yet): what `words("de", …)` will
 * read once there is one. A Japanese receiver has only two sentences so far: the rest still waits in English.
 */
vi.mock("@/words/areas", async (actual) => {
  const real = await actual<typeof import("@/words/areas")>();
  const { translated } = await vi.importActual<typeof import("@/lib/home/translated")>("@/lib/home/translated");
  const { EMAIL_FRAME } = await vi.importActual<typeof import("@/lib/email-frame-words")>("@/lib/email-frame-words");
  const { FRAME_WORDS } = await vi.importActual<typeof import("@/lib/home/frame-words")>("@/lib/home/frame-words");
  const { HOST_CARD_WORDS } = await vi.importActual<typeof import("@/lib/home/host-card-words")>("@/lib/home/host-card-words");
  const { FOLLOW_EMAIL } = await vi.importActual<typeof import("@/lib/follows/email-words")>("@/lib/follows/email-words");
  const { WAIT_EMAIL, WAIT_EMAIL_TERMS } = await vi.importActual<typeof import("@/lib/waits/email-words")>("@/lib/waits/email-words");
  const { QUIET_HOST_EMAIL, QUIET_HOST_EMAIL_TERMS } = await vi.importActual<typeof import("@/lib/profiles/quiet-host-email-words")>("@/lib/profiles/quiet-host-email-words");
  const made: Record<string, Record<string, unknown>> = {
    de: {
      "email-frame": translated(EMAIL_FRAME, {
        hi: [EMAIL_FRAME.hi, "Hallo {name},"],
        followFooter: [EMAIL_FRAME.followFooter, "Fragen: {supportEmail} · {app} · {address}"],
        followWhy: [EMAIL_FRAME.followWhy, "Unter {url} wählst du deine E-Mails. Du bekommst diese, weil du {host} folgst."],
        followStop: [EMAIL_FRAME.followStop, "Alle E-Mails über Hosts abbestellen: {url}"],
        linkWords: [EMAIL_FRAME.linkWords, "{words} →"],
        everyMessage: [EMAIL_FRAME.everyMessage, "Unter „{messages}“ stehen alle Nachrichten von {app}:"],
      }),
      frame: translated(FRAME_WORDS, { messages: [FRAME_WORDS.messages, "Nachrichten"] }),
      "host-card": translated(HOST_CARD_WORDS, { availableNow: [HOST_CARD_WORDS.availableNow, "Jetzt erreichbar"] }),
      "follow-email": translated(FOLLOW_EMAIL, {
        "online.subject": [FOLLOW_EMAIL.online.subject, "Auf {app} ist {host} jetzt erreichbar"],
        "online.switched": [FOLLOW_EMAIL.online.switched, "Ein Gespräch geht sofort: „{switch}“ ist bei {host} eingeschaltet."],
        "online.callNow": [FOLLOW_EMAIL.online.callNow, "{url} ← jetzt anrufen"],
        "online.wasSo": [FOLLOW_EMAIL.online.wasSo, "Die Seite zeigt immer, ob es noch so ist. So war es am {when}."],
        "post.subject": [FOLLOW_EMAIL.post.subject, "Neues im Tagebuch von {host}"],
        "post.wrote": [FOLLOW_EMAIL.post.wrote, "Im Tagebuch des Projekts steht ein neuer Beitrag von {host}."],
        "post.readIt": [FOLLOW_EMAIL.post.readIt, "{url} führt dorthin."],
      }),
      "wait-email": translated(WAIT_EMAIL, {
        subjectOne: [WAIT_EMAIL.subjectOne, "{time}: frei bei {host}"],
        subjectMany: [WAIT_EMAIL.subjectMany, "{count, plural, one {{count} freier Termin} other {{count} freie Termine}} bei {host}"],
        one: [WAIT_EMAIL.one, "Bei {host} ist ein Termin frei:"],
        many: [WAIT_EMAIL.many, "Bei {host} sind Termine frei:"],
        more: [WAIT_EMAIL.more, "{more, plural, one {und {more} weiterer} other {und {more} weitere}}"],
        seeCalendar: [WAIT_EMAIL.seeCalendar, "Kalender von {host} ansehen"],
      }),
      "wait-email-terms": translated(WAIT_EMAIL_TERMS, { stop: [WAIT_EMAIL_TERMS.stop, "Nichts mehr über {host} erfahren:"] }),
      "quiet-host-email": translated(QUIET_HOST_EMAIL, {
        subject: [QUIET_HOST_EMAIL.subject, "Deine Seite ist noch da"],
        invite: [QUIET_HOST_EMAIL.invite, "Öffne ein paar Stunden unter {link}\nDeine Follower würden gern mit dir sprechen."],
      }),
      "quiet-host-email-terms": translated(QUIET_HOST_EMAIL_TERMS, { advertisement: [QUIET_HOST_EMAIL_TERMS.advertisement, "Werbung. {url} beendet solche E-Mails."] }),
    },
    ja: {
      "email-frame": translated(EMAIL_FRAME, {}),
      frame: translated(FRAME_WORDS, {}),
      "host-card": translated(HOST_CARD_WORDS, { availableNow: [HOST_CARD_WORDS.availableNow, "今すぐ通話可能"] }),
      "follow-email": translated(FOLLOW_EMAIL, { "online.subject": [FOLLOW_EMAIL.online.subject, "{host}さんが{app}で今すぐ通話できます"] }),
      "wait-email": translated(WAIT_EMAIL, { many: [WAIT_EMAIL.many, "{host}さんの空き時間:"] }),
      "wait-email-terms": translated(WAIT_EMAIL_TERMS, {}),
    },
  };
  return { ...real, words: (language: string, area: string) => made[language]?.[area] ?? real.words(language as never, area as never) };
});

import { schema } from "@/db";
import { EMAIL_FRAME } from "@/lib/email-frame-words";
import { announceAvailable, announcePosts } from "@/lib/follows/emails";
import { FOLLOW_EMAIL } from "@/lib/follows/email-words";
import { APP_NAME } from "@/lib/home/app-name";
import { sentencesOf } from "@/lib/home/translated";
import { faultsOfEnglish } from "@/lib/home/translation-rules";
import { momentWritten } from "@/lib/moment-written";
import { quietHostEmailProblem, writeQuietHostEmails } from "@/lib/profiles/quiet-host-email";
import { QUIET_HOST_EMAIL, QUIET_HOST_EMAIL_TERMS } from "@/lib/profiles/quiet-host-email-words";
import { NO_ADDRESS_YET as NO_QUIET_ADDRESS, quietHostAddressLine } from "@/lib/profiles/quiet-host-rules";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { WAIT_EMAIL, WAIT_EMAIL_TERMS } from "@/lib/waits/email-words";
import { NO_ADDRESS_YET as NO_WAIT_ADDRESS } from "@/lib/waits/rules";
import { runWaitRound, waitEmailProblem } from "@/lib/waits/waits";
import { AREAS } from "@/words/areas";

fake.names.of = (table) => getTableName(table as never);
const put = (table: unknown, rows: unknown[]) => {
  fake.rows[getTableName(table as never)] = rows;
};
/** What was written into a table in this test: the email, or the message from the app. */
const inserted = (table: unknown) => fake.written.filter((one) => one.op === "insert" && one.table === getTableName(table as never)).map((one) => one.values);

const HOUR = 3_600_000;
const TOKEN = "tok_123456789012345678901234";
const ADDRESS = "1 Main Street, Springfield, IL 62701";
/** Tuesday, 1 December 2026: 2:15 in the night in New York, 8:15 in the morning in Berlin, 16:15 in Tokyo. */
const NOW = new Date("2026-12-01T07:15:00Z");

beforeEach(() => {
  for (const key of Object.keys(fake.rows)) delete fake.rows[key];
  fake.written.length = 0;
  fake.open.languages = ["de", "ja"];
  fake.open.read = 0;
  fake.starts = [];
  process.env.BETTER_AUTH_URL = "https://app.example.test/";
  delete process.env.FOLLOW_EMAILS_ADDRESS;
  delete process.env.TIME_OPENS_EMAILS_ADDRESS;
  delete process.env.QUIET_HOST_EMAILS_ADDRESS;
});

describe("the areas of the emails that are switched off", () => {
  it("each is one area of the server's list, and every English sentence is sound", () => {
    expect(AREAS["follow-email"]).toBe(FOLLOW_EMAIL);
    expect(AREAS["wait-email"]).toBe(WAIT_EMAIL);
    expect(AREAS["wait-email-terms"]).toBe(WAIT_EMAIL_TERMS);
    expect(AREAS["quiet-host-email"]).toBe(QUIET_HOST_EMAIL);
    expect(AREAS["quiet-host-email-terms"]).toBe(QUIET_HOST_EMAIL_TERMS);
    expect([FOLLOW_EMAIL, WAIT_EMAIL, WAIT_EMAIL_TERMS, QUIET_HOST_EMAIL, QUIET_HOST_EMAIL_TERMS].map((area) => sentencesOf(area).length)).toEqual([7, 6, 1, 2, 1]);
    for (const area of [FOLLOW_EMAIL, WAIT_EMAIL, WAIT_EMAIL_TERMS, QUIET_HOST_EMAIL, QUIET_HOST_EMAIL_TERMS]) for (const { name, english } of sentencesOf(area)) expect(faultsOfEnglish(english), name).toEqual([]);
  });

  it("the postal address is a blank or no sentence at all: no area holds an address of its own", () => {
    for (const area of [FOLLOW_EMAIL, WAIT_EMAIL, WAIT_EMAIL_TERMS, QUIET_HOST_EMAIL, QUIET_HOST_EMAIL_TERMS]) for (const { english } of sentencesOf(area)) expect(english).not.toMatch(/address|·/);
    expect(EMAIL_FRAME.followFooter).toContain("{address}");
  });
});

describe("the emails to a follower", () => {
  /** Sam follows Maya Lopez and asked for both emails. Sam's row holds the time zone and the language he is written to in. */
  function sam(kept: { timeZone: string | null; language: string | null }) {
    process.env.FOLLOW_EMAILS_ADDRESS = ADDRESS;
    put(schema.hostCalendars, [{ userId: "h1", hostId: "h1", announceAt: new Date(NOW.getTime() - 1000), availableUntil: new Date(NOW.getTime() + HOUR) }]);
    put(schema.follows, [{ followerId: "f1", hostId: "h1", unfollowedAt: null, tellOnline: true, tellPosts: true, toldOnlineAt: null, toldPostAt: null, hoursFrom: null, hoursTo: null }]);
    put(schema.user, [{ id: "f1", name: "Sam Park", email: " Sam@Example.test", emailVerified: true, closedAt: null, pausedAt: null, followEmails: true, unsubscribeToken: TOKEN, ...kept }]);
    put(schema.hostProfiles, [{ displayName: "Maya Lopez", handle: "maya", status: "approved", hidden: false, closedAt: null, pausedAt: null }]);
    put(schema.emailOutbox, [{ written: 0 }]);
    put(schema.projectPosts, [{ post: { id: "p1", removedAt: null, hiddenAt: null, createdAt: new Date(NOW.getTime() - 40 * 60_000) }, hostId: "h1", projectId: "pr1", projectStatus: "running", removedAt: null, hiddenAt: null, status: "running" }]);
  }
  const FOOTER = [
    "—",
    `${APP_NAME} · ${ADDRESS} · questions: ${SUPPORT_EMAIL}`,
    "You get this email because you follow Maya Lopez and asked for it. To choose your emails for each host: https://app.example.test/following",
    `To stop all emails about hosts you follow: https://app.example.test/unsubscribe?token=${TOKEN}&what=follows`,
  ];
  const AVAILABLE = [
    "Hi Sam Park,",
    "",
    'Maya Lopez has switched "Available now" on and can take a call right away.',
    "",
    "Call now: https://app.example.test/@maya",
    "",
    "This was so at Tuesday, December 1 at 2:15 AM EST. Their page always shows whether they are still available.",
    "",
    ...FOOTER,
  ].join("\n");
  const DIARY = ["Hi Sam Park,", "", "Maya Lopez has written a new post in the diary of their project.", "", "Read it: https://app.example.test/@maya/project/pr1", "", ...FOOTER].join("\n");
  const GERMAN_FOOTER = [
    "—",
    `Fragen: ${SUPPORT_EMAIL} · ${APP_NAME} · ${ADDRESS}`,
    "Unter https://app.example.test/following wählst du deine E-Mails. Du bekommst diese, weil du Maya Lopez folgst.",
    `Alle E-Mails über Hosts abbestellen: https://app.example.test/unsubscribe?token=${TOKEN}&what=follows`,
  ];

  it("\"available now\" for an English follower: to the letter what it was", async () => {
    for (const language of [null, "en", "not a language"]) {
      fake.written.length = 0;
      sam({ timeZone: "America/New_York", language });
      expect(await announceAvailable(NOW)).toBe(1);
      const [email, ...more] = inserted(schema.emailOutbox);
      expect(more).toEqual([]);
      expect(email.subject).toBe(`Maya Lopez is available now on ${APP_NAME}`);
      expect(email.body).toBe(AVAILABLE);
      expect([email.to, email.kind, email.dedupeKey]).toEqual(["sam@example.test", "follow", `follow-online:h1:f1:${NOW.getTime() - 1000}`]);
    }
    // Someone with no language kept, or with English, costs no read of the founder's list.
    expect(fake.open.read).toBe(0);
  });

  it("\"wrote in their diary\" for an English follower: to the letter what it was", async () => {
    sam({ timeZone: "Europe/Berlin", language: null });
    expect(await announcePosts(NOW)).toBe(1);
    const [email] = inserted(schema.emailOutbox);
    expect(email.subject).toBe("Maya Lopez wrote in their diary");
    expect(email.body).toBe(DIARY);
    expect([email.kind, email.dedupeKey]).toEqual(["follow", "follow-post:h1:f1:p1"]);
  });

  it("a follower who chose German while German is closed is written to in English, as today", async () => {
    fake.open.languages = [];
    sam({ timeZone: "America/New_York", language: "de" });
    expect(await announceAvailable(NOW)).toBe(1);
    expect(inserted(schema.emailOutbox)[0].body).toBe(AVAILABLE);
    fake.written.length = 0;
    expect(await announcePosts(NOW)).toBe(1);
    expect(inserted(schema.emailOutbox)[0].body).toBe(DIARY);
  });

  it("\"available now\" for a German follower: German sentences, the moment in German on his own clock, the address as it is set", async () => {
    sam({ timeZone: "Europe/Berlin", language: "de" });
    expect(await announceAvailable(NOW)).toBe(1);
    const [email] = inserted(schema.emailOutbox);
    const when = momentWritten({ timeZone: "Europe/Berlin" }, "de", NOW);
    expect(when).toContain("Dienstag, 1. Dezember");
    expect(when).toContain("08:15");
    expect(email.subject).toBe(`Auf ${APP_NAME} ist Maya Lopez jetzt erreichbar`);
    expect(email.body).toBe(
      [
        "Hallo Sam Park,",
        "",
        "Ein Gespräch geht sofort: „Jetzt erreichbar“ ist bei Maya Lopez eingeschaltet.",
        "",
        "https://app.example.test/@maya ← jetzt anrufen",
        "",
        `Die Seite zeigt immer, ob es noch so ist. So war es am ${when}.`,
        "",
        ...GERMAN_FOOTER,
      ].join("\n"),
    );
    expect(email.body).not.toMatch(/Tuesday|December|AM EST|Available now/);
    // The founder's list was read once, for him.
    expect(fake.open.read).toBe(1);
    // What is not words is as it was: where it goes, its kind, its key and what a mail program's own button reads.
    expect([email.to, email.kind, email.dedupeKey]).toEqual(["sam@example.test", "follow", `follow-online:h1:f1:${NOW.getTime() - 1000}`]);
    expect(String(email.headers)).toContain(`/api/unsubscribe?token=${TOKEN}&what=follows`);
  });

  it("\"wrote in their diary\" for a German follower", async () => {
    sam({ timeZone: "Europe/Berlin", language: "de" });
    expect(await announcePosts(NOW)).toBe(1);
    const [email] = inserted(schema.emailOutbox);
    expect(email.subject).toBe("Neues im Tagebuch von Maya Lopez");
    expect(email.body).toBe(["Hallo Sam Park,", "", "Im Tagebuch des Projekts steht ein neuer Beitrag von Maya Lopez.", "", "https://app.example.test/@maya/project/pr1 führt dorthin.", "", ...GERMAN_FOOTER].join("\n"));
  });

  it("a sentence that still waits for its translation is English all through: the switch's name and the moment inside it too", async () => {
    sam({ timeZone: "Asia/Tokyo", language: "ja" });
    expect(await announceAvailable(NOW)).toBe(1);
    const [email] = inserted(schema.emailOutbox);
    expect(email.subject).toBe(`Maya Lopezさんが${APP_NAME}で今すぐ通話できます`);
    // The switch has a Japanese name, and the moment could be written in Japanese: neither is, inside an English sentence.
    expect(String(email.body).split("\n").slice(2, 7)).toEqual([
      'Maya Lopez has switched "Available now" on and can take a call right away.',
      "",
      "Call now: https://app.example.test/@maya",
      "",
      "This was so at Tuesday, December 1 at 4:15 PM GMT+9. Their page always shows whether they are still available.",
    ]);
  });
});

describe("\"Maya has a time open\": the message from the app and its email", () => {
  const WAIT_ID = "0b9d1c5e-3a65-4c1e-9a53-5d1f0d0f6a11";
  const STOP = `https://app.example.test/unsubscribe?token=${TOKEN}&what=wait&host=maya-lopez`;
  /** Sam marked every hour of the week on Maya Lopez's page; `count` times opened, five hours apart. */
  function sam(kept: { timeZone: string; language: string | null }, count: number) {
    fake.starts = Array.from({ length: count }, (_, place) => NOW.getTime() + (count - place) * 5 * HOUR);
    const wait = { id: WAIT_ID, customerId: "c1", hostId: "h1", hours: Array.from({ length: 168 }, (_, mark) => mark), timeZone: kept.timeZone, lengthMinutes: 30, knownStarts: [], lookedUntil: new Date(NOW.getTime() - HOUR), toldAt: null, updatedAt: new Date(NOW.getTime() - HOUR), email: "sam@example.test" };
    put(schema.timeWaits, [wait]);
    put(schema.bookings, []);
    put(schema.user, [{ id: "c1", email: "Sam@Example.test", closedAt: null, language: kept.language }]);
    put(schema.hostProfiles, [{ displayName: "Maya Lopez", handle: "maya-lopez" }]);
    fake.rows[`update:${getTableName(schema.user)}`] = [{ token: TOKEN }];
    return wait;
  }
  const written = () => ({ message: inserted(schema.messages)[0], email: inserted(schema.emailOutbox)[0] });
  const END = `\n\nSee Maya Lopez's calendar:\nhttps://app.example.test/@maya-lopez\n\nYou can read every message from ${APP_NAME} under "Messages" in the app:\nhttps://app.example.test/messages?with=app\n\nStop telling me about Maya Lopez:\n${STOP}\n\n${APP_NAME} · ${ADDRESS}\n`;

  it("for an English receiver: to the letter what it was, one time and several", async () => {
    process.env.TIME_OPENS_EMAILS_ADDRESS = ADDRESS;
    sam({ timeZone: "America/New_York", language: null }, 1);
    expect(await runWaitRound(NOW)).toBe(1);
    const one = written();
    expect(one.message).toEqual({ userId: "c1", subject: "Maya Lopez has a time open: Tue, Dec 1, 7:15 AM EST", body: "Maya Lopez has a time open:\n\nTue, Dec 1, 7:15 AM EST", path: "/@maya-lopez", key: `time-wait:${WAIT_ID}:${NOW.getTime()}` });
    expect(one.email.subject).toBe("Maya Lopez has a time open: Tue, Dec 1, 7:15 AM EST");
    expect(one.email.body).toBe(`Maya Lopez has a time open:\n\nTue, Dec 1, 7:15 AM EST${END}`);

    fake.written.length = 0;
    sam({ timeZone: "America/New_York", language: "en" }, 5);
    expect(await runWaitRound(NOW)).toBe(1);
    const many = written();
    const text = "Maya Lopez has times open:\n\nTue, Dec 1, 7:15 AM EST\nTue, Dec 1, 12:15 PM EST\nTue, Dec 1, 5:15 PM EST\nand 2 more";
    expect([many.message.subject, many.message.body]).toEqual(["Maya Lopez has 5 times open", text]);
    expect([many.email.subject, many.email.body]).toEqual(["Maya Lopez has 5 times open", `${text}${END}`]);
    // Each round reads the switches once for itself; an English receiver costs no second read, for the founder's list of languages.
    expect(fake.open.read).toBe(2);
  });

  it("while there is no postal address, as today: the message alone, and no email at all", async () => {
    for (const language of [null, "de"]) {
      fake.written.length = 0;
      sam({ timeZone: "Europe/Berlin", language }, 2);
      expect(await runWaitRound(NOW)).toBe(1);
      expect(inserted(schema.messages)).toHaveLength(1);
      expect(inserted(schema.emailOutbox)).toEqual([]);
    }
  });

  it("for a German receiver: German sentences, the times in German on the clock of his marks, the address line as it is", async () => {
    process.env.TIME_OPENS_EMAILS_ADDRESS = ADDRESS;
    const wait = sam({ timeZone: "Europe/Berlin", language: "de" }, 5);
    expect(await runWaitRound(NOW)).toBe(1);
    const { message, email } = written();
    const times = [5, 10, 15].map((hours) => momentWritten({ timeZone: "Europe/Berlin" }, "de", new Date(NOW.getTime() + hours * HOUR), { day: "short" }));
    expect(times[0]).toContain("Di., 1. Dez.");
    expect(times[0]).toContain("13:15");
    const text = `Bei Maya Lopez sind Termine frei:\n\n${times.join("\n")}\nund 2 weitere`;
    expect([message.subject, message.body, message.path]).toEqual(["5 freie Termine bei Maya Lopez", text, "/@maya-lopez"]);
    expect(email.subject).toBe("5 freie Termine bei Maya Lopez");
    expect(email.body).toBe(
      `${text}\n\nKalender von Maya Lopez ansehen →\nhttps://app.example.test/@maya-lopez\n\nUnter „Nachrichten“ stehen alle Nachrichten von ${APP_NAME}:\nhttps://app.example.test/messages?with=app\n\nNichts mehr über Maya Lopez erfahren:\n${STOP}\n\n${APP_NAME} · ${ADDRESS}\n`,
    );
    expect(email.body).not.toMatch(/Tue|Dec |PM|times open|Stop telling|See Maya/);
    // The round's own read of the switches, and one of the founder's list of languages, for him.
    expect(fake.open.read).toBe(2);

    // The look before sending reads the postal address in the email, whatever language it is written in.
    Object.assign(wait, fake.written.filter((one) => one.op === "update" && one.table === getTableName(schema.timeWaits)).at(-1)?.values);
    const kept = { dedupeKey: String(email.dedupeKey), to: String(email.to), body: String(email.body) };
    expect(await waitEmailProblem(kept, NOW)).toBeNull();
    expect(await waitEmailProblem({ ...kept, body: text }, NOW)).toBe(NO_WAIT_ADDRESS);
    process.env.TIME_OPENS_EMAILS_ADDRESS = "2 Other Street, Shelbyville";
    expect(await waitEmailProblem(kept, NOW)).toBe(NO_WAIT_ADDRESS);
  });

  it("one time, for a German receiver: the time stands in the subject where the translator put it", async () => {
    process.env.TIME_OPENS_EMAILS_ADDRESS = ADDRESS;
    sam({ timeZone: "Europe/Berlin", language: "de" }, 1);
    expect(await runWaitRound(NOW)).toBe(1);
    const { message } = written();
    const time = momentWritten({ timeZone: "Europe/Berlin" }, "de", new Date(NOW.getTime() + 5 * HOUR), { day: "short" });
    expect([message.subject, message.body]).toEqual([`${time}: frei bei Maya Lopez`, `Bei Maya Lopez ist ein Termin frei:\n\n${time}`]);
  });

  it("the times follow the sentence they stand under: German under a translated heading, English in a subject that still waits", async () => {
    process.env.TIME_OPENS_EMAILS_ADDRESS = ADDRESS;
    sam({ timeZone: "Asia/Tokyo", language: "ja" }, 2);
    expect(await runWaitRound(NOW)).toBe(1);
    const { message, email } = written();
    const times = [5, 10].map((hours) => momentWritten({ timeZone: "Asia/Tokyo" }, "ja", new Date(NOW.getTime() + hours * HOUR), { day: "short" }));
    expect(message.subject).toBe("Maya Lopez has 2 times open");
    expect(message.body).toBe(`Maya Lopezさんの空き時間:\n\n${times.join("\n")}`);
    expect(String(email.body)).toContain(`\n\nSee Maya Lopez's calendar:\nhttps://app.example.test/@maya-lopez\n`);
    expect(String(email.body)).toContain(`\n\nStop telling me about Maya Lopez:\n${STOP}\n\n${APP_NAME} · ${ADDRESS}\n`);
  });
});

describe("the email to a host who has gone quiet", () => {
  const LAST = new Date("2026-11-01T12:00:00Z");
  const DAY50 = new Date(LAST.getTime() + 50 * 24 * HOUR);
  const STOP = `https://app.example.test/unsubscribe?token=${TOKEN}&what=marketing`;
  function maya(language: string | null) {
    process.env.QUIET_HOST_EMAILS_ADDRESS = ADDRESS;
    put(schema.user, [{ id: "h1", name: "Maya Lopez", email: "Maya@Example.test", unsubscribeToken: TOKEN, language, lastActiveAt: LAST, closedAt: null, deletedAt: null, pausedAt: null, marketingEmails: true, status: "approved", country: "US", callsPausedAt: null }]);
    put(schema.emailOutbox, []);
  }

  it("for an English host: to the letter what it was", async () => {
    for (const language of [null, "en"]) {
      fake.written.length = 0;
      maya(language);
      expect(await writeQuietHostEmails(DAY50)).toBe(1);
      const [email] = inserted(schema.emailOutbox);
      expect(email.subject).toBe("Your page is still here");
      expect(email.body).toBe(
        ["Hi Maya Lopez,", "", "Your followers would love to talk with you. Open a few hours and let them book a call:", "https://app.example.test/host", "", "—", `${APP_NAME} · ${ADDRESS}`, `Advertisement. To stop emails like this: ${STOP}`].join("\n"),
      );
      expect([email.to, email.dedupeKey]).toEqual(["maya@example.test", `quiet-host:h1:${LAST.getTime()}`]);
    }
    expect(fake.open.read).toBe(0);
  });

  it("a host who chose German while German is closed is written to in English, as today", async () => {
    fake.open.languages = [];
    maya("de");
    expect(await writeQuietHostEmails(DAY50)).toBe(1);
    expect(String(inserted(schema.emailOutbox)[0].body).startsWith("Hi Maya Lopez,\n\nYour followers would love to talk with you.")).toBe(true);
  });

  it("for a German host: German sentences, with the address line unchanged, so the look before sending still finds it", async () => {
    maya("de");
    expect(await writeQuietHostEmails(DAY50)).toBe(1);
    const [email] = inserted(schema.emailOutbox);
    expect(email.subject).toBe("Deine Seite ist noch da");
    expect(email.body).toBe(
      ["Hallo Maya Lopez,", "", "Öffne ein paar Stunden unter https://app.example.test/host", "Deine Follower würden gern mit dir sprechen.", "", "—", `${APP_NAME} · ${ADDRESS}`, `Werbung. ${STOP} beendet solche E-Mails.`].join("\n"),
    );
    expect(String(email.body)).toContain(`\n${quietHostAddressLine(ADDRESS)}\n`);
    expect(String(email.headers)).toContain(`/api/unsubscribe?token=${TOKEN}&what=marketing`);
    expect(fake.open.read).toBe(1);

    const kept = { dedupeKey: String(email.dedupeKey), to: String(email.to), body: String(email.body) };
    expect(await quietHostEmailProblem(kept)).toBeNull();
    // Another address than today's, or none: not sent, as for an English one.
    process.env.QUIET_HOST_EMAILS_ADDRESS = "11 Main Street, Springfield, IL 62701";
    expect(await quietHostEmailProblem(kept)).toBe(NO_QUIET_ADDRESS);
    delete process.env.QUIET_HOST_EMAILS_ADDRESS;
    expect(await quietHostEmailProblem(kept)).toBe(NO_QUIET_ADDRESS);
    expect(await writeQuietHostEmails(DAY50)).toBe(0);
  });
});
