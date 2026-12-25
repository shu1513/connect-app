/**
 * A host's reminders (plans/158-check-in.md, plans/159-reminders-on-the-calendar.md). Maya picks "Next week" behind
 * the bell in Sam's box, or puts "Send the recipe" on a day of her calendar and links Sam and Priya; from that day
 * on her home page has a yellow row for it until she presses "Done". A reminder has a day, words of her own (or
 * none) and the people it is about (none, one or several). Only she ever sees it. It is never in an email and
 * never handed to a customer, another host or the founder.
 *
 * Who may keep one about whom is the notepad's own check (contacts.ts): the person really asked her for a call, no
 * block either way, both accounts open. Setting asks it in the same step as the write, and asks besides that he
 * was her customer in a call that happened: the people with a box on her "People I have talked to", where a
 * reminder leads.
 *
 * Every read here goes one way (`visibleReminders`): her reminders are read whole, everyone on them is checked
 * together, and a reminder with ONE person she may keep no note about is dropped whole, for everyone on it. Her
 * words may name him, and a name gone from a list would point at him. She is never told why. It is kept
 * meanwhile: while it is hidden, a page she left open cannot take it away either.
 *
 * Each setting has a number of its own, and "Done" and "Remove" name that number: a page she left open cannot take
 * away a reminder she has set afresh since.
 */
