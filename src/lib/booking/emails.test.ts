import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The emails of a booking, written by the real functions through a database step that is stood in for
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5b). Two things are held for each email:
 *
 *  - for an English receiver it is, to the letter, what it was before the sentences moved into their areas;
 *  - for a German receiver it is put together from the German sentences (made up here, most with their blanks in
 *    another place), with the day written the German way, while the OTHER person of the call, who pressed the
 *    button, reads English. Each of the two gets their own language.
 */
const set = vi.hoisted(() => ({ open: ["de"] as string[], files: false, calendarOpen: false, idStand: "passed", payoutsOpen: false }));

// The emails count as translated into every language here (src/lib/written-in.ts): the made-up words below stand in for a round of translating.
vi.mock("@/lib/written-in", () => ({ writtenIn: () => true }));
vi.mock("@/db", async () => {
  const { fakeDb } = await import("./testing/email-kit");
  return { db: fakeDb, schema: await vi.importActual("@/db/schema") };
});
// The list of areas, with a made-up German for these emails' sentences (./testing/email-kit.ts).
vi.mock("@/words/areas", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/words/areas")>();
  const { wordsWithGerman } = await import("./testing/email-kit");
  return { ...real, words: wordsWithGerman(real as never) };
});
// Which languages the founder has open: German, unless a test closes it.
vi.mock("@/lib/safety/switches", async (importOriginal) => ({ ...(await importOriginal<object>()), switches: async () => ({ openLanguages: set.open }) }));
// The calendar file is another piece's (5n): here it only shows that the person handed over carries their language.
vi.mock("@/lib/calendar/way", () => ({
  calendarFileFor: async (_reader: unknown, input: { role: string; kind: string; to: { language: string | null } }) => (set.files ? `FILE:${input.role}:${input.kind}:${input.to.language}` : null),
}));
vi.mock("@/lib/calendar/services", () => ({ anyCalendarOpenFor: () => set.calendarOpen }));
vi.mock("@/lib/notifications/phone-notices", async () => {
  const { step } = await import("./testing/email-kit");
  return { queueNotice: async (_tx: unknown, notice: Record<string, unknown>) => void step.notices.push(notice) };
});
// What the helper's file of jobs imports besides: none of it is asked for by the one job tried here.
vi.mock("./saved-cards", () => ({}));
vi.mock("@/lib/membership/cards", () => ({}));
vi.mock("@/lib/payments/cancel", () => ({}));
vi.mock("@/lib/payments/hold", () => ({}));
vi.mock("@/lib/payments/operations", () => ({ CallMovedError: class extends Error {}, MayNotActError: class extends Error {}, OutcomeUnknownError: class extends Error {} }));
vi.mock("./move-call", () => ({}));
vi.mock("@/lib/payments/stripe", () => ({}));
vi.mock("@/lib/payments/hosts", () => ({}));
vi.mock("@/lib/payments/own", () => ({ ownPaymentOn: () => undefined }));
vi.mock("@/lib/safety/may-act", () => ({}));
vi.mock("./pay-after", () => ({}));
vi.mock("./bookings", () => ({ lockCalendars: async () => undefined }));
vi.mock("@/lib/safety/identity", () => ({ identityState: async () => set.idStand, hostIdStand: (stand: string) => stand }));
// What a host still needs before she can accept (plans/176): where she stands with the ID check and whether her
// payouts are open, with the one button the real rule gives for the two.
vi.mock("@/lib/profiles/accept-needs", async () => {
  const { startButtonFor } = await import("@/lib/home/hosting-frame-words");
  return { acceptNeedsOf: async () => ({ idStand: set.idStand, payoutsOpen: set.payoutsOpen, payoutsBegun: false, button: startButtonFor(set.idStand as "passed", set.payoutsOpen), noticeAgreed: false }) };
});

import { schema } from "@/db";
import type { Booking } from "@/db/schema";
import { APP_NAME } from "@/lib/home/app-name";
import { MEMBER_BOOK_PAGE } from "@/lib/membership/book-sentences";
import { momentWritten } from "@/lib/moment-written";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { queueBookingEmails, queueOwedEmails, whenFor, type BookingEvent, type MemberMoney } from "./emails";
import { tellHostsAboutNewRequests } from "./jobs";
import { CARD_CONSENT_VERSION, DECLINED_BY_HOST, HOST_AWAY, NOT_ANSWERED, PASSED_OVER, TIME_TAKEN } from "./rules";
import { answers, fakeDb, freshStep, german, step, taken, type WrittenEmail } from "./testing/email-kit";

const NOW = new Date("2026-12-19T18:15:00Z");
const START = new Date("2026-12-21T19:00:00Z");
const PAY_BY = new Date("2026-12-21T18:00:00Z");
const SITE = "https://app.example.test";
const PAGE = `${SITE}/bookings/b1`;
const CALL = `${SITE}/calls/call1`;

type Kept = "en" | "de" | null;
/** Sam, the customer, reads New York time; Maya, the host, Los Angeles time. Her page says "Maya Lopez". */
const sam = (language: Kept, name = "Sam Reed") => ({ id: "c1", name, email: "sam@example.test", timeZone: "America/New_York", language });
const maya = (language: Kept) => ({ id: "h1", name: "Maya L", email: "maya@example.test", timeZone: "America/Los_Angeles", language });

/** The call's time as each of them reads it, in English and in German. */
const SAM_EN = "Monday, December 21 at 2:00 PM EST";
const MAYA_EN = "Monday, December 21 at 11:00 AM PST";
const SAM_PAY_EN = "Monday, December 21 at 1:00 PM EST";
const SAM_DE = momentWritten({ timeZone: "America/New_York" }, "de", START);
const MAYA_DE = momentWritten({ timeZone: "America/Los_Angeles" }, "de", START);
const SAM_PAY_DE = momentWritten({ timeZone: "America/New_York" }, "de", PAY_BY);

const BOOKING = {
  id: "b1",
  hostId: "h1",
  customerId: "c1",
  callId: "call1",
  startsAt: START,
  endsAt: new Date(START.getTime() + 30 * 60_000),
  lengthMinutes: 30,
  totalCents: 5000,
  cardConsentVersion: CARD_CONSENT_VERSION,
  partMonthId: null,
  memberCents: null,
  memberMinutes: null,
  moves: 0,
  source: "customer",
  keptTimeId: null,
  payAfter: false,
  endedReason: null,
  payBy: PAY_BY,
};

type Setting = { booking?: Record<string, unknown>; money?: MemberMoney | null; displayName?: string | null; customerName?: string; paused?: boolean; proposal?: boolean; files?: boolean; calendarOpen?: boolean };
/** One email as a test names it: its subject, the lines between the greeting and the link, and the link. */
type Said = { subject: string; lines: string[]; link?: string };
type Case = { what: string; event: BookingEvent; setting?: Setting; english: { customer?: Said; host?: Said }; german: { customer?: Said; host?: Said } };

const EN_END = `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`;
const DE_END = `—\nFragen an ${SUPPORT_EMAIL} · ${APP_NAME}`;
/** A whole email, from the greeting to the last line: English as it always was, German as the made-up frame has it. */
const whole = (language: "en" | "de", name: string, said: Said) => [language === "de" ? `Hallo ${name},` : `Hi ${name},`, "", ...said.lines, "", said.link ?? PAGE, "", language === "de" ? DE_END : EN_END].join("\n");

