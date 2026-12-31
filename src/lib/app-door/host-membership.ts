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
 *
 * Every sentence is said in the asker's language (plans/171-the-app-in-your-language/04-everything-else.md, piece
 * 4d): each function here is handed `language` (`AppRequest.language`), and `hostSaidIn` picks and fills the
 * sentences (the areas "host-membership" and "host-membership-terms"). English when none is handed. A member's
 * name is never translated.
 */
import { hourBox, hourOf } from "@/lib/home/hourly-price";
import "server-only";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { END_MESSAGE_MAX } from "@/lib/membership/end-message";
import { gatherHostMembership, gatherOfferChange, hostMembersByPerson, MEMBERSHIP_TIMES, type HostMember, type HostMembershipPage, type OfferChangePage } from "@/lib/membership/host-page";
import { hostSaidIn, hostWhySaid } from "@/lib/membership/host-said";
import type { HostSaid } from "@/lib/membership/host-words";
import { touchesNobody } from "@/lib/membership/touches-nobody";
import { shownName } from "@/lib/people/people-words";
import { stripeConfigured } from "@/lib/payments/stripe";
import { idNeededSaid } from "@/lib/safety/identity-said";
import { words } from "@/words/areas";
import { ENGLISH, type Language } from "../home/languages";
import { moneyMark } from "../home/money";
import { LENGTH_WORDS, lengthSaid } from "../home/length-words";
import { WHOLE_CENTS } from "../home/membership-total";
import { mayInApp } from "./rules";
import type { AppHostMember, AppHostMembership, AppHostOfferChange, AppHostPauseFor, AppMemberships, AppPart, AppSure } from "./types";

// A member's name as the app may be sent it, or null where the list says "A member". The rule itself is plain words
// and lives with the other rules about people's names, so a page and a check script can ask it too.
export { shownName };

/** A question to ask once more. Its "no" is "Not yet", as a member's own questions say it. */
const sure = (said: HostSaid, title: string, words: AppPart[], yes: string): AppSure => ({ title, words, yes, no: said.endAskNo });

/** What a step whose outcome is not known is answered with, and the button under it: a member's own screen says the same two (the area "membership"). */
const notKnownSaid = (language: Language) => {
  const member = words(language, "membership");
  return { notKnown: member.notKnown, lookAgain: member.lookAgain };
};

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
 *
 * The question's words are the member's name, stressed, then whole sentences one after the other. The name is
 * drawn as it is; where there is none, "A member" stands in its place in the asker's language, as on the list.
 */
export function pauseSureFor(member: HostMember, language: Language = ENGLISH): AppSure | null {
  if (!pauseFor(member)) return null;
  const said = hostSaidIn(language);
  const name = shownName(member.name) ?? said.aMember;
  // (An open offer of more time is closed by a pause too, plans/133.)
  const closesOffer = member.offer ? [said.app.pauseClosesOffer] : member.moreOffer ? [said.app.pauseClosesMore] : [];
  if (member.pause === "now") {
    // The website's own sentence about the payment that is open, as the row says it.
    const open = member.membership.status === "unpaid" ? said.unpaid : said.beingTaken;
    return sure(said, said.app.surePauseNowTitle, said.app.sureAbout(name, [open, said.app.pauseNowStands, ...closesOffer]), said.pauseNow);
  }
  return member.offer || member.moreOffer ? sure(said, said.app.surePauseTitle, said.app.sureAbout(name, [said.app.pauseAfterMonth, ...closesOffer]), said.pauseAfterMonth) : null;
}

/** The question before "End membership", always: it cannot be undone. It names the member, so that the "yes" is for that row and no other. */
export function endSureFor(member: HostMember, language: Language = ENGLISH): AppSure {
  const said = hostSaidIn(language);
  // With the box for a few words to the member (plans/196). An app from before it knows no such box, and ends without them.
  return { ...sure(said, said.endAskTitle(shownName(member.name)), [said.endAsk], said.end), message: { hint: said.endAskHint(shownName(member.name)), max: END_MESSAGE_MAX } };
}

