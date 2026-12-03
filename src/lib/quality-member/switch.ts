/**
 * The switch of the hidden member (plans/77-bad-connection-refund.md), and the secret its program
 * shows at the two private addresses. Everything that asks "is this feature on?" asks here.
 *
 *   "off"    the hidden member joins no call, nothing is saved, and the app is as it was without it.
 *            This is where the switch is born, and where it stands when nobody ever set it.
 *   "record" the hidden member joins calls and the grades are saved. Nothing is decided by them.
 *
 * The third position of the plan, "on" (a clear case refunds itself), comes with part 2.
 */
import { createHash, timingSafeEqual } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";

export type QualityMemberSwitch = "off" | "record";

/** Read strictly: anything that is not the word "record" counts as "off", the safe side. */
export async function qualityMemberSwitch(reader: Pick<typeof db, "select"> = db): Promise<QualityMemberSwitch> {
  const [row] = await reader.select({ position: schema.siteSwitches.qualityMember }).from(schema.siteSwitches).where(eq(schema.siteSwitches.id, 1));
  return row?.position === "record" ? "record" : "off";
}

export async function setQualityMember(position: QualityMemberSwitch): Promise<void> {
  const set = { qualityMember: position === "record" ? "record" : "off", updatedAt: new Date() };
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
