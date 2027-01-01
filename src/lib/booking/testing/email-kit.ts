/**
 * For the unit tests of the emails about bookings, requests and reminders only
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5b): a database step that is stood in for,
 * and a made-up German for every sentence of those emails.
 *
 * No language has a translation of these emails yet, and a test must not wait for one. So the German here is made
 * up: every sentence of the two areas, most with their blanks in another place than English has them, so that a
 * test sees an email put together from the RECEIVER's sentences and not from English ones with German words in
 * between. It is never read outside a test.
 */
import * as schema from "@/db/schema";
import { sentencesOf, translated } from "@/lib/home/translated";

/** What a stood-in step read and wrote. */
export const step = {
  /** What each read answers with, by its table: one answer after the other, the last one for every further read. */
  canned: new Map<unknown, unknown[][]>(),
  written: [] as Array<{ table: string; values: Record<string, unknown> }>,
  /** The notifications for phones that were asked for: the event, never words. */
  notices: [] as Array<Record<string, unknown>>,
};

const NAMES = new Map<unknown, string>([
  [schema.user, "user"],
  [schema.hostProfiles, "hostProfiles"],
  [schema.keptTimes, "keptTimes"],
  [schema.emailOutbox, "email"],
  [schema.messages, "messages"],
  [schema.bookings, "bookings"],
  [schema.calls, "calls"],
]);

function answerOf(table: unknown, kind: "select" | "update"): unknown[] {
  const queue = step.canned.get(kind === "select" ? table : `update:${NAMES.get(table)}`);
  if (!queue || queue.length === 0) throw new Error(`a test read "${NAMES.get(table) ?? "?"}" (${kind}) and was handed no answer for it`);
  return queue.length > 1 ? queue.shift()! : queue[0];
}

/** A read: every further step of it (`where`, `limit`, a join) is taken and forgotten, and awaiting it gives the table's answer. */
function reading(table: unknown) {
  const one: Record<string, unknown> = {};
  for (const further of ["where", "limit", "leftJoin", "innerJoin", "for", "orderBy"]) one[further] = () => one;
  one.then = (done: (rows: unknown) => unknown, failed: (error: unknown) => unknown) => Promise.resolve().then(() => answerOf(table, "select")).then(done, failed);
  return one;
}

/** The database, and a step of it, stood in for: reads answer from `step.canned`, writes are kept in `step.written`. */
export const fakeDb: Record<string, unknown> = {
  select: () => ({ from: (table: unknown) => reading(table) }),
  selectDistinct: () => ({ from: (table: unknown) => reading(table) }),
  insert: (table: unknown) => ({
    values: (values: Record<string, unknown>) => {
      step.written.push({ table: NAMES.get(table) ?? "?", values });
      return { onConflictDoNothing: () => ({ returning: async () => [{ id: "made" }], then: (done: (value: unknown) => unknown) => Promise.resolve(undefined).then(done) }) };
    },
  }),
  update: (table: unknown) => ({ set: () => ({ where: () => ({ returning: async () => answerOf(table, "update") }) }) }),
};
fakeDb.transaction = async (work: (tx: unknown) => Promise<unknown>) => work(fakeDb);

/** Says what a read of this table answers with: one answer for each read in turn, the last one for every further read. */
export function answers(table: unknown, ...rows: unknown[][]): void {
  step.canned.set(table, rows);
}

/** Forgets everything read and written: before each test. */
export function freshStep(): void {
  step.canned.clear();
  step.written.length = 0;
  step.notices.length = 0;
}

export type WrittenEmail = { to: string; subject: string; body: string; dedupeKey: string; expiresAt: Date | null; calendarFile: string | null; headers: string | null };

/** The emails and the messages that were written, taken out of the step. */
export function taken(): { emails: WrittenEmail[]; messages: Array<{ userId: string; subject: string; body: string; key: string }> } {
  const of = (table: string) => step.written.filter((one) => one.table === table).map((one) => one.values);
  const found = { emails: of("email") as WrittenEmail[], messages: of("messages") as Array<{ userId: string; subject: string; body: string; key: string }> };
  step.written.length = 0;
  return found;
}

/** Which made-up German a test wants: `terms: false` is a round of translating that left the "-terms" area out. */
export const german = { terms: true };

/**
 * The made-up German, by area and by the sentence's name. The frame's greeting and last lines, "your host", "your
 * customer" and the two sentences of a member's booking that these emails read from other areas are here too.
 */
