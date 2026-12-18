/**
 * The account page, for the phone app (plans/45-phone-apps/18-the-account-page.md): what the
 * website's account page reads, gathered field by field, in the website's own sentences.
 *
 * It only reads, and writes nothing. It never looks up a project, a contribution, a diary or a
 * tip: the website's two lists of them ("Projects you support", "Tips you gave") have no reader
 * here, so there is no heading, no count, no amount and no empty place for them in the answer.
 * It reads no membership either (part 13 has its own list), not the reason an account was paused
 * (a person at Connect types it, and it can be about anything), and not the switch for emails
 * about hosts a person follows (it also rules emails about a diary, so it stays on the website).
 *
 * "Your calendar" (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md) is here as on the website:
 * whether a Google Calendar is connected, and the words of its buttons. Never the key, and never which calendar.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ACCOUNT_LIMITS, ACCOUNT_WORDS, emailWords } from "@/lib/account/account-words";
import { connectionStateOf } from "@/lib/calendar/connections";
import { calendarConnectOpenFor } from "@/lib/calendar/google";
import { PHOTO_WORDS } from "@/lib/profiles/photo-words";
import { averageFor } from "@/lib/ratings/ratings";
import { averageText, type ShownAverage } from "@/lib/ratings/rules";
import { blockedBy } from "@/lib/safety/blocks";
import { identityState } from "@/lib/safety/identity";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { timeZones, zoneList } from "@/lib/time-zones";
import { hasProfile, photoPartFor } from "./hosting";
import type { AppAccount, AppHostingPhoto } from "./types";

/** One average as the website writes it out: "★ 4.8 from 21 ratings", or that there are not enough ratings yet. Never one particular rating. */
const ratingLine = (lead: string, shown: ShownAverage | null) => `${lead} ${shown ? `★ ${averageText(shown)}` : ACCOUNT_WORDS.notEnough}`;

