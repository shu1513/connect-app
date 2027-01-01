/**
 * "People I have talked to" and "Hosts I follow", for the phone app
 * (plans/45-phone-apps/17-contacts-and-following.md): what the website's two pages show, from the
 * website's own functions and with the website's own sentences (src/lib/people/people-words.ts).
 *
 * Both answers are built field by field. Never sent: an account id of anyone, an email address
 * (also not one that a person saved as their name), a membership's id (but for the one in a member's row under
 * "Manage membership", which that host's own membership screen is sent too), the choice about emails
 * for diary posts, and a host's note to anyone but that host. Nothing of a project, a
 * contribution, a diary or a tip is read here at all.
 *
 * A person is named to the app by a mark (mark.ts). A step finds whom a mark stands for by
 * making the marks of the asker's own list again, as it is at that moment, and comparing. So a
 * step can only ever reach someone on the asker's own list.
 */
import "server-only";
import { followEmailsOf } from "@/lib/follows/emails";
import { followedHosts } from "@/lib/follows/follows";
import { EMAILS, FOLLOW, followEmailsOn, inListOrder } from "@/lib/follows/rules";
import { weeksOf } from "@/lib/follows/week";
import { type WeekDay, weekFor } from "@/lib/follows/week-rules";
import { CalendarError } from "@/lib/booking/calendar";
import { CALENDAR_WORDS } from "@/lib/booking/calendar-words";
import { invitingFor } from "@/lib/membership/access";
import { addTimeThenInvite } from "@/lib/membership/add-time-invite";
import { firstMembershipForPeople, inviteAskFacts, weekNeededToInvite } from "@/lib/membership/after-call";
import { INVITE_MESSAGE_MAX } from "@/lib/membership/invite-message";
import { hostSaidIn } from "@/lib/membership/host-said";
import type { HostSaid } from "@/lib/membership/host-words";
import { invite } from "@/lib/membership/join";
import { saveSetFor } from "./calendar";
import type { CheckIn } from "@/lib/home/check-in";
import { appEmailNoteSaid, emailsAboutSaid, hourLabels, hourNames, plainSaid } from "@/lib/home/following-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { lengthSaid } from "@/lib/home/length-words";
import { paidSaid, pastCallsSaid, rowSaid } from "@/lib/home/people-words";
import { notesWithSaid } from "@/lib/home/person-words";
import { bellSaid, REMINDER_ENGLISH, type ReminderSaid, reminderSetSaid } from "@/lib/home/reminder-words";
import { reminderSaidIn } from "@/lib/people/reminder-said";
import { sentenceParts } from "@/lib/home/sentence-parts";
import { checkInsAbout } from "@/lib/people/check-ins";
import { notesWith } from "@/lib/people/call-notes";
import { paidTo } from "@/lib/people/paid";
import { contactsOf, NOTE_MAX, type Contact } from "@/lib/people/contacts";
import { comingDatedNotes } from "@/lib/people/dated-notes";
import { CONTACTS_WORDS, membershipStanding, NAMELESS, standingWord } from "@/lib/people/people-words";
import { accountsForHost, openPhotosOf, photosForHost, photosOf } from "@/lib/profiles/photo";
import { mayActWith } from "@/lib/safety/may-act";
import { memberRowsByPerson, shownName } from "./host-membership";
import { datedNotesPart } from "./dated-notes";
import { markFor } from "./mark";
import { mayInApp } from "./rules";
import type { AppCallNote, AppCallNotes, AppCheckInSet, AppContact, AppContacts, AppFollowing, AppHostMember, AppMemberships, AppSwitches } from "./types";
import { messageToSaid } from "@/lib/home/home-host-words";
import type { NameIn } from "@/lib/home/person-words";
import { words } from "@/words/areas";
import { standIns } from "@/words/stand-ins";

type Asker = { id: string; timeZone: string | null; paused: boolean };

/** The marks, each for one thing only. The one for an invitation holds that very invitation, so a later one has another mark. */
export const contactKey = (askerId: string, otherId: string) => markFor("contact", askerId, otherId);
const followedKey = (followerId: string, hostId: string) => markFor("followed", followerId, hostId);
const invitationMark = (hostId: string, customerId: string, membershipId: string, inviteId: string | null) => markFor("invitation", hostId, customerId, membershipId, inviteId ?? "");

