/**
 * The emails a booking cannot work without. Each is written in the same
 * database step as the event it is about (see queueEmail).
 */
import { queueNotice } from "@/lib/notifications/phone-notices";
import { eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Booking } from "@/db/schema";
import { otherPersonNamed, type CalendarFileKind } from "@/lib/calendar/ics";
import { anyCalendarOpenFor } from "@/lib/calendar/services";
import { calendarFileFor } from "@/lib/calendar/way";
import { queueEmail } from "@/lib/email";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { NOW } from "./now-rules";
import { HOLD_NOT_CHARGE } from "./request-words";
import { cardStaysInAccount, movedKeyPart, PASSED_OVER, TIME_TAKEN } from "./rules";
import { moneyText } from "@/lib/format";
import { APP_NAME } from "@/lib/home/app-name";

type Writer = Pick<typeof db, "insert" | "select">;
type Person = { id: string; name: string; email: string; timeZone: string | null };

function appUrl(): string {
  return (process.env.BETTER_AUTH_URL || "http://localhost:3000").replace(/\/$/, "");
}

/**
 * The time zone a person's times are written in: the one saved on their account, or New York when none is saved.
 * Also the zone a time that the person types is read in, so that what a page shows and what a form takes can
 * never be two zones (plans/58-one-time-zone-on-a-screen.md).
 */
export const zoneFor = (person: { timeZone: string | null }): string => person.timeZone ?? "America/New_York";

