/**
 * A host's own membership and her members for the phone app
 * (plans/45-phone-apps/13b-a-hosts-memberships.md): what the website's "Membership" part of
 * Hosting and its page "what this change does" show, from the very same reading
 * (src/lib/membership/host-page.ts) and with the very same sentences (host-words.ts).
 *
 * What the app may do in each position of the apps' switch is asked of the one rule (rules.ts,
 * mayInApp), here for what is shown and at each address for what is done. In every position a
 * host sees her members and can pause or end each of them. Everything that sets or brings back
 * what members pay is there in "on" alone; in the other two positions the answer also holds no
 * price and no time of her offer, only that it is on, off or not there.
 *
 * The answers are built field by field. Never sent: an account id of anyone, an email address
 * (also not one that a member saved as their name), which of two accounts was paused or why, and
 * anything about a bank dispute. The app is handed no rule about money or time.
 */
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { gatherHostMembership, gatherOfferChange, hostMembersByPerson, MEMBERSHIP_TIMES, type HostMember, type HostMembershipPage, type OfferChangePage } from "@/lib/membership/host-page";
import { HOST_APP_WORDS, HOST_WORDS } from "@/lib/membership/host-words";
import { MEMBER_WORDS } from "@/lib/membership/member-words";
import { timeWords } from "@/lib/membership/rules";
import { CONTACTS_WORDS, shownName } from "@/lib/people/people-words";
import { stripeConfigured } from "@/lib/payments/stripe";
import { HOST_ID_WORDS, hostIdNeededWords } from "@/lib/safety/identity-words";
import { WHOLE_CENTS } from "../home/membership-total";
import { mayInApp } from "./rules";
import type { AppHostMember, AppHostMembership, AppHostOfferChange, AppHostPauseFor, AppMemberships, AppPart, AppSure } from "./types";

// A member's name as the app may be sent it, or null where the list says "A member". The rule itself is plain words
// and lives with the other rules about people's names, so a page and a check script can ask it too.
export { shownName };

const sure = (title: string, words: AppPart[], yes: string): AppSure => ({ title, words, yes, no: MEMBER_WORDS.sureNo });

/**
 * What "Pause" would do to this member as they stand, and for which month: what the app hands back
 * with the press, and what the money function compares under its locks. Null where the row has no
 * "Pause".
 */
export function pauseFor(member: HostMember): AppHostPauseFor | null {
  return member.pause && member.membership.currentMonthId ? { month: member.membership.currentMonthId, effect: member.pause, offer: member.membership.offerId ?? null } : null;
}

/**
 * The question to ask before "Pause", or null where the pause can be undone in full. Worked out
 * from the member as they stand, by the list for what it shows and by the address for what it
 * asks: the two never differ.
 *
 * "Pause now" always asks: it cancels a payment, and the host cannot take it back. "Pause after
 * this month" asks only where the member has an offer they have not answered, of less time or of
 * more: the pause closes that offer, and "Undo" does not bring it back.
 */
export function pauseSureFor(member: HostMember): AppSure | null {
  if (!pauseFor(member)) return null;
  const name: AppPart = { bold: shownName(member.name) ?? HOST_WORDS.aMember };
  // (An open offer of more time is closed by a pause too, plans/133.)
  const closesOffer = member.offer ? ` ${HOST_APP_WORDS.pauseClosesOffer}` : member.moreOffer ? ` ${HOST_APP_WORDS.pauseClosesMore}` : "";
  if (member.pause === "now") {
    // The website's own sentence about the payment that is open, as the row says it.
    const open = member.membership.status === "unpaid" ? HOST_WORDS.unpaid : HOST_WORDS.beingTaken;
    return sure(HOST_APP_WORDS.surePauseNowTitle, [name, `. ${open} ${HOST_APP_WORDS.pauseNowStands}${closesOffer}`], HOST_WORDS.pauseNow);
  }
  return member.offer || member.moreOffer ? sure(HOST_APP_WORDS.surePauseTitle, [name, `. ${HOST_APP_WORDS.pauseAfterMonth}${closesOffer}`], HOST_WORDS.pauseAfterMonth) : null;
}