import { and, asc, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import { Refusal } from "@/lib/home/refusal";
import { type CheckIn, checkInDay, checkInToday, type CheckInWhen, isBellKind, isPlainDay, mayRemindOn, REMINDER, type Reminder, type ReminderPerson, tidyReminderText } from "@/lib/home/check-in";
import { contactsOf, haveAskedHost, holdForNotes, NoteError, wasCustomerOf } from "./contacts";
import { REMINDER_REFUSALS } from "./reminder-refusals";

const checkIns = schema.checkIns;
const linked = schema.checkInPeople;
const IS_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
type Reader = Pick<typeof db, "select">;

/** Who a reminder is about: the people linked to it, or, for a row of before plan 159 part 1, the one in its old column. */
const whoOn = () => sql<string | null>`coalesce(${linked.customerId}, ${checkIns.customerId})`;

/**
 * Her reminders that she may read right now (all of them, or the one named), each whole, the earliest day first.
 * One question reads the reminders with everyone on them, so they are of one moment: an account wiped in between
 * cannot leave a reminder's words behind with its people gone. Then the notepad's check, for everyone at once.
 */
async function visibleReminders(hostId: string, options: { id?: string; reader?: Reader } = {}): Promise<Reminder[]> {
  const reader = options.reader ?? db;
  const personId = whoOn();
  // A customer is known to her host by their own name, as beside their calls.
  const rows = await reader
    .select({ id: checkIns.id, day: checkIns.dueDay, text: checkIns.text, personId, name: schema.user.name })
    .from(checkIns)
    .leftJoin(linked, eq(linked.checkInId, checkIns.id))
    .leftJoin(schema.user, sql`${schema.user.id} = ${personId}`)
    .where(and(eq(checkIns.hostId, hostId), options.id ? eq(checkIns.id, options.id) : undefined))
    .orderBy(asc(checkIns.dueDay), asc(checkIns.createdAt), asc(checkIns.id), asc(schema.user.name), asc(personId));
  if (rows.length === 0) return [];
  const reminders: Reminder[] = [];
  for (const row of rows) {
    const last = reminders[reminders.length - 1];
    const reminder = last?.id === row.id ? last : { id: row.id, day: row.day, text: row.text, people: [] };
    if (reminder !== last) reminders.push(reminder);
    if (row.personId !== null) reminder.people.push({ id: row.personId, name: row.name ?? "Unknown" });
  }
  const allowed = await haveAskedHost(
    hostId,
    reminders.flatMap((reminder) => reminder.people.map((person) => person.id)),
    reader,
  );
  return reminders.filter((reminder) => (reminder.text !== "" || reminder.people.length > 0) && reminder.people.every((person) => allowed.has(person.id)));
}

/** Of these reminders (the earliest first), the nearest one this person is on. */
const nearestWith = (reminders: Reminder[], customerId: string): CheckIn | null => {
  const found = reminders.find((reminder) => reminder.people.some((person) => person.id === customerId));
  return found ? { id: found.id, day: found.day } : null;
};

/**
 * The bell in a person's box: she sets a reminder about this person, with no words. It takes the place of the
 * nearest reminder she has that is this person alone with no words (the bell's kind, however it was made); a
 * reminder with words, or with other people on it, is left alone. `today` is the day where she is. Refused with a
 * NoteError (contacts.ts) for someone she may keep no note about.
 *
 * The answer is what the person's box shows afterwards: the nearest reminder this person is on, which is an
 * earlier one than the one just made when she has one.
 */
export async function setCheckIn(input: { hostId: string; customerId: string; when: CheckInWhen; today: string; now: Date }): Promise<CheckIn> {
  const day = checkInDay(input.when, input.today);
  return db.transaction(async (tx) => {
    // The notepad's own check, held until the reminder is written. It takes her calendar's lock, so two settings of
    // hers at one moment are written one after the other, and one row is left.
    await holdForNotes(tx, input.hostId, [input.customerId]);
    if (!(await wasCustomerOf(input.hostId, input.customerId, input.now, tx))) throw new NoteError(REMINDER_REFUSALS.notAllowed);
    const before = await visibleReminders(input.hostId, { reader: tx });
    const replaced = before.find((reminder) => isBellKind(reminder) && reminder.people[0].id === input.customerId);
    if (replaced) await tx.delete(checkIns).where(and(eq(checkIns.id, replaced.id), eq(checkIns.hostId, input.hostId)));
    const [made] = await tx.insert(checkIns).values({ hostId: input.hostId, dueDay: day, createdAt: input.now }).returning({ id: checkIns.id });
    await tx.insert(linked).values({ checkInId: made.id, customerId: input.customerId });
    return nearestWith(await visibleReminders(input.hostId, { reader: tx }), input.customerId) ?? { id: made.id, day };
  });
}

/**
 * A reminder from her calendar that is refused; its words are for her.
 *
 * A refusal that can know its sentence (plans/171, part 3, piece 3a; part 2, rule 3): one made from an entry of a
 * words object in an area ending "-refusals" and the values of its blanks can be said in the reader's language by
 * whoever catches it (`refusalSaid`, `refuseWith`). One made from a finished text, as all still are until the piece
 * of its screen moves them, is shown as it is, in English: its message is that text, to the letter as before.
 */
export class ReminderError<T extends string = string> extends Refusal<T> {}

/**
 * A reminder made on her calendar (plans/159-reminders-on-the-calendar.md): a day, words of her own (or none) and
 * the people it is about (none, one or several). Everything in `input` but `hostId`, `today` and `now` comes from
 * the browser.
 *
 * Only for a host: someone with a host profile, asked here. Each person goes through what the bell asks: the
 * notepad's check, held until the reminder is written, and that he was her customer in a call that happened. It
 * needs her words or a person. At most 50 at a time, counted under her calendar's lock, so two boxes saved at one
 * moment cannot go past it; every reminder she has counts, also one that is hidden from her right now. (The bell
 * has no such limit: it replaces its own.) Refused with a ReminderError, whose words are for her.
 */
export async function addReminder(input: { hostId: string; day: unknown; text: unknown; customerIds: unknown; today: string; now: Date }): Promise<Reminder> {
  const text = typeof input.text === "string" ? tidyReminderText(input.text) : null;
  const ids = Array.isArray(input.customerIds) && input.customerIds.every((id) => typeof id === "string") ? [...new Set(input.customerIds as string[])] : null;
  if (text === null || ids === null || text.length > REMINDER.textMost || ids.length > REMINDER.peopleMost) throw new ReminderError(REMINDER_REFUSALS.wentWrong);
  if (text === "" && ids.length === 0) throw new ReminderError(REMINDER_REFUSALS.needsSomething);
  const day = input.day;
  if (!isPlainDay(day) || !mayRemindOn(day, input.today)) throw new ReminderError(REMINDER_REFUSALS.notThisDay);
  return db.transaction(async (tx) => {
    try {
      await holdForNotes(tx, input.hostId, ids);
    } catch (error) {
      if (error instanceof NoteError) throw new ReminderError(REMINDER_REFUSALS.notAllowed);
      throw error;
    }
    const [host] = await tx.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, input.hostId));
    if (!host) throw new ReminderError(REMINDER_REFUSALS.hostsOnly);
    for (const customerId of ids) if (!(await wasCustomerOf(input.hostId, customerId, input.now, tx))) throw new ReminderError(REMINDER_REFUSALS.notAllowed);
    const has = await tx.select({ id: checkIns.id }).from(checkIns).where(eq(checkIns.hostId, input.hostId)).limit(REMINDER.most);
    if (has.length >= REMINDER.most) throw new ReminderError(REMINDER_REFUSALS.tooMany, { most: REMINDER.most });
    const [made] = await tx.insert(checkIns).values({ hostId: input.hostId, dueDay: day, text, createdAt: input.now }).returning({ id: checkIns.id });
    if (ids.length > 0) await tx.insert(linked).values(ids.map((customerId) => ({ checkInId: made.id, customerId })));
    // Read back inside the step: nothing after it can fail once the reminder is kept, so a "try again" never makes a second one.
    const [reminder] = await visibleReminders(input.hostId, { id: made.id, reader: tx });
    return reminder ?? { id: made.id, day, text, people: [] };
  });
}