/** One member's row. `stop` and `sell`: what this host may do in the app as the switch and her own account stand. */
function rowFor(member: HostMember, may: { stop: boolean; sell: boolean }, language: Language): AppHostMember {
  const said = hostSaidIn(language);
  const { membership, started } = member;
  const terms: AppPart[] = membership.since ? [...said.memberSince(membership.since)] : [];
  if (membership.ownMinutes && membership.ownPricePer15Cents) terms.push(`${terms.length > 0 ? " " : ""}${said.ownTerms(membership.ownMinutes, membership.ownPricePer15Cents, member.currency)}`);

  // Where the member stands, sentence by sentence and in the order of the website's row. Each is a fact, and is
  // there whatever the host may do about it: also "You chose…" where there is no "Undo", and the offer she made
  // where it cannot be taken back from the app.
  const lines: AppPart[][] = [];
  if (member.paused) lines.push([said.memberPaused(member.pausedWithAccount)]);
  if (membership.status === "joining") lines.push([said.atCardStep]);
  if (membership.status === "unpaid") lines.push([said.unpaid]);
  if (membership.status === "active" && member.openPayment) lines.push([said.beingTaken]);
  if (started?.endsAt) lines.push(said.timeLeft(member.minutesLeft, started.endsAt, member.renewal));
  if (started && membership.memberStoppedAt) lines.push([said.theyCancelled]);
  if (started && membership.offerStoppedAt) lines.push([said.offerSwitchedOff]);
  if (started && member.saidNo) lines.push([said.saidNo]);
  if (member.undo) lines.push([said.youPaused]);
  if (member.offer) lines.push([said.offered(member.offer.minutes)]);
  if (member.moreOffer) lines.push([said.moreOffered(member.moreOffer.minutes, member.moreOffer.minutesNow)]);

  const pausing = may.stop ? pauseFor(member) : null;
  return {
    id: membership.id,
    name: shownName(member.name) ?? said.aMember,
    paused: member.paused ? said.pausedMark : null,
    terms: terms.length > 0 ? terms : null,
    lines,
    pause: pausing ? { ...pausing, button: pausing.effect === "now" ? said.pauseNow : said.pauseAfterMonth, sure: pauseSureFor(member, language) } : null,
    undo: may.sell && member.undo && member.membership.hostStoppedAt ? { button: said.undo, small: member.undo.otherStop ? said.undoOtherStop : null, stopped: member.membership.hostStoppedAt.toISOString() } : null,
    offer: may.sell && member.offer ? { offerId: member.offer.id, keep: said.takeBackKeep, pause: said.takeBackPause } : null,
    // The offer of more time (plans/133). Cancelling it changes nothing for anyone, so it is there wherever she may pause;
    // offering sets what a member would pay, so only where the apps offer memberships.
    more: may.stop && member.moreOffer ? { offerId: member.moreOffer.id, cancel: said.moreTakeBack } : null,
    offerMore:
      may.sell && member.moreTimes
        ? { button: said.moreButton, label: said.moreLabel, choices: member.moreTimes.map((one) => ({ value: one.minutes, words: said.moreChoice(one.minutes, one.monthlyCents, member.currency) })), send: said.moreSend, what: said.moreWhat, none: member.moreTimes.length === 0 ? said.moreNoRoom : null }
        : null,
    // "Offer less time" (plans/134): a "no" pauses the member, and "Undo" does not bring him back, so only where the apps offer memberships.
    offerLess: may.sell && member.lessTimes ? { button: said.lessButton, label: said.moreLabel, choices: member.lessTimes.map((one) => ({ value: one.minutes, words: said.moreChoice(one.minutes, one.monthlyCents, member.currency) })), send: said.lessSend, what: said.lessWhat } : null,
    end: may.stop ? { button: said.end, sure: endSureFor(member, language) } : null,
  };
}

