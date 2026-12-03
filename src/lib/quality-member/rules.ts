/**
 * The hidden member (plans/77-bad-connection-refund.md): what its program may send to the app, and
 * who counts as being in a room. Plain functions, no database.
 */

/** The video service's grades that mean something. "unknown" is not a grade and is never sent. */
export const MEMBER_GRADES = ["excellent", "good", "poor", "lost"] as const;
export type MemberGrade = (typeof MEMBER_GRADES)[number];

/** What the program reports when it had to give up a sign-up. */
export const MEMBER_FAULTS = ["media_arrived", "switch_off_failed"] as const;
export type MemberFault = (typeof MEMBER_FAULTS)[number];

/** One batch never holds more than this. */
export const GRADES_PER_BATCH = 500;
/**
 * One call never holds more lines than this. A six-hour call with two people confirmed twice a
 * minute is 1,440 lines; a grade that changed every five seconds for six hours would be 8,640.
 */
export const GRADES_PER_CALL = 20_000;
/** The program's clock may be this far ahead of ours before a line is dropped. */
export const CLOCK_SLACK_MS = 5_000;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SESSION = /^[A-Za-z0-9_-]{8,40}$/;

export type IncomingGrade = { callId: string; identity: string; grade: MemberGrade; score: number | null; memberSession: string; seq: number; seenAt: Date };
export type IncomingFault = { callId: string; identity: string; what: MemberFault };

const text = (value: unknown, max: number): value is string => typeof value === "string" && value.length > 0 && value.length <= max;

/**
 * Reads what the program sent. Null when it is not what the program sends: then nothing of the
 * batch is kept. Whether a line belongs to a real call, to one of its two people and to the
 * time the room was open is asked later, with the database (save.ts).
 */
export function readBatch(body: unknown): { grades: IncomingGrade[]; faults: IncomingFault[] } | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  // A list that is missing, or written as "nothing", is an empty list.
  const grades = (body as { grades?: unknown }).grades ?? [];
  const faults = (body as { faults?: unknown }).faults ?? [];
  if (!Array.isArray(grades) || grades.length > GRADES_PER_BATCH) return null;
  if (!Array.isArray(faults) || faults.length > GRADES_PER_BATCH) return null;

  const readGrades: IncomingGrade[] = [];
  for (const line of grades) {
    if (typeof line !== "object" || line === null) return null;
    const { call, about, grade, score, session, seq, at } = line as Record<string, unknown>;
    if (!text(call, 36) || !UUID.test(call) || !text(about, 200)) return null;
    if (typeof grade !== "string" || !(MEMBER_GRADES as readonly string[]).includes(grade)) return null;
    if (!text(session, 40) || !SESSION.test(session)) return null;
    if (typeof seq !== "number" || !Number.isInteger(seq) || seq < 0 || seq > 10_000_000) return null;
    // (A number too large to be a moment is refused here: saving it would fail, and the program would send it for ever.)
    if (typeof at !== "number" || !Number.isFinite(at) || at <= 0 || !Number.isFinite(new Date(at).getTime())) return null;
    // The finer number is kept when it is one; it is never a reason to refuse a line.
    const fine = typeof score === "number" && Number.isFinite(score) && score >= 0 && score <= 5 ? score : null;
    readGrades.push({ callId: call.toLowerCase(), identity: about, grade: grade as MemberGrade, score: fine, memberSession: session, seq, seenAt: new Date(at) });
  }

  const readFaults: IncomingFault[] = [];
  for (const line of faults) {
    if (typeof line !== "object" || line === null) return null;
    const { call, about, what } = line as Record<string, unknown>;
    if (!text(call, 36) || !UUID.test(call) || !text(about, 200)) return null;
    if (typeof what !== "string" || !(MEMBER_FAULTS as readonly string[]).includes(what)) return null;
    readFaults.push({ callId: call.toLowerCase(), identity: about, what: what as MemberFault });
  }
  return { grades: readGrades, faults: readFaults };
}

export type RoomMessage = { type: string; identity: string | null; sessionId: string | null };

/**
 * Is one of these people in the room, going by the video service's own messages? Someone is in
 * while a connection of theirs has a "joined" message and no "left" message. The order the
 * messages arrived in does not matter.
 */
export function someoneInRoom(messages: RoomMessage[], people: string[]): boolean {
  const joined = new Set<string>();
  const left = new Set<string>();
  for (const message of messages) {
    if (!message.identity || !message.sessionId || !people.includes(message.identity)) continue;
    if (message.type === "participant_joined") joined.add(message.sessionId);
    else if (message.type === "participant_left") left.add(message.sessionId);
  }
  for (const session of joined) if (!left.has(session)) return true;
  return false;
}