/**
 * For "Add a person" in the box on her calendar: the people a reminder of hers can be about, the most recent call
 * first. The people with a bell on "People I have talked to": someone who was her customer in a call that
 * happened, whose account is open, with no block between the two, and who asked her for a call (the notepad's
 * rule). Nobody for someone who is not a host.
 */
export async function peopleToRemind(hostId: string, now: Date): Promise<ReminderPerson[]> {
  const [host] = await db.select({ userId: schema.hostProfiles.userId }).from(schema.hostProfiles).where(eq(schema.hostProfiles.userId, hostId));
  if (!host) return [];
  const customers = (await contactsOf(hostId, now)).filter((contact) => contact.wasMyCustomer);
  const allowed = await haveAskedHost(
    hostId,
    customers.map((contact) => contact.userId),
  );
  return customers.filter((contact) => allowed.has(contact.userId)).map((contact) => ({ id: contact.userId, name: contact.name }));
}

/** One reminder of hers with everyone on it, as stored: for a step that changes it, before the notepad's check. Null: she has none with this number. */
async function stored(tx: Reader, hostId: string, id: string): Promise<string[] | null> {
  const rows = await tx
    .select({ personId: whoOn() })
    .from(checkIns)
    .leftJoin(linked, eq(linked.checkInId, checkIns.id))
    .where(and(eq(checkIns.id, id), eq(checkIns.hostId, hostId)));
  if (rows.length === 0) return null;
  return rows.flatMap((row) => (row.personId === null ? [] : [row.personId]));
}

/** The notepad's check for everyone on a reminder, held until the step is over. False: she may not, right now. */
async function held(tx: Parameters<typeof holdForNotes>[0], hostId: string, customerIds: string[]): Promise<boolean> {
  try {
    await holdForNotes(tx, hostId, customerIds);
    return true;
  } catch (error) {
    if (error instanceof NoteError) return false;
    throw error;
  }
}

/**
 * "Done" and "Remove": she takes one of her reminders away, whole, by its number. Only her own: another host's is
 * not found. And only while she may keep a note about everyone on it, by the notepad's own check, in the same step
 * as the removal: a reminder that is hidden from her (a block, a closed account) is "not there" for a page she left
 * open, and is still there when the block is gone. True when one was removed; false when it was gone already,
 * hidden, or set afresh since (it has a new number).
 */
export async function removeCheckIn(input: { hostId: string; id: string }): Promise<boolean> {
  if (!IS_ID.test(input.id)) return false;
  const hers = and(eq(checkIns.id, input.id), eq(checkIns.hostId, input.hostId));
  return db.transaction(async (tx) => {
    const people = await stored(tx, input.hostId, input.id);
    if (!people || !(await held(tx, input.hostId, people))) return false;
    return (await tx.delete(checkIns).where(hers).returning({ id: checkIns.id })).length > 0;
  });
}