/** A reminder to check in as the app is sent it: its number and "Reminder: Dec 28". `said`: her reminders' words in the asker's language (`reminderSaidIn`); English when left out. */
export const checkInSet = (checkIn: CheckIn | null | undefined, said: ReminderSaid = REMINDER_ENGLISH): AppCheckInSet | null => (checkIn ? { id: checkIn.id, words: reminderSetSaid(said, checkIn.day) } : null);

/**
 * A person's name as the app is sent it, decided once: every heading, button and title is made
 * from this. A name with an email address in it is not shown (part 13b's rule); the person is
 * then called by what they were to the asker.
 */
export function named(name: string, role: keyof typeof NAMELESS, language: Language = ENGLISH): { name: string; inWords: string; nameless: boolean } {
  const known = shownName(name);
  if (known) return { name: known, inWords: known, nameless: false };
  // English is the list it always was. An address whose answer is said in the asker's language hands that language
  // in, and gets the stand-ins in it (plans/171, part 3, piece 3a): "A customer" as a heading, "this customer"
  // inside a sentence. (At the start of a sentence it is `standIns(language).customer.thisFirst`: nothing makes a
  // capital letter out of the other form, as `inSentences` below still does for English.)
  if (language === ENGLISH) return { name: NAMELESS[role].name, inWords: NAMELESS[role].inWords, nameless: true };
  const who = standIns(language)[role];
  return { name: who.a, inWords: who.this, nameless: true };
}

/**
 * The same person as they are called INSIDE one sentence, for a function that fills it (`NameIn`,
 * src/lib/home/person-words.ts): their name, or the stand-in in the language of that very sentence. A sentence that
 * still waits in English for its translation gets the English stand-in, so no answer reads "Message diesen Kunden".
 */
export function namedInside(name: string, role: keyof typeof NAMELESS): NameIn {
  return shownName(name) ?? ((inside: Language) => named(name, role, inside).inWords);
}

/**
 * "Member since Oct 6, 2026", on the screen about one person. `said`: the whole sentence in parts, in the asker's
 * language, its day where the mark stands. `label`: "Member since", for an app from before plans/171, piece 4d,
 * which writes an English day after it: English whoever asks, and never cut out of the asker's sentence, where a
 * language may put the day first or words after it.
 */
export function memberSinceFor(since: Date, hers: Pick<HostSaid, "memberSinceDay">): NonNullable<AppContact["memberSince"]> {
  return { label: CONTACTS_WORDS.memberSince, at: since.toISOString(), said: hers.memberSinceDay(since) };
}

/**
 * A text that was made with "this customer" in a name's place: where those words begin a sentence
 * they get their capital letter ("This customer is not taking messages right now."). A text made
 * with a real name is left exactly as it is.
 */
export function inSentences(text: string, who: { inWords: string; nameless: boolean }): string {
  if (!who.nameless) return text;
  const capital = `${who.inWords[0].toUpperCase()}${who.inWords.slice(1)}`;
  return text.split(`. ${who.inWords}`).join(`. ${capital}`).replace(new RegExp(`^${who.inWords}`), capital);
}

// ---------------------------------------------------------------------------
// People I have talked to
// ---------------------------------------------------------------------------

/**
 * The Contacts screen. `position` is the apps' switch for memberships: an open invitation and the
 * two buttons about inviting are only there while memberships are fully on for the apps, and
 * never for a paused host; that someone is a member, a paused member, or joining is said in
 * every position. `said`: what a step just did. `write`: whether "Write to …" is offered beside
 * someone who was her customer, which the caller says from the switches (messages on for the
 * apps, and on for everyone, as the website's page asks).
 *
 * `language`: the asker's (`AppRequest.language`). The list, a person's row, their past calls and the heading of
 * her notes are said in it (plans/171, part 3, piece 3t: the areas "people" and "person"); a person's name is never
 * translated. So are the bell and what is under it (the area "reminders"), her notes with a date (the area
 * "dated-notes") and the three small words of the old note box (the areas "host-requests" and "account"), and
 * "Message" (part 4, piece 4e: the words of the box "Follow up", the area "home-host"), and everything about her
 * membership (part 4, piece 4d: the areas "host-membership" and "host-membership-terms").
 */