/** The question before "End membership", always: it cannot be undone. It names the member, so that the "yes" is for that row and no other. */
export function endSureFor(member: HostMember): AppSure {
  return sure(HOST_WORDS.endAskTitle(shownName(member.name)), [HOST_WORDS.endAsk], HOST_WORDS.end);
}

/** One member's row. `stop` and `sell`: what this host may do in the app as the switch and her own account stand. */
function rowFor(member: HostMember, may: { stop: boolean; sell: boolean }): AppHostMember {
  const { membership, started } = member;
  const terms: AppPart[] = membership.since ? [...HOST_WORDS.memberSince(membership.since)] : [];
  if (membership.ownMinutes && membership.ownPricePer15Cents) terms.push(`${terms.length > 0 ? " " : ""}${HOST_WORDS.ownTerms(membership.ownMinutes, membership.ownPricePer15Cents)}`);

  // Where the member stands, sentence by sentence and in the order of the website's row. Each is a fact, and is
  // there whatever the host may do about it: also "You chose…" where there is no "Undo", and the offer she made
  // where it cannot be taken back from the app.
  const lines: AppPart[][] = [];
  if (member.paused) lines.push([HOST_WORDS.memberPaused(member.pausedWithAccount)]);
  if (membership.status === "joining") lines.push([HOST_WORDS.atCardStep]);
  if (membership.status === "unpaid") lines.push([HOST_WORDS.unpaid]);
  if (membership.status === "active" && member.openPayment) lines.push([HOST_WORDS.beingTaken]);
  if (started?.endsAt) lines.push(HOST_WORDS.timeLeft(member.minutesLeft, started.endsAt, member.renewal));
  if (started && membership.memberStoppedAt) lines.push([HOST_WORDS.theyCancelled]);
  if (started && membership.offerStoppedAt) lines.push([HOST_WORDS.offerSwitchedOff]);
  if (started && member.saidNo) lines.push([HOST_WORDS.saidNo]);
  if (member.undo) lines.push([HOST_WORDS.youPaused]);
  if (member.offer) lines.push([HOST_WORDS.offered(member.offer.minutes)]);
  if (member.moreOffer) lines.push([HOST_WORDS.moreOffered(member.moreOffer.minutes, member.moreOffer.minutesNow)]);

  const pausing = may.stop ? pauseFor(member) : null;
  return {
    id: membership.id,
    name: shownName(member.name) ?? HOST_WORDS.aMember,
    paused: member.paused ? HOST_WORDS.pausedMark : null,
    terms: terms.length > 0 ? terms : null,
    lines,
    pause: pausing ? { ...pausing, button: pausing.effect === "now" ? HOST_WORDS.pauseNow : HOST_WORDS.pauseAfterMonth, sure: pauseSureFor(member) } : null,
    undo: may.sell && member.undo && member.membership.hostStoppedAt ? { button: HOST_WORDS.undo, small: member.undo.otherStop ? HOST_WORDS.undoOtherStop : null, stopped: member.membership.hostStoppedAt.toISOString() } : null,
    offer: may.sell && member.offer ? { offerId: member.offer.id, keep: HOST_WORDS.takeBackKeep, pause: HOST_WORDS.takeBackPause } : null,
    // The offer of more time (plans/133). Cancelling it changes nothing for anyone, so it is there wherever she may pause;
    // offering sets what a member would pay, so only where the apps offer memberships.
    more: may.stop && member.moreOffer ? { offerId: member.moreOffer.id, cancel: HOST_WORDS.moreTakeBack } : null,
    offerMore:
      may.sell && member.moreTimes
        ? { button: HOST_WORDS.moreButton, label: HOST_WORDS.moreLabel, choices: member.moreTimes.map((one) => ({ value: one.minutes, words: HOST_WORDS.moreChoice(one.minutes, one.monthlyCents) })), send: HOST_WORDS.moreSend, what: HOST_WORDS.moreWhat, none: member.moreTimes.length === 0 ? HOST_WORDS.moreNoRoom : null }
        : null,
    // "Offer less time" (plans/134): a "no" pauses the member, and "Undo" does not bring him back, so only where the apps offer memberships.
    offerLess: may.sell && member.lessTimes ? { button: HOST_WORDS.lessButton, label: HOST_WORDS.moreLabel, choices: member.lessTimes.map((one) => ({ value: one.minutes, words: HOST_WORDS.moreChoice(one.minutes, one.monthlyCents) })), send: HOST_WORDS.lessSend, what: HOST_WORDS.lessWhat } : null,
    end: may.stop ? { button: HOST_WORDS.end, sure: endSureFor(member) } : null,
  };
}