/** What a host may do with her members in the app, as the apps' switch and her own account stand: a paused host reads, and is sent no button. */
const mayFor = (position: AppMemberships, hostPaused: boolean) => ({ stop: mayInApp(position, "host_stop") && !hostPaused, sell: mayInApp(position, "host_sell") && !hostPaused });

/**
 * Her members' rows by person, for "Manage membership" on the app's list of people
 * (plans/138-manage-membership-on-the-people-list.md, part 2): the very rows her own membership screen is sent, with
 * the buttons the switch gives her there. `nameOf`: how the list names that person in their box, so that the row
 * and its questions name them the same way (someone who was her host too is listed by their host name).
 */
export async function memberRowsByPerson(person: { id: string; paused: boolean }, position: AppMemberships, now: Date, nameOf: (customerId: string) => string | null, language: Language = ENGLISH): Promise<Map<string, AppHostMember>> {
  const may = mayFor(position, person.paused);
  return new Map([...(await hostMembersByPerson(person.id, now))].map(([customerId, member]) => [customerId, rowFor({ ...member, name: nameOf(customerId) ?? member.name }, may, language)]));
}

/**
 * One time of the form's list. `words` is English whoever asks: an app from before plans/171, piece 4d puts it
 * into its own English sentence ("Your regular price for 2 hours is $160.00."), and would otherwise say "for 2
 * Stunden". `said` is the same time as the asker's language writes it, for an app since then, which draws it alone
 * and hands it to the line's own sentence; it is left out where it is the English.
 */
function timeChoice(minutes: number, said: HostSaid): { minutes: number; words: string; said?: string } {
  const words = lengthSaid(LENGTH_WORDS, minutes, ENGLISH);
  const theirs = said.formTimeChoice(minutes);
  return theirs === words ? { minutes, words } : { minutes, words, said: theirs };
}

/**
 * The app's answer, from the website's reading of a host's membership. `hostPaused`: her own
 * account is paused; she reads, and is sent no button at all (every step refuses her, as on the
 * website). `regularPricePer15Cents` is for the form's label, as on the website's page.
 */