export async function contactsFor(person: Asker, position: AppMemberships, now: Date, said: string | null = null, write = false, language: Language = ENGLISH): Promise<AppContacts> {
  const list = words(language, "people");
  const lengths = words(language, "lengths");
  const requests = words(language, "host-requests");
  const remind = reminderSaidIn(language);
  // "Message" and "Message Sam" (plans/171, part 4, piece 4e).
  const message = words(language, "home-host");
  // Her membership's sentences (plans/171, part 4, piece 4d).
  const hers = hostSaidIn(language);
  const contacts = await contactsOf(person.id, now);
  // For a host: who she can invite, and where each invitation or membership stands. Only her own.
  const inviting = contacts.some((contact) => contact.wasMyCustomer) ? await invitingFor(person.id) : null;
  const sells = mayInApp(position, "host_sell");
  // Whether one more member fits her hours now (null), or what her week must hold before one does (plans/163).
  const week = inviting?.canInvite && sells && !person.paused ? await weekNeededToInvite(person.id, now) : null;
  // What "Invite" asks first, in place (plans/195-invite-with-a-message.md): what her members pay and get.
  const askFacts = inviting?.canInvite && sells && !person.paused ? await inviteAskFacts(person.id) : null;
  // A host who has no membership at all: beside whom the way to her first one is shown (plans/199), as on the
  // website's page about a person. Asked only where she has nothing to invite to, about people who stand nowhere.
  const first =
    inviting && !inviting.canInvite && sells && !person.paused
      ? await firstMembershipForPeople(person.id, contacts.filter((contact) => contact.wasMyCustomer && !inviting.byCustomer.has(contact.userId)).map((contact) => contact.userId), now)
      : null;
  // Her members' rows, as her own membership screen is sent them, for "Manage membership" (plans/138, part 2). Read only when she has someone beyond an invitation.
  const customers = new Map(contacts.filter((contact) => contact.wasMyCustomer).map((contact) => [contact.userId, contact.name]));
  const rows = inviting && [...inviting.byCustomer.values()].some((link) => link.status !== "invited") ? await memberRowsByPerson(person, position, now, (customerId) => customers.get(customerId) ?? null, language) : new Map<string, AppHostMember>();
  // Whose photo and connected accounts the asker is handed, as on the website's page (plans/139, rule 1). A customer's:
  // by the rule of the photo's own address. Someone who was their host: the photo of their page while it is open to everyone.
  const customerIds = [...customers.keys()];
  const [customerPhotos, accounts, hostPhotos, checkIns, reminders, ownPhotos] = await Promise.all([
    photosForHost(person.id, customerIds),
    accountsForHost(person.id, customerIds),
    openPhotosOf(contacts.filter((contact) => contact.hostHandle !== null).map((contact) => contact.userId)),
    // Her reminders to check in (plans/158-check-in.md, part 2). Of the bell's kind only (plans/159): an app of
    // before that plan cannot show a reminder's words or its other people, so it is handed none of those.
    checkInsAbout(person.id, customerIds, "bell"),
    // And the nearest of any kind, for an app that knows the calendar's reminders (plans/159, part 3).
    checkInsAbout(person.id, customerIds),
    // Her own photo, to stand small on the corner of a customer's (plans/164, rule 3): only a host with a customer needs it.
    customerIds.length > 0 ? photosOf([person.id]) : new Map<string, string>(),
  ]);
  // Her notes with a date that are not yet past, about the people who were her customers: an app from before plans/139 still has the small form for them.
  const datedNotes = await comingDatedNotes(person.id, contacts.filter((contact) => contact.wasMyCustomer).map((contact) => contact.userId), now);
  return {
    title: words(language, "app").contacts,
    // No line under the title any more (the founder, 14 December 2026). The place for one stays, empty.
    intro: null,
    none: contacts.length === 0 ? list.none : null,
    said,
    ownPhotoId: ownPhotos.get(person.id) ?? null,
    people: contacts.map((contact): AppContact => {
      const shown = named(contact.name, contact.wasMyCustomer ? "customer" : "host", language);
      // The same person inside "Message Sam": in that sentence's own language.
      const inMessage = namedInside(contact.name, contact.wasMyCustomer ? "customer" : "host");
      const standing = inviting && contact.wasMyCustomer ? membershipStanding(inviting.byCustomer.get(contact.userId) ?? null, inviting.canInvite, now) : null;
      // An open invitation, cut at the moment it runs out, which the phone writes in its own time zone; or where the person stands, in a word or two.
      let membership: AppContact["membership"] = null;
      if (standing?.kind === "invited") {
        if (sells) {
          membership = {
            words: hers.invitedOpen(standing.expiresAt),
            takeBack: person.paused ? null : { label: hers.takeBackInvitation, invitation: invitationMark(person.id, contact.userId, standing.membershipId, standing.inviteId) },
          };
        }
      } else if (standing && standing.kind !== "invite") {
        membership = { words: [standing.kind === "joining" ? list.joining : standing.kind === "member" ? list.member : list.pausedMember], takeBack: null };
      }
      // Under that sentence: the member's row, folded shut until "Manage membership" is touched. Not for someone who is only invited.
      const row = standing && standing.kind !== "invite" && standing.kind !== "invited" ? (rows.get(contact.userId) ?? null) : null;
      // The calls are the newest first: the last of them is the first they had.
      const firstAt = contact.pastCalls[contact.pastCalls.length - 1]?.startsAt ?? contact.lastCallAt;
      const memberLink = standing?.kind === "member" ? (inviting?.byCustomer.get(contact.userId) ?? null) : null;
      return {
        // The list as short rows, and what the screen about one person says in the open (plans/164, part 4). An
        // invitation is named in a row only where the app may show one.
        row: rowSaid(list, contact.calls, standing && (standing.kind !== "invited" || sells) ? standingWord(standing, list) : null, language),
        talked: { times: contact.calls, firstAt: firstAt.toISOString(), lastAt: contact.lastCallAt.toISOString() },
        memberSince: memberLink?.since ? memberSinceFor(memberLink.since, hers) : null,
        key: contactKey(person.id, contact.userId),
        name: shown.name,
        photoId: hostPhotos.get(contact.userId) ?? customerPhotos.get(contact.userId) ?? null,
        accounts: accounts.get(contact.userId) ?? [],
        message: write && contact.wasMyCustomer ? { label: message.message, says: messageToSaid(message, inMessage, language) } : null,
        pastCalls: { label: pastCallsSaid(list, contact.calls, language), lines: contact.pastCalls.map((call) => ({ at: call.startsAt.toISOString(), length: lengthSaid(lengths, call.minutes, language) })) },
        // One sentence, cut at the moment of the last call, which the phone writes in its own time zone.
        calls: sentenceParts(list.callsLastOn, { calls: contact.calls }, { when: contact.lastCallAt.toISOString() }, language),
        page: contact.hostHandle ? { handle: contact.hostHandle, label: list.theirPage } : null,
        membership,
        // "Manage membership" and inviting. (A customer without a name is called by the stand-in of the language the button's sentence is said in.)
        manage: row ? { button: hers.manage, close: hers.manageClose, row } : null,
        invite: standing?.kind === "invite" && sells && !person.paused ? hers.invite((inside) => named(contact.name, "customer", inside).inWords) : null,
        inviteHours: standing?.kind === "invite" && sells && !person.paused && week !== null ? { week, name: shown.inWords } : null,
        inviteAsk:
          standing?.kind === "invite" && sells && !person.paused && askFacts
            ? { ...hostSaidIn(language, askFacts.currency).inviteAsk((inside) => named(contact.name, "customer", inside).inWords, askFacts.monthlyCents, askFacts.minutes), max: INVITE_MESSAGE_MAX }
            : null,
        ...(first?.people.has(contact.userId) && !standing
          ? { createMembership: { button: hers.offerAfterCall((inside) => named(contact.name, "customer", inside).inWords), title: hers.myMembership, notNow: words(language, "app").notNow } }
          : {}),
        // "Write to …", for a host beside someone who was her customer, as on the website's page (plans/45-phone-apps/17b).
        // The app hands this person's mark to POST /api/app/conversations.
        write: write && contact.wasMyCustomer ? messageToSaid(message, inMessage, language) : null,
        // Her notepad, only about someone who was her customer in a call that took place: where the website has its note box.
        // (The hint and "Nothing was saved…" of the old note box are the words of "Requests for calls", "Save" the account page's: each stands once.)
        note: contact.wasMyCustomer ? { title: notesWithSaid(words(language, "person"), shown.inWords, language), hint: requests.noteHint, text: contact.note, max: NOTE_MAX, save: words(language, "account").save, notSaved: requests.noteNotSaved } : null,
        datedNotes: contact.wasMyCustomer ? datedNotesPart(shown.inWords, datedNotes.get(contact.userId) ?? [], language) : null,
        // The bell of "Remind me to check in", beside the pencil (plans/158, part 2): for the people the notepad is for.
        checkIn: contact.wasMyCustomer ? { says: bellSaid(remind, shown.inWords), week: remind.words.week, month: remind.words.month, remove: remind.words.remove, set: checkInSet(checkIns.get(contact.userId), remind), any: checkInSet(reminders.get(contact.userId), remind) } : null,
      };
    }),
  };
}

