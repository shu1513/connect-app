/**
 * The emails a booking cannot work without. Each is written in the same
 * database step as the event it is about (see queueEmail).
 *
 * Each email is written for ONE person, in THAT person's language and time zone, whoever pressed the button
 * (plans/171-the-app-in-your-language/05-emails-and-notices.md, piece 5b): the customer's in the customer's, the
 * host's in the host's. The sentences are in ./email-words.ts (the areas "booking-email" and
 * "booking-email-terms"); the greeting and the last lines are the frame every email shares.
 */
import { queueNotice } from "@/lib/notifications/phone-notices";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Booking } from "@/db/schema";
import type { CalendarFileKind } from "@/lib/calendar/ics";
import { anyCalendarOpenFor } from "@/lib/calendar/services";
import { calendarFileFor } from "@/lib/calendar/way";
import { queueEmail } from "@/lib/email";
import { bookReasonSaid } from "@/lib/membership/book-words";
import { memberTimeSaid } from "@/lib/membership/time-said";
import { receiverLanguages } from "@/lib/receiver-language";
import { bookingEmailFor, otherNamedInside } from "./email-said";
import { NOW } from "./now-rules";
import { cardStaysInAccount, DECLINED_BY_HOST, movedKeyPart, PASSED_OVER, TIME_TAKEN } from "./rules";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";
import { holdCounts } from "@/lib/safety/hold";

type Writer = Pick<typeof db, "insert" | "select">;
/** `language`: what the person's account keeps, read beside the time zone. What they are written to in: `receiverLanguages`. */
type Person = { id: string; name: string; email: string; timeZone: string | null; language: string | null };

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * The time zone a person's times are written in: the one saved on their account, or New York when none is saved.
 * Also the zone a time that the person types is read in, so that what a page shows and what a form takes can
 * never be two zones (plans/58-one-time-zone-on-a-screen.md).
 */
export const zoneFor = (person: { timeZone: string | null }): string => person.timeZone ?? "America/New_York";

/**
 * A moment written out for one person, in their own time zone, in English. The emails of this file write a moment
 * in the language of its sentence (`momentInSentence`, src/lib/moment-written.ts, which is this to the letter in
 * English); this one stays for whoever still writes English.
 */
export function whenFor(person: { timeZone: string | null }, moment: Date): string {
  return new Intl.DateTimeFormat("en-US", {
    timeZone: zoneFor(person),
    weekday: "long",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(moment);
}

async function people(tx: Writer, ids: string[]): Promise<Map<string, Person>> {
  const rows = await tx
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone, language: schema.user.language })
    .from(schema.user)
    .where(inArray(schema.user.id, ids));
  return new Map(rows.map((row) => [row.id, row]));
}

