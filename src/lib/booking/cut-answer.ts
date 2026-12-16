/**
 * The step in which a host who cuts her usual week decides about her members (the rulebook's "When a host later
 * offers fewer hours"), as finished words: what the cut does, and for each member what can be chosen. The website's
 * page of hours and the phone app both show exactly this, so the two cannot say different things.
 */
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AppCalendarCut } from "@/lib/app-door/types";
import type { Cut } from "@/lib/membership/room";
import { MEMBERSHIP, timeWords } from "@/lib/membership/rules";
import { CUT_WORDS, cutInvitations, cutLeaving, cutMember, cutMoreOffers, cutNeeded, cutOpenOffer, cutOwed, cutSetChange } from "./calendar-words";
import { readLengths } from "./rules";

/** `change` is the line that says what changes in her hours (`cutChange`, or `cutSetChange` for a whole set). The names are looked up as this host's own members and invitations. */
export async function cutAnswer(hostId: string, change: string, cut: Cut): Promise<AppCalendarCut> {
  const invited = cut.invitationsTakenBack.length > 0 ? await db.select({ customerId: schema.memberships.customerId }).from(schema.memberships).where(and(inArray(schema.memberships.id, cut.invitationsTakenBack), eq(schema.memberships.hostId, hostId))) : [];
  const ids = [...cut.members.map((member) => member.customerId), ...invited.map((row) => row.customerId)];
  const names = new Map(ids.length > 0 ? (await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, ids))).map((row) => [row.id, row.name]) : []);
  // Less time is never offered under her shortest call: the member could book nothing with it, and saving it is refused (calendar.ts, saveCut).
  const [lengthsRow] = cut.members.length > 0 ? await db.select({ lengths: schema.hostCalendars.lengths }).from(schema.hostCalendars).where(eq(schema.hostCalendars.userId, hostId)) : [];
  const offered = readLengths(lengthsRow?.lengths ?? "");
  const shortest = offered.length > 0 ? Math.min(...offered) : 0;
  // Every member still fits: the step is there only for an invitation or an offer that is taken back. It says that,
  // and asks for no choice (everyone is kept).
  const plain = cut.needed <= cut.hoursAfter;
  const lines = plain ? [] : [cutNeeded(cut.needed, cut.hoursAfter), cutOwed(cut.owedThisMonth)];
  if (cut.invitationsTakenBack.length > 0) lines.push(cutInvitations(cut.invitationsTakenBack.length, invited.map((row) => names.get(row.customerId) ?? "someone").join(", ")));
  // (An offer of more time is only ever open for a member who would get a next month: each is among `cut.members`.)
  if (cut.moreOffersTakenBack.length > 0) lines.push(cutMoreOffers(cut.moreOffersTakenBack.length, cut.members.filter((member) => cut.moreOffersTakenBack.includes(member.membershipId)).map((member) => names.get(member.customerId) ?? "a member").join(", ")));
  if (plain) lines.push(CUT_WORDS.nothingForMembers);
  else if (cut.leaving.length > 0) lines.push(cutLeaving(cut.leaving.length));
  return {
    plain,
    title: CUT_WORDS.title,
    change,
    lines,
    heading: CUT_WORDS.heading,
    intro: cut.needed <= cut.hoursAfter ? CUT_WORDS.allFit : CUT_WORDS.notAllFit,
    none: cut.members.length === 0 ? CUT_WORDS.noMembers : null,
    members: cut.members.map((member) => {
      const smaller = Array.from({ length: Math.max(0, member.minutes / MEMBERSHIP.stepMinutes - 1) }, (_, i) => (i + 1) * MEMBERSHIP.stepMinutes).filter((minutes) => minutes >= shortest);
      const canOfferLess = member.monthStarted && member.openOfferMinutes === null && smaller.length > 0;
      return {
        membershipId: member.membershipId,
        words: cutMember(names.get(member.customerId) ?? "A member", member.minutes),
        notes: [...(member.openOfferMinutes !== null ? [cutOpenOffer(member.openOfferMinutes)] : []), ...(member.openPayment ? [CUT_WORDS.openPayment] : [])],
        keep: CUT_WORDS.keep,
        less: canOfferLess ? { label: CUT_WORDS.less, tail: CUT_WORDS.lessTail, choices: smaller.map((minutes) => ({ value: minutes, words: timeWords(minutes) })), start: smaller[smaller.length - 1] } : null,
        pause: member.openPayment ? CUT_WORDS.pauseNow : CUT_WORDS.pauseLater,
        suggested: member.suggested,
      };
    }),
    after: [...CUT_WORDS.after],
    mark: cut.mark,
    save: plain ? CUT_WORDS.savePlain : CUT_WORDS.save,
    cancel: CUT_WORDS.cancel,
  };
}

/**
 * The same step for a whole set of changes (plans/94-available-hours-calendar.md): its line about what changes names
 * the stretches of her usual week that go and the ones that are added. Asked when nothing was saved, so the stretches
 * that would go are still there to be named; only this host's own are read.
 */
export async function cutAnswerForSet(hostId: string, set: { remove: string[]; add: Array<{ weekday: number; startMinute: number; endMinute: number }> }, cut: Cut): Promise<AppCalendarCut> {
  const removed = set.remove.length > 0 ? await db.select().from(schema.weeklyHours).where(and(inArray(schema.weeklyHours.id, set.remove), eq(schema.weeklyHours.hostId, hostId))) : [];
  const order = (a: { weekday: number; startMinute: number }, b: { weekday: number; startMinute: number }) => a.weekday - b.weekday || a.startMinute - b.startMinute;
  return cutAnswer(hostId, cutSetChange([...removed].sort(order), [...set.add].sort(order)), cut);
}