/** One call of her notes, as the app is sent it. */
export const callNoteFor = (call: { callId: string; startsAt: string; hosted: boolean; words: string | null; text: string | null }): AppCallNote => ({ id: call.callId, at: call.startsAt, hosted: call.hosted, words: call.words, text: call.text });

/**
 * Her notes for each call with one person on her list (plans/164, rule 11), the newest call first; null when she
 * may keep none about them. The lasting note is in the list itself (`note`).
 *
 * `paidName`: the person's name for "Sam supported me with $420.00 in total" (rule 23), or null when the apps are not to be told
 * it. A tip is part of that total, and the apps are told nothing about a tip while their own tip switch is off: so
 * the one who asks hands the name over only while that switch is on, and otherwise the sum is not even read.
 *
 * `language`: the asker's: the sentence about what was paid is said in it (the area "people", piece 3t).
 */
export async function callNotesFor(hostId: string, customerId: string, now: Date, paidName: string | null, language: Language = ENGLISH): Promise<AppCallNotes | null> {
  // (What was paid comes in each money by itself, plans/182, part 12: the sentence stays one, and the apps get it whole.)
  const [notes, paid] = await Promise.all([notesWith(hostId, customerId, now), paidName === null ? [] : paidTo(hostId, customerId)]);
  return notes ? { calls: notes.calls.map(callNoteFor), max: NOTE_MAX, paid: paidName !== null && paid.length > 0 ? paidSaid(words(language, "people"), paidName, paid, language) : null } : null;
}