/** What a host may do with her members in the app, as the apps' switch and her own account stand: a paused host reads, and is sent no button. */
const mayFor = (position: AppMemberships, hostPaused: boolean) => ({ stop: mayInApp(position, "host_stop") && !hostPaused, sell: mayInApp(position, "host_sell") && !hostPaused });

/**
 * Her members' rows by person, for "Manage membership" on the app's list of people
 * (plans/137-manage-membership-on-the-people-list.md, part 2): the very rows her own membership screen is sent, with
 * the buttons the switch gives her there. `nameOf`: how the list names that person in their box, so that the row
 * and its questions name them the same way (someone who was her host too is listed by their host name).
 */
export async function memberRowsByPerson(person: { id: string; paused: boolean }, position: AppMemberships, now: Date, nameOf: (customerId: string) => string | null): Promise<Map<string, AppHostMember>> {
  const may = mayFor(position, person.paused);
  return new Map([...(await hostMembersByPerson(person.id, now))].map(([customerId, member]) => [customerId, rowFor({ ...member, name: nameOf(customerId) ?? member.name }, may)]));
}

/**
 * The app's answer, from the website's reading of a host's membership. `hostPaused`: her own
 * account is paused; she reads, and is sent no button at all (every step refuses her, as on the
 * website). `regularPricePer15Cents` is for the form's label, as on the website's page.
 */