export function hostMembershipAnswer(
  page: HostMembershipPage,
  input: { position: AppMemberships; hostPaused: boolean; regularPricePer15Cents: number | null; notice: string | null; /** What switching off would do as things stand, for the question before it (plans/193); none where her membership is not on. */ off?: OfferChangePage | null },
  language: Language = ENGLISH,
): AppHostMembership {
  // (Her membership is written in the money of her price: plans/182, part 7.)
  const said = hostSaidIn(language, page.closed ? undefined : page.currency);
  const base = { title: said.title, ...notKnownSaid(language), notice: input.notice };
  // Whether the apps show and do what belongs to offering a membership, as the switch stands.
  const sells = mayInApp(input.position, "host_sell");
  const may = mayFor(input.position, input.hostPaused);
  if (page.closed) {
    // Never opened for her, and nothing of hers to look after. Where the apps offer nothing, said without a word about what is to come.
    return sells ? { ...base, closed: said.notOpenYet, lines: [], idNeeded: null, change: null, memberHours: null, members: null } : { ...base, closed: null, lines: [{ words: [said.app.noOffer] }], idNeeded: null, change: null, memberHours: null, members: null };
  }

  const { open, offer, room, form, members } = page;
  const lines: AppHostMembership["lines"] = [];
  // The founder's switch is off while she has a membership or members: said in every position, since her list and its buttons stay.
  if (!open) lines.push({ words: [said.notOpenNow], alert: true });
  if (sells) {
    // A host who has never offered one is told nothing here: the form says it (the founder, 14 December 2026).
    if (offer) lines.push({ words: offer.on ? said.offerOn(page.monthlyCents ?? 0, offer.includedMinutes, offer.pricePer15Cents, page.regularMonthCents, offer.currency) : [said.offerOff] });
    if (room) lines.push({ words: [said.room(room.hoursMinutes, room.promisedMinutes, room.placesLeft)] });
    // Whether her payout account is ready was read from what is stored, with Stripe not asked: said as what was last known.
    if (page.cannotOffer) lines.push({ words: [page.cannotOffer === "payouts" ? said.app.payoutsLastKnown : said.cannotOffer[page.cannotOffer]], soft: true });
    // With the website's way to her list of people, where an invitation is seen and taken back.
    if (page.invitations > 0) lines.push({ words: [said.invitations(page.invitations)], contacts: said.seeInvitations });
  } else {
    // How her offer stands, and no more: no price and no time of it, no room, nothing about inviting or filling it.
    lines.push({ words: [offer?.on ? said.app.offerOn : offer ? said.app.offerOff : said.app.noOffer] });
  }

  // As the website's button under the two fields. Only where the app's calendar lets her change hours for members
  // (the same position, "host_sell", and an account that is not paused): elsewhere the box there would not offer the choice.
  const hoursWay = may.sell && form && !page.idNeeded && page.memberHours ? { button: said.memberHoursAdd, line: page.memberHours.weeklyMinutes > 0 ? said.memberHoursNow(page.memberHours.weeklyMinutes) : null } : null;

  return {
    ...base,
    closed: null,
    lines,
    // As the website's box: the form is greyed out for a host who has not passed the identity check, unless her
    // membership is on already (she can then still change it and switch it off). Plans/82, part 2.
    idNeeded: may.sell && form && page.idNeeded ? idNeededSaid(page.idNeeded, "toUse", language) : null,
    change:
      may.sell && form
        ? {
            on: { label: said.formOn, value: form.on },
            switchOff: offer?.on ? said.switchOff : null,
            // Tucked away at the foot of the screen, with a question first (the founder, 30 December 2026). The question says
            // what switching off does, with its numbers, from the same reading that saving checks again; "Not now" is its "no".
            switchOffAsk:
              offer?.on && input.off?.kind === "ok" && !input.off.save.on
                ? {
                    button: said.switchOffRow,
                    sure: { title: said.changeTitle("switch_off"), words: hostSaidIn(language, input.off.currency).offPoints(input.off).slice(0, -1).flatMap((point, at) => (at === 0 ? point : [" ", ...point])), yes: said.switchOff, no: words(language, "app").notNow },
                    save: { on: false, priceCents: input.off.save.priceCents, minutes: input.off.save.minutes, mark: input.off.save.mark },
                  }
                : null,
            // The whole label still, for an older app; the short one with the money's sign and "per 15 minutes" around the field (the founder, 30 December 2026).
            price: { label: said.formPrice(input.regularPricePer15Cents, page.currency), value: form.price, short: said.formPriceShort, sign: moneyMark(page.currency).trim(), per: said.formPer },
            time: { label: said.formTime, value: form.minutes, choices: MEMBERSHIP_TIMES.map((minutes) => timeChoice(minutes, said)) },
            regularPricePer15Cents: input.regularPricePer15Cents,
            // The two sentences of the line that says what a month costs a member, for the app to fill while she types.
            // (The money of that line's amounts is sent only where it is not US dollars: an app reads none as US dollars. plans/182, part 7.)
            total: { words: words(language, "membership-total"), language, ...(page.currency === "usd" ? {} : { currency: page.currency }) },
            // One button and no screen between (the founder, 30 December 2026): "Create membership" the first time, "Offer membership" for one that is not on, "Save" for a change of it.
            button: offer?.on ? said.formSave : offer ? said.formOffer : said.formCreate,
            small: "",
          }
        : null,
    // Before she has offered a membership the way stands under a name of its own (plans/193): an app from before
    // that asks for her calendar without `members=1`, gets no "Members only" there, and would save what she paints
    // as hours for everyone. Such an app does not read `memberHoursBefore`, and shows no button.
    memberHours: hoursWay && !page.memberHours?.before ? hoursWay : null,
    memberHoursBefore: hoursWay && page.memberHours?.before ? hoursWay : null,
    members: members
      ? {
          title: said.membersTitle,
          none: members.length === 0 ? said.noMembers : null,
          rows: members.map((member) => rowFor(member, may, language)),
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
export function offerChangeAnswer(page: OfferChangePage, typedPrice: string | null, language: Language = ENGLISH): AppHostOfferChange {
  const said = hostSaidIn(language, page.kind === "ok" ? page.currency : undefined);
  const base = notKnownSaid(language);
  // (The server's reason is said from the sentence it is, with a length of time in it written the asker's way.)
  if (page.kind === "cannot_save") return { ...base, kind: "cannot_save", title: said.cannotSaveTitle, problem: page.why ? hostWhySaid(page.why, language) : (page.problem ?? said.enterPriceAndTime), small: said.nothingChanged };
  const title = said.changeTitle(page.what);
  // (Per hour since plans/194, part 4: also a price in whole cents that cannot be divided by four, "29.99" as $30.00.)
  const typedCents = WHOLE_CENTS.test((typedPrice ?? "").trim()) ? Math.round(Number((typedPrice ?? "").trim().replace(",", ".")) * 100) : null;
  const takenAs = page.save.on && typedCents !== hourOf(page.save.priceCents) ? said.app.priceTakenAs(page.save.priceCents) : null;
  // (A price that was taken as the one she has already, $29.99 beside her $30.00: she is told what it was taken as, and then that nothing changes.)
  if (page.nothingChanges) return { ...base, kind: "nothing", title, words: takenAs ? `${takenAs} ${said.nothingToSave}` : said.nothingToSave };
  return {
    ...base,
    kind: "ok",
    title,
    // (Switching off keeps the price as it is: nothing was taken from what was typed.)
    takenAs,
    points: page.what === "switch_off" ? said.offPoints(page) : said.changePoints(page),
    save: { on: page.save.on, priceCents: page.save.priceCents, minutes: page.save.minutes, mark: page.save.mark, button: said.save },
    back: said.doNotChange,
    // Decided here, never on the phone: whether the app may save this without showing its points first.
    // (Not a price that was taken as another one, "7.509" as $7.51: she is shown what it was taken as first.)
    atOnce: touchesNobody(page) && takenAs === null,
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
export async function hostMembershipFor(person: { id: string; paused: boolean }, position: AppMemberships, now: Date, notice: string | null = null, language: Language = ENGLISH): Promise<AppHostMembership | null> {
  const host = await hostOf(person.id);
  if (!host) return null;
  const page = await gatherHostMembership({ hostId: person.id, regularPricePer15Cents: host.regularPricePer15Cents, payoutsReady: host.payoutsReady, now });
  // What switching off would do, for the question before it: read only where her membership is on and the apps may switch it off.
  const off = !page.closed && page.offer?.on && mayInApp(position, "host_sell") && !person.paused ? await gatherOfferChange(person.id, { on: false, price: hourBox(page.offer.pricePer15Cents), minutes: page.offer.includedMinutes }) : null;
  return hostMembershipAnswer(page, { position, hostPaused: person.paused, regularPricePer15Cents: host.regularPricePer15Cents, notice, off }, language);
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
export async function offerChangeFor(hostId: string, typed: { on: boolean; price: string | null; minutes: string | null }, language: Language = ENGLISH): Promise<AppHostOfferChange | null> {
  if (!(await isHost(hostId))) return null;
  return offerChangeAnswer(await gatherOfferChange(hostId, { on: typed.on, price: typed.price ?? undefined, minutes: typed.minutes ?? undefined }), typed.price, language);
}