async function happened(event: BookingEvent, languages: { customer: Kept; host: Kept }, setting: Setting = {}) {
  set.files = setting.files ?? false;
  set.calendarOpen = setting.calendarOpen ?? false;
  answers(schema.user, [maya(languages.host), sam(languages.customer, setting.customerName)]);
  answers(schema.hostProfiles, [{ displayName: setting.displayName === undefined ? "Maya Lopez" : setting.displayName, callsPausedAt: setting.paused ? new Date(0) : null }]);
  answers(schema.keptTimes, [{ proposalId: setting.proposal ? "p1" : null }]);
  await queueBookingEmails(fakeDb as never, { ...BOOKING, ...setting.booking } as unknown as Booking, event, setting.money);
  const { emails, messages } = taken();
  return { customer: emails.filter((email) => email.to === "sam@example.test"), host: emails.filter((email) => email.to === "maya@example.test"), messages };
}

const seen = (emails: WrittenEmail[]) => emails.map((email) => [email.subject, email.body]);
const expected = (language: "en" | "de", name: string, said: Said | undefined) => (said ? [[said.subject, whole(language, name, said)]] : []);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  process.env.BETTER_AUTH_URL = `${SITE}/`;
  freshStep();
  set.open = ["de"];
  set.idStand = "passed";
  set.payoutsOpen = false;
  german.terms = true;
});

const HELD_EN = "The booked price of $50.00 will be held on your card 2 days before the call (or immediately if the call is sooner). Your bank shows a held amount as pending: that is a hold, not a charge. You are charged after the call, for the time that counted.";
const HELD_DE = "2 Tage vor dem Anruf (oder sofort, wenn er früher ist) wird der gebuchte Preis von $50.00 auf deiner Karte reserviert. Deine Bank zeigt einen reservierten Betrag als vorgemerkt: Das ist eine Reservierung, keine Abbuchung. Abgebucht wird nach dem Anruf, für die Zeit, die gezählt hat.";
const NOTHING_EN = "Nothing was held or charged.";
const NOTHING_DE = "Es wurde nichts reserviert oder abgebucht.";
const CONFIRM_EN = `Please open the call's page and confirm your card there before ${SAM_PAY_EN}. If the money is not held by then, the call is cancelled at no cost to you.`;
const CONFIRM_DE = `Bitte öffne vor ${SAM_PAY_DE} die Seite des Anrufs und bestätige dort deine Karte. Ist das Geld bis dahin nicht reserviert, wird der Anruf kostenlos für dich abgesagt.`;
const OWN_CANCEL_EN = "You cancelled this call. This email takes it out of your calendar.";
const OWN_CANCEL_DE = "Du hast diesen Anruf abgesagt. Diese E-Mail nimmt ihn aus deinem Kalender.";