export async function accountFor(person: { id: string; name: string; email: string; timeZone: string | null; paused: boolean }, now: Date = new Date()): Promise<AppAccount> {
  const [[row], blocked, asHost, asCustomer, identity, host, calendar] = await Promise.all([
    db.select({ reminders: schema.user.reminderEmails, calendar: schema.user.calendarEmails }).from(schema.user).where(eq(schema.user.id, person.id)),
    blockedBy(person.id),
    averageFor(person.id, "host", now),
    averageFor(person.id, "customer", now),
    // What Connect has saved about the ID check. Stripe is not asked: that is the ID screen's own doing.
    identityState(person.id),
    hasProfile(person.id),
    connectionStateOf(db, person.id),
  ]);
  // "Your calendar" (plans/145, part 3): the button only while connecting is open for this person, and never for a
  // paused account, as on the website. A connection that is there is always shown, whatever the switch says.
  const mayConnect = !person.paused && calendarConnectOpenFor(person.email);
  return {
    details: {
      title: ACCOUNT_WORDS.detailsTitle,
      email: emailWords(person.email, SUPPORT_EMAIL),
      name: { label: ACCOUNT_WORDS.name, value: person.name, min: ACCOUNT_LIMITS.nameMin, max: ACCOUNT_LIMITS.nameMax },
      zone: { label: ACCOUNT_WORDS.zone, saved: person.timeZone, zones: timeZones(), common: zoneList(person.timeZone) },
      save: ACCOUNT_WORDS.save,
    },
    // A host has here what her Hosting screens have (the founder, 15 December 2026); anyone else has their own photo.
    photo: await photoOn(person, host),
    // The host's line only for someone with a host profile (plans/61-walk-findings.md).
    ratings: { title: ACCOUNT_WORDS.ratingsTitle, words: ACCOUNT_WORDS.ratings, lines: [...(host ? [ratingLine(ACCOUNT_WORDS.asHost, asHost)] : []), ratingLine(ACCOUNT_WORDS.asCustomer, asCustomer)] },
    identity: {
      title: ACCOUNT_WORDS.idTitle,
      confirmed: identity.passed,
      words: identity.passed ? ACCOUNT_WORDS.idConfirmed : `${ACCOUNT_WORDS.idNot} ${ACCOUNT_WORDS.idButton} ${ACCOUNT_WORDS.idWhy}`,
      button: identity.passed ? null : ACCOUNT_WORDS.idButton,
      small: ACCOUNT_WORDS.idSmall,
    },
    password: {
      title: ACCOUNT_WORDS.passwordTitle,
      current: ACCOUNT_WORDS.passwordCurrent,
      next: ACCOUNT_WORDS.passwordNew,
      min: ACCOUNT_LIMITS.passwordMin,
      max: ACCOUNT_LIMITS.passwordMax,
      button: ACCOUNT_WORDS.passwordButton,
      wrong: ACCOUNT_WORDS.passwordWrong,
      changed: ACCOUNT_WORDS.passwordChanged,
      notKnown: ACCOUNT_WORDS.passwordNotKnown,
    },
    notifications: {
      title: ACCOUNT_WORDS.noticesTitle,
      words: ACCOUNT_WORDS.notices,
      reminders: { label: ACCOUNT_WORDS.reminders, also: ACCOUNT_WORDS.remindersAlso, on: Boolean(row?.reminders) },
      // "Email me calendar invitations for my calls" (plans/145, part 1): the website's second line.
      calendar: { label: ACCOUNT_WORDS.calendar, on: Boolean(row?.calendar) },
      save: ACCOUNT_WORDS.save,
    },
    blocked: {
      title: ACCOUNT_WORDS.blockedTitle,
      none: blocked.length === 0 ? ACCOUNT_WORDS.blockedNone : null,
      // The name and the id, and nothing else of them: not when they were blocked.
      list: blocked.map(({ id, name }) => ({ id, name })),
      unblock: ACCOUNT_WORDS.unblock,
    },
    ...(calendar !== "none" || mayConnect
      ? {
          yourCalendar: {
            title: ACCOUNT_WORDS.yourCalendarTitle,
            line: calendar === "working" ? ACCOUNT_WORDS.calendarConnected : calendar === "stopped" ? ACCOUNT_WORDS.calendarStopped : null,
            connect: calendar === "working" || !mayConnect ? null : calendar === "stopped" ? ACCOUNT_WORDS.calendarAgain : ACCOUNT_WORDS.calendarConnect,
            unlink: calendar === "working" ? { label: ACCOUNT_WORDS.calendarUnlink, ask: ACCOUNT_WORDS.calendarUnlinkAsk } : null,
            notOpened: ACCOUNT_WORDS.calendarNotOpened,
          },
        }
      : {}),
    close: ACCOUNT_WORDS.close(SUPPORT_EMAIL),
  };
}

/**
 * A person's photo on the Account screen: the one photo part there is (a host's is that of her Hosting screens, to
 * the letter; plans/129 gave everyone else the same part). As everywhere on this screen, a paused account has no
 * button (the website sends a paused person away from every step).
 */
async function photoOn(person: { id: string; paused: boolean }, host: boolean): Promise<AppAccount["photo"]> {
  const part = await photoPartFor(person.id, host);
  const own: AppHostingPhoto = person.paused ? { ...part, upload: null, instagram: null, youtube: null, tiktok: null, remove: null, after: null, elsewhere: [], accounts: [] } : part;
  // The way to the photo's screen. Beside a locked photo there is one only while a connected account is listed there:
  // it can still be disconnected (plans/137-disconnect-an-account.md), and that screen is where.
  const open = person.paused ? null : !part.locked ? PHOTO_WORDS.openOwn : (own.accounts ?? []).length > 0 ? PHOTO_WORDS.openAccounts : null;
  return { title: PHOTO_WORDS.title, onHosting: null, own, open };
}
