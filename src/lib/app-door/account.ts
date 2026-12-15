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
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ACCOUNT_LIMITS, ACCOUNT_WORDS, emailWords } from "@/lib/account/account-words";
import { ownPhotoState } from "@/lib/profiles/photo";
import { ownPhotoIntro, PHOTO_WORDS } from "@/lib/profiles/photo-words";
import { averageFor } from "@/lib/ratings/ratings";
import { averageText, type ShownAverage } from "@/lib/ratings/rules";
import { blockedBy } from "@/lib/safety/blocks";
import { identityState } from "@/lib/safety/identity";
import { SUPPORT_EMAIL } from "@/lib/terms";
import { timeZones, zoneList } from "@/lib/time-zones";
import { hasProfile, hostPhotoFor } from "./hosting";
import type { AppAccount, AppHostingPhoto } from "./types";

/** One average as the website writes it out: "★ 4.8 from 21 ratings", or that there are not enough ratings yet. Never one particular rating. */
const ratingLine = (lead: string, shown: ShownAverage | null) => `${lead} ${shown ? `★ ${averageText(shown)}` : ACCOUNT_WORDS.notEnough}`;

export async function accountFor(person: { id: string; name: string; email: string; timeZone: string | null; paused: boolean }, now: Date = new Date()): Promise<AppAccount> {
  const [[row], blocked, asHost, asCustomer, identity, host] = await Promise.all([
    db.select({ reminders: schema.user.reminderEmails }).from(schema.user).where(eq(schema.user.id, person.id)),
    blockedBy(person.id),
    averageFor(person.id, "host", now),
    averageFor(person.id, "customer", now),
    // What Connect has saved about the ID check. Stripe is not asked: that is the ID screen's own doing.
    identityState(person.id),
    hasProfile(person.id),
  ]);
  return {
    details: {
      title: ACCOUNT_WORDS.detailsTitle,
      email: emailWords(person.email, SUPPORT_EMAIL),
      name: { label: ACCOUNT_WORDS.name, value: person.name, min: ACCOUNT_LIMITS.nameMin, max: ACCOUNT_LIMITS.nameMax },
      zone: { label: ACCOUNT_WORDS.zone, saved: person.timeZone, zones: timeZones(), common: zoneList(person.timeZone) },
      save: ACCOUNT_WORDS.save,
    },
    // A host has here what her Hosting screens have (the founder, 15 December 2026); anyone else has their own photo.
    photo: host ? await hostPhotoOf(person) : await ownPhotoOf(person),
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
      save: ACCOUNT_WORDS.save,
    },
    blocked: {
      title: ACCOUNT_WORDS.blockedTitle,
      none: blocked.length === 0 ? ACCOUNT_WORDS.blockedNone : null,
      // The name and the id, and nothing else of them: not when they were blocked.
      list: blocked.map(({ id, name }) => ({ id, name })),
      unblock: ACCOUNT_WORDS.unblock,
    },
    close: ACCOUNT_WORDS.close(SUPPORT_EMAIL),
  };
}

/**
 * A host's photo on the Account screen: the photo part of her Hosting screens, to the letter. As for anyone else
 * here, a paused account has no button (the Hosting screens say why with a sentence of their own).
 */
async function hostPhotoOf(person: { id: string; paused: boolean }): Promise<AppAccount["photo"]> {
  const part = await hostPhotoFor(person.id);
  const own: AppHostingPhoto = person.paused ? { ...part, upload: null, instagram: null, remove: null, after: null, elsewhere: [] } : part;
  return { title: PHOTO_WORDS.title, onHosting: null, own, open: !part.locked && !person.paused ? PHOTO_WORDS.openOwn : null };
}

/**
 * The photo of someone with no host profile, in the shape of a host's photo part, so that one
 * screen of the app serves both. Only the buttons that can be pressed are there: none for a photo
 * Connect removed and locked, and none for a paused account (the website sends a paused person
 * away from both steps). Never a button for a social media account: a person with no host profile
 * has none confirmed.
 */
async function ownPhotoOf(person: { id: string; paused: boolean }): Promise<AppAccount["photo"]> {
  const { photo, locked } = await ownPhotoState(person.id);
  const may = !locked && !person.paused;
  const own: AppHostingPhoto = {
    title: PHOTO_WORDS.title,
    locked: locked ? PHOTO_WORDS.locked : null,
    intro: ownPhotoIntro(),
    id: locked ? null : (photo?.id ?? null),
    from: photo ? [`${PHOTO_WORDS.uploaded} `, { time: photo.takenAt.toISOString() }, "."] : [PHOTO_WORDS.noneForHosts],
    consent: { title: PHOTO_WORDS.consentTitle, words: PHOTO_WORDS.consent, agree: PHOTO_WORDS.agree, no: PHOTO_WORDS.notNow },
    upload: may ? { label: `${photo ? PHOTO_WORDS.uploadAnother : PHOTO_WORDS.uploadFirst} ${PHOTO_WORDS.uploadKinds}`, fromPictures: PHOTO_WORDS.fromPictures, fromCamera: PHOTO_WORDS.fromCamera } : null,
    instagram: null,
    remove: may && photo ? PHOTO_WORDS.remove : null,
    after: may && photo ? PHOTO_WORDS.staysUntilCheck : null,
    elsewhere: [],
  };
  return { title: PHOTO_WORDS.title, onHosting: null, own, open: may ? PHOTO_WORDS.openOwn : null };
}