const CASES: Case[] = [
  // A request for a later time.
  {
    what: "accepted, paid by card",
    event: "accepted",
    english: { customer: { subject: "Maya Lopez accepted your request", lines: [`Your 30-minute call with Maya Lopez is booked for ${SAM_EN}.`, HELD_EN] } },
    german: { customer: { subject: "Deine Anfrage wurde von Maya Lopez angenommen", lines: [`Am ${SAM_DE} ist dein Anruf mit Maya Lopez gebucht (30 Minuten).`, HELD_DE] } },
  },
  {
    what: "accepted, with member time and the rest by card",
    event: "accepted",
    setting: { booking: { partMonthId: "m1", memberMinutes: 10, memberCents: 1234 } },
    english: { customer: { subject: "Maya Lopez accepted your request", lines: [`Your 30-minute call with Maya Lopez is booked for ${SAM_EN}.`, "10 minutes of it are from your member time, set aside now.", HELD_EN] } },
    german: { customer: { subject: "Deine Anfrage wurde von Maya Lopez angenommen", lines: [`Am ${SAM_DE} ist dein Anruf mit Maya Lopez gebucht (30 Minuten).`, "10 Minuten davon kommen aus deiner Mitgliedszeit, jetzt zurückgelegt.", HELD_DE] } },
  },
  {
    what: "accepted, a call with nothing to hold",
    event: "accepted",
    setting: { booking: { totalCents: 0 } },
    english: { customer: { subject: "Maya Lopez accepted your request", lines: [`Your 30-minute call with Maya Lopez is booked for ${SAM_EN}.`, "This call is free."] } },
    german: { customer: { subject: "Deine Anfrage wurde von Maya Lopez angenommen", lines: [`Am ${SAM_DE} ist dein Anruf mit Maya Lopez gebucht (30 Minuten).`, "Dieser Anruf kostet nichts."] } },
  },
  {
    what: "accepted, with the short email that carries her calendar file",
    event: "accepted",
    setting: { files: true, calendarOpen: true },
    english: {
      customer: { subject: "Maya Lopez accepted your request", lines: [`Your 30-minute call with Maya Lopez is booked for ${SAM_EN}.`, HELD_EN] },
      host: { subject: `Call with Sam Reed, ${MAYA_EN}`, lines: ["Your 30-minute call with Sam Reed is booked. This email puts it into your calendar.", "Connect your calendar on your Account page and these emails stop."], link: CALL },
    },
    german: {
      customer: { subject: "Deine Anfrage wurde von Maya Lopez angenommen", lines: [`Am ${SAM_DE} ist dein Anruf mit Maya Lopez gebucht (30 Minuten).`, HELD_DE] },
      host: { subject: `${MAYA_DE}: Anruf mit Sam Reed`, lines: ["Dein Anruf mit Sam Reed (30 Minuten) ist gebucht. Diese E-Mail trägt ihn in deinen Kalender ein.", "Verbinde deinen Kalender auf deiner Kontoseite, dann hören diese E-Mails auf."], link: CALL },
    },
  },
  {
    what: "a time she kept for him, booked",
    event: "accepted",
    setting: { booking: { keptTimeId: "k1" } },
    english: {
      customer: { subject: "Your call with Maya Lopez is booked", lines: [`Your 30-minute call with Maya Lopez is booked for ${SAM_EN}.`, HELD_EN] },
      host: { subject: "Sam Reed booked the time you kept for them", lines: [`Your 30-minute call with Sam Reed is booked for ${MAYA_EN}.`, "You kept this time for them, so there was nothing for you to accept."] },
    },
    german: {
      customer: { subject: "Gebucht: dein Anruf mit Maya Lopez", lines: [`Am ${SAM_DE} ist dein Anruf mit Maya Lopez gebucht (30 Minuten).`, HELD_DE] },
      host: { subject: "Die für Sam Reed freigehaltene Zeit wurde gebucht", lines: [`Am ${MAYA_DE} ist dein Anruf mit Sam Reed gebucht (30 Minuten).`, "Du hattest diese Zeit freigehalten, also gab es für dich nichts anzunehmen."] },
    },
  },
  {
    what: "one of the times she proposed, booked",
    event: "accepted",
    setting: { booking: { keptTimeId: "k1" }, proposal: true },
    english: {
      customer: { subject: "Your call with Maya Lopez is booked", lines: [`Your 30-minute call with Maya Lopez is booked for ${SAM_EN}.`, HELD_EN] },
      host: { subject: "Sam Reed booked a time you proposed", lines: [`Your 30-minute call with Sam Reed is booked for ${MAYA_EN}.`, "They chose one of the times you proposed, so there was nothing for you to accept."] },
    },
    german: {
      customer: { subject: "Gebucht: dein Anruf mit Maya Lopez", lines: [`Am ${SAM_DE} ist dein Anruf mit Maya Lopez gebucht (30 Minuten).`, HELD_DE] },
      host: { subject: "Eine von dir vorgeschlagene Zeit wurde von Sam Reed gebucht", lines: [`Am ${MAYA_DE} ist dein Anruf mit Sam Reed gebucht (30 Minuten).`, "Es war eine der Zeiten, die du vorgeschlagen hast, also gab es für dich nichts anzunehmen."] },
    },
  },
  {
    what: "her own no",
    event: "declined",
    setting: { booking: { endedReason: DECLINED_BY_HOST } },
    english: { customer: { subject: "Maya Lopez could not take your request", lines: [`Maya Lopez could not make ${SAM_EN}. You are welcome to ask for another time. ${NOTHING_EN}`] } },
    german: { customer: { subject: "Deine Anfrage konnte Maya Lopez nicht annehmen", lines: [`Am ${SAM_DE} konnte Maya Lopez nicht. Frag gern nach einer anderen Zeit. ${NOTHING_DE}`] } },
  },
  {
    what: "ended because she is away: nobody said no",
    event: "declined",
    setting: { booking: { endedReason: HOST_AWAY } },
    english: { customer: { subject: "Maya Lopez could not take your request", lines: [`Maya Lopez is no longer available, so your request for ${SAM_EN} has ended. ${NOTHING_EN}`] } },
    german: { customer: { subject: "Deine Anfrage konnte Maya Lopez nicht annehmen", lines: [`Deine Anfrage für ${SAM_DE} ist beendet, denn Maya Lopez ist nicht mehr verfügbar. ${NOTHING_DE}`] } },
  },
  {
    what: "declined after her time was taken, with a card typed for this one call",
    event: "declined",
    setting: { booking: { endedReason: TIME_TAKEN, cardConsentVersion: null } },
    english: {
      customer: {
        subject: "Maya Lopez is no longer available at that time",
        lines: [`Your request for ${SAM_EN} cannot go ahead, because Maya Lopez is no longer available at that time. You are welcome to ask for a different time. Nothing was held or charged, and your card details have been removed.`],
      },
    },
    german: {
      customer: {
        subject: "Zu dieser Zeit ist Maya Lopez nicht mehr verfügbar",
        lines: [`Weil Maya Lopez zu dieser Zeit nicht mehr verfügbar ist, kann deine Anfrage für ${SAM_DE} nicht weitergehen. Frag gern nach einer anderen Zeit. Es wurde nichts reserviert oder abgebucht, und deine Kartendaten wurden gelöscht.`],
      },
    },
  },
  {
    what: "passed over: another request took her time, and he is told only that she is no longer available",
    event: "passed_over",
    setting: { booking: { endedReason: PASSED_OVER.anotherRequest } },
    english: { customer: { subject: "Maya Lopez is no longer available at that time", lines: [`Your request for ${SAM_EN} cannot go ahead, because Maya Lopez is no longer available at that time. You are welcome to ask for a different time. ${NOTHING_EN}`] } },
    german: { customer: { subject: "Zu dieser Zeit ist Maya Lopez nicht mehr verfügbar", lines: [`Weil Maya Lopez zu dieser Zeit nicht mehr verfügbar ist, kann deine Anfrage für ${SAM_DE} nicht weitergehen. Frag gern nach einer anderen Zeit. ${NOTHING_DE}`] } },
  },
  {
    what: "passed over: his member time was gone at her yes",
    event: "passed_over",
    setting: { booking: { endedReason: PASSED_OVER.memberTime } },
    english: { customer: { subject: "Your request to Maya Lopez has ended", lines: [`Your request for ${SAM_EN} has ended, because the member time for it was no longer there. You are welcome to ask again. ${NOTHING_EN}`] } },
    german: { customer: { subject: "Beendet: deine Anfrage an Maya Lopez", lines: [`Die Mitgliedszeit dafür war nicht mehr da, deshalb ist deine Anfrage für ${SAM_DE} beendet. Frag gern noch einmal. ${NOTHING_DE}`] } },
  },
  {
    what: "not answered in time",
    event: "ran_out",
    setting: { booking: { endedReason: NOT_ANSWERED } },
    english: { customer: { subject: "Your request to Maya Lopez was not answered in time", lines: [`Maya Lopez did not answer your request for ${SAM_EN} in time, so it has ended. You are welcome to ask again. ${NOTHING_EN}`] } },
    german: { customer: { subject: "Nicht rechtzeitig beantwortet: deine Anfrage an Maya Lopez", lines: [`Deine Anfrage für ${SAM_DE} ist beendet, weil Maya Lopez nicht rechtzeitig geantwortet hat. Frag gern noch einmal. ${NOTHING_DE}`] } },
  },
  {
    what: "left unanswered while her time was taken",
    event: "ran_out",
    setting: { booking: { endedReason: TIME_TAKEN } },
    english: { customer: { subject: "Maya Lopez is no longer available at that time", lines: [`Your request for ${SAM_EN} cannot go ahead, because Maya Lopez is no longer available at that time. You are welcome to ask for a different time. ${NOTHING_EN}`] } },
    german: { customer: { subject: "Zu dieser Zeit ist Maya Lopez nicht mehr verfügbar", lines: [`Weil Maya Lopez zu dieser Zeit nicht mehr verfügbar ist, kann deine Anfrage für ${SAM_DE} nicht weitergehen. Frag gern nach einer anderen Zeit. ${NOTHING_DE}`] } },
  },
  {
    what: "the hold could not be placed",
    event: "card_problem",
    english: { customer: { subject: "Your card needs your attention", lines: [`We could not place the hold for your call with Maya Lopez on ${SAM_EN}. Your bank may have refused it, or may want you to approve it.`, CONFIRM_EN] } },
    german: { customer: { subject: "Deine Karte braucht deine Aufmerksamkeit", lines: [`Für deinen Anruf mit Maya Lopez am ${SAM_DE} konnten wir den Betrag nicht reservieren. Vielleicht hat deine Bank abgelehnt, oder sie möchte deine Freigabe.`, CONFIRM_DE] } },
  },
  {
    what: "the one reminder before the cut-off",
    event: "card_reminder",
    english: { customer: { subject: "Reminder: your call with Maya Lopez still needs your card", lines: [`The hold for your call with Maya Lopez on ${SAM_EN} is still not in place.`, CONFIRM_EN], link: CALL } },
    german: { customer: { subject: "Erinnerung: Für deinen Anruf mit Maya Lopez fehlt noch deine Karte", lines: [`Für deinen Anruf mit Maya Lopez am ${SAM_DE} ist der Betrag noch immer nicht reserviert.`, CONFIRM_DE], link: CALL } },
  },
  {
    what: "cancelled because its money was not held in time, with a member's part paid back",
    event: "cancelled_unpaid",
    setting: { booking: { partMonthId: "m1", memberMinutes: 10, memberCents: 1234 }, money: "card" },
    english: {
      customer: { subject: "Your call with Maya Lopez was cancelled", lines: [`The hold for your call on ${SAM_EN} could not be placed in time, so the call was cancelled. Nothing was charged. The $12.34 of your membership that was set aside for it will be paid back to your card.`] },
      host: { subject: "Your call with Sam Reed was cancelled", lines: [`The price of the call on ${MAYA_EN} could not be held on the customer's card in time, so the call was cancelled. That time is open again.`] },
    },
    german: {
      customer: {
        subject: "Abgesagt: dein Anruf mit Maya Lopez",
        lines: [`Der Betrag für deinen Anruf am ${SAM_DE} konnte nicht rechtzeitig reserviert werden, deshalb wurde der Anruf abgesagt. Es wurde nichts abgebucht. Auf deine Karte werden die $12.34 deiner Mitgliedschaft zurückgezahlt, die dafür zurückgelegt waren.`],
      },
      host: { subject: "Abgesagt: dein Anruf mit Sam Reed", lines: [`Der Preis des Anrufs am ${MAYA_DE} konnte nicht rechtzeitig auf der Karte des Kunden reserviert werden, deshalb wurde der Anruf abgesagt. Diese Zeit ist wieder frei.`] },
    },
  },
  {
    what: "cancelled by its host, whose own calendar gets the cancellation; the member's part goes back",
    event: "cancelled_by_host",
    setting: { booking: { partMonthId: "m1", memberMinutes: 10, memberCents: 1234 }, money: "free", files: true },
    english: {
      customer: { subject: "Maya Lopez cancelled your call", lines: [`Your call on ${SAM_EN} was cancelled by Maya Lopez. You pay nothing. The member time for it is back in your membership.`] },
      host: { subject: `Cancelled: your call with Sam Reed, ${MAYA_EN}`, lines: [OWN_CANCEL_EN], link: CALL },
    },
    german: {
      customer: { subject: "Dein Anruf wurde von Maya Lopez abgesagt", lines: [`Maya Lopez hat deinen Anruf am ${SAM_DE} abgesagt. Du zahlst nichts. Die Mitgliedszeit dafür ist wieder in deiner Mitgliedschaft.`] },
      host: { subject: `Abgesagt: ${MAYA_DE}, dein Anruf mit Sam Reed`, lines: [OWN_CANCEL_DE], link: CALL },
    },
  },
  {
    what: "cancelled by its host while the month is disputed at the bank",
    event: "cancelled_by_host",
    setting: { booking: { partMonthId: "m1", memberMinutes: 10, memberCents: 1234 }, money: "kept" },
    english: {
      customer: {
        subject: "Maya Lopez cancelled your call",
        lines: [`Your call on ${SAM_EN} was cancelled by Maya Lopez. You pay nothing. This month's membership payment is frozen because of a dispute at your bank, so the time set aside for this call stays where it is while that lasts.`],
      },
    },
    german: {
      customer: {
        subject: "Dein Anruf wurde von Maya Lopez abgesagt",
        lines: [`Maya Lopez hat deinen Anruf am ${SAM_DE} abgesagt. Du zahlst nichts. Die Mitgliedszahlung dieses Monats ist wegen eines Streits bei deiner Bank eingefroren; die für diesen Anruf zurückgelegte Zeit bleibt so lange, wo sie ist.`],
      },
    },
  },
  {
    what: "cancelled by its customer, whose own calendar gets the cancellation",
    event: "cancelled_by_customer",
    setting: { files: true },
    english: {
      customer: { subject: `Cancelled: your call with Maya Lopez, ${SAM_EN}`, lines: [OWN_CANCEL_EN], link: CALL },
      host: { subject: "Sam Reed cancelled their call", lines: [`The call on ${MAYA_EN} was cancelled by Sam Reed. That time is open again.`] },
    },
    german: {
      customer: { subject: `Abgesagt: ${SAM_DE}, dein Anruf mit Maya Lopez`, lines: [OWN_CANCEL_DE], link: CALL },
      host: { subject: "Der Anruf wurde von Sam Reed abgesagt", lines: [`Sam Reed hat den Anruf am ${MAYA_DE} abgesagt. Diese Zeit ist wieder frei.`] },
    },
  },
  {
    what: "cancelled by the app",
    event: "cancelled_by_connect",
    english: {
      customer: { subject: "Your call was cancelled", lines: [`Your call with Maya Lopez on ${SAM_EN} was cancelled by ${APP_NAME}. You pay nothing.`] },
      host: { subject: "Your call was cancelled", lines: [`Your call with Sam Reed on ${MAYA_EN} was cancelled by ${APP_NAME}.`] },
    },
    german: {
      customer: { subject: "Dein Anruf wurde abgesagt", lines: [`${APP_NAME} hat deinen Anruf mit Maya Lopez am ${SAM_DE} abgesagt. Du zahlst nichts.`] },
      host: { subject: "Dein Anruf wurde abgesagt", lines: [`${APP_NAME} hat deinen Anruf mit Sam Reed am ${MAYA_DE} abgesagt.`] },
    },
  },

  // A call asked for right now.
  {
    what: "a call now, accepted",
    event: "accepted",
    setting: { booking: { source: "now" } },
    english: { customer: { subject: "Maya Lopez is ready for your call now", lines: ["Maya Lopez accepted. Your 30-minute call has started.", "This call is free."], link: CALL } },
    german: { customer: { subject: "Jetzt ist Maya Lopez bereit für deinen Anruf", lines: ["Dein Anruf (30 Minuten) hat begonnen: Maya Lopez hat angenommen.", "Dieser Anruf kostet nichts."], link: CALL } },
  },
  {
    what: "a call now that is paid for afterwards, accepted",
    event: "accepted",
    setting: { booking: { source: "now", payAfter: true } },
    english: { customer: { subject: "Maya Lopez is ready for your call now", lines: ["Maya Lopez accepted. Your call has started.", "Nothing is held on your card now. You are charged after the call, for the time you were both in it."], link: CALL } },
    german: {
      customer: { subject: "Jetzt ist Maya Lopez bereit für deinen Anruf", lines: ["Dein Anruf hat begonnen: Maya Lopez hat angenommen.", "Jetzt wird nichts auf deiner Karte reserviert. Abgebucht wird nach dem Anruf, für die Zeit, in der ihr beide darin wart."], link: CALL },
    },
  },
  {
    what: "a call now she could not take",
    event: "declined",
    setting: { booking: { source: "now", endedReason: DECLINED_BY_HOST } },
    english: { customer: { subject: "Maya Lopez could not take your call now", lines: [`Maya Lopez could not take your call right now. ${NOTHING_EN}`] } },
    german: { customer: { subject: "Gerade konnte Maya Lopez deinen Anruf nicht annehmen", lines: [`Im Moment konnte Maya Lopez deinen Anruf nicht annehmen. ${NOTHING_DE}`] } },
  },
  {
    what: "a call now that ended because she went offline",
    event: "ran_out",
    setting: { booking: { source: "now", endedReason: PASSED_OVER.taken } },
    english: { customer: { subject: "Maya Lopez could not take your call now", lines: [`Maya Lopez is no longer available, so your request has ended. ${NOTHING_EN}`] } },
    german: { customer: { subject: "Gerade konnte Maya Lopez deinen Anruf nicht annehmen", lines: [`Deine Anfrage ist beendet, denn Maya Lopez ist nicht mehr erreichbar. ${NOTHING_DE}`] } },
  },
  {
    what: "a call now she did not answer",
    event: "ran_out",
    setting: { booking: { source: "now", endedReason: NOT_ANSWERED } },
    english: { customer: { subject: "Maya Lopez could not take your call now", lines: [`Maya Lopez did not answer in time, so your request has ended. ${NOTHING_EN}`] } },
    german: { customer: { subject: "Gerade konnte Maya Lopez deinen Anruf nicht annehmen", lines: [`Deine Anfrage ist beendet, denn Maya Lopez hat nicht rechtzeitig geantwortet. ${NOTHING_DE}`] } },
  },
  {
    what: "a call now cancelled by its host",
    event: "cancelled_by_host",
    setting: { booking: { source: "now" } },
    english: { customer: { subject: "Maya Lopez cancelled your call", lines: ["Your call now with Maya Lopez was cancelled by Maya Lopez. You pay nothing."] } },
    german: { customer: { subject: "Dein Anruf wurde von Maya Lopez abgesagt", lines: ["Dein Sofort-Anruf mit Maya Lopez wurde von Maya Lopez abgesagt. Du zahlst nichts."] } },
  },
  {
    what: "a call now cancelled by its customer",
    event: "cancelled_by_customer",
    setting: { booking: { source: "now" } },
    english: { host: { subject: "Sam Reed cancelled their call", lines: ["The call now with Sam Reed was cancelled by Sam Reed."] } },
    german: { host: { subject: "Der Anruf wurde von Sam Reed abgesagt", lines: ["Der Sofort-Anruf mit Sam Reed wurde von Sam Reed abgesagt."] } },
  },
  {
    what: "a call now cancelled by the app",
    event: "cancelled_by_connect",
    setting: { booking: { source: "now" } },
    english: {
      customer: { subject: "Your call was cancelled", lines: [`Your call now with Maya Lopez was cancelled by ${APP_NAME}. You pay nothing.`] },
      host: { subject: "Your call was cancelled", lines: [`Your call now with Sam Reed was cancelled by ${APP_NAME}.`] },
    },
    german: {
      customer: { subject: "Dein Anruf wurde abgesagt", lines: [`${APP_NAME} hat deinen Sofort-Anruf mit Maya Lopez abgesagt. Du zahlst nichts.`] },
      host: { subject: "Dein Anruf wurde abgesagt", lines: [`${APP_NAME} hat deinen Sofort-Anruf mit Sam Reed abgesagt.`] },
    },
  },

  // A call booked from a membership.
  {
    what: "a member's booking",
    event: "member_booked",
    setting: { booking: { source: "member" } },
    english: {
      customer: {
        subject: "Your call with Maya Lopez is booked",
        lines: [`Your 30-minute call with Maya Lopez is booked for ${SAM_EN}.`, "It uses 30 minutes of your membership. Nothing more is charged for it.", "The booking's page shows until when you can cancel and get the time back."],
      },
      host: { subject: "Sam Reed booked a call with you", lines: [`Sam Reed is a member of yours and booked a 30-minute call for ${MAYA_EN}.`, "A member's booking is confirmed at once, so there is nothing for you to accept."] },
    },
    german: {
      customer: {
        subject: "Gebucht: dein Anruf mit Maya Lopez",
        lines: [`Am ${SAM_DE} ist dein Anruf mit Maya Lopez gebucht (30 Minuten).`, "Er verbraucht 30 Minuten deiner Mitgliedschaft. Mehr wird dafür nicht berechnet.", "Die Seite der Buchung zeigt, bis wann du absagen und die Zeit zurückbekommen kannst."],
      },
      host: { subject: "Ein Anruf mit dir wurde von Sam Reed gebucht", lines: [`Für ${MAYA_DE} hat dein Mitglied Sam Reed einen Anruf gebucht (30 Minuten).`, "Die Buchung eines Mitglieds gilt sofort, du musst also nichts annehmen."] },
    },
  },
  {
    what: "a member's booking that was not made, and kept no reason",
    event: "member_not_booked",
    setting: { booking: { source: "member" } },
    english: { customer: { subject: "Your call with Maya Lopez was not booked", lines: [`Your 30-minute call with Maya Lopez on ${SAM_EN} was not booked.`, "The booking could not be finished.", "No membership time was used for it."] } },
    german: { customer: { subject: "Nicht gebucht: dein Anruf mit Maya Lopez", lines: [`Am ${SAM_DE} wurde dein Anruf mit Maya Lopez (30 Minuten) nicht gebucht.`, "Die Buchung konnte nicht abgeschlossen werden.", "Dafür wurde keine Mitgliedszeit verbraucht."] } },
  },
  {
    what: "a member's booking that was not made: the reason it keeps in English is looked up, never rewritten",
    event: "member_not_booked",
    setting: { booking: { source: "member", endedReason: MEMBER_BOOK_PAGE.ended.membershipGone } },
    english: { customer: { subject: "Your call with Maya Lopez was not booked", lines: [`Your 30-minute call with Maya Lopez on ${SAM_EN} was not booked.`, "Your membership could no longer be booked from.", "No membership time was used for it."] } },
    german: {
      customer: { subject: "Nicht gebucht: dein Anruf mit Maya Lopez", lines: [`Am ${SAM_DE} wurde dein Anruf mit Maya Lopez (30 Minuten) nicht gebucht.`, "Aus deiner Mitgliedschaft konnte nicht mehr gebucht werden.", "Dafür wurde keine Mitgliedszeit verbraucht."] },
    },
  },
  {
    what: "a member's booking that was not made, with a reason nobody knows: it stays as it is kept",
    event: "member_not_booked",
    setting: { booking: { source: "member", endedReason: "something nobody knows" } },
    english: { customer: { subject: "Your call with Maya Lopez was not booked", lines: [`Your 30-minute call with Maya Lopez on ${SAM_EN} was not booked.`, "something nobody knows", "No membership time was used for it."] } },
    german: { customer: { subject: "Nicht gebucht: dein Anruf mit Maya Lopez", lines: [`Am ${SAM_DE} wurde dein Anruf mit Maya Lopez (30 Minuten) nicht gebucht.`, "something nobody knows", "Dafür wurde keine Mitgliedszeit verbraucht."] } },
  },
  {
    what: "a member's call cancelled by its host: the time is back and can be booked again",
    event: "cancelled_by_host",
    setting: { booking: { source: "member" }, money: "free" },
    english: { customer: { subject: "Maya Lopez cancelled your call", lines: [`Your call on ${SAM_EN} was cancelled by Maya Lopez.`, "The time for it is back in your membership and can be booked again."] } },
    german: { customer: { subject: "Dein Anruf wurde von Maya Lopez abgesagt", lines: [`Maya Lopez hat deinen Anruf am ${SAM_DE} abgesagt.`, "Die Zeit dafür ist wieder in deiner Mitgliedschaft und kann erneut gebucht werden."] } },
  },
  {
    what: "a member's call cancelled by a host who takes no calls for now: the email does not say she can be booked",
    event: "cancelled_by_host",
    setting: { booking: { source: "member" }, money: "free", paused: true },
    english: { customer: { subject: "Maya Lopez cancelled your call", lines: [`Your call on ${SAM_EN} was cancelled by Maya Lopez.`, "The time for it is back in your membership."] } },
    german: { customer: { subject: "Dein Anruf wurde von Maya Lopez abgesagt", lines: [`Maya Lopez hat deinen Anruf am ${SAM_DE} abgesagt.`, "Die Zeit dafür ist wieder in deiner Mitgliedschaft."] } },
  },
  {
    what: "a member's call cancelled by its customer",
    event: "cancelled_by_customer",
    setting: { booking: { source: "member" }, money: "used" },
    english: { host: { subject: "Sam Reed cancelled their call", lines: [`The call on ${MAYA_EN} was cancelled by Sam Reed. That time is open again.`] } },
    german: { host: { subject: "Der Anruf wurde von Sam Reed abgesagt", lines: [`Sam Reed hat den Anruf am ${MAYA_DE} abgesagt. Diese Zeit ist wieder frei.`] } },
  },
  {
    what: "a member's call cancelled by the app, paid back to the card",
    event: "cancelled_by_connect",
    setting: { booking: { source: "member" }, money: "card" },
    english: {
      customer: { subject: "Your call was cancelled", lines: [`Your call with Maya Lopez on ${SAM_EN} was cancelled by ${APP_NAME}.`, "The $50.00 of your membership that was set aside for it will be paid back to your card."] },
      host: { subject: "Your call was cancelled", lines: [`Your call with Sam Reed on ${MAYA_EN} was cancelled by ${APP_NAME}.`] },
    },
    german: {
      customer: { subject: "Dein Anruf wurde abgesagt", lines: [`${APP_NAME} hat deinen Anruf mit Maya Lopez am ${SAM_DE} abgesagt.`, "Auf deine Karte werden die $50.00 deiner Mitgliedschaft zurückgezahlt, die dafür zurückgelegt waren."] },
      host: { subject: "Dein Anruf wurde abgesagt", lines: [`${APP_NAME} hat deinen Anruf mit Sam Reed am ${MAYA_DE} abgesagt.`] },
    },
  },
];