/** The person on the asker's own list, as it is now, that this mark stands for; null when it stands for nobody there. */
export async function contactByKey(askerId: string, key: string, now: Date): Promise<Contact | null> {
  return (await contactsOf(askerId, now)).find((contact) => contactKey(askerId, contact.userId) === key) ?? null;
}

/**
 * The invitation a "Take the invitation back" button was shown for, if that very invitation is
 * still the open one: its membership row and its own id, both for the taking back, which
 * compares them once more with the row locked. Null otherwise. A screen left open since an
 * earlier invitation carries that one's mark, and can never take a later invitation back.
 */
export async function openInvitationByMark(hostId: string, customerId: string, mark: unknown, now: Date): Promise<{ membershipId: string; inviteId: string | null } | null> {
  if (typeof mark !== "string") return null;
  const { canInvite, byCustomer } = await invitingFor(hostId);
  const standing = membershipStanding(byCustomer.get(customerId) ?? null, canInvite, now);
  return standing?.kind === "invited" && invitationMark(hostId, customerId, standing.membershipId, standing.inviteId) === mark ? { membershipId: standing.membershipId, inviteId: standing.inviteId } : null;
}

// ---------------------------------------------------------------------------
// Hosts I follow
// ---------------------------------------------------------------------------

/**
 * The Following screen. The list is the website's own. Two things are asked once more before they
 * are sent: a next call, and "Available now" with its "Call now", are only there while the two
 * may still act with each other (no block either way, neither account paused or closed); and
 * "Available now" follows the apps' own switch. The list is then put in the website's order by
 * what it really shows, so that something withheld cannot move a host up. Hosts who are shown
 * alike (the same group, the same name) stand in the order of their marks, never in the order
 * the website's reading handed them over: that order still knows the call that was withheld.
 *
 * The part about emails is only there while such emails are on for the whole site. The choice
 * about diary posts is in the website's reading and is never copied from it.
 *
 * `language`: the asker's (`AppRequest.language`): every sentence of the list is said in it (plans/171, piece 2f).
 * `own`: what the phone calls its own language ("es-MX"), when it said so: where that is the asker's language, the
 * hours to choose from are written the phone's own way. The days of the week bars are the home page's (piece 2c).
 */
