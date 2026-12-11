/**
 * The switch of the hidden member (plans/77-bad-connection-refund.md), and the secret its program
 * shows at the two private addresses. Everything that asks "is this feature on?" asks here.
 *
 *   "off"    the hidden member joins no call, nothing is saved, and the app is as it was without it.
 *   "record" the hidden member joins calls and the grades are saved. Nothing is decided by them.
 *   "on"     as "record", and a refund request about the connection is answered by the app itself when
 *            the record is clear (src/lib/quality-member/auto-answer.ts). In every other case the host
 *            decides, as always. This is where the switch is born, and where it stands when nobody
 *            ever set it (the founder's decision of 3 December 2026: "switched on by default").
 *
 * New grades are only collected while the hidden member's program runs: without it no new grade is saved,
 * and a call without a clear record goes to the host. Grades saved before the program stopped still count,
 * and the line before a call (below) is shown whether or not the program runs.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { APP_NAME } from "@/lib/home/app-name";

export type QualityMemberSwitch = "off" | "record" | "on";

/** Any word that is sent or stored, read strictly: anything that is not "record" or "on" counts as "off", the safe side. */
export const readPosition = (word: unknown): QualityMemberSwitch => (word === "record" || word === "on" ? word : "off");

/** Where the switch stands. Never set by anybody (no row yet): "on", where it is born. A stored word is read strictly: anything unknown counts as "off", the safe side. */
export async function qualityMemberSwitch(reader: Pick<typeof db, "select"> = db): Promise<QualityMemberSwitch> {
  const [row] = await reader.select({ position: schema.siteSwitches.qualityMember }).from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  return row ? readPosition(row.position) : "on";
}

/**
 * The one line a person reads before entering a call, on the website and in the phone apps
 * (plan 77, decision 15; the words are in docs/legal/bad-connection-refund-proposed-wording.md,
 * point 5). It says "is sent", which is what the hidden member is set up for, and never "reaches".
 * And it says "may measure", not "measures": the line is shown whenever the switch is not "off", also
 * for a call in which the hidden member's program happens not to run, and it has to be true then too.
 */
export const CONNECTION_LINE = `During the call ${APP_NAME} may measure how good each person's connection is. No sound or picture of your call is sent to ${APP_NAME}.`;

/** The line, while the hidden member may join calls; null while the switch is "off", when nothing is measured and nothing is said. */
export async function connectionLine(reader: Pick<typeof db, "select"> = db): Promise<string | null> {
  return (await qualityMemberSwitch(reader)) === "off" ? null : CONNECTION_LINE;
}

export async function setQualityMember(position: QualityMemberSwitch): Promise<void> {
  const set = { qualityMember: readPosition(position), updatedAt: new Date() };
  await db
    .insert(schema.siteSwitches)
    .values({ id: 1, ...set })
    .onConflictDoUpdate({ target: schema.siteSwitches.id, set });
}

/** A secret shorter than this is treated as not set. */
const SECRET_MIN = 32;

/** Whether the program's secret is set on this server. Without it, both private addresses answer "not found" to everyone. */
export function memberSecretSet(): boolean {
  return (process.env.QUALITY_MEMBER_SECRET ?? "").length >= SECRET_MIN;
}

/**
 * Did the hidden member's program send this request? It shows its secret as "Authorization: Bearer ...".
 * Compared as two digests of the same length, so neither the length nor the place of a wrong
 * character can be read from how long the answer takes.
 */
export function fromMember(headers: { get(name: string): string | null }): boolean {
  const secret = process.env.QUALITY_MEMBER_SECRET ?? "";
  if (secret.length < SECRET_MIN) return false;
  const given = /^Bearer (.+)$/.exec(headers.get("authorization") ?? "")?.[1] ?? "";
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(given), digest(secret));
}
