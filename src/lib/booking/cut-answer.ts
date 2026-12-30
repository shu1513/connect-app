/**
 * The step in which a host who cuts her usual week decides about her members (the rulebook's "When a host later
 * offers fewer hours"), as finished words: what the cut does, and for each member what can be chosen. The website's
 * page of hours and the phone app both show exactly this, so the two cannot say different things.
 *
 * Said in the reader's language (plans/171-the-app-in-your-language/03-a-hosts-way.md, piece 3n): the sentences are
 * in ./fewer-hours-words.ts, and whoever asks hands the language of the person who reads the step.
 */
import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AppCalendarCut } from "@/lib/app-door/types";
import { GIVE_WAY_NOTE_MOST, type Cut, type DatesCut } from "@/lib/membership/room";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { MEMBERSHIP } from "@/lib/membership/rules";
import { words } from "@/words/areas";
import { cutDatesAddSaid, cutDatesPauseSaid, cutInvitationsSaid, cutLeavingSaid, cutMemberSaid, cutMoreOffersSaid, cutNeededSaid, cutOpenOfferSaid, cutOwedSaid, cutSetChangeSaid, cutLessTimeSaid, lessHalves, namesList, type CutSaid } from "./fewer-hours-words";
import { readLengths } from "./rules";
import { todayIn } from "./slots";

/** Everything the step's sentences are filled from, for a reader of `language`. */
export function cutSaidIn(language: Language): CutSaid {
  return { words: words(language, "fewer-hours"), terms: words(language, "fewer-hours-terms"), time: words(language, "time"), lengths: words(language, "lengths"), names: namesList(words(language, "hours-grid"), words(language, "lists")), language };
}

/**
 * `change` is the line that says what changes in her hours (`cutChangeSaid`, or `cutSetChangeSaid` for a whole set),
 * already in the reader's language. The names are looked up as this host's own members and invitations.
 * `language`: the reader's; English when left out.
 */
export async function cutAnswer(hostId: string, change: string, cut: Cut, language: Language = ENGLISH): Promise<AppCalendarCut> {
  const said = cutSaidIn(language);
  const { words: step, terms } = said;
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
  const lines = plain ? [] : [cutNeededSaid(said, cut.needed, cut.hoursAfter), cutOwedSaid(said, cut.owedThisMonth)];
  if (cut.invitationsTakenBack.length > 0)
    lines.push(
      cutInvitationsSaid(
        said,
        cut.invitationsTakenBack.length,
        invited.map((row) => names.get(row.customerId) ?? step.someone),
      ),
    );
  // (An offer of more time is only ever open for a member who would get a next month: each is among `cut.members`.)
  if (cut.moreOffersTakenBack.length > 0)
    lines.push(
      cutMoreOffersSaid(
        said,
        cut.moreOffersTakenBack.length,
        cut.members.filter((member) => cut.moreOffersTakenBack.includes(member.membershipId)).map((member) => names.get(member.customerId) ?? step.aMember),
      ),
    );
  if (plain) lines.push(step.nothingForMembers);
  else if (cut.leaving.length > 0) lines.push(cutLeavingSaid(said, cut.leaving.length));
  // "Offer less time: [1 hour] a month, at their price": one sentence, handed to the screens as what stands before its list and what stands after.
  const less = lessHalves(terms.lessTime);
  return {
    plain,
    title: step.title,
    change,
    lines,
    heading: step.heading,
    intro: cut.needed <= cut.hoursAfter ? step.allFit : step.notAllFit,
    none: cut.members.length === 0 ? step.noMembers : null,
    members: cut.members.map((member) => {
      const smaller = Array.from({ length: Math.max(0, member.minutes / MEMBERSHIP.stepMinutes - 1) }, (_, i) => (i + 1) * MEMBERSHIP.stepMinutes).filter((minutes) => minutes >= shortest);
      const canOfferLess = member.monthStarted && member.openOfferMinutes === null && smaller.length > 0;
      return {
        membershipId: member.membershipId,
        words: cutMemberSaid(said, names.get(member.customerId) ?? step.aMemberFirst, member.minutes),
        notes: [...(member.openOfferMinutes !== null ? [cutOpenOfferSaid(said, member.openOfferMinutes)] : []), ...(member.openPayment ? [terms.openPayment] : [])],
        keep: step.keep,
        less: canOfferLess ? { label: less.label, tail: less.tail, named: step.smaller, choices: smaller.map((minutes) => ({ value: minutes, words: cutLessTimeSaid(said, minutes) })), start: smaller[smaller.length - 1] } : null,
        pause: member.openPayment ? step.pauseNow : step.pauseLater,
        suggested: member.suggested,
      };
    }),
    after: [...terms.after],
    mark: cut.mark,
    save: plain ? step.savePlain : step.save,
    cancel: step.cancel,
  };
}