export async function followingFor(person: Asker, switches: AppSwitches, now: Date, said: string | null = null, language: Language = ENGLISH, own: string | null = null): Promise<AppFollowing> {
  const list = words(language, "following");
  const notify = words(language, "notify");
  const followed = await followedHosts(person.id, now);
  const may = await mayActWith(
    person.id,
    followed.map((host) => host.hostId),
  );
  const emailsOn = followEmailsOn();
  const accountOn = emailsOn && followed.length > 0 ? await followEmailsOf(person.id) : true;
  // The hosts he asked to be told about when a time opens (plans/149, part 3), as on the website's Following page.
  // (Loaded only here: that file reads open times and much else, which a reading of this list never needs.)
  const waiting = await (await import("@/lib/waits/waits")).waitsOf(person.id);
  const hosts = inListOrder(
    followed
      .map((host) => {
        const acts = may.has(host.hostId);
        const nextCall = acts ? host.nextCall : null;
        // A name with an email address in it is not shown: she is "A host", in the asker's language.
        const known = shownName(host.name);
        return { name: known ?? list.namelessHost, known, key: followedKey(person.id, host.hostId), host, available: switches.availableNow && host.available && Boolean(host.handle) && acts, nextCall, nextCallAt: nextCall?.startsAt ?? null };
      })
      // By mark first: the ordering after it keeps this order wherever it finds two hosts equal.
      .sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)),
  );
  // The week bars of the hosts who are not shown as available (plans/154), as on the home page. A hint: without them the list is still sent.
  const weeks = await weeksOf(
    person.id,
    hosts.filter((row) => row.host.handle && !row.available).map((row) => row.host.hostId),
    person.timeZone || "UTC",
    now,
    language,
  ).catch(() => new Map<string, WeekDay[]>());
  return {
    title: list.title,
    // No paragraph under the title any more (the founder, 20 December 2026). An app from before still reads the part: it is sent empty.
    intro: "",
    none: followed.length === 0 ? { words: list.none, find: list.findHost } : null,
    said,
    refreshSeconds: FOLLOW.refreshSeconds,
    labels: { available: list.available, callNow: list.callNow, unfollow: list.unfollow, contacts: list.toContacts },
    waiting: waiting.length > 0 ? { title: notify.listTitle, stop: notify.stop, hosts: waiting.map((host) => ({ handle: host.handle, name: host.displayName })) } : null,
    emails:
      emailsOn && followed.length > 0
        ? {
            note: appEmailNoteSaid(list, person.timeZone, EMAILS, language),
            // Their own switch for these emails is off: said, and the choices for each host stay there to change. (The app draws it plainly.)
            accountOff: accountOn ? null : plainSaid(list.accountOff),
            online: list.whenAvailable,
            // Read by a copy of the app from before plans/171, piece 2f, which writes each hour after a label of its own. A newer one says the two lines itself.
            ...hourLabels(list),
            anyTime: list.anyTime,
            save: list.save,
            hours: hourNames(language, own).map(({ hour, label }) => ({ value: hour * 60, words: label })),
          }
        : null,
    hosts: hosts.map(({ key, host, name, known, available, nextCall }) => ({
      key,
      name,
      handle: host.handle,
      available,
      notTaking: host.handle ? null : list.notTaking,
      week: available ? null : weekFor(weeks.get(host.hostId), words(language, "home"), language),
      nextCall: nextCall ? { id: nextCall.id, words: sentenceParts(list.nextCall, {}, { when: nextCall.startsAt.toISOString() }, language), label: list.goToCall } : null,
      // The tick and the hours for "available now", and nothing else of the line.
      emails: emailsOn ? { title: emailsAboutSaid(list, known, language), tellOnline: host.tellOnline, from: host.hoursFrom, to: host.hoursTo } : null,
    })),
  };
}

