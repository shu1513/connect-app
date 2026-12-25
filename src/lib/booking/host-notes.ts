/**
 * A host's own words, for the person they were written to (plans/155-away-pause-invitation-and-note.md, rules 26
 * to 28): which of his messages from Creator Blvd carry a note of hers, and the line to draw under each. The note
 * is read from where it is kept (the request for a "no", the proposal for proposed times and an invitation), never
 * from the message, whose words stay Creator Blvd's own. Each comes with the id of the request it belongs to: the
 * small "Report" beside it opens that request's report form, and the report copies the note.
 *
 * The line is said in the reader's language, on a proposal's own page (plans/171, part 3, piece 3o) and under a
 * message from the app (part 5, piece 5c): the area "host-requests". Her words themselves are shown as she wrote them.
 */
import "server-only";
import { and, eq, inArray, isNotNull } from "drizzle-orm";
import { db, schema } from "@/db";
import { hostWroteSaid } from "@/lib/home/host-requests-words";
import { ENGLISH, type Language } from "@/lib/home/languages";
import { words } from "@/words/areas";
import { proposalOfMessage } from "./proposals";

export type ShownHostNote = { words: string; bookingId: string };

const DECLINED = /^declined:([0-9a-f-]{36}):customer$/;

/**
 * By message id: the host's note under that message, for the messages of this person that have one.
 *
 * `language`: the reader's, who is looking at their own messages (a page hands `viewerLanguage()`, the door for the
 * phone apps `asked.language`); English when left out. The line "Maya wrote: …" is drawn now, for the one looking;
 * the message above it was written once, when it was sent, and stays as written.
 */
export async function hostNotesFor(customerId: string, messages: Array<{ id: string; key: string | null }>, language: Language = ENGLISH): Promise<Map<string, ShownHostNote>> {
  const wrote = (hostName: string, note: string) => hostWroteSaid(words(language, "host-requests"), hostName, note, language);
  const declined = new Map<string, string>();
  const proposed = new Map<string, string>();
  for (const message of messages) {
    const booking = message.key?.match(DECLINED)?.[1];
    if (booking) declined.set(booking, message.id);
    const proposal = message.key ? proposalOfMessage(message.key) : null;
    if (proposal) proposed.set(proposal, message.id);
  }
  const shown = new Map<string, ShownHostNote>();
  if (declined.size > 0) {
    const rows = await db
      .select({ id: schema.bookings.id, note: schema.bookings.hostNote, hostName: schema.hostProfiles.displayName })
      .from(schema.bookings)
      .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.bookings.hostId))
      .where(and(inArray(schema.bookings.id, [...declined.keys()]), eq(schema.bookings.customerId, customerId), isNotNull(schema.bookings.hostNote)));
    for (const row of rows) if (row.note) shown.set(declined.get(row.id)!, { words: wrote(row.hostName, row.note), bookingId: row.id });
  }
  if (proposed.size > 0) {
    const rows = await db
      .select({ id: schema.timeProposals.id, note: schema.timeProposals.note, bookingId: schema.timeProposals.bookingId, hostName: schema.hostProfiles.displayName })
      .from(schema.timeProposals)
      .innerJoin(schema.hostProfiles, eq(schema.hostProfiles.userId, schema.timeProposals.hostId))
      .where(and(inArray(schema.timeProposals.id, [...proposed.keys()]), eq(schema.timeProposals.customerId, customerId), isNotNull(schema.timeProposals.note)));
    for (const row of rows) if (row.note && row.bookingId) shown.set(proposed.get(row.id)!, { words: wrote(row.hostName, row.note), bookingId: row.bookingId });
  }
  return shown;
}

/** The same for one proposal's own page: her note with these times, for the person who chooses. Null when she wrote none. */
export function hostNoteOfProposal(proposal: { note: string | null; bookingId: string | null }, hostName: string, language: Language = ENGLISH): ShownHostNote | null {
  return proposal.note && proposal.bookingId ? { words: hostWroteSaid(words(language, "host-requests"), hostName, proposal.note, language), bookingId: proposal.bookingId } : null;
}