/**
 * The same step for a whole set of changes (plans/94-available-hours-calendar.md): its line about what changes names
 * the stretches of her usual week that go and the ones that are added. Asked when nothing was saved, so the stretches
 * that would go are still there to be named; only this host's own are read.
 */
export async function cutAnswerForSet(hostId: string, set: { remove: string[]; add: Array<{ weekday: number; startMinute: number; endMinute: number }> }, cut: Cut, language: Language = ENGLISH): Promise<AppCalendarCut> {
  const removed = set.remove.length > 0 ? await db.select().from(schema.weeklyHours).where(and(inArray(schema.weeklyHours.id, set.remove), eq(schema.weeklyHours.hostId, hostId))) : [];
  const order = (a: { weekday: number; startMinute: number }, b: { weekday: number; startMinute: number }) => a.weekday - b.weekday || a.startMinute - b.startMinute;
  return cutAnswer(hostId, cutSetChangeSaid(cutSaidIn(language), [...removed].sort(order), [...set.add].sort(order)), cut, language);
}

/**
 * The step for dates she took off (plans/191-members-when-dates-are-taken-off.md, rule 2), as finished words in the
 * shape the step for a shorter week has, so that the website and the phone apps draw it with what they have: the
 * founder's sentence, one "Add 2 more hours between January 10 and February 9 to keep Sam's membership." for each
 * member who would be paused, "Back to calendar", "Or choose members to pause", the members she chooses among with
 * "Keep" and "Pause on January 10", and the field for her message to each one she pauses.
 */
export async function datesAnswer(hostId: string, cut: DatesCut, language: Language = ENGLISH): Promise<AppCalendarCut> {
  const said = cutSaidIn(language);
  const step = said.words;
  const ids = [...new Set([...cut.pauses.map((pause) => pause.customerId), ...cut.members.map((member) => member.customerId)])];
  const names = new Map(ids.length > 0 ? (await db.select({ id: schema.user.id, name: schema.user.name }).from(schema.user).where(inArray(schema.user.id, ids))).map((row) => [row.id, row.name]) : []);
  const dayOf = (moment: Date) => todayIn(cut.timeZone, moment);
  // (A pause that hours on single dates cannot make up for, because her usual week itself is too short, has no line: there is nothing true to tell her to add.)
  const lines = cut.pauses.filter((pause) => pause.missing > 0).map((pause) => cutDatesAddSaid(said, names.get(pause.customerId) ?? step.aMember, pause.missing, pause.first, pause.last));
  return {
    kind: "dates",
    plain: false,
    title: step.title,
    change: step.datesChange,
    lines,
    // "Or …" only after a way to add hours; with none, there is nothing it is the other way to.
    heading: lines.length > 0 ? step.datesOr : words(language, "host-membership").membersTitle,
    intro: "",
    none: null,
    members: cut.members.map((member) => ({
      membershipId: member.membershipId,
      words: cutMemberSaid(said, names.get(member.customerId) ?? step.aMemberFirst, member.minutes),
      notes: [],
      keep: step.keep,
      less: null,
      pause: cutDatesPauseSaid(said, dayOf(member.at)),
      suggested: member.suggested,
      ...(member.wrote !== null ? { wrote: member.wrote } : {}),
    })),
    after: [],
    mark: cut.mark,
    save: step.save,
    cancel: step.datesBack,
    message: { label: words(language, "home-host").message, most: GIVE_WAY_NOTE_MOST },
  };
}