describe("the emails of a booking: each of the two in their own language", () => {
  it("the day is written the German way for a German receiver, in their own time zone", () => {
    expect(SAM_EN).toBe(whenFor({ timeZone: "America/New_York" }, START));
    expect(MAYA_EN).toBe(whenFor({ timeZone: "America/Los_Angeles" }, START));
    expect(SAM_PAY_EN).toBe(whenFor({ timeZone: "America/New_York" }, PAY_BY));
    expect(SAM_DE).toContain("Montag");
    expect(SAM_DE).toContain("14:00");
    expect(MAYA_DE).toContain("11:00");
    expect(SAM_DE).not.toBe(SAM_EN);
  });

  it("one email whole, as it has always been written", async () => {
    const { customer } = await happened("accepted", { customer: null, host: null });
    expect(customer[0].subject).toBe("Maya Lopez accepted your request");
    expect(customer[0].body).toBe(
      "Hi Sam Reed,\n\nYour 30-minute call with Maya Lopez is booked for Monday, December 21 at 2:00 PM EST.\nThe booked price of $50.00 will be held on your card 2 days before the call (or immediately if the call is sooner). Your bank shows a held amount as pending: that is a hold, not a charge. You are charged after the call, for the time that counted.\n\nhttps://app.example.test/bookings/b1\n\n—\n" +
        `${APP_NAME} · questions: ${SUPPORT_EMAIL}`,
    );
  });

  for (const one of CASES) {
    describe(one.what, () => {
      it("two English receivers: to the letter what it was", async () => {
        for (const kept of [null, "en"] as const) {
          const written = await happened(one.event, { customer: kept, host: kept }, one.setting);
          expect(seen(written.customer)).toEqual(expected("en", "Sam Reed", one.english.customer));
          expect(seen(written.host)).toEqual(expected("en", "Maya L", one.english.host));
        }
      });

      it("a German customer and an English host: his email is German, hers English", async () => {
        const written = await happened(one.event, { customer: "de", host: "en" }, one.setting);
        expect(seen(written.customer)).toEqual(expected("de", "Sam Reed", one.german.customer));
        expect(seen(written.host)).toEqual(expected("en", "Maya L", one.english.host));
      });

      it("an English customer and a German host: his email is English, hers German", async () => {
        const written = await happened(one.event, { customer: null, host: "de" }, one.setting);
        expect(seen(written.customer)).toEqual(expected("en", "Sam Reed", one.english.customer));
        expect(seen(written.host)).toEqual(expected("de", "Maya L", one.german.host));
      });
    });
  }

  it("every event of the three kinds of call is tried above", () => {
    const tried = new Set(CASES.map((one) => `${one.setting?.booking?.source ?? "customer"}:${one.event}`));
    for (const event of ["accepted", "declined", "passed_over", "ran_out", "card_problem", "card_reminder", "cancelled_unpaid", "cancelled_by_host", "cancelled_by_customer", "cancelled_by_connect"]) expect(tried, event).toContain(`customer:${event}`);
    for (const event of ["accepted", "declined", "ran_out", "cancelled_by_host", "cancelled_by_customer", "cancelled_by_connect"]) expect(tried, event).toContain(`now:${event}`);
    for (const event of ["member_booked", "member_not_booked", "cancelled_by_host", "cancelled_by_customer", "cancelled_by_connect"]) expect(tried, event).toContain(`member:${event}`);
  });

  it("a request that was only sent writes no email, in any language", async () => {
    for (const source of ["customer", "now", "member"]) {
      const written = await happened("sent", { customer: "de", host: "de" }, { booking: { source } });
      expect([written.customer, written.host, written.messages]).toEqual([[], [], []]);
    }
  });

  it("a number chooses its form in the receiver's language: one minute of member time", async () => {
    const setting = { booking: { partMonthId: "m1", memberMinutes: 1, memberCents: 100 } };
    expect((await happened("accepted", { customer: null, host: null }, setting)).customer[0].body).toContain("\n1 minute of it is from your member time, set aside now.\n");
    expect((await happened("accepted", { customer: "de", host: null }, setting)).customer[0].body).toContain("\n1 Minute davon kommt aus deiner Mitgliedszeit, jetzt zurückgelegt.\n");
    // No member minutes: no such line.
    expect((await happened("accepted", { customer: null, host: null }, { booking: { partMonthId: "m1", memberMinutes: 0 } })).customer[0].body).not.toContain("member time");
  });

  it("a request that ended is kept as a message, in the customer's language, with the email's words", async () => {
    const setting = { booking: { endedReason: DECLINED_BY_HOST } };
    const english = await happened("declined", { customer: null, host: "de" }, setting);
    expect(english.messages).toEqual([{ userId: "c1", subject: "Maya Lopez could not take your request", body: `Maya Lopez could not make ${SAM_EN}. You are welcome to ask for another time. ${NOTHING_EN}`, key: "declined:b1:customer" }]);
    const germanOne = await happened("declined", { customer: "de", host: null }, setting);
    expect(germanOne.messages).toEqual([{ userId: "c1", subject: "Deine Anfrage konnte Maya Lopez nicht annehmen", body: `Am ${SAM_DE} konnte Maya Lopez nicht. Frag gern nach einer anderen Zeit. ${NOTHING_DE}`, key: "declined:b1:customer" }]);
    // A call now that ended is no message.
    expect((await happened("declined", { customer: "de", host: null }, { booking: { source: "now" } })).messages).toEqual([]);
  });

  it("which reason a request keeps is decided by its name: every reason but her own no reads as \"no longer available\"", async () => {
    for (const reason of [null, HOST_AWAY, PASSED_OVER.taken, "something nobody knows"]) {
      const written = await happened("declined", { customer: null, host: null }, { booking: { endedReason: reason } });
      expect(written.customer[0].body, String(reason)).toContain(`Maya Lopez is no longer available, so your request for ${SAM_EN} has ended.`);
    }
    expect(DECLINED_BY_HOST).toBe("declined by the host");
  });

  it("a name that holds an email address is not written in the two short calendar emails: the stand-in follows the sentence's language", async () => {
    // Her page's name is an address: the customer's own-cancel email says "your host".
    const english = await happened("cancelled_by_customer", { customer: null, host: null }, { files: true, displayName: "maya@example.test" });
    expect(english.customer[0].subject).toBe(`Cancelled: your call with your host, ${SAM_EN}`);
    const germanOne = await happened("cancelled_by_customer", { customer: "de", host: null }, { files: true, displayName: "maya@example.test" });
    expect(germanOne.customer[0].subject).toBe(`Abgesagt: ${SAM_DE}, dein Anruf mit deine Gastgeberin`);
    // His name is an address: her calendar email says "your customer".
    const toHost = await happened("accepted", { customer: null, host: null }, { files: true, customerName: "sam@example.test" });
    expect(toHost.host[0].subject).toBe(`Call with your customer, ${MAYA_EN}`);
    expect(toHost.host[0].body).toContain("Your 30-minute call with your customer is booked. This email puts it into your calendar.");
    const toGermanHost = await happened("accepted", { customer: null, host: "de" }, { files: true, customerName: "sam@example.test" });
    expect(toGermanHost.host[0].subject).toBe(`${MAYA_DE}: Anruf mit dein Kunde`);
    expect(toGermanHost.host[0].body).toContain("Dein Anruf mit dein Kunde (30 Minuten) ist gebucht.");
  });

  it("the person handed to the calendar file carries their own language, and the file goes with their email", async () => {
    const written = await happened("accepted", { customer: "de", host: null }, { files: true });
    expect(written.customer[0].calendarFile).toBe("FILE:customer:invitation:de");
    expect(written.host[0].calendarFile).toBe("FILE:host:invitation:null");
  });

  it("a language the founder has not opened is not written in: English, to the letter", async () => {
    set.open = [];
    const written = await happened("cancelled_unpaid", { customer: "de", host: "de" });
    expect(seen(written.customer)).toEqual(expected("en", "Sam Reed", { subject: "Your call with Maya Lopez was cancelled", lines: [`The hold for your call on ${SAM_EN} could not be placed in time, so the call was cancelled. Nothing was charged.`] }));
    expect(seen(written.host)).toEqual(expected("en", "Maya L", { subject: "Your call with Sam Reed was cancelled", lines: [`The price of the call on ${MAYA_EN} could not be held on the customer's card in time, so the call was cancelled. That time is open again.`] }));
  });

  it("a round of translating that left the \"-terms\" area out: those sentences are English whole, their day too", async () => {
    german.terms = false;
    const written = await happened("card_problem", { customer: "de", host: null });
    expect(seen(written.customer)).toEqual(
      expected("de", "Sam Reed", {
        subject: "Deine Karte braucht deine Aufmerksamkeit",
        lines: [`We could not place the hold for your call with Maya Lopez on ${SAM_EN}. Your bank may have refused it, or may want you to approve it.`, CONFIRM_EN],
      }),
    );
    // A paragraph of sentences chosen one by one: the German one keeps its German day, the English one beside it is English.
    const ended = await happened("declined", { customer: "de", host: null }, { booking: { endedReason: DECLINED_BY_HOST } });
    expect(ended.customer[0].body).toContain(`Am ${SAM_DE} konnte Maya Lopez nicht. Frag gern nach einer anderen Zeit. ${NOTHING_EN}`);
  });

  it("the notifications for phones are asked for as before: the event, never words", async () => {
    await happened("accepted", { customer: "de", host: null });
    expect(step.notices).toEqual([{ to: "c1", kind: "request_answered", key: "accepted:b1:customer", aboutId: "b1", variant: "accepted", expiresAt: START }]);
  });
});