export const MADE_UP_GERMAN: Record<string, Record<string, string>> = {
  "email-frame": { hi: "Hallo {name},", footer: "Fragen an {supportEmail} · {app}", stopReminders: "{url} schaltet Erinnerungen ab." },
  membership: { yourHost: "deine Gastgeberin" },
  "delete-account": { yourCustomer: "dein Kunde" },
  "member-time": { nothingUsed: "Dafür wurde keine Mitgliedszeit verbraucht." },
  "member-book": { "ended.membershipGone": "Aus deiner Mitgliedschaft konnte nicht mehr gebucht werden." },
  "booking-email": {
    calendarSubject: "{when}: Anruf mit {name}",
    calendarBooked: "Dein Anruf mit {name} ({minutes, plural, one {# Minute} other {# Minuten}}) ist gebucht. Diese E-Mail trägt ihn in deinen Kalender ein.",
    calendarConnect: "Verbinde deinen Kalender auf deiner Kontoseite, dann hören diese E-Mails auf.",
    ownCancelSubject: "Abgesagt: {when}, dein Anruf mit {name}",
    ownCancel: "Du hast diesen Anruf abgesagt. Diese E-Mail nimmt ihn aus deinem Kalender.",
    acceptedSubject: "Deine Anfrage wurde von {host} angenommen",
    bookedSubject: "Gebucht: dein Anruf mit {host}",
    bookedFor: "Am {when} ist dein Anruf mit {name} gebucht ({minutes, plural, one {# Minute} other {# Minuten}}).",
    bookedProposedSubject: "Eine von dir vorgeschlagene Zeit wurde von {name} gebucht",
    bookedProposed: "Es war eine der Zeiten, die du vorgeschlagen hast, also gab es für dich nichts anzunehmen.",
    bookedKeptSubject: "Die für {name} freigehaltene Zeit wurde gebucht",
    bookedKept: "Du hattest diese Zeit freigehalten, also gab es für dich nichts anzunehmen.",
    memberBookedSubject: "Ein Anruf mit dir wurde von {name} gebucht",
    memberBooked: "Für {when} hat dein Mitglied {name} einen Anruf gebucht ({minutes, plural, one {# Minute} other {# Minuten}}).",
    memberBookedAtOnce: "Die Buchung eines Mitglieds gilt sofort, du musst also nichts annehmen.",
    notBookedSubject: "Nicht gebucht: dein Anruf mit {host}",
    notBooked: "Am {when} wurde dein Anruf mit {host} ({minutes, plural, one {# Minute} other {# Minuten}}) nicht gebucht.",
    notFinished: "Die Buchung konnte nicht abgeschlossen werden.",
    nowReadySubject: "Jetzt ist {host} bereit für deinen Anruf",
    nowStarted: "Dein Anruf ({minutes, plural, one {# Minute} other {# Minuten}}) hat begonnen: {host} hat angenommen.",
    nowStartedPayAfter: "Dein Anruf hat begonnen: {host} hat angenommen.",
    nowNoSubject: "Gerade konnte {host} deinen Anruf nicht annehmen",
    nowDeclined: "Im Moment konnte {host} deinen Anruf nicht annehmen.",
    nowGone: "Deine Anfrage ist beendet, denn {host} ist nicht mehr erreichbar.",
    nowNotAnswered: "Deine Anfrage ist beendet, denn {host} hat nicht rechtzeitig geantwortet.",
    goneSubject: "Zu dieser Zeit ist {host} nicht mehr verfügbar",
    goneAtThatTime: "Weil {host} zu dieser Zeit nicht mehr verfügbar ist, kann deine Anfrage für {when} nicht weitergehen. Frag gern nach einer anderen Zeit.",
    noSubject: "Deine Anfrage konnte {host} nicht annehmen",
    hostGone: "Deine Anfrage für {when} ist beendet, denn {host} ist nicht mehr verfügbar.",
    couldNotMake: "Am {when} konnte {host} nicht. Frag gern nach einer anderen Zeit.",
    endedSubject: "Beendet: deine Anfrage an {host}",
    memberTimeGone: "Die Mitgliedszeit dafür war nicht mehr da, deshalb ist deine Anfrage für {when} beendet.",
    notAnsweredSubject: "Nicht rechtzeitig beantwortet: deine Anfrage an {host}",
    notAnswered: "Deine Anfrage für {when} ist beendet, weil {host} nicht rechtzeitig geantwortet hat.",
    askAgain: "Frag gern noch einmal.",
    cardSubject: "Deine Karte braucht deine Aufmerksamkeit",
    cardReminderSubject: "Erinnerung: Für deinen Anruf mit {host} fehlt noch deine Karte",
    unpaidSubject: "Abgesagt: dein Anruf mit {name}",
    hostCancelledSubject: "Dein Anruf wurde von {host} abgesagt",
    hostCancelled: "{host} hat deinen Anruf am {when} abgesagt.",
    nowHostCancelled: "Dein Sofort-Anruf mit {host} wurde von {host} abgesagt.",
    customerCancelledSubject: "Der Anruf wurde von {name} abgesagt",
    customerCancelled: "{name} hat den Anruf am {when} abgesagt.",
    nowCustomerCancelled: "Der Sofort-Anruf mit {name} wurde von {name} abgesagt.",
    timeOpenAgain: "Diese Zeit ist wieder frei.",
    appCancelledSubject: "Dein Anruf wurde abgesagt",
    appCancelled: "{app} hat deinen Anruf mit {name} am {when} abgesagt.",
    nowAppCancelled: "{app} hat deinen Sofort-Anruf mit {name} abgesagt.",
    owedSubject: "Deine Zahlung für einen Anruf ist nicht durchgegangen",
    owedHostSubject: "Die Zahlung für deinen Anruf ist nicht durchgegangen",
    requestsSubject: "{count, plural, one {Du hast eine neue Anfrage} other {Du hast # neue Anfragen}}",
    requestsAsked: "{count, plural, one {Jemand möchte einen Anruf mit dir.} other {# Personen möchten einen Anruf mit dir.}}",
    requestsChoose: "Mehrere können dieselbe Zeit anfragen. Du wählst, wen du nimmst.",
    tomorrowSubject: "Morgen: dein Anruf mit {name}",
    openSubject: "Dein Raum ist offen: Anruf mit {name}",
    hourSubjectToday: "Heute um {time} hast du einen Anruf mit {name}",
    hourSubject: "Um {time} hast du einen Anruf mit {name}",
    reminderLead: "Zur Erinnerung: Am {when} ist dein Anruf mit {name} ({minutes, plural, one {# Minute} other {# Minuten}}).",
    openLead: "Der Anruf beginnt am {when}. Der Raum für deinen Anruf mit {name} ({minutes, plural, one {# Minute} other {# Minuten}}) ist jetzt offen.",
    joinHere: "Hier geht es hinein: {link}",
    expiringSubject: "Eine Anfrage läuft bald ab",
  },
  "booking-email-terms": {
    nothingHeld: "Es wurde nichts reserviert oder abgebucht.",
    nothingHeldCardRemoved: "Es wurde nichts reserviert oder abgebucht, und deine Kartendaten wurden gelöscht.",
    youPayNothing: "Du zahlst nichts.",
    partTimeBack: "Die Mitgliedszeit dafür ist wieder in deiner Mitgliedschaft.",
    setAsidePaidBack: "Auf deine Karte werden die {amount} deiner Mitgliedschaft zurückgezahlt, die dafür zurückgelegt waren.",
    monthFrozen: "Die Mitgliedszahlung dieses Monats ist wegen eines Streits bei deiner Bank eingefroren; die für diesen Anruf zurückgelegte Zeit bleibt so lange, wo sie ist.",
    timeBack: "Die Zeit dafür ist wieder in deiner Mitgliedschaft.",
    timeBackBookable: "Die Zeit dafür ist wieder in deiner Mitgliedschaft und kann erneut gebucht werden.",
    memberUses: "Er verbraucht {minutes, plural, one {# Minute} other {# Minuten}} deiner Mitgliedschaft. Mehr wird dafür nicht berechnet.",
    memberCancelPage: "Die Seite der Buchung zeigt, bis wann du absagen und die Zeit zurückbekommen kannst.",
    partFromMember: "{minutes, plural, one {# Minute davon kommt} other {# Minuten davon kommen}} aus deiner Mitgliedszeit, jetzt zurückgelegt.",
    heldBefore: "2 Tage vor dem Anruf (oder sofort, wenn er früher ist) wird der gebuchte Preis von {amount} auf deiner Karte reserviert.",
    holdNotCharge: "Deine Bank zeigt einen reservierten Betrag als vorgemerkt: Das ist eine Reservierung, keine Abbuchung.",
    chargedAfter: "Abgebucht wird nach dem Anruf, für die Zeit, die gezählt hat.",
    callFree: "Dieser Anruf kostet nichts.",
    nowNothingHeld: "Jetzt wird nichts auf deiner Karte reserviert. Abgebucht wird nach dem Anruf, für die Zeit, in der ihr beide darin wart.",
    cardNotHeld: "Für deinen Anruf mit {host} am {when} konnten wir den Betrag nicht reservieren. Vielleicht hat deine Bank abgelehnt, oder sie möchte deine Freigabe.",
    cardStillNotHeld: "Für deinen Anruf mit {host} am {when} ist der Betrag noch immer nicht reserviert.",
    cardConfirmBefore: "Bitte öffne vor {when} die Seite des Anrufs und bestätige dort deine Karte. Ist das Geld bis dahin nicht reserviert, wird der Anruf kostenlos für dich abgesagt.",
    unpaidCustomer: "Der Betrag für deinen Anruf am {when} konnte nicht rechtzeitig reserviert werden, deshalb wurde der Anruf abgesagt. Es wurde nichts abgebucht.",
    unpaidHost: "Der Preis des Anrufs am {when} konnte nicht rechtzeitig auf der Karte des Kunden reserviert werden, deshalb wurde der Anruf abgesagt.",
    owedCustomer: "Für deinen Anruf mit {host} am {when} konnte deine Karte nicht belastet werden. Du schuldest dafür {amount}.",
    owedUntilPaid: "Bis das bezahlt ist, kannst du auf {app} keinen neuen Anruf anfragen oder buchen. Bitte öffne die Seite des Anrufs und zahle dort, mit derselben Karte oder einer anderen. Sobald es bezahlt ist, kannst du wieder Anrufe anfragen.",
    owedHost: "Für deinen Anruf am {when} konnte die Karte des Kunden nicht belastet werden ({amount}).",
    owedHostPaid: "Bis zur Zahlung kann der Kunde auf {app} keinen neuen Anruf anfragen oder buchen. Zahlt er, wirst du für diesen Anruf bezahlt wie für jeden anderen. Zahlt er nicht, wirst du dafür nicht bezahlt: Ein Sofort-Anruf wird nach dem Anruf bezahlt, und {app} zahlt nicht anstelle des Kunden.",
    requestsFirstBy: "Bis {when} braucht die erste deine Antwort. Eine Anfrage, die du nicht rechtzeitig beantwortest, endet von selbst.",
    expiring: "Bis {by} braucht eine Anfrage für einen Anruf am {when} ({minutes, plural, one {# Minute} other {# Minuten}}) deine Antwort. Antwortest du bis dahin nicht, endet sie von selbst.",
    setupBoth: "Bevor du annehmen kannst, bestätige deinen Ausweis und richte Auszahlungen ein. Den Knopf dafür findest du auf dieser Seite.",
    idNeeded: "Bevor du annehmen kannst, bestätige deinen Ausweis. Den Knopf dafür findest du auf dieser Seite.",
    setupPayouts: "Bevor du annehmen kannst, muss deine Auszahlungseinrichtung abgeschlossen sein. Den Knopf dafür findest du auf dieser Seite.",
    idPending: "Bevor du annehmen kannst, muss deine Ausweisprüfung abgeschlossen sein. Sieh nach, wo sie steht:",
    idNoTries: "Bevor du annehmen kannst, musst du bestätigen, wer du bist, und du hast {tries, plural, one {deinen # Versuch} other {alle # Versuche}} der Ausweisprüfung verbraucht. Bitte schreib uns.",
    idAgeRefused: "Bevor du annehmen kannst, musst du bestätigen, wer du bist. Stripe kann deinen Ausweis nicht prüfen. Bitte schreib uns.",
    paidNote: "Du zahlst (bis zu {amount}) für die Zeit, in der {name} während der gebuchten Zeit im Anruf ist, auch wenn dort auf dich gewartet wird; die 5 Minuten vor dem Beginn zählen nicht.",
  },
};

/**
 * `words` of the list of areas, with the made-up German for a German reader: what a test hands to
 * `vi.mock("@/words/areas", …)`. Every other language, and every area that has no made-up German, is read as it
 * really is (so English for a language with nothing translated yet).
 */
export function wordsWithGerman(real: { AREAS: Record<string, unknown>; words: (language: never, area: never) => unknown }) {
  return (language: string, area: string): unknown => {
    const made = MADE_UP_GERMAN[area];
    if (language !== "de" || !made || (area === "booking-email-terms" && !german.terms)) return real.words(language as never, area as never);
    const english = real.AREAS[area];
    const byName = new Map(sentencesOf(english).map((one) => [one.name, one.english]));
    return translated(english, Object.fromEntries(Object.entries(made).map(([name, theirs]) => [name, [byName.get(name) ?? "", theirs] as const])));
  };
}