/** A moment written out for one person, in their own time zone. */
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
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, timeZone: schema.user.timeZone })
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
  const page = `${appUrl()}/calls/${booking.callId}`;
  const footer = `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`;
  const amount = moneyText(owedCents);
  const told = await queueEmail(tx, {
    to: customer.email,
    subject: "Your payment for a call did not go through",
    text: [
      `Hi ${customer.name},`,
      "",
      `Your card could not be charged for your call with ${hostShown} on ${whenFor(customer, booking.startsAt)}. You owe ${amount} for it.`,
      `Until it is paid, you cannot ask for or book a new call on ${APP_NAME}. Please open the call's page and pay there, with the same card or another one. As soon as it is paid, you can ask for calls again.`,
      "",
      page,
      "",
      footer,
    ].join("\n"),
    key: `owed:${booking.id}:customer`,
  });
  // (The same notification as for a card that failed before a booked call: it leads to the same place.)
  if (told) await queueNotice(tx, { to: customer.id, kind: "card_failed", key: `owed:${booking.id}:customer`, aboutId: booking.id });
  await queueEmail(tx, {
    to: host.email,
    subject: "The payment for your call did not go through",
    text: [
      `Hi ${host.name},`,
      "",
      `The customer's card could not be charged for your call on ${whenFor(host, booking.startsAt)} (${amount}).`,
      `They cannot ask for or book a new call on ${APP_NAME} until they have paid. If they pay, you are paid for this call as for any other. If they do not, you are not paid for it: a call now is paid for after the call, and ${APP_NAME} does not pay in the customer's place.`,
      "",
      page,
      "",
      footer,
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
  // A card typed for one call was removed when the request ended, and the email said so. A card that stays in the
  // person's account (plans/121-saved-cards.md, decision 12) is not removed, so nothing is said of it.
  // (A free request never asked for a card, so there is none to speak of.)
  const nothingKept = booking.totalCents === 0 || cardStaysInAccount(booking.cardConsentVersion) ? "Nothing was held or charged." : "Nothing was held or charged, and your card details have been removed.";
  // A call with member time and the rest by card (plans/169, rule 17): where the member's part went when the call
  // was cancelled, said after the sentence about the card.
  const timeBack = !booking.partMonthId
    ? ""
    : memberMoney === "free"
      ? " The member time for it is back in your membership."
      : memberMoney === "card"
        ? ` The ${moneyText(booking.memberCents ?? 0)} of your membership that was set aside for it will be paid back to your card.`
        : memberMoney === "kept"
          ? " This month's membership payment is frozen because of a dispute at your bank, so the time set aside for this call stays where it is while that lasts."
          : "";
  const length = `${booking.lengthMinutes}-minute`;
  const page = `${appUrl()}/bookings/${booking.id}`;
  const footer = `—\n${APP_NAME} · questions: ${SUPPORT_EMAIL}`;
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
   * emails carry no file (`calendarFileFor`). The words of the emails are not touched by it.
   */
  const fileKind: CalendarFileKind | null = event === "accepted" || event === "member_booked" ? "invitation" : event.startsWith("cancelled_") ? "cancellation" : null;
  const customerFile = fileKind ? await calendarFileFor(tx, { booking, to: customer, role: "customer", otherName: hostShown, kind: fileKind }) : null;
  const hostFile = fileKind ? await calendarFileFor(tx, { booking, to: host, role: "host", otherName: customer.name, kind: fileKind }) : null;
  let customerTold = false;
  const toCustomer = async (subject: string, lines: string[], link = page, expiresAt?: Date) => {
    customerTold = await queueEmail(tx, { to: customer.email, subject, text: [`Hi ${customer.name},`, "", ...lines, "", link, "", footer].join("\n"), key: `${event}:${booking.id}:customer${again}`, expiresAt, calendarFile: customerFile });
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
    queueEmail(tx, { to: host.email, subject, text: [`Hi ${host.name},`, "", ...lines, "", link, "", footer].join("\n"), key: `${event}:${booking.id}:host`, expiresAt, calendarFile: hostFile });
  const whenC = whenFor(customer, booking.startsAt);
  const whenH = whenFor(host, booking.startsAt);
  // The call's own page: where the two short emails below lead, and the address inside a calendar file.
  const callPage = `${appUrl()}/calls/${booking.callId}`;
  // The other person as the two short emails name them: never by a name that holds an email address (a person can
  // save their address as their name). The emails that went out before this part keep their words as they are.
  const customerNamed = otherPersonNamed(customer.name, "customer");
  const hostNamed = otherPersonNamed(hostShown, "host");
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
    const lines = ["You cancelled this call. This email takes it out of your calendar."];
    if (role === "host") await toHost(`Cancelled: your call with ${customerNamed}, ${whenH}`, lines, callPage, booking.endsAt);
    else await toCustomer(`Cancelled: your call with ${hostNamed}, ${whenC}`, lines, callPage, booking.endsAt);
  };

  if (booking.source === "member") {
    // Booked from a membership: no request, no answer from the host, and no hold on a card.
    const amount = moneyText(booking.totalCents);
    // A host who is paused for missed calls cannot be booked for now (plans/99-host-misses-calls.md): the email must not say she can.
    const [hostPage] = await tx.select({ callsPausedAt: schema.hostProfiles.callsPausedAt }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, booking.hostId));
    const hostNotTakingCalls = Boolean(hostPage?.callsPausedAt);
    const back =
      memberMoney === "free"
        ? hostNotTakingCalls
          ? "The time for it is back in your membership."
          : "The time for it is back in your membership and can be booked again."
        : memberMoney === "card"
          ? `The ${amount} of your membership that was set aside for it will be paid back to your card.`
          : memberMoney === "kept"
            ? "This month's membership payment is frozen because of a dispute at your bank, so the time set aside for this call stays where it is while that lasts."
            : "";
    switch (event) {
      case "member_booked":
        await toCustomer(`Your call with ${hostShown} is booked`, [
          `Your ${length} call with ${hostShown} is booked for ${whenC}.`,
          `It uses ${booking.lengthMinutes} minutes of your membership. Nothing more is charged for it.`,
          "The booking's page shows until when you can cancel and get the time back.",
        ]);
        await toHost(`${customer.name} booked a call with you`, [
          `${customer.name} is a member of yours and booked a ${length} call for ${whenH}.`,
          "A member's booking is confirmed at once, so there is nothing for you to accept.",
        ]);
        break;
      case "member_not_booked":
        await toCustomer(`Your call with ${hostShown} was not booked`, [
          `Your ${length} call with ${hostShown} on ${whenC} was not booked.`,
          booking.endedReason ?? "The booking could not be finished.",
          "No membership time was used for it.",
        ]);
        break;
      case "cancelled_by_host":
        await toCustomer(`${hostShown} cancelled your call`, [`Your call on ${whenC} was cancelled by ${hostShown}.`, ...(back ? [back] : [])]);
        await outOfOwnCalendar("host");
        break;
      case "cancelled_by_customer":
        await toHost(`${customer.name} cancelled their call`, [`The call on ${whenH} was cancelled by ${customer.name}. That time is open again.`]);
        await outOfOwnCalendar("customer");
        break;
      case "cancelled_by_connect":
        await toCustomer("Your call was cancelled", [`Your call with ${hostShown} on ${whenC} was cancelled by ${APP_NAME}.`, ...(back ? [back] : [])]);
        await toHost("Your call was cancelled", [`Your call with ${customer.name} on ${whenH} was cancelled by ${APP_NAME}.`]);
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
          `${hostShown} is ready for your call now`,
          [
            // (A call that is paid for afterwards, plans/85: its length and total only stand for its first part, and nothing is held when she accepts.)
            `${hostShown} accepted. Your ${booking.payAfter ? "" : `${length} `}call has started.`,
            booking.payAfter
              ? "Nothing is held on your card now. You are charged after the call, for the time you were both in it."
              : "This call is free.",
          ],
          `${appUrl()}/calls/${booking.callId}`,
        );
        break;
      case "declined":
      case "ran_out":
        await toCustomer(`${hostShown} could not take your call now`, [
          event === "declined"
            ? `${hostShown} could not take your call right now. ${nothingKept}`
            : booking.endedReason === "the host is no longer available"
              ? `${hostShown} is no longer available, so your request has ended. ${nothingKept}`
              : `${hostShown} did not answer in time, so your request has ended. ${nothingKept}`,
        ]);
        break;
      case "cancelled_by_host":
        await toCustomer(`${hostShown} cancelled your call`, [`Your call now with ${hostShown} was cancelled by ${hostShown}. You pay nothing.`]);
        break;
      case "cancelled_by_customer":
        await toHost(`${customer.name} cancelled their call`, [`The call now with ${customer.name} was cancelled by ${customer.name}.`]);
        break;
      case "cancelled_by_connect":
        await toCustomer("Your call was cancelled", [`Your call now with ${hostShown} was cancelled by ${APP_NAME}. You pay nothing.`]);
        await toHost("Your call was cancelled", [`Your call now with ${customer.name} was cancelled by ${APP_NAME}.`]);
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
   */
  const noInMessages = async (subject: string, words: string) => {
    await toCustomer(subject, [words]);
    if (customerTold) await tx.insert(schema.messages).values({ userId: customer.id, subject, body: words, key: `${event}:${booking.id}:customer` }).onConflictDoNothing();
  };

  /** The one message for a request whose time the host can no longer do, however it ended. */
  const noLongerAvailable = () =>
    noInMessages(`${hostShown} is no longer available at that time`, `Your request for ${whenC} cannot go ahead, because ${hostShown} is no longer available at that time. You are welcome to ask for a different time. ${nothingKept}`);

  switch (event) {
    case "sent":
      // No email (plans/140): he has just pressed the button, and the page he lands on says the request was sent.
      break;
    case "accepted": {
      // A time the host kept for this customer (plans/56): nobody accepted anything at this moment, so the two
      // subjects say what happened, and the host is told why there was nothing for her to answer.
      const kept = booking.keptTimeId !== null;
      await toCustomer(kept ? `Your call with ${hostShown} is booked` : `${hostShown} accepted your request`, [
        `Your ${length} call with ${hostShown} is booked for ${whenC}.`,
        // With member time and the rest by card (plans/169, rule 17): both parts, where the price is said.
        ...(booking.partMonthId && booking.memberMinutes ? [`${booking.memberMinutes} minutes of it are from your member time, set aside now.`] : []),
        booking.totalCents > 0
          ? `The booked price of ${moneyText(booking.totalCents)} will be held on your card 2 days before the call (or immediately if the call is sooner). ${HOLD_NOT_CHARGE} You are charged after the call, for the time that counted.`
          : "This call is free.",
      ]);
      // The host is written to only about a time she kept: she pressed nothing then. After "Accept" she is not
      // (plans/140): she has just pressed it.
      if (kept) {
        // One of the times she proposed, or invited him to choose from (plans/131, plans/155): she kept nothing for
        // him, the time was only set aside at the moment he chose it.
        const [from] = await tx.select({ proposalId: schema.keptTimes.proposalId }).from(schema.keptTimes).where(eq(schema.keptTimes.id, booking.keptTimeId!));
        if (from?.proposalId) await toHost(`${customer.name} booked a time you proposed`, [`Your ${length} call with ${customer.name} is booked for ${whenH}.`, "They chose one of the times you proposed, so there was nothing for you to accept."]);
        else await toHost(`${customer.name} booked the time you kept for them`, [`Your ${length} call with ${customer.name} is booked for ${whenH}.`, "You kept this time for them, so there was nothing for you to accept."]);
      } else if (hostFile) {
        // One exception, and only while an email is the only way into her calendar (plans/145, part 1; the founder,
        // 17 December 2026: "if an email is the only way to put it on her calendar, then we have no other choice"):
        // one short email that is there to carry the call's calendar file. With her switch off it is not written.
        // One more line while she can connect a calendar (part 3 of the plan): connected, she gets no such email.
        const stops = anyCalendarOpenFor(host.email) ? ["Connect your calendar on your Account page and these emails stop."] : [];
        await toHost(`Call with ${customerNamed}, ${whenH}`, [`Your ${length} call with ${customerNamed} is booked. This email puts it into your calendar.`, ...stops], callPage, booking.endsAt);
      }
      break;
    }
    case "declined":
      // Her time was taken when she declined (plans/135): he is told only that.
      if (booking.endedReason === TIME_TAKEN) {
        await noLongerAvailable();
        break;
      }
      // She stopped hosting, or her page was closed (bookings.ts, "the host is no longer available"): nobody said
      // no, and she cannot be asked again, so there is no invitation to.
      if (booking.endedReason !== "declined by the host") {
        await noInMessages(`${hostShown} could not take your request`, `${hostShown} is no longer available, so your request for ${whenC} has ended. ${nothingKept}`);
        break;
      }
      // A "no" is a no to that time, not to the person (plans/101-booking-on-short-notice.md, rule 10).
      await noInMessages(`${hostShown} could not take your request`, `${hostShown} could not make ${whenC}. You are welcome to ask for another time. ${nothingKept}`);
      break;
    case "passed_over":
      // His member time was gone at her yes (plans/169, rule 7): it was not her time that went.
      if (booking.endedReason === PASSED_OVER.memberTime) {
        await noInMessages(`Your request to ${hostShown} has ended`, `Your request for ${whenC} has ended, because the member time for it was no longer there. You are welcome to ask again. ${nothingKept}`);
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
      await noInMessages(`Your request to ${hostShown} was not answered in time`, `${hostShown} did not answer your request for ${whenC} in time, so it has ended. You are welcome to ask again. ${nothingKept}`);
      break;
    case "card_problem":
      await toCustomer(
        "Your card needs your attention",
        [
          `We could not place the hold for your call with ${hostShown} on ${whenC}. Your bank may have refused it, or may want you to approve it.`,
          `Please open the call's page and confirm your card there before ${whenFor(customer, booking.payBy ?? booking.startsAt)}. If the money is not held by then, the call is cancelled at no cost to you.`,
        ],
        page,
        // Dropped by itself if it is not out before that deadline, which can be minutes away (plans/101, rule 3).
        booking.payBy ?? undefined,
      );
      break;
    case "card_reminder":
      await toCustomer(
        `Reminder: your call with ${hostShown} still needs your card`,
        [
          `The hold for your call with ${hostShown} on ${whenC} is still not in place.`,
          `Please open the call's page and confirm your card there before ${whenFor(customer, booking.payBy ?? booking.startsAt)}. If the money is not held by then, the call is cancelled at no cost to you.`,
        ],
        booking.callId ? `${appUrl()}/calls/${booking.callId}` : page,
        // Dropped by itself if it is not out before that deadline.
        booking.payBy ?? undefined,
      );
      break;
    case "cancelled_unpaid":
      await toCustomer(`Your call with ${hostShown} was cancelled`, [
        `The hold for your call on ${whenC} could not be placed in time, so the call was cancelled. Nothing was charged.${timeBack}`,
      ]);
      await toHost(`Your call with ${customer.name} was cancelled`, [
        `The price of the call on ${whenH} could not be held on the customer's card in time, so the call was cancelled. That time is open again.`,
      ]);
      break;
    case "cancelled_by_host":
      await toCustomer(`${hostShown} cancelled your call`, [`Your call on ${whenC} was cancelled by ${hostShown}. You pay nothing.${timeBack}`]);
      await outOfOwnCalendar("host");
      break;
    case "cancelled_by_customer":
      await toHost(`${customer.name} cancelled their call`, [`The call on ${whenH} was cancelled by ${customer.name}. That time is open again.`]);
      await outOfOwnCalendar("customer");
      break;
    case "cancelled_by_connect":
      await toCustomer("Your call was cancelled", [`Your call with ${hostShown} on ${whenC} was cancelled by ${APP_NAME}. You pay nothing.${timeBack}`]);
      await toHost("Your call was cancelled", [`Your call with ${customer.name} on ${whenH} was cancelled by ${APP_NAME}.`]);
      break;
  }
  await noticeForCustomer();
}
