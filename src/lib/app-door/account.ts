/**
 * The account page, for the phone app (plans/45-phone-apps/18-the-account-page.md): what the
 * website's account page reads, gathered field by field, in the website's own sentences.
 *
 * It only reads, and writes nothing. It never looks up a project, a contribution, a diary or a
 * tip: the website's two lists of them ("Projects I support", "Tips I gave") have no reader
 * here, so there is no heading, no count, no amount and no empty place for them in the answer.
 * It reads no membership either (part 13 has its own list), not the reason an account was paused
 * (a person at Connect types it, and it can be about anything), and not the switch for emails
 * about hosts a person follows (it also rules emails about a diary, so it stays on the website).
 *
 * "My calendar" (plans/145-calls-in-your-own-calendar/03-connect-google-calendar.md) is here as on the website:
 * whether a Google Calendar or Outlook is connected, and the words of its buttons. Never the key, and never which calendar.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ACCOUNT_LIMITS, ACCOUNT_WORDS, emailWords } from "@/lib/account/account-words";
import { APP_NAME } from "@/lib/home/app-name";
import { ENGLISH, ownNameOf, type Language } from "@/lib/home/languages";
import { saidAgain } from "@/lib/home/said-again";
import { say } from "@/lib/home/say";
import type { SMALL_WORDS } from "@/lib/home/small-words";
import { yourCalendarOf } from "@/lib/calendar/connections";
import { PHOTO_WORDS } from "@/lib/profiles/photo-words";
import { averageFor } from "@/lib/ratings/ratings";
import { averageText, type ShownAverage } from "@/lib/ratings/rules";
import { blockedBy } from "@/lib/safety/blocks";
import { identityState } from "@/lib/safety/identity";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { timeZones, zoneList } from "@/lib/time-zones";
import { words } from "@/words/areas";
import { hasProfile, photoPartFor } from "./hosting";
import type { AppAccount, AppHostingPhoto } from "./types";

/** One average as the website writes it out: "★ 4.8 from 21 ratings", or that there are not enough ratings yet. Never one particular rating. */
const ratingLine = (lead: string, shown: ShownAverage | null, notEnough: string, small: typeof SMALL_WORDS, language: Language) => `${lead} ${shown ? `★ ${averageText(small, shown, language)}` : notEnough}`;