export function hostMembershipAnswer(page: HostMembershipPage, input: { position: AppMemberships; hostPaused: boolean; regularPricePer15Cents: number | null; notice: string | null }): AppHostMembership {
  const base = { title: HOST_WORDS.title, notKnown: MEMBER_WORDS.notKnown, lookAgain: MEMBER_WORDS.lookAgain, notice: input.notice };
  // Whether the apps show and do what belongs to offering a membership, as the switch stands.
  const sells = mayInApp(input.position, "host_sell");
  const may = mayFor(input.position, input.hostPaused);
  if (page.closed) {
    // Never opened for her, and nothing of hers to look after. Where the apps offer nothing, said without a word about what is to come.
    return sells ? { ...base, closed: HOST_WORDS.notOpenYet, lines: [], idNeeded: null, change: null, memberHours: null, members: null } : { ...base, closed: null, lines: [{ words: [HOST_APP_WORDS.noOffer] }], idNeeded: null, change: null, memberHours: null, members: null };
  }

  const { open, offer, room, form, members } = page;
  const lines: AppHostMembership["lines"] = [];
  if (sells) lines.push({ words: [HOST_WORDS.intro], soft: true });
  // The founder's switch is off while she has a membership or members: said in every position, since her list and its buttons stay.
  if (!open) lines.push({ words: [HOST_WORDS.notOpenNow], alert: true });
  if (sells) {
    // A host who has never offered one is told nothing here: the form says it (the founder, 14 December 2026).
    if (offer) lines.push({ words: offer.on ? HOST_WORDS.offerOn(page.monthlyCents ?? 0, offer.includedMinutes, offer.pricePer15Cents, page.regularMonthCents) : [HOST_WORDS.offerOff] });
    if (room) lines.push({ words: [HOST_WORDS.room(room.hoursMinutes, room.promisedMinutes, room.placesLeft)] });
    // Whether her payout account is ready was read from what is stored, with Stripe not asked: said as what was last known.
    if (page.cannotOffer) lines.push({ words: [page.cannotOffer === "payouts" ? HOST_APP_WORDS.payoutsLastKnown : HOST_WORDS.cannotOffer[page.cannotOffer]], soft: true });
    // With the website's way to her list of people, where an invitation is seen and taken back.
    if (page.invitations > 0) lines.push({ words: [HOST_WORDS.invitations(page.invitations)], contacts: CONTACTS_WORDS.seeInvitations });
  } else {
    // How her offer stands, and no more: no price and no time of it, no room, nothing about inviting or filling it.
    lines.push({ words: [offer?.on ? HOST_APP_WORDS.offerOn : offer ? HOST_APP_WORDS.offerOff : HOST_APP_WORDS.noOffer] });
  }

  return {
    ...base,
    closed: null,
    lines,
    // As the website's box: the form is greyed out for a host who has not passed the identity check, unless her
    // membership is on already (she can then still change it and switch it off). Plans/82, part 2.
    idNeeded: may.sell && form && page.idNeeded ? hostIdNeededWords(page.idNeeded, HOST_ID_WORDS.toUse) : null,
    change:
      may.sell && form
        ? {
            on: { label: HOST_WORDS.formOn, value: form.on },
            price: { label: HOST_WORDS.formPrice(input.regularPricePer15Cents), value: form.price },
            time: { label: HOST_WORDS.formTime, value: form.minutes, choices: MEMBERSHIP_TIMES.map((minutes) => ({ minutes, words: timeWords(minutes) })) },
            regularPricePer15Cents: input.regularPricePer15Cents,
            button: HOST_WORDS.formButton,
            small: HOST_WORDS.formSmall,
          }
        : null,
    // As the website's button under the two fields. Only where the app's calendar lets her change hours for members
    // (the same position, "host_sell", and an account that is not paused): elsewhere the box there would not offer the choice.
    memberHours:
      may.sell && form && !page.idNeeded && page.memberHours
        ? { button: HOST_WORDS.memberHoursAdd, line: page.memberHours.weeklyMinutes > 0 ? HOST_WORDS.memberHoursNow(page.memberHours.weeklyMinutes) : null }
        : null,
    members: members
      ? {
          title: HOST_WORDS.membersTitle,
          none: members.length === 0 ? HOST_WORDS.noMembers : null,
          rows: members.map((member) => rowFor(member, may)),
          // Once the sentence about what the two buttons do. The founder had it removed (16 December 2026); the key stays, for the apps that read it.
          small: null,
        }
      : null,
  };
}


/**
 * The app's answer about a change, from the website's reading of it. `typedPrice` is the price as
 * the host typed it. A phone's text field can send one that is not in whole cents ("7.505"): the
 * reading has turned it into cents already, by the website's own rounding, and the answer says
 * what it was taken as, before anything is saved.
 */
export function offerChangeAnswer(page: OfferChangePage, typedPrice: string | null): AppHostOfferChange {
  const base = { notKnown: MEMBER_WORDS.notKnown, lookAgain: MEMBER_WORDS.lookAgain };
  if (page.kind === "cannot_save") return { ...base, kind: "cannot_save", title: HOST_WORDS.cannotSaveTitle, problem: page.problem ?? HOST_WORDS.enterPriceAndTime, small: HOST_WORDS.nothingChanged };
  const title = HOST_WORDS.changeTitle(page.what);
  if (page.nothingChanges) return { ...base, kind: "nothing", title, words: HOST_WORDS.nothingToSave };
  return {
    ...base,
    kind: "ok",
    title,
    // (Switching off keeps the price as it is: nothing was taken from what was typed.)
    takenAs: page.save.on && !WHOLE_CENTS.test((typedPrice ?? "").trim()) ? HOST_APP_WORDS.priceTakenAs(page.save.priceCents) : null,
    points: page.what === "switch_off" ? HOST_WORDS.offPoints(page) : HOST_WORDS.changePoints(page),
    save: { on: page.save.on, priceCents: page.save.priceCents, minutes: page.save.minutes, mark: page.save.mark, button: HOST_WORDS.save },
    back: HOST_WORDS.doNotChange,
  };
}