describe("a payment that is owed after a call paid for afterwards", () => {
  const owed = async (customer: Kept, host: Kept, booking: Record<string, unknown> = {}) => {
    answers(schema.user, [maya(host), sam(customer)]);
    answers(schema.hostProfiles, [{ displayName: "Maya Lopez" }]);
    await queueOwedEmails(fakeDb as never, { ...BOOKING, ...booking } as unknown as Booking, 250);
    const { emails } = taken();
    return emails.map((email) => [email.to, email.subject, email.body]);
  };
  const EN_CUSTOMER: Said = {
    subject: "Your payment for a call did not go through",
    lines: [
      `Your card could not be charged for your call with Maya Lopez on ${SAM_EN}. You owe $2.50 for it.`,
      `Until it is paid, you cannot ask for or book a new call on ${APP_NAME}. Please open the call's page and pay there, with the same card or another one. As soon as it is paid, you can ask for calls again.`,
    ],
    link: CALL,
  };
  const EN_HOST: Said = {
    subject: "The payment for your call did not go through",
    lines: [
      `The customer's card could not be charged for your call on ${MAYA_EN} ($2.50).`,
      `They cannot ask for or book a new call on ${APP_NAME} until they have paid. If they pay, you are paid for this call as for any other. If they do not, you are not paid for it: a call now is paid for after the call, and ${APP_NAME} does not pay in the customer's place.`,
    ],
    link: CALL,
  };
  const DE_CUSTOMER: Said = {
    subject: "Deine Zahlung für einen Anruf ist nicht durchgegangen",
    lines: [
      `Für deinen Anruf mit Maya Lopez am ${SAM_DE} konnte deine Karte nicht belastet werden. Du schuldest dafür $2.50.`,
      `Bis das bezahlt ist, kannst du auf ${APP_NAME} keinen neuen Anruf anfragen oder buchen. Bitte öffne die Seite des Anrufs und zahle dort, mit derselben Karte oder einer anderen. Sobald es bezahlt ist, kannst du wieder Anrufe anfragen.`,
    ],
    link: CALL,
  };
  const DE_HOST: Said = {
    subject: "Die Zahlung für deinen Anruf ist nicht durchgegangen",
    lines: [
      `Für deinen Anruf am ${MAYA_DE} konnte die Karte des Kunden nicht belastet werden ($2.50).`,
      `Bis zur Zahlung kann der Kunde auf ${APP_NAME} keinen neuen Anruf anfragen oder buchen. Zahlt er, wirst du für diesen Anruf bezahlt wie für jeden anderen. Zahlt er nicht, wirst du dafür nicht bezahlt: Ein Sofort-Anruf wird nach dem Anruf bezahlt, und ${APP_NAME} zahlt nicht anstelle des Kunden.`,
    ],
    link: CALL,
  };

  it("two English receivers: to the letter what it was", async () => {
    expect(await owed(null, null)).toEqual([
      ["sam@example.test", EN_CUSTOMER.subject, whole("en", "Sam Reed", EN_CUSTOMER)],
      ["maya@example.test", EN_HOST.subject, whole("en", "Maya L", EN_HOST)],
    ]);
  });

  it("a call priced in Australian dollars: both read the amount with its money (plans/182, part 14)", async () => {
    // A booking in US dollars, said so or not said at all (a row from before there were moneys): to the letter what it was.
    expect(await owed(null, null, { currency: "usd" })).toEqual(await owed(null, null));
    const [toCustomer, toHost] = await owed(null, null, { currency: "aud" });
    expect(toCustomer[2]).toBe(whole("en", "Sam Reed", { ...EN_CUSTOMER, lines: [EN_CUSTOMER.lines[0].replace("You owe $2.50 for it.", "You owe A$2.50 for it."), EN_CUSTOMER.lines[1]] }));
    expect(toHost[2]).toBe(whole("en", "Maya L", { ...EN_HOST, lines: [EN_HOST.lines[0].replace("($2.50)", "(A$2.50)"), EN_HOST.lines[1]] }));
    // Nowhere a bare "$2.50" any more.
    for (const body of [toCustomer[2], toHost[2]]) expect(body.replaceAll("A$2.50", "")).not.toContain("$2.50");
  });

  it("each of the two in their own language", async () => {
    expect(await owed("de", null)).toEqual([
      ["sam@example.test", DE_CUSTOMER.subject, whole("de", "Sam Reed", DE_CUSTOMER)],
      ["maya@example.test", EN_HOST.subject, whole("en", "Maya L", EN_HOST)],
    ]);
    expect(await owed("en", "de")).toEqual([
      ["sam@example.test", EN_CUSTOMER.subject, whole("en", "Sam Reed", EN_CUSTOMER)],
      ["maya@example.test", DE_HOST.subject, whole("de", "Maya L", DE_HOST)],
    ]);
  });
});