/**
 * "Remove" in a person's box: this person is taken off this reminder of hers. When he is the only one on it, the
 * reminder goes; when others are on it too, only he is taken off, and it stays for them. Named by the reminder's
 * number AND the person, and the people on it are read again under the locks: a second press from a box she left
 * open finds him no longer on it and changes nothing. Hidden reminders are "not there", as for "Done". True when
 * something was taken away.
 */
export async function takeOffCheckIn(input: { hostId: string; id: string; customerId: string }): Promise<boolean> {
  if (!IS_ID.test(input.id)) return false;
  return db.transaction(async (tx) => {
    const first = await stored(tx, input.hostId, input.id);
    if (!first || !first.includes(input.customerId) || !(await held(tx, input.hostId, first))) return false;
    // Read again now that her calendar's lock is held: another step of hers may have changed it meanwhile.
    const people = await stored(tx, input.hostId, input.id);
    if (!people || !people.includes(input.customerId)) return false;
    if (people.length === 1) return (await tx.delete(checkIns).where(and(eq(checkIns.id, input.id), eq(checkIns.hostId, input.hostId))).returning({ id: checkIns.id })).length > 0;
    return (await tx.delete(linked).where(and(eq(linked.checkInId, input.id), eq(linked.customerId, input.customerId))).returning({ id: linked.checkInId })).length > 0;
  });
}

/**
 * For "People I have talked to": for each of these people, the nearest reminder of hers they are on, when she
 * may read it. Read from her reminders whole, never from one person's alone: a reminder Sam and Priya are on is
 * not in Sam's box while Priya's block hides it.
 *
 * `only: "bell"`: only reminders of the bell's kind (the person alone, no words), for the fields an app of before
 * plan 159 reads: such an app must not show "Reminder: Dec 28" for a reminder whose words it cannot show.
 */
export async function checkInsAbout(hostId: string, customerIds: string[], only?: "bell"): Promise<Map<string, CheckIn>> {
  const about = new Map<string, CheckIn>();
  if (customerIds.length === 0) return about;
  const reminders = (await visibleReminders(hostId)).filter((reminder) => only !== "bell" || isBellKind(reminder));
  for (const customerId of new Set(customerIds)) {
    const nearest = nearestWith(reminders, customerId);
    if (nearest) about.set(customerId, nearest);
  }
  return about;
}

/** For her home page: her reminders whose day has come (`today` is the day where she is), the oldest day first. */
export async function dueCheckIns(hostId: string, today: string): Promise<Reminder[]> {
  return (await visibleReminders(hostId)).filter((reminder) => reminder.day <= today);
}

/**
 * For her home page, from one reading: the reminders whose day has come (`due`, the oldest day first: the yellow
 * rows), the ones of the days her calendar was loaded for (`inDays`, plain days, both ends counted), and whether
 * she has any at all (`any`: the calendar is drawn for that alone, and its arrows lead to it).
 */
export async function homeReminders(hostId: string, today: string, from: string, to: string): Promise<{ due: Reminder[]; inDays: Reminder[]; any: boolean }> {
  const all = await visibleReminders(hostId);
  return { due: all.filter((reminder) => reminder.day <= today), inDays: all.filter((reminder) => reminder.day >= from && reminder.day <= to), any: all.length > 0 };
}

/**
 * For this reminder's phone notification (plan 158 part 2), before it is written, before it is sent and when it is
 * touched: the people the reminder is about (none, one or several), while it is still hers and she may read it;
 * with `now`, also only once its day has come where she is. Null otherwise: she pressed "Done", set it afresh (a
 * new number), or it is hidden.
 */
export async function dueCheckInAbout(hostId: string, id: string, now: Date | null): Promise<string[] | null> {
  if (!IS_ID.test(id)) return null;
  const [reminder] = await visibleReminders(hostId, { id });
  if (!reminder) return null;
  if (now) {
    const [host] = await db.select({ timeZone: schema.user.timeZone }).from(schema.user).where(eq(schema.user.id, hostId));
    if (!host || reminder.day > checkInToday(host.timeZone, now)) return null;
  }
  return reminder.people.map((person) => person.id);
}