async function hostName(tx: Writer, hostId: string, fallback: string): Promise<string> {
  const [profile] = await tx.select({ displayName: schema.hostProfiles.displayName }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  return profile?.displayName ?? fallback;
}

export type BookingEvent =
  | "sent"
  | "accepted"
  | "declined"
  | "passed_over"
  | "ran_out"
  | "card_problem"
  // Once, some hours before the payment cut-off, when the card is still not fixed (a booked call only).
  | "card_reminder"
  | "cancelled_unpaid"
  | "cancelled_by_host"
  | "cancelled_by_customer"
  | "cancelled_by_connect"
  // A member's booking: made at once from their membership time, or not made after its month's payment was being taken.
  | "member_booked"
  | "member_not_booked";

/**
 * For a cancelled call that was booked from a membership: where its money went, so the email says
 * what is true. "free": the time is back in the membership. "card": it is owed back to the card.
 * "used": cancelled late, so it was used. "kept": the month is disputed at the bank, and nothing of it moves.
 */
export type MemberMoney = "free" | "card" | "used" | "kept";

/**
 * A part of a call that was paid for afterwards could not be charged (plans/85-call-now-pay-after.md, decision 8):
 * the customer is told what he owes, for which call, and that he can ask for no new call until it is paid; the host
 * is told that the payment did not go through, and that she is paid if he pays. Written once, in the step that
 * marks the payment as owed.
 */
export async function queueOwedEmails(tx: Writer, booking: Booking, owedCents: number): Promise<void> {
  if (!booking.callId) return;
  const found = await people(tx, [booking.hostId, booking.customerId]);
  const host = found.get(booking.hostId);
  const customer = found.get(booking.customerId);
  if (!host || !customer) return;
  const hostShown = await hostName(tx, host.id, host.name);
  // Each of the two is written to in their own language.
  const languages = receiverLanguages(tx);
  const C = bookingEmailFor(customer, await languages.of(customer));
  const H = bookingEmailFor(host, await languages.of(host));
  const page = `${appUrl()}/calls/${booking.callId}`;
  // What is owed is written in the money of the call (plans/182, part 14): A$2.50 for a call priced in Australian dollars.
  const amount = moneyText(owedCents, booking.currency);
  const told = await queueEmail(tx, {
    to: customer.email,
    subject: C.say("owedSubject"),
    text: [
      C.frame.hi(customer.name),
      "",
      C.term("owedCustomer", (inside) => ({ host: hostShown, when: inside.when(booking.startsAt), amount })),
      C.term("owedUntilPaid", () => ({ app: APP_NAME })),
      "",
      page,
      "",
      C.frame.footer(),
    ].join("\n"),
    key: `owed:${booking.id}:customer`,
  });
  // (The same notification as for a card that failed before a booked call: it leads to the same place.)
  if (told) await queueNotice(tx, { to: customer.id, kind: "card_failed", key: `owed:${booking.id}:customer`, aboutId: booking.id });
  await queueEmail(tx, {
    to: host.email,
    subject: H.say("owedHostSubject"),
    text: [
      H.frame.hi(host.name),
      "",
      H.term("owedHost", (inside) => ({ when: inside.when(booking.startsAt), amount })),
      H.term("owedHostPaid", () => ({ app: APP_NAME })),
      "",
      page,
      "",
      H.frame.footer(),
    ].join("\n"),
    key: `owed:${booking.id}:host`,
  });
}

/** Writes the emails for one thing that happened to a booking. */
export async function queueBookingEmails(tx: Writer, booking: Booking, event: BookingEvent, memberMoney?: MemberMoney | null): Promise<void> {
  const found = await people(tx, [booking.hostId, booking.customerId]);
  const host = found.get(booking.hostId);
  const customer = found.get(booking.customerId);
  if (!host || !customer) return;
  const hostShown = await hostName(tx, host.id, host.name);
  // Each of the two is written to in their own language, never in that of whoever pressed: `C` writes the
  // customer's sentences, `H` the host's.
  const languages = receiverLanguages(tx);
  const C = bookingEmailFor(customer, await languages.of(customer));
  const H = bookingEmailFor(host, await languages.of(host));
  // A card typed for one call was removed when the request ended, and the email said so. A card that stays in the
  // person's account (plans/121-saved-cards.md, decision 12) is not removed, so nothing is said of it.
  // (A free request never asked for a card, so there is none to speak of.)
  const nothingKept = booking.totalCents === 0 || cardStaysInAccount(booking.cardConsentVersion) ? C.term("nothingHeld") : C.term("nothingHeldCardRemoved");
  // A call with member time and the rest by card (plans/169, rule 17): where the member's part went when the call
  // was cancelled, said after the sentence about the card. (No sentence when there is nothing to say of it.)
  const timeBack = !booking.partMonthId
    ? []
    : memberMoney === "free"
      ? [C.term("partTimeBack")]
      : memberMoney === "card"
        ? [C.term("setAsidePaidBack", () => ({ amount: moneyText(booking.memberCents ?? 0, booking.currency) }))]
        : memberMoney === "kept"
          ? [C.term("monthFrozen")]
          : [];
  const minutes = booking.lengthMinutes;
  const page = `${appUrl()}/bookings/${booking.id}`;
  // Whether the customer's email about this event was written in this very step (not on a repeat of it): a
  // notification for their phones is written only then, so an event is never told again to a phone registered later.
  // The two emails about a card are written once for each time the call stands at (plans/131, part 2): a call that
  // moved, and whose hold was placed again, can meet a card that fails a second time.
  const again = event === "card_problem" || event === "card_reminder" ? movedKeyPart(booking.moves) : "";
  /**
   * The calendar file each person's email about this event carries (plans/145-calls-in-your-own-calendar, part 1):
   * an invitation when the call is booked, a cancellation when it is cancelled, so the call is in the calendar the
   * person already uses and goes from it again. Each file is the receiver's own: it names the other person and
   * holds no address but the receiver's. Null for every other event, for a call now, and for a person whose
   * emails carry no file (`calendarFileFor`). The words of the emails are not touched by it. (The person handed
   * over carries their `language`: the file's own words are written in it.)
   */
  const fileKind: CalendarFileKind | null = event === "accepted" || event === "member_booked" ? "invitation" : event.startsWith("cancelled_") ? "cancellation" : null;
  const customerFile = fileKind ? await calendarFileFor(tx, { booking, to: customer, role: "customer", otherName: hostShown, kind: fileKind }) : null;
  const hostFile = fileKind ? await calendarFileFor(tx, { booking, to: host, role: "host", otherName: customer.name, kind: fileKind }) : null;
  let customerTold = false;
  const toCustomer = async (subject: string, lines: string[], link = page, expiresAt?: Date) => {
    customerTold = await queueEmail(tx, { to: customer.email, subject, text: [C.frame.hi(customer.name), "", ...lines, "", link, "", C.frame.footer()].join("\n"), key: `${event}:${booking.id}:customer${again}`, expiresAt, calendarFile: customerFile });
  };
  /**
   * The notification that goes with the customer's email (plans/45-phone-apps/12-notifications.md): their request
   * got its answer, or their card needs them for a booked call. Not for a time a host kept for them (nobody
   * answered anything), and never for a member's booking.
   */
  const noticeForCustomer = async () => {
    if (!customerTold) return;
    const answered = event === "accepted" || event === "declined" || event === "passed_over" || event === "ran_out";
    if (answered && !(event === "accepted" && booking.keptTimeId !== null)) {
      // A yes is news until the call starts; a no for a day. A call now starts at the yes itself (plans/151): its yes is news for 2 minutes.
      const yesUntil = booking.source === "now" ? new Date(Date.now() + NOW.acceptedNoticeMinutes * 60_000) : booking.startsAt;
      await queueNotice(tx, { to: customer.id, kind: "request_answered", key: `${event}:${booking.id}:customer${again}`, aboutId: booking.id, variant: event, expiresAt: event === "accepted" ? yesUntil : new Date(Date.now() + 24 * 60 * 60_000) });
    }
    if ((event === "card_problem" || event === "card_reminder") && booking.source === "customer") {
      await queueNotice(tx, { to: customer.id, kind: "card_failed", key: `${event}:${booking.id}:customer${again}`, aboutId: booking.id, expiresAt: booking.payBy });
    }
  };
  const toHost = (subject: string, lines: string[], link = page, expiresAt?: Date) =>
    queueEmail(tx, { to: host.email, subject, text: [H.frame.hi(host.name), "", ...lines, "", link, "", H.frame.footer()].join("\n"), key: `${event}:${booking.id}:host`, expiresAt, calendarFile: hostFile });
  // The call's time is written inside each sentence, in the receiver's time zone and the sentence's language.
  const startsAt = booking.startsAt;
  // The call's own page: where the two short emails below lead, and the address inside a calendar file.
  const callPage = `${appUrl()}/calls/${booking.callId}`;
  // The other person as the two short emails name them: never by a name that holds an email address (a person can
  // save their address as their name). The emails that went out before this part keep their words as they are.
  const customerNamed = otherNamedInside(customer.name, "customer");
  const hostNamed = otherNamedInside(hostShown, "host");
  /**
   * The one who cancels their own call gets no email about it: they know what they did. But a call that an email
   * of ours put into their calendar can only be taken out by an email, so one short email goes to them, and only
   * then (plans/145, part 1; the founder, 17 December 2026: "better to take it off Tom's calendar"). It is written
   * only when there is a cancellation to carry: the invitation for this very call was written for them by email
   * and their switch is on. A block that counts as the customer's own cancellation (plans/143) is one too: his
   * calendar would otherwise keep a call with someone he blocked. Not worth sending once the call's time is over.
   */
  const outOfOwnCalendar = async (role: "host" | "customer") => {
    if (role === "host" ? !hostFile : !customerFile) return;
    if (role === "host") await toHost(H.say("ownCancelSubject", (inside) => ({ name: inside.name(customerNamed), when: inside.when(startsAt) })), [H.say("ownCancel")], callPage, booking.endsAt);
    else await toCustomer(C.say("ownCancelSubject", (inside) => ({ name: inside.name(hostNamed), when: inside.when(startsAt) })), [C.say("ownCancel")], callPage, booking.endsAt);
  };
  // A call cancelled by its customer, as its host reads it: the same for a booked call and a member's.
  const customerCancelled = () =>
    toHost(H.say("customerCancelledSubject", () => ({ name: customer.name })), [H.together(H.say("customerCancelled", (inside) => ({ when: inside.when(startsAt), name: customer.name })), H.say("timeOpenAgain"))]);

  if (booking.source === "member") {
    // Booked from a membership: no request, no answer from the host, and no hold on a card.
    const amount = moneyText(booking.totalCents, booking.currency);
    // A host who is paused for missed calls cannot be booked for now (plans/99-host-misses-calls.md): the email must not say she can.
    // (Nor a host on hold, plans/179, part 3.)
    const [hostPage] = await tx.select({ callsPausedAt: schema.hostProfiles.callsPausedAt, onHoldAt: schema.hostProfiles.onHoldAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, booking.hostId));
    const hostNotTakingCalls = Boolean(hostPage?.callsPausedAt) || (await holdCounts(tx, hostPage?.onHoldAt));
    // Where the call's time went, as a line of its own. (No line when there is nothing to say of it.)
    const back =
      memberMoney === "free"
        ? [hostNotTakingCalls ? C.term("timeBack") : C.term("timeBackBookable")]
        : memberMoney === "card"
          ? [C.term("setAsidePaidBack", () => ({ amount }))]
          : memberMoney === "kept"
            ? [C.term("monthFrozen")]
            : [];
    switch (event) {
      case "member_booked":
        await toCustomer(C.say("bookedSubject", () => ({ host: hostShown })), [
          C.say("bookedFor", (inside) => ({ minutes, name: hostShown, when: inside.when(startsAt) })),
          C.term("memberUses", () => ({ minutes })),
          C.term("memberCancelPage"),
        ]);
        await toHost(H.say("memberBookedSubject", () => ({ name: customer.name })), [H.say("memberBooked", (inside) => ({ name: customer.name, minutes, when: inside.when(startsAt) })), H.say("memberBookedAtOnce")]);
        break;
      case "member_not_booked": {
        // The reason a booking keeps is the English sentence it was refused with: it stays as it is kept, and is
        // looked up and said in the member's language here, as on the screens (`bookReasonSaid`).
        const member = memberTimeSaid(C.language);
        await toCustomer(C.say("notBookedSubject", () => ({ host: hostShown })), [
          C.say("notBooked", (inside) => ({ minutes, host: hostShown, when: inside.when(startsAt) })),
          booking.endedReason == null ? C.say("notFinished") : bookReasonSaid(member.book, booking.endedReason, member.language),
          member.words.nothingUsed,
        ]);
        break;
      }
      case "cancelled_by_host":
        await toCustomer(C.say("hostCancelledSubject", () => ({ host: hostShown })), [C.say("hostCancelled", (inside) => ({ when: inside.when(startsAt), host: hostShown })), ...back]);
        await outOfOwnCalendar("host");
        break;
      case "cancelled_by_customer":
        await customerCancelled();
        await outOfOwnCalendar("customer");
        break;
      case "cancelled_by_connect":
        await toCustomer(C.say("appCancelledSubject"), [C.say("appCancelled", (inside) => ({ name: hostShown, when: inside.when(startsAt), app: APP_NAME })), ...back]);
        await toHost(H.say("appCancelledSubject"), [H.say("appCancelled", (inside) => ({ name: customer.name, when: inside.when(startsAt), app: APP_NAME }))]);
        break;
      default:
        break;
    }
    return;
  }

  if (booking.source === "now") {
    // Instant calls: short emails, and only where they help. The live pages carry the rest.
    switch (event) {
      case "sent":
        // No email to the host (plans/140-fewer-emails-about-calls.md): the request pops up wherever she is in
        // Connect, and rings on her phones (bookings.ts, `sendToHost`).
        break;
      // The customer's emails of a call now are written and never sent (plans/140; `cutFromEmail` in
      // notifications/delivery.ts): the row is the once-only record his phone's notification is written with.
      case "accepted":
        await toCustomer(
          C.say("nowReadySubject", () => ({ host: hostShown })),
          [
            // (A call that is paid for afterwards, plans/85: its length and total only stand for its first part, and nothing is held when she accepts.)
            booking.payAfter ? C.say("nowStartedPayAfter", () => ({ host: hostShown })) : C.say("nowStarted", () => ({ host: hostShown, minutes })),
            booking.payAfter ? C.term("nowNothingHeld") : C.term("callFree"),
          ],
          `${appUrl()}/calls/${booking.callId}`,
        );
        break;
      case "declined":
      case "ran_out":
        await toCustomer(C.say("nowNoSubject", () => ({ host: hostShown })), [
          C.together(
            event === "declined"
              ? C.say("nowDeclined", () => ({ host: hostShown }))
              : // (The reason is kept in English and decided by its name, never by its words.)
                booking.endedReason === PASSED_OVER.taken
                ? C.say("nowGone", () => ({ host: hostShown }))
                : C.say("nowNotAnswered", () => ({ host: hostShown })),
            nothingKept,
          ),
        ]);
        break;
      case "cancelled_by_host":
        await toCustomer(C.say("hostCancelledSubject", () => ({ host: hostShown })), [C.together(C.say("nowHostCancelled", () => ({ host: hostShown })), C.term("youPayNothing"))]);
        break;
      case "cancelled_by_customer":
        await toHost(H.say("customerCancelledSubject", () => ({ name: customer.name })), [H.say("nowCustomerCancelled", () => ({ name: customer.name }))]);
        break;
      case "cancelled_by_connect":
        await toCustomer(C.say("appCancelledSubject"), [C.together(C.say("nowAppCancelled", () => ({ name: hostShown, app: APP_NAME })), C.term("youPayNothing"))]);
        await toHost(H.say("appCancelledSubject"), [H.say("nowAppCancelled", () => ({ name: customer.name, app: APP_NAME }))]);
        break;
      default:
        break;
    }
    await noticeForCustomer();
    return;
  }

  /**
   * A request for a later time that ended without a call (plans/142-what-waits-is-on-top.md, rule A): a message on
   * the customer's Messages page, and no email. The email's row is still written, under the key it always had: it
   * is the once-only record of what happened, and the notification for his phones is written with it. It is stopped
   * at sending (`cutFromEmail` in notifications/delivery.ts), because a message stands under the same key. Not
   * through `tell()` (lib/messages): that insists on the pair, and a repeat of this step for a request whose email
   * was written before this change must not fail. The words never say "declined" (the founder, 16 December 2026).
   * The message is written in the customer's language, like the email, and kept as written.
   */
  const noInMessages = async (subject: string, words: string) => {
    await toCustomer(subject, [words]);
    if (customerTold) await tx.insert(schema.messages).values({ userId: customer.id, subject, body: words, key: `${event}:${booking.id}:customer` }).onConflictDoNothing();
  };

  /** The one message for a request whose time the host can no longer do, however it ended. */
  const noLongerAvailable = () => noInMessages(C.say("goneSubject", () => ({ host: hostShown })), C.together(C.say("goneAtThatTime", (inside) => ({ when: inside.when(startsAt), host: hostShown })), nothingKept));

  switch (event) {
    case "sent":
      // No email (plans/140): he has just pressed the button, and the page he lands on says the request was sent.
      break;
    case "accepted": {
      // A time the host kept for this customer (plans/56): nobody accepted anything at this moment, so the two
      // subjects say what happened, and the host is told why there was nothing for her to answer.
      const kept = booking.keptTimeId !== null;
      await toCustomer(kept ? C.say("bookedSubject", () => ({ host: hostShown })) : C.say("acceptedSubject", () => ({ host: hostShown })), [
        C.say("bookedFor", (inside) => ({ minutes, name: hostShown, when: inside.when(startsAt) })),
        // With member time and the rest by card (plans/169, rule 17): both parts, where the price is said.
        ...(booking.partMonthId && booking.memberMinutes ? [C.term("partFromMember", () => ({ minutes: booking.memberMinutes ?? 0 }))] : []),
        booking.totalCents > 0 ? C.together(C.term("heldBefore", () => ({ amount: moneyText(booking.totalCents, booking.currency) })), C.term("holdNotCharge"), C.term("chargedAfter")) : C.term("callFree"),
      ]);
      // The host is written to only about a time she kept: she pressed nothing then. After "Accept" she is not
      // (plans/140): she has just pressed it.
      if (kept) {
        // One of the times she proposed, or invited him to choose from (plans/131, plans/155): she kept nothing for
        // him, the time was only set aside at the moment he chose it.
        const [from] = await tx.select({ proposalId: schema.keptTimes.proposalId }).from(schema.keptTimes).where(eq(schema.keptTimes.id, booking.keptTimeId!));
        const booked = H.say("bookedFor", (inside) => ({ minutes, name: customer.name, when: inside.when(startsAt) }));
        if (from?.proposalId) await toHost(H.say("bookedProposedSubject", () => ({ name: customer.name })), [booked, H.say("bookedProposed")]);
        else await toHost(H.say("bookedKeptSubject", () => ({ name: customer.name })), [booked, H.say("bookedKept")]);
      } else if (hostFile) {
        // One exception, and only while an email is the only way into her calendar (plans/145, part 1; the founder,
        // 17 December 2026: "if an email is the only way to put it on her calendar, then we have no other choice"):
        // one short email that is there to carry the call's calendar file. With her switch off it is not written.
        // One more line while she can connect a calendar (part 3 of the plan): connected, she gets no such email.
        const stops = anyCalendarOpenFor(host.email) ? [H.say("calendarConnect")] : [];
        await toHost(H.say("calendarSubject", (inside) => ({ name: inside.name(customerNamed), when: inside.when(startsAt) })), [H.say("calendarBooked", (inside) => ({ minutes, name: inside.name(customerNamed) })), ...stops], callPage, booking.endsAt);
      }
      break;
    }
    case "declined":
      // Her time was taken when she declined (plans/135): he is told only that.
      if (booking.endedReason === TIME_TAKEN) {
        await noLongerAvailable();
        break;
      }
      // She stopped hosting, or her page was closed (bookings.ts, `PASSED_OVER.taken`), or she was paused for being
      // away: nobody said no, and she cannot be asked again, so there is no invitation to. Decided by the reason's
      // name: every reason but her own "no".
      if (booking.endedReason !== DECLINED_BY_HOST) {
        await noInMessages(C.say("noSubject", () => ({ host: hostShown })), C.together(C.say("hostGone", (inside) => ({ host: hostShown, when: inside.when(startsAt) })), nothingKept));
        break;
      }
      // A "no" is a no to that time, not to the person (plans/101-booking-on-short-notice.md, rule 10).
      await noInMessages(C.say("noSubject", () => ({ host: hostShown })), C.together(C.say("couldNotMake", (inside) => ({ host: hostShown, when: inside.when(startsAt) })), nothingKept));
      break;
    case "passed_over":
      // His member time was gone at her yes (plans/169, rule 7): it was not her time that went.
      if (booking.endedReason === PASSED_OVER.memberTime) {
        await noInMessages(C.say("endedSubject", () => ({ host: hostShown })), C.together(C.say("memberTimeGone", (inside) => ({ when: inside.when(startsAt) })), C.say("askAgain"), nothingKept));
        break;
      }
      // Whatever took her time, the customer is told only that she is no longer available. Never that another
      // request was accepted (the founder, 15 December 2026; plans/135-a-clashing-request-stays.md).
      await noLongerAvailable();
      break;
    case "ran_out":
      // She left it unanswered while her time was taken (plans/135): not "did not answer in time".
      if (booking.endedReason === TIME_TAKEN) {
        await noLongerAvailable();
        break;
      }
      await noInMessages(C.say("notAnsweredSubject", () => ({ host: hostShown })), C.together(C.say("notAnswered", (inside) => ({ host: hostShown, when: inside.when(startsAt) })), C.say("askAgain"), nothingKept));
      break;
    case "card_problem":
      await toCustomer(
        C.say("cardSubject"),
        [C.term("cardNotHeld", (inside) => ({ host: hostShown, when: inside.when(startsAt) })), C.term("cardConfirmBefore", (inside) => ({ when: inside.when(booking.payBy ?? booking.startsAt) }))],
        page,
        // Dropped by itself if it is not out before that deadline, which can be minutes away (plans/101, rule 3).
        booking.payBy ?? undefined,
      );
      break;
    case "card_reminder":
      await toCustomer(
        C.say("cardReminderSubject", () => ({ host: hostShown })),
        [C.term("cardStillNotHeld", (inside) => ({ host: hostShown, when: inside.when(startsAt) })), C.term("cardConfirmBefore", (inside) => ({ when: inside.when(booking.payBy ?? booking.startsAt) }))],
        booking.callId ? `${appUrl()}/calls/${booking.callId}` : page,
        // Dropped by itself if it is not out before that deadline.
        booking.payBy ?? undefined,
      );
      break;
    case "cancelled_unpaid":
      await toCustomer(C.say("unpaidSubject", () => ({ name: hostShown })), [C.together(C.term("unpaidCustomer", (inside) => ({ when: inside.when(startsAt) })), ...timeBack)]);
      await toHost(H.say("unpaidSubject", () => ({ name: customer.name })), [H.together(H.term("unpaidHost", (inside) => ({ when: inside.when(startsAt) })), H.say("timeOpenAgain"))]);
      break;
    case "cancelled_by_host":
      await toCustomer(C.say("hostCancelledSubject", () => ({ host: hostShown })), [C.together(C.say("hostCancelled", (inside) => ({ when: inside.when(startsAt), host: hostShown })), C.term("youPayNothing"), ...timeBack)]);
      await outOfOwnCalendar("host");
      break;
    case "cancelled_by_customer":
      await customerCancelled();
      await outOfOwnCalendar("customer");
      break;
    case "cancelled_by_connect":
      await toCustomer(C.say("appCancelledSubject"), [C.together(C.say("appCancelled", (inside) => ({ name: hostShown, when: inside.when(startsAt), app: APP_NAME })), C.term("youPayNothing"), ...timeBack)]);
      await toHost(H.say("appCancelledSubject"), [H.say("appCancelled", (inside) => ({ name: customer.name, when: inside.when(startsAt), app: APP_NAME }))]);
      break;
  }
  await noticeForCustomer();
}