/**
 * What the reading needs of a host that the website's Hosting page reads for itself: her regular
 * price, and whether her payout account is ready. Null for someone with no host profile: every
 * address of a host's answers such a person "not found".
 *
 * Two plain reads, which write nothing. (The website's helper for a host's settings makes their
 * row on first use, and its page asks Stripe afresh; the app's reading does neither, so
 * `payoutsReady` is what was last known.)
 */
async function hostOf(hostId: string): Promise<{ regularPricePer15Cents: number; payoutsReady: boolean } | null> {
  const [[profile], [settings]] = await Promise.all([
    db.select({ pricePer15Cents: schema.hostProfiles.pricePer15Cents }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId)),
    db.select({ payoutsReady: schema.hostSettings.payoutsReady }).from(schema.hostSettings).where(eq(schema.hostSettings.userId, hostId)),
  ]);
  if (!profile) return null;
  return { regularPricePer15Cents: profile.pricePer15Cents, payoutsReady: Boolean(settings?.payoutsReady) && stripeConfigured() };
}

/** Whether this person has a host profile. Asked by the addresses that change something, before anything else is read. */
export async function isHost(hostId: string): Promise<boolean> {
  return (await hostOf(hostId)) !== null;
}

/**
 * A host's membership and her members, as the apps' switch stands, or null for someone who is no
 * host. `notice`: what was just done, in the answer to a step. It only reads.
 */
export async function hostMembershipFor(person: { id: string; paused: boolean }, position: AppMemberships, now: Date, notice: string | null = null): Promise<AppHostMembership | null> {
  const host = await hostOf(person.id);
  if (!host) return null;
  const page = await gatherHostMembership({ hostId: person.id, regularPricePer15Cents: host.regularPricePer15Cents, payoutsReady: host.payoutsReady, now });
  return hostMembershipAnswer(page, { position, hostPaused: person.paused, regularPricePer15Cents: host.regularPricePer15Cents, notice });
}

/**
 * One member of this host's, as her list has them, for a step that is about that member. Null for
 * someone who is no host, for someone else's membership, for one that does not exist, for one that
 * has ended, and for an invitation: her list shows none of those, and a step finds none of them.
 */
export async function hostMemberFor(hostId: string, membershipId: string, now: Date): Promise<HostMember | null> {
  const host = await hostOf(hostId);
  if (!host) return null;
  const page = await gatherHostMembership({ hostId, regularPricePer15Cents: host.regularPricePer15Cents, payoutsReady: host.payoutsReady, now });
  if (page.closed) return null;
  // (Ids are compared as the database stores them, in small letters.)
  return page.members?.find((member) => member.membership.id === membershipId.toLowerCase()) ?? null;
}

/**
 * What a change to her membership would do, or null for someone who is no host. `typed` is what
 * the app's form sent, as it came; a value that was not sent at all is no price and no time, as on
 * the website. Nothing is saved by asking.
 */
export async function offerChangeFor(hostId: string, typed: { on: boolean; price: string | null; minutes: string | null }): Promise<AppHostOfferChange | null> {
  if (!(await isHost(hostId))) return null;
  return offerChangeAnswer(await gatherOfferChange(hostId, { on: typed.on, price: typed.price ?? undefined, minutes: typed.minutes ?? undefined }), typed.price);
}