/** The host on the asker's own list of followed hosts, as it is now, that this mark stands for: her id for the step, or null. */
export async function followedByKey(followerId: string, key: string, now: Date): Promise<string | null> {
  return (await followedHosts(followerId, now)).find((host) => followedKey(followerId, host.hostId) === key)?.hostId ?? null;
}

/** A choice of emails as the app may send it: the tick for "available now", and the hours (minutes of the day; null: any time). */
export type ChoicesGiven = { tellOnline?: boolean; hours?: { from: number; to: number } | null };

/**
 * Reads what the app sent as a choice of emails about one host: `{ tellOnline?, hours? }`. One
 * reading for both addresses that save such a choice (a host's page, part 05; the list, part 17).
 *
 * Only these two things are read. A choice about diary posts is not among them: sent alone it
 * leaves nothing to save and is refused, and sent beside a real choice it is simply not read. So
 * the choice a person made on the website is never touched from the app.
 *
 * `problem`: why it cannot be used, in the sentence to show, in the asker's `language`; null where the door's
 * plain "that could not be used" is the answer.
 */
export function readChoices(sent: unknown, language: Language = ENGLISH): { given: ChoicesGiven } | { problem: string | null } {
  const from = (sent !== null && typeof sent === "object" ? sent : {}) as { tellOnline?: unknown; hours?: unknown };
  if (from.tellOnline !== undefined && typeof from.tellOnline !== "boolean") return { problem: null };
  let hours: { from: number; to: number } | null | undefined;
  if (from.hours === undefined) hours = undefined;
  else if (from.hours === null) hours = null;
  else {
    const { from: start, to: end } = from.hours as { from?: unknown; to?: unknown };
    const whole = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 1440 && n % 60 === 0;
    // Two different full hours, as the website's form allows.
    if (!whole(start) || !whole(end) || start === end) return { problem: words(language, "following-refusals").hoursWrong };
    hours = { from: start, to: end };
  }
  if (from.tellOnline === undefined && hours === undefined) return { problem: null };
  // Only what was sent is handed on.
  return { given: { ...(from.tellOnline === undefined ? {} : { tellOnline: from.tellOnline }), ...(hours === undefined ? {} : { hours }) } };
}

/**
 * "Invite", as the apps send it, from her list of people and from the screen after a call: at once, or
 * (plans/163-add-time-then-invite.md) with the hours she painted on the screen "Invite Sam" ({ hours }), which are
 * saved first by the apps' own step for her hours, with its rules. Throws a CalendarError or a MembershipError, whose
 * message is for her.
 */
export async function inviteFor(person: { id: string; timeZone: string | null; paused: boolean }, position: AppMemberships, customerId: string, sent: unknown, now: Date): Promise<void> {
  const hours = sent !== null && typeof sent === "object" ? (sent as { hours?: unknown }).hours : undefined;
  if (hours === undefined || hours === null) {
    // With the few words she wrote in the question the button asks first (plans/195-invite-with-a-message.md): `invite` decides whether they may go.
    await invite({ hostId: person.id, customerId, now, message: sent !== null && typeof sent === "object" ? (sent as { message?: unknown }).message : undefined });
    return;
  }
  if (typeof hours !== "object") throw new CalendarError(CALENDAR_WORDS.wentWrong);
  // Only her hours go on: a choice about her members (`cut`, the step of her hours screen) is not taken here.
  const { remove, add, dates } = hours as Record<string, unknown>;
  await addTimeThenInvite({ hostId: person.id, customerId, save: async () => ("ask" in (await saveSetFor(person, position, { remove, add, dates, datesStep: true }, now)) ? "ask" : "saved") });
}