export async function accountFor(
  person: { id: string; name: string; email: string; timeZone: string | null; paused: boolean },
  /** The language to answer in, and the languages the founder has opened (`AppRequest`). English, with none open, when left out. */
  asked: { language: Language; open: readonly string[] } = { language: ENGLISH, open: [] },
  now: Date = new Date(),
): Promise<AppAccount> {
  const { language } = asked;
  // The account page's own sentences in the asker's language (plans/171, piece 1c). What other parts of the app
  // also say (the photo part) moves with those parts; a person's average and the names of the time zones are
  // said in the asker's language since piece 2a.
  const said = words(language, "account");
  const small = words(language, "small");
  // The calendar's line and buttons reach here as finished English, from code the website shares: each is said
  // again in the asker's language when it is, to the letter, one of the account page's own sentences.
  const again = saidAgain([[ACCOUNT_WORDS, said]], { app: APP_NAME, supportEmail: SUPPORT_EMAIL }, language);
  const [[row], blocked, asHost, asCustomer, identity, host, calendar] = await Promise.all([
    db.select({ reminders: schema.user.reminderEmails, calendar: schema.user.calendarEmails }).from(schema.user).where(eq(schema.user.id, person.id)),
    blockedBy(person.id),
    averageFor(person.id, "host", now),
    averageFor(person.id, "customer", now),
    // What Connect has saved about the ID check. Stripe is not asked: that is the ID screen's own doing.
    identityState(person.id),
    hasProfile(person.id),
    // "My calendar" (plans/145, parts 3 and 4), as on the website.
    yourCalendarOf(db, person),
  ]);
  const googleButton = calendar?.buttons.find((one) => one.service === "google");
  const outlookButton = calendar?.buttons.find((one) => one.service === "microsoft");
  const appleButton = calendar?.buttons.find((one) => one.service === "apple");
  return {
    details: {
      title: said.detailsTitle,
      email: emailWords(person.email, SUPPORT_EMAIL, said, language),
      name: { label: said.name, value: person.name, min: ACCOUNT_LIMITS.nameMin, max: ACCOUNT_LIMITS.nameMax },
      zone: { label: said.zone, saved: person.timeZone, zones: timeZones(), common: zoneList(words(language, "zones"), person.timeZone) },
      save: said.save,
    },
    // A host has here what her Hosting screens have (the founder, 15 December 2026); anyone else has their own photo.
    photo: await photoOn(person, host, language),
    // The host's line only for someone with a host profile (plans/61-walk-findings.md).
    ratings: { title: said.ratingsTitle, words: said.ratings, lines: [...(host ? [ratingLine(said.asHost, asHost, said.notEnough, small, language)] : []), ratingLine(said.asCustomer, asCustomer, said.notEnough, small, language)] },
    identity: {
      title: said.idTitle,
      confirmed: identity.passed,
      words: identity.passed ? said.idConfirmed : said.idNot,
      button: identity.passed ? null : said.idButton,
      // Empty since 21 December 2026 (less to read): an app draws no empty sentence. The key stays for apps from before.
      small: "",
    },
    password: {
      title: said.passwordTitle,
      current: said.passwordCurrent,
      next: said.passwordNew,
      min: ACCOUNT_LIMITS.passwordMin,
      max: ACCOUNT_LIMITS.passwordMax,
      button: said.passwordButton,
      wrong: said.passwordWrong,
      changed: said.passwordChanged,
      notKnown: said.passwordNotKnown,
    },
    notifications: {
      title: said.noticesTitle,
      words: "",
      reminders: { label: said.remindersApp, also: "", on: Boolean(row?.reminders) },
      // "Email me calendar invitations for my calls" (plans/145, part 1): the website's second line.
      calendar: { label: said.calendar, on: Boolean(row?.calendar) },
      save: said.save,
    },
    blocked: {
      title: said.blockedTitle,
      none: null,
      // The name and the id, and nothing else of them: not when they were blocked.
      list: blocked.map(({ id, name }) => ({ id, name })),
      unblock: said.unblock,
    },
    ...(calendar
      ? {
          yourCalendar: {
            title: said.yourCalendarTitle,
            line: calendar.line === null ? null : again(calendar.line),
            connect: googleButton ? again(googleButton.label) : null,
            unlink: calendar.unlinkAsk ? { label: said.calendarUnlink, ask: again(calendar.unlinkAsk) } : null,
            notOpened: said.calendarNotOpened,
            outlook: { connect: outlookButton ? again(outlookButton.label) : null, notOpened: said.outlookNotOpened },
            apple: { connect: appleButton ? again(appleButton.label) : null, notOpened: said.appleNotOpened },
          },
        }
      : {}),
    // Only while there is a language to choose, as on the website's page.
    ...(language !== ENGLISH || asked.open.length > 0 ? { language: { title: said.languageTitle, name: ownNameOf(language), change: said.languageChange } } : {}),
    close: say(said.close, { supportEmail: SUPPORT_EMAIL }, language),
  };
}

/**
 * A person's photo on the Account screen: the one photo part there is (a host's is that of her Hosting screens, to
 * the letter; plans/129 gave everyone else the same part). As everywhere on this screen, a paused account has no
 * button (the website sends a paused person away from every step).
 */
async function photoOn(person: { id: string; paused: boolean }, host: boolean, language: Language): Promise<AppAccount["photo"]> {
  const part = await photoPartFor(person.id, host, language);
  const own: AppHostingPhoto = person.paused ? { ...part, upload: null, instagram: null, youtube: null, tiktok: null, remove: null, after: null, elsewhere: [], accounts: [] } : part;
  // The way to the photo's screen. Beside a locked photo there is one only while a connected account is listed there:
  // it can still be disconnected (plans/137-disconnect-an-account.md), and that screen is where.
  const open = person.paused ? null : !part.locked ? PHOTO_WORDS.openOwn : (own.accounts ?? []).length > 0 ? PHOTO_WORDS.openAccounts : null;
  // The card's name is the website's own heading over the same part, so it is in the asker's language as there
  // (the part's own sentences move with the photo part, plans/171).
  return { title: words(language, "account-web").photoTitle, onHosting: null, own, open };
}