describe("the helper's email to a host about new requests", () => {
  const BY = new Date("2026-12-19T20:00:00Z");
  const BY_EN = "Saturday, December 19 at 12:00 PM PST";
  const BY_DE = momentWritten({ timeZone: "America/Los_Angeles" }, "de", BY);
  const told = async (language: Kept, deadlines: Array<Date | null>, idStand = "passed", payoutsOpen = false) => {
    set.idStand = idStand;
    set.payoutsOpen = payoutsOpen;
    answers(schema.bookings, [{ hostId: "h1" }], []);
    answers(schema.calls, []);
    answers(schema.emailOutbox, []);
    answers("update:bookings", deadlines.map((respondBy) => ({ respondBy })));
    answers(schema.user, [maya(language)]);
    await tellHostsAboutNewRequests(NOW);
    const { emails } = taken();
    expect(emails).toHaveLength(1);
    expect(emails[0].to).toBe("maya@example.test");
    return [emails[0].subject, emails[0].body];
  };
  const ID_LINK = `${SITE}/identity?next=%2Fhost%2Frequests`;

  it("an English host: to the letter what it was, for one request and for several", async () => {
    expect(BY_EN).toBe(whenFor({ timeZone: "America/Los_Angeles" }, BY));
    expect(await told(null, [BY])).toEqual([
      "You have a new call request",
      ["Hi Maya L,", "", "Someone has asked you for a call.", `The first one needs your answer by ${BY_EN}. A request you do not answer in time ends by itself.`, "Several people may ask for the same time. You choose who you take.", "", `${SITE}/host/requests`].join("\n"),
    ]);
    // No deadline among them: an empty line stands where the deadline's sentence would. No footer, as before.
    expect(await told("en", [null, null, null])).toEqual(["You have 3 new call requests", ["Hi Maya L,", "", "3 people have asked you for a call.", "", "Several people may ask for the same time. You choose who you take.", "", `${SITE}/host/requests`].join("\n")]);
    // The soonest deadline is the one named.
    expect((await told(null, [new Date("2026-12-20T04:30:00Z"), BY]))[1]).toContain(`The first one needs your answer by ${BY_EN}.`);
  });

  // plans/176-two-steps-to-start.md: the email names what is missing of the two, her ID check and her payouts. The
  // one button for it is on her requests, whose address stands right above.
  it("an English host who cannot accept yet: the line for what is missing, to the letter", async () => {
    const before = ["Hi Maya L,", "", "Someone has asked you for a call.", "", "Several people may ask for the same time. You choose who you take.", "", `${SITE}/host/requests`, ""];
    expect((await told(null, [null], "to_do", true))[1]).toBe([...before, "Before you can accept it, confirm your ID and set up payouts. The button is on that page."].join("\n"));
    expect((await told(null, [null], "to_do"))[1]).toBe([...before, "Before you can accept it, confirm your ID. The button is on that page."].join("\n"));
    expect((await told(null, [null], "passed", true))[1]).toBe([...before, "Before you can accept it, your payout setup has to be finished. The button is on that page."].join("\n"));
    // A check that is under way: the payout form is what she can do meanwhile; with her payouts done, where the check stands.
    expect((await told(null, [null], "pending", true))[1]).toBe([...before, "Before you can accept it, your payout setup has to be finished. The button is on that page."].join("\n"));
    // No tries left comes first: no button helps with that.
    expect((await told(null, [null], "no_tries", true))[1]).toBe([...before, "Before you can accept it, you need to confirm who you are, and you have used all 3 tries of the ID check. Please write to us."].join("\n"));
    expect((await told(null, [null], "pending"))[1]).toBe([...before, "Before you can accept it, your ID check has to be finished. See where it stands:", ID_LINK].join("\n"));
    expect((await told(null, [null], "no_tries"))[1]).toBe([...before, "Before you can accept it, you need to confirm who you are, and you have used all 3 tries of the ID check. Please write to us."].join("\n"));
  });

  it("a German host: her sentences, the number's form and the day in German", async () => {
    expect(await told("de", [BY])).toEqual([
      "Du hast eine neue Anfrage",
      ["Hallo Maya L,", "", "Jemand möchte einen Anruf mit dir.", `Bis ${BY_DE} braucht die erste deine Antwort. Eine Anfrage, die du nicht rechtzeitig beantwortest, endet von selbst.`, "Mehrere können dieselbe Zeit anfragen. Du wählst, wen du nimmst.", "", `${SITE}/host/requests`].join("\n"),
    ]);
    expect(await told("de", [null, null, null], "no_tries")).toEqual([
      "Du hast 3 neue Anfragen",
      [
        "Hallo Maya L,",
        "",
        "3 Personen möchten einen Anruf mit dir.",
        "",
        "Mehrere können dieselbe Zeit anfragen. Du wählst, wen du nimmst.",
        "",
        `${SITE}/host/requests`,
        "",
        "Bevor du annehmen kannst, musst du bestätigen, wer du bist, und du hast alle 3 Versuche der Ausweisprüfung verbraucht. Bitte schreib uns.",
      ].join("\n"),
    ]);
    expect((await told("de", [null], "to_do"))[1]).toMatch(/\n\nBevor du annehmen kannst, bestätige deinen Ausweis\. Den Knopf dafür findest du auf dieser Seite\.$/);
    expect((await told("de", [null], "to_do", true))[1]).toMatch(/\n\nBevor du annehmen kannst, bestätige deinen Ausweis und richte Auszahlungen ein\. Den Knopf dafür findest du auf dieser Seite\.$/);
    expect((await told("de", [null], "pending"))[1]).toContain(`\n\nBevor du annehmen kannst, muss deine Ausweisprüfung abgeschlossen sein. Sieh nach, wo sie steht:\n${ID_LINK}`);
  });

  it("the notification for her phones is asked for as before", async () => {
    await told("de", [BY]);
    expect(step.notices).toEqual([{ to: "h1", kind: "requests_waiting", key: `requests:h1:${NOW.getTime()}`, aboutId: "h1", variant: NOW.toISOString(), expiresAt: BY }]);
  });
});
